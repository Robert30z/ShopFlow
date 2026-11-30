// (30-nov) El recibo usa el formato del estimado. Genera un recibo y un estimado de EJEMPLO
// (datos simulados) y los guarda como PDF para mirarlos lado a lado.
// Usage:  python -m http.server 8931 (raiz del repo) + node recibo-formato.js <carpeta-salida>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.SHOPFLOW_URL || 'http://localhost:8931/index.html';
const OUT = process.argv[2] || __dirname;
const ev = (pg, code) => pg.evaluate('(async()=>{' + code + '})()');
let pass = 0, fail = 0;
const yes = (m, c, d) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  NO  ' + m, d === undefined ? '' : JSON.stringify(d)); } };
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await ev(page, `
    DB.settings.shopName='Pit Stop Mobile Mechanic';DB.settings.shopPhone='7875551234';
    var cap=[];window.sharePDFDoc=function(doc){cap.push(doc);};
    RO={id:'RO-99',fecha:new Date().toISOString(),cliente:'Cliente Ejemplo',tel:'787-555-0000',email:'',
      vehiculo:{year:'2013',make:'Ford',model:'F-150',tag:'abc123',odoIn:'154200',odoOut:'154210',vin:'1FTFW1ET5DFA00000'},
      queja:'Quiere luces LED en los focos delanteros.',
      servicios:[{n:'Instalación de luces LED (2 focos)',ep:40,qty:1,laborHours:0,parts:[{name:'Bombillas LED H11 (par)',qty:1,sellPrice:30,partNum:'H11-LED',garMeses:12}]},
                 {n:'Revisión de rabiza de luces',ep:0,qty:1,laborHours:0.3,parts:[]}],
      descuento:0,descTipo:'%',pago:'ATH Móvil',estado:'pagado',nextDate:'',techNotes:'Rabiza de fábrica en buen estado.',
      sig1:false,sig2:false,sigData:{},sigTimes:{},terms:null,aprob:null,total:0};
    // caso dificil: servicio con precio + horas, cortesia con motivo largo, garantia, queja larga
    var dif=JSON.parse(JSON.stringify(RO));dif.id='RO-98';
    dif.servicios=[{n:'Diagnóstico eléctrico',ep:60,qty:1,laborHours:1.5,parts:[]}];
    dif.queja=Array(12).fill('El carro no prende algunas mañanas y la luz de batería se queda encendida.').join(' ');
    dif.cortesia=true;dif.cortesiaMotivo='Cliente que repite, se le regala el diagnóstico porque el problema era un cable suelto que se arregló en el momento sin piezas';
    dif.garantia=true;dif.garantiaMotivo='Regreso por el mismo ruido del trabajo anterior';dif.garantiaRO='RO-12';dif.estado='pendiente';dif.abonado=20;
    var _ro=RO;RO=dif;var errD=null;try{exportPDF();}catch(e){errD=String(e);}
    var bd=_pdfBlob?await new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(fr.result.split(',')[1]);};fr.readAsDataURL(_pdfBlob);}):null;
    RO=_ro;
    var errA=null;try{exportPDF();}catch(e){errA=String(e);}
    var b=_pdfBlob?await new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(fr.result.split(',')[1]);};fr.readAsDataURL(_pdfBlob);}):null;
    // estimado de ejemplo con el mismo trabajo
    var e={id:'est-x',num:9,fecha:new Date().toISOString(),cliente:'Cliente Ejemplo',vehiculo:{year:'2013',make:'Ford',model:'F-150',vin:'1FTFW1ET5DFA00000',odo:'154200'},
      hallazgo:'Quiere luces LED en los focos delanteros.',items:[{n:'Instalación de luces LED (2 focos)',labor:40,piezas:30}],diag:0,notas:''};
    DB.estimados=(DB.estimados||[]).concat([e]);var errB=null;
    try{estPDF('est-x');}catch(x){errB=String(x);}
    var eb=cap.length?btoa(cap[0].output()):null;
    return {errA:errA,errB:errB,errD:errD,dificil:bd,recibo:b,est:eb};`);
  yes('El recibo se genera sin romperse', !r.errA && r.recibo, r.errA);
  if (r.recibo) fs.writeFileSync(path.join(OUT, 'recibo-ejemplo.pdf'), Buffer.from(r.recibo, 'base64'));
  if (r.est) fs.writeFileSync(path.join(OUT, 'estimado-ejemplo.pdf'), Buffer.from(r.est, 'base64'));
  yes('El recibo dificil (horas, cortesia larga, garantia, queja larga) se genera', !r.errD && r.dificil, r.errD);
  if (r.dificil) fs.writeFileSync(path.join(OUT, 'recibo-dificil.pdf'), Buffer.from(r.dificil, 'base64'));
  yes('El estimado de comparacion se genera', !r.errB && r.est, r.errB);
  yes('Sin errores de JavaScript', errs.length === 0, errs);
  console.log('\nRECIBO-FORMATO: ' + pass + ' pass / ' + fail + ' fail');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
