// DEVOLUCIÓN — el caso real del 13-dic-2026 (RO-19, motora Italika).
// ---------------------------------------------------------------------------
// Se cobró un abono de $60 por ATH, la motora volvió a fallar y el dueño decidió devolverle
// los $60 al cliente. Pidió poder saber "cuál orden se devolvió de verdad y no que se regaló":
// marcarla cortesía la hubiera mezclado con los trabajos regalados. Esto prueba el estado DEVUELTA.
// Usage:  python -m http.server 8931  (raíz del repo) + node test/devolucion.js
const { chromium } = require('playwright');
const BASE = process.env.SHOPFLOW_URL || 'http://localhost:8931/index.html';
let pass = 0, fail = 0;
const ok = (n, d) => { pass++; console.log('[PASS] ' + n + (d !== undefined ? ' — ' + JSON.stringify(d) : '')); };
const no = (n, d) => { fail++; console.log('[FAIL] ' + n + (d !== undefined ? ' — ' + JSON.stringify(d) : '')); };
const is = (n, got, exp) => (JSON.stringify(got) === JSON.stringify(exp) ? ok(n, got) : no(n, { got, exp }));
const yes = (n, got, d) => (got ? ok(n, d) : no(n, d !== undefined ? d : got));
const ev = (pg, code) => pg.evaluate('(async()=>{' + code + '})()');

let cola = [];
const dialogos = [];

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => {
    dialogos.push(d.type() + ': ' + d.message().replace(/\n/g, ' '));
    const r = cola.length ? cola.shift() : null;
    if (d.type() === 'prompt') await d.accept(r === null ? (d.defaultValue() || '') : String(r));
    else if (r === false) await d.dismiss();
    else await d.accept();
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  // Orden como la RO-19: total $80, abonado $60 por ATH, pendiente $20, factura SELLADA.
  // Y una cortesía aparte, para comprobar que no se mezclan.
  await ev(page, `
    var hoy=new Date().toISOString();
    DB.ordenes.push({id:'RO-90',fecha:hoy,cliente:'Kerbin Prueba',tel:'9395550000',vehiculo:{year:'2025',make:'Italika',model:'Scooter'},
      servicios:[{n:'Diagnóstico y reparación',ep:80,qty:1}],estado:'pendiente',total:80,pago:'ATH',
      pagos:[{id:'P-1',ts:hoy,monto:60,metodo:'ATH',dev:'test'}],abonado:60});
    DB.ordenes.push({id:'RO-91',fecha:hoy,cliente:'Cortesia Prueba',tel:'7875550000',vehiculo:{},
      servicios:[{n:'Revisión',ep:40,qty:1}],estado:'pagado',total:0,pago:'Cortesía',cortesia:true,cortesiaMotivo:'cliente fiel',cortesiaValor:40,pagos:[],abonado:0});
    var o=DB.ordenes.find(function(x){return x.id==='RO-90';});
    sellarFactura(o);saveDB();`);
  is('arranca: balance $20', await ev(page, `return balanceRO(DB.ordenes.find(function(x){return x.id==='RO-90';}));`), 20);

  // El botón aparece en el detalle
  await ev(page, `openRODetail('RO-90');`);
  await page.waitForTimeout(400);
  yes('botón "Le devolví el dinero" en el detalle', await page.locator('button:has-text("Le devolví el dinero")').count() === 1);

  // Cancelar en el motivo no toca nada
  cola = ['ATH', null];
  await ev(page, `devolverOrden('RO-90');`);
  is('cancelar = no cambia nada', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});return [!!o.devuelta,o.total,sumaPagos(o)];`), [false, 80, 60]);

  // Motivo vacío no deja
  cola = ['ATH', '   '];
  await ev(page, `devolverOrden('RO-90');`);
  is('motivo vacío = no se marca', await ev(page, `return !!DB.ordenes.find(function(x){return x.id==='RO-90';}).devuelta;`), false);

  // La devolución de verdad: método, motivo, confirmar, reabrir factura sellada
  cola = ['ATH', 'motora no prende, cliente insatisfecho', true, true];
  await ev(page, `devolverOrden('RO-90');`);
  await page.waitForTimeout(400);
  const r = await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});
    var dv=(o.pagos||[]).filter(function(p){return p.devolucion;});
    return {dev:o.devuelta&&{monto:o.devuelta.monto,metodo:o.devuelta.metodo,motivo:o.devuelta.motivo},total:o.total,cobrado:sumaPagos(o),abonado:o.abonado,
      estado:o.estado,balance:balanceRO(o),renglon:dv.map(function(p){return [p.monto,p.metodo,p.motivo];}),
      sellada:facturaSellada(o),intacta:facturaIntacta(o),versiones:(o._versiones||[]).length,cort:!!o.cortesia,
      guardado:JSON.parse(localStorage.getItem('sf_v1')).ordenes.find(function(x){return x.id==='RO-90';}).devuelta?true:false};`);
  is('queda DEVUELTA con monto/método/motivo', r.dev, { monto: 60, metodo: 'ATH', motivo: 'motora no prende, cliente insatisfecho' });
  is('total $0', r.total, 0);
  is('libro de pagos neto $0 (abonado 0)', [r.cobrado, r.abonado], [0, 0]);
  is('renglón negativo con su motivo', r.renglon, [[-60, 'ATH', 'DEVOLUCIÓN: motora no prende, cliente insatisfecho']]);
  is('cerrada: pagado y no debe nada', [r.estado, r.balance], ['pagado', 0]);
  is('re-sellada e intacta, versión vieja guardada', [r.sellada, r.intacta, r.versiones], [true, true, 1]);
  is('NO es cortesía', r.cort, false);
  is('guardada en disco', r.guardado, true);

  // Detalle y lista la enseñan como DEVUELTA
  const det = await page.locator('#rod-body, .modal, body').first().innerText();
  yes('detalle dice DEVUELTA y el motivo', /DEVUELTA/.test(det) && /motora no prende/.test(det));
  yes('ya no ofrece devolver otra vez', await page.locator('button:has-text("Le devolví el dinero")').count() === 0);
  const card = await ev(page, `return roCardHTML(DB.ordenes.find(function(x){return x.id==='RO-90';}));`);
  yes('tarjeta de la lista: badge Devuelta', /badge br">Devuelta/.test(card));

  // Segunda vez: no duplica
  const n0 = dialogos.length;
  await ev(page, `devolverOrden('RO-90');`);
  is('segunda vez: avisa y no duplica', await ev(page, `return (DB.ordenes.find(function(x){return x.id==='RO-90';}).pagos||[]).filter(function(p){return p.devolucion;}).length;`), 1);
  yes('el aviso dice que ya está devuelta', /ya está marcada como DEVUELTA/.test(dialogos.slice(n0).join(' ')));

  // KPIs: devoluciones aparte; cortesías siguen siendo 1
  await ev(page, `var f=document.getElementById('f-kpi');if(!f){f=document.createElement('div');f.id='f-kpi';document.body.appendChild(f);}renderKPIs();`);
  const kpi = await page.locator('#f-kpi').innerText();
  yes('KPIs: tarjeta Devoluciones con 1 y $60.00', /Devoluciones \(90 días\)[\s\S]*Órdenes devueltas\s*1[\s\S]*Dinero devuelto\s*\$60\.00/.test(kpi), kpi.slice(-300));
  yes('KPIs: cortesías siguen en 1 (no se mezcló)', /Cortesías\s*1/.test(kpi));

  // CSV del contable: estado devuelta + sección DEVOLUCIONES
  const ym = new Date().toISOString().slice(0, 7);
  const csv = await ev(page, `return buildContableCSV('${ym}');`);
  yes('CSV: RO-90 con estado devuelta', /RO-90,Kerbin Prueba,devuelta/.test(csv));
  yes('CSV: sección DEVOLUCIONES con $60 y motivo', /DEVOLUCIONES[\s\S]*RO-90,Kerbin Prueba,60\.00,ATH,"motora no prende, cliente insatisfecho"/.test(csv));

  // El asistente no deja re-cerrar una devuelta
  const n1 = dialogos.length;
  await ev(page, `RO=JSON.parse(JSON.stringify(DB.ordenes.find(function(x){return x.id==='RO-90';})));try{terminarDesdeAsistente();}catch(e){}`);
  yes('asistente: no re-cierra una devuelta', /DEVUELTA al cliente: no se vuelve a cerrar/.test(dialogos.slice(n1).join(' ')), dialogos.slice(n1));

  // Orden sin cobro: no deja
  await ev(page, `DB.ordenes.push({id:'RO-92',fecha:new Date().toISOString(),cliente:'Sin Pago',servicios:[{n:'X',ep:10,qty:1}],estado:'pendiente',total:10,pagos:[],abonado:0});`);
  await ev(page, `devolverOrden('RO-92');`);
  is('sin dinero cobrado: no se marca', await ev(page, `return !!DB.ordenes.find(function(x){return x.id==='RO-92';}).devuelta;`), false);

  // ---- Hallazgos de Codex (13-dic) ----
  // #5 la huella sella la devolución: tocar el motivo deja la factura ALTERADA
  is('#5 sellada intacta antes de tocar', await ev(page, `return facturaIntacta(DB.ordenes.find(function(x){return x.id==='RO-90';}));`), true);
  is('#5 cambiar el motivo rompe el sello', await ev(page, `var o=JSON.parse(JSON.stringify(DB.ordenes.find(function(x){return x.id==='RO-90';})));o.devuelta.motivo='otra cosa';return facturaIntacta(o);`), false);
  is('#5 quitar la marca rompe el sello', await ev(page, `var o=JSON.parse(JSON.stringify(DB.ordenes.find(function(x){return x.id==='RO-90';})));delete o.devuelta;return facturaIntacta(o);`), false);
  is('#5 orden normal: huella de siempre', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-91';});sellarFactura(o);var a=o._cerrada.fp;delete o._cerrada;return a===fpFactura(o);`), true);
  // #6 detalle: anulada por el subtotal y lo devuelto ($60, no $80) en su propia línea
  await ev(page, `openRODetail('RO-90');`); await page.waitForTimeout(300);
  const det2 = await page.locator('body').innerText();
  yes('#6 detalle: "Dinero devuelto al cliente" con $60.00', /Dinero devuelto al cliente \(ATH[^)]*\)\s*\$60\.00/.test(det2), det2.match(/Dinero devuelto[^\n]*\n?[^\n]*/));
  // #9/#10 el asistente no deja editar ni marcar cortesía
  const n2 = dialogos.length;
  await ev(page, `RO=JSON.parse(JSON.stringify(DB.ordenes.find(function(x){return x.id==='RO-90';})));try{saveRO();}catch(e){}try{saveOpenRO();}catch(e){}try{setCortesiaRO(true);}catch(e){}try{setGarantiaRO(true);}catch(e){}`);
  const d2 = dialogos.slice(n2).join(' | ');
  yes('#9 saveRO/saveOpenRO bloqueados', /no se edita ni se vuelve a cerrar/.test(d2) && /no se edita ni se vuelve a abrir/.test(d2), d2);
  is('#10 no queda cortesía ni garantía', await ev(page, `return [!!RO.cortesia,!!RO.garantia];`), [false, false]);
  is('#9 la orden guardada sigue igual', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});return [o.estado,o.total,!!o.devuelta];`), ['pagado', 0, true]);
  // #7 sin link de cliente
  const n3 = dialogos.length;
  await ev(page, `shareStatus('RO-90');`);
  yes('#7 no comparte link de una devuelta', /no tiene presupuesto/.test(dialogos.slice(n3).join(' ')));
  // #8 recibo por WhatsApp dice lo devuelto
  const wa = await ev(page, `var m='';var _w=waSend;waSend=function(t,x){m=x;};try{waRecibo('RO-90');}finally{waSend=_w;}return m;`);
  yes('#8 WhatsApp: "le devolvimos $60.00 por ATH"', /le devolvimos \$60\.00 por ATH/.test(wa) && !/PAGADO/.test(wa), wa);
  // #18 no se le pide reseña
  is('#18 sin seguimiento/reseña a la devuelta', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});o.fecha=new Date(Date.now()-5*86400000).toISOString();return getSeguimientos().filter(function(s){return s.o&&s.o.id==='RO-90';}).length;`), 0);
  // #11 un cobro que entra después se devuelve como DEVOLUCIÓN y suma al monto
  const r11 = await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});o.pagos.push({id:'P-tarde',ts:new Date().toISOString(),monto:20,metodo:'ATH'});
    conciliarSinCargo(o);return [sumaPagos(o),o.devuelta.monto,o.pagos.filter(function(p){return p.devolucion;}).map(function(p){return p.motivo;})];`);
  is('#11 cobro tardío también devuelto y sumado', r11, [0, 80, ['DEVOLUCIÓN: motora no prende, cliente insatisfecho', 'DEVOLUCIÓN: cobro que entró después de devolver']]);
  // #16 KPI y CSV salen del libro ($80 ahora)
  await ev(page, `renderKPIs();`);
  yes('#16 KPI: $80.00 del libro', /Dinero devuelto\s*\$80\.00/.test(await page.locator('#f-kpi').innerText()));
  yes('#16 CSV: total devoluciones 80.00', /DEVOLUCIONES[\s\S]*TOTAL,80\.00/.test(await ev(page, `return buildContableCSV('${ym}');`)));
  // #19 fórmula en el motivo sale neutralizada
  const csv19 = await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});var r=o.pagos.find(function(p){return p.devolucion;});var m=r.motivo;r.motivo='DEVOLUCIÓN: =HYPERLINK(1)';try{return buildContableCSV('${ym}');}finally{r.motivo=m;}`);
  yes('#19 CSV: fórmula neutralizada', /'=HYPERLINK\(1\)/.test(csv19));
  // #12 caja del día: línea de devuelto aparte
  const n4 = dialogos.length;
  await ev(page, `cerrarElDia();`);
  const cierre = dialogos.slice(n4).join(' ');
  yes('#12 cierre del día: línea DEVUELTO aparte ($80.00)', /DEVUELTO a clientes hoy: \$80\.00/.test(cierre), cierre.slice(0, 300));

  // ---- Segunda pasada de Codex ----
  const n5 = dialogos.length;
  is('2a#2 no se reabre una devuelta', await ev(page, `return reabrirOrden('RO-90');`), false);
  await ev(page, `openRODetail('RO-90');`); await page.waitForTimeout(300);
  is('2a#2 sin botón "Reabrir para corregir"', await page.locator('button:has-text("Reabrir para corregir")').count(), 0);
  await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});o.denegados=[{nombre:'Gomas',precio:100}];apruebaDen('RO-90',0);delete o.denegados;`);
  yes('2a#2 apruebaDen bloqueado', /abre una orden nueva/.test(dialogos.slice(n5).join(' ')));
  is('2a#2 sigue sellada y devuelta', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});return [facturaSellada(o),o.estado,(o.servicios||[]).length];`), [true, 'pagado', 1]);
  // #4 una cortesía con dinero no se "devuelve" por aquí
  await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-91';});delete o._cerrada;o.pagos=[{id:'P-c',ts:new Date().toISOString(),monto:5,metodo:'ATH'}];`);
  await ev(page, `devolverOrden('RO-91');`);
  is('2a#4 cortesía no se marca devuelta', await ev(page, `return !!DB.ordenes.find(function(x){return x.id==='RO-91';}).devuelta;`), false);
  // #8 CSV: un renglón por salida, con el motivo de cada una
  const csv8 = await ev(page, `return buildContableCSV('${ym}');`);
  yes('2a#8 CSV: dos salidas (60 y 20) con su motivo', /RO-90,Kerbin Prueba,60\.00,ATH,"motora no prende, cliente insatisfecho"/.test(csv8) && /RO-90,Kerbin Prueba,20\.00,ATH,cobro que entró después de devolver/.test(csv8), csv8.split('DEVOLUCIONES')[1]);
  // #1 el cobro tardío dejó la factura re-sellada e intacta
  is('2a#1 re-sellada e intacta tras el cobro tardío', await ev(page, `var o=DB.ordenes.find(function(x){return x.id==='RO-90';});return [facturaSellada(o),facturaIntacta(o)];`), [true, true]);

  yes('sin errores de página', errs.length === 0, errs);
  console.log('\n' + pass + ' pass, ' + fail + ' fail');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
