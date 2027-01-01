// (1-ene) El recibo nuevo: pasos, medidas, fotos, como queda el carro, visita y proxima revision (o.rec).
// Usage: python -m http.server 8931 (raiz del repo) + node recibo-extra.js [carpeta-salida]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BASE = process.env.SHOPFLOW_URL || 'http://localhost:8931/index.html', OUT = process.argv[2];
let pass = 0, fail = 0; const yes = (m, c, d) => { c ? pass++ : fail++; console.log((c ? '  ok  ' : '  NO  ') + m, c || d === undefined ? '' : JSON.stringify(d)); };
(async () => {
  const b = await chromium.launch(), page = await (await b.newContext()).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    DB.settings.shopName = 'Pit Stop'; DB.settings.shopPhone = '7875551234';
    const foto = (w, h, c, t) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '60px Arial'; g.fillText(t, 40, h / 2); return k.toDataURL('image/jpeg', .8); };
    _photoCache['t1'] = foto(900, 1200, '#735', 'vertical'); _photoCache['t2'] = foto(1200, 700, '#357', 'horizontal');
    const base = { id: 'RO-97', fecha: new Date().toISOString(), cliente: 'Cliente Ejemplo', tel: '787-555-0000', vehiculo: { year: '2018', make: 'Ejemplo', model: 'Sedán', odoIn: '64200' }, queja: 'Chilla al frenar.',
      servicios: [{ n: 'Frenos delanteros', ep: 1120, qty: 1, laborHours: 0, parts: [{ name: 'Pads de cerámica', qty: 1, sellPrice: 60 }] }], fotos: [{ id: 't1' }, { id: 't2' }], descuento: 0, descTipo: '%', pago: 'ATH Móvil', estado: 'pagado', techNotes: '', sigData: {}, sigTimes: {} };
    const rec = { visita: true, pasos: { 0: ['Se quitaron las gomas y se midieron pads y discos.', 'Se limpió y engrasó el caliper.', 'Gomas apretadas con llave de torque.', 'Prueba de carretera.'] }, medidas: [{ n: 'Pads delanteros', a: '3 mm', d: '11 mm' }, { n: 'Pads traseros', a: '6 mm', d: 'No se cambiaron' }],
      imgs: [{ id: 't1', t: 'ANTES' }, { id: 't2', t: 'DESPUÉS' }], ahora: ['Nada urgente'], pronto: ['Frenos traseros: 6 mm. Medirlos otra vez en 5,000 millas'], bien: ['Discos delanteros, mangas y líquido de freno'], prox: '69,200 millas o 6 meses, lo que llegue primero', porque: 'Por los frenos traseros.' };
    const T = []; const N = window.nuevoPDF; window.nuevoPDF = function () { const d = N(), t = d.text, i = d.addImage; d.text = function (a) { T.push([].concat(a).join(' ')); return t.apply(d, arguments); }; d.__y = []; d.text = function (a, x, y) { T.push([].concat(a).join(' ')); if (y > 282 && y !== 291.5) T.push('[[FUERA]]' + y); return t.apply(d, arguments); }; d.addImage = function () { T.push('[[FOTO]]'); return i.apply(d, arguments); }; return d; };
    const hacer = async o => { T.length = 0; RO = JSON.parse(JSON.stringify(o)); _pdfBlob = null; let e = null; try { exportPDF(); } catch (x) { e = String(x); } const u = _pdfBlob ? new Uint8Array(await _pdfBlob.arrayBuffer()) : []; let s = ''; u.forEach(c => s += String.fromCharCode(c)); return { e, t: T.slice(), d: btoa(s) }; };
    const o = { ...base, rec }, a = { nuevo: await hacer(o), viejo: await hacer(base) };
    a.malo = await hacer({ ...base, rec: { pasos: 'x', medidas: [null, { n: {} }, 5], imgs: [{ id: 'nada' }, null, 7], ahora: 'x', bien: [null, {}, 3], prox: {} } });
    a.nulo = await hacer({ ...base, rec: null });
    a.largo = await hacer({ ...o, rec: { ...rec, pasos: { 0: Array(30).fill('Un paso largo que ocupa bastante espacio para probar que el trabajo pasa de una pagina a la otra sin perderse.') }, pronto: Array(25).fill('Algo que hay que mirar pronto en este carro de ejemplo') } });
    a.pasos75 = await hacer({ ...o, rec: { ...rec, pasos: { 0: Array.from({ length: 75 }, (_, i) => 'paso ' + i) }, pronto: [Array(75).fill('palabra larga de prueba para llenar la linea completa del recibo de ejemplo').join(' ')], medidas: Array(40).fill({ n: 'Medida de prueba', a: '1', d: '2' }) } });
    a.fecha = await hacer({ ...o, nextDate: '2027-06-15T12:00:00' }); a.nan = await hacer({ ...base, servicios: [{ n: 'x', ep: 0, qty: 1, parts: [{ name: 'p', qty: 1 }] }] });
    a.barrido = 0; for (let q = 1; q <= 60; q += 1) { const z = await hacer({ ...o, queja: Array(q).fill('linea').join('\n') }); const i = z.t.findIndex(x => x.startsWith('[[FUERA]]')); if (i >= 0 || z.e) a.barrido++; }
    const h0 = histHuella(o); a.huella = h0 !== histHuella({ ...o, rec: { ...rec, imgs: [{ id: 't2', t: 'otra' }] } });
    // recien abierta la app: la foto no esta en memoria, hay que esperarla; y si no aparece, se avisa y el historial no la guarda a medias
    DB.ordenes = [JSON.parse(JSON.stringify(o))]; await photoPut('t1', _photoCache['t1'], new Date().toISOString()); delete _photoCache['t1'];
    T.length = 0; await reExportPDF('RO-97'); a.espero = T.filter(x => x === '[[FOTO]]').length;
    const A = window.alert; let av = ''; window.alert = x => av += x; DB.ordenes[0].rec.imgs.push({ id: 'perdida', t: 'x' }); await reExportPDF('RO-97'); a.aviso = av; a.hist = await histPDF(DB.ordenes[0]); DB.ordenes[0].rec.imgs.pop(); a.hist2 = (await histPDF(DB.ordenes[0])).length; window.alert = A;
    DB.estimados = [{ id: 'e1', num: 1, fecha: new Date().toISOString(), cliente: 'Cliente Ejemplo', vehiculo: { year: '2018', make: 'Ejemplo', model: 'X', odo: '64200' }, hallazgo: 'Algo.', items: [{ n: 'Frenos', labor: 1200, parts: [{ n: 'Pads', qty: 1, precio: 80 }] }], diag: 0, rec: { pronto: ['Gomas'] } }]; window.sharePDFDoc = () => {};
    T.length = 0; estPDF('e1'); a.est = T.join('\n');
    a.nombre = await hacer({ ...o, servicios: [{ n: Array(80).fill('Frenos').join('\n'), ep: 1, qty: 1, parts: [] }] });
    DB.estimados[0].items[0].nota = Array(100).fill('Revisar').join('\n'); T.length = 0; estPDF('e1'); a.estL = T.slice();
    a.cinco = reciboExtra({ ...o, rec: { imgs: Array(5).fill({ id: 't2', t: 'x' }) } }).sobran;
    { const H = window.hydratePhotos, v = DB.ordenes[0]; window.hydratePhotos = async () => { DB.ordenes[0] = { ...v, cliente: 'Otro' }; }; a.carrera = await histPDF(v); window.hydratePhotos = H; }
    a.dinero = dineroRO(o).total === dineroRO(base).total; a.fp = typeof fpFactura === 'function' ? fpFactura(o) === fpFactura(base) : null;
    return a;
  });
  const tx = k => r[k].t.join('\n');
  for (const k of ['nuevo', 'viejo', 'malo', 'nulo', 'largo']) yes('Se genera: ' + k, !r[k].e && r[k].d, r[k].e);
  for (const x of ['1. Se quitaron', 'Visita a domicilio', 'LO QUE MEDIMOS', '11 mm', 'FOTOS DEL TRABAJO', 'AHORA', 'PRONTO', 'BIEN', 'Nada urgente', 'PRÓXIMA REVISIÓN: 69,200', '64,200 mi', '$1,180.00', 'TÉRMINOS Y CONDICIONES', 'AUTORIZACIÓN DEL CLIENTE']) yes('Nuevo trae ' + x, tx('nuevo').includes(x));
  yes('Dos fotos', r.nuevo.t.filter(x => x === '[[FOTO]]').length === 2);
  yes('Sin rayitas en los datos vacios', !/TABLILLA|VIN|-> —/.test(tx('nuevo')));
  yes('Sin o.rec no sale nada nuevo', !/MEDIMOS|FOTOS DEL|QUEDA TU|Visita|REVISIÓN:/.test(tx('viejo')));
  yes('Datos malos no meten [object] ni undefined', !/object|undefined|NaN/.test(tx('malo')));
  yes('El largo trae los 30 pasos y los 25 pronto', r.largo.t.filter(x => x.startsWith('Algo que hay')).length === 25 && /\n30\. Un paso/.test(tx('largo')));
  for (const k of ['nuevo', 'largo', 'pasos75', 'fecha']) yes('Nada se sale de la hoja: ' + k, !r[k].e && !/FUERA/.test(tx(k)), r[k].e || r[k].t.filter(x => /FUERA/.test(x)).slice(0, 3));
  yes('Salen los 75 pasos', /\n75\. paso 74/.test(tx('pasos75'))); yes('60 largos de queja distintos, ninguno se sale', r.barrido === 0, r.barrido);
  yes('Fecha y recomendacion salen juntas', /PRÓXIMA REVISIÓN/.test(tx('fecha')) && /PRÓXIMO MANTENIMIENTO: 15 de junio/.test(tx('fecha')));
  yes('Un precio malo se ve (NaN), no se disfraza de $0', /\$NaN/.test(tx('nan'))); yes('La huella cambia con las fotos escogidas', r.huella);
  yes('Espera la foto que no esta en memoria', r.espero === 2, r.espero); yes('Avisa la foto perdida', /1 foto/.test(r.aviso), r.aviso); yes('El historial no guarda a medias', r.hist === '' && r.hist2 > 1000, r.hist2);
  yes('Estimado: coma, millaje y estado', /\$1,280\.00/.test(r.est) && /64,200/.test(r.est) && /PRONTO/.test(r.est) && !/Nada urgente/.test(r.est) && !/VIN/.test(r.est), r.est);
  yes('Nombre de 80 lineas completo y dentro', !/FUERA/.test(tx('nombre')) && r.nombre.t.filter(x => x === 'Frenos').length === 80);
  yes('Nota de 100 lineas del estimado completa y dentro', !/FUERA/.test(r.estL.join()) && r.estL.filter(x => x === 'Revisar').length === 100);
  yes('La quinta foto se avisa', r.cinco === 1); yes('Si la orden cambia mientras baja fotos, no se guarda', r.carrera === '');
  yes('No cambia el dinero', r.dinero); yes('No cambia la huella de lo aprobado', r.fp === true, r.fp); yes('Sin errores de JavaScript', !errs.length, errs);
  if (OUT) for (const k of ['nuevo', 'largo', 'viejo', 'pasos75']) fs.writeFileSync(path.join(OUT, 'rx-' + k + '.pdf'), Buffer.from(r[k].d, 'base64'));
  console.log('\nRECIBO-EXTRA: ' + pass + ' pass / ' + fail + ' fail'); await b.close(); process.exit(fail ? 1 : 0);
})();
