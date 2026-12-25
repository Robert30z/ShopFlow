// El diagnostico ya pagado se resta en la orden: numeros, pantallas, PDF y link del cliente.
const { chromium } = require('playwright');
let mal = 0; const is = (n, a, b) => { const k = JSON.stringify(a) === JSON.stringify(b); if (!k) mal++; console.log((k ? 'ok   ' : 'FALLA ') + n + (k ? '' : ' -> ' + JSON.stringify(a) + ' esperaba ' + JSON.stringify(b))); };
(async () => {
  const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e))); page.on('dialog', d => d.accept());
  await page.route(/supabase\.co/, r => r.abort());
  await page.goto((process.env.BASE || 'http://localhost:8931') + '/index.html'); await page.waitForTimeout(1500);
  const n = (o) => page.evaluate(x => { var m = dineroRO(x); return [m.sub, m.descAmt, m.diagAmt, m.ivu, m.total]; }, o);
  const S = (ep) => [{ n: 'Frenos', ep, qty: 1, parts: [], laborHours: 0 }];
  is('$300, diagnostico $80', await n({ servicios: S(300), diagPagado: 80 }), [300, 0, 71.75, 26.25, 254.5]);
  is('sin diagnostico no cambia nada', await n({ servicios: S(300) }), [300, 0, 0, 34.5, 334.5]);
  is('con descuento de $50 ademas', await n({ servicios: S(300), diagPagado: 80, descuento: 50, descTipo: '$' }), [300, 50, 71.75, 20.5, 198.75]);
  is('diagnostico mayor que el trabajo: total $0, nunca negativo', await n({ servicios: S(50), diagPagado: 80 }), [50, 0, 50, 0, 0]);
  is('sin IVU', await n({ servicios: S(300), diagPagado: 80, sinIVU: true }), [300, 0, 80, 0, 220]);
  is('precio final acordado manda', await n({ servicios: S(300), diagPagado: 80, totalManual: 250 }).then(x => [x[2], x[4]]), [0, 250]);
  is('garantia sigue en $0', await n({ servicios: S(300), diagPagado: 80, garantia: true }).then(x => [x[2], x[4]]), [0, 0]);
  is('basura en el campo no cobra de mas', await n({ servicios: S(300), diagPagado: -80 }).then(x => x[4]), 334.5);
  const malos = await page.evaluate(() => { var c = 0; for (var i = 1; i < 4000; i++) { var ep = i * 0.37, m = dineroRO({ servicios: [{ ep: ep, qty: 1 }], diagPagado: (i % 97) + 0.35 }); if (Math.abs(m.sub - m.diagAmt + m.ivu - m.total) > 0.0051 || m.total < 0 || m.ivu < 0 || m.diagAmt < 0) c++; } return c; });
  is('4,000 combinaciones cuadran al centavo', malos, 0);
  // pantallas
  const v = await page.evaluate(async () => {
    go('ro'); RO.cliente = 'Ejemplo Prueba'; RO.vehiculo.make = 'Ford'; RO.servicios = [{ n: 'Frenos', ep: 300, p: 300, qty: 1, parts: [], laborHours: 0, uid: 'x1', id: 'x' }]; RO.diagPagado = 80;
    calcEst(); var vista = roViewHTML(); saveOpenRO(); var o = DB.ordenes[DB.ordenes.length - 1]; o = DB.ordenes.find(x => x.cliente === 'Ejemplo Prueba');
    openRODetail(o.id); var det = document.body.innerText; var link = null, w = window.open; window.open = u => { link = u; }; o.tel = '7875550000'; shareStatus(o.id); window.open = w;
    var hash = decodeURIComponent(link).split('#s=')[1]; return { vista, det, total: o.total, snap: JSON.parse(_b64d(hash)), csv: buildContableCSV(o.fecha.slice(0, 7)) }; });
  is('orden guardada en $254.50', v.total, 254.5);
  is('vista en vivo ensena la linea', /Diagnóstico ya pagado \(\$80\.00 con IVU\).*71\.75/.test(v.vista), true);
  is('detalle ensena la linea', /Diagnóstico ya pagado \(\$80\.00 con IVU\)/.test(v.det), true);
  is('link del cliente cuadra', [v.snap.sub, v.snap.dg, v.snap.ivu, v.snap.tot], [300, 71.75, 26.25, 254.5]);
  is('pagina del cliente', await (async () => { const p2 = await b.newPage(); await p2.goto((process.env.BASE || 'http://localhost:8931') + '/index.html#s=' + await page.evaluate(s => _b64e(JSON.stringify(s)), v.snap)); await p2.waitForTimeout(1200); const t = await p2.evaluate(() => document.body.innerText); return /Diagnóstico ya pagado \(\$80\.00 con IVU\)/.test(t) && t.includes('254.50'); })(), true);
  is('asistente: el campo carga lo pagado', await page.evaluate(() => { go('ro'); RO.servicios = [{ n: 'F', ep: 300, qty: 1, parts: [], laborHours: 0 }]; return typeof RO.diagPagado; }) !== 'string', true);
  is('sobrante: trabajo de $50 consume $55.75; $300 consume $80; precio acordado lo consume; garantia no', await page.evaluate(() => { var f = (ep, x) => diagUsado(Object.assign({ servicios: [{ ep: ep, qty: 1 }], diagPagado: 80 }, x)); return [f(50), f(300), f(300, { totalManual: 200 }), f(300, { garantia: true })]; }), [55.75, 80, 80, 0]);
  is('segunda orden del estimado recibe solo lo que sobro', await page.evaluate(() => { estNuevo(); EST.cliente = 'Sobra'; EST.diag = '80'; EST.items = [{ uid: 'a', n: 'Chico', labor: '50', ok: true, parts: [] }]; estGuardarYa(); var id = EST.id; estConvertir(id); saveOpenRO(); estConvertir(id); return RO.diagPagado; }), 24.25);
  is('sin errores en la pagina', errs, []);
  await b.close(); console.log(mal ? mal + ' FALLAS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})();
