// DOS EQUIPOS QUE GUARDAN A LA VEZ NO SE BORRAN EL TRABAJO (24-dic-2026).
// Antes `syncPush` subía todo sin mirar si la nube había cambiado: el último en guardar ganaba y la orden
// del otro desaparecía de la nube. Aquí la nube es simulada (una fila con `rev`); NUNCA toca Supabase.
// Usage:  python -m http.server 8931   (raíz del repo) + node dos-equipos-a-la-vez.js
const { chromium } = require('playwright');
const BASE = process.env.SHOPFLOW_URL || 'http://localhost:8931/index.html';
let pass = 0, fail = 0;
const is = (n, got, exp) => { const b = JSON.stringify(got) === JSON.stringify(exp); b ? pass++ : fail++; console.log((b ? '[PASS] ' : '[FAIL] ') + n + ' — ' + JSON.stringify(got) + (b ? '' : ' esperado ' + JSON.stringify(exp))); };
const T0 = '2026-12-24T10:00:00.000Z', T1 = '2026-12-24T11:00:00.000Z', T2 = '2026-12-24T12:00:00.000Z';
const orden = (id, cliente, t) => ({ id, fecha: T0, cliente, vehiculo: {}, servicios: [], denegados: [], insp: {}, total: 100, estado: 'pendiente', _editedAt: t || T0 });
let nube, antesDeUpdate = null, falla = null;
const db = async (q) => {                                    // la "base de datos"
  if (q.op === 'update') {
    if (antesDeUpdate) { const f = antesDeUpdate; antesDeUpdate = null; f(); }
    if (falla === 'error') return { error: { message: 'simulado' } };
    if (falla === 'choca') nube.rev++;
    if (!nube || ('rev' in q.eq && q.eq.rev !== nube.rev)) return { data: [] };
    nube = { ...nube, ...JSON.parse(JSON.stringify(q.val)) }; return { data: [{ rev: nube.rev }] };
  }
  if (q.op === 'insert') { nube = JSON.parse(JSON.stringify(q.val)); return { data: null }; }
  return { data: nube ? { data: nube.data, rev: nube.rev } : null };
};
(async () => {
  const browser = await chromium.launch(), errs = [];
  const equipo = async (ordenes) => {
    const c = await browser.newContext(), p = await c.newPage();
    await c.route(/supabase\.co/, r => r.abort());           // por si algo intenta salir de verdad
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.exposeFunction('__db', db);
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(1000);
    await p.evaluate(({ ordenes }) => {
      const Q = () => { const q = { op: 'select', eq: {} }; const o = {
        select: () => o, eq: (k, v) => { q.eq[k] = v; return o; }, maybeSingle: () => o,
        update: v => { q.op = 'update'; q.val = v; return o; }, insert: v => { q.op = 'insert'; q.val = v; return o; },
        then: (a, b) => window.__db(JSON.parse(JSON.stringify(q))).then(a, b) }; return o; };
      window.sbReady = () => ({ from: Q, auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }) } });
      window.aprobPull = () => {}; window.tecPull = async () => {}; window.tecPublicar = () => {}; window.schedulePhotoUpload = () => {}; window.scheduleSyncPush = () => { window.__otra = (window.__otra || 0) + 1; };
      DB._demo = false; DB.papelera = []; DB.clientes = []; DB.ordenes = ordenes; DB.settings.shopPhone = '1'; DB.settings.shopName = 'Taller';
      saveDB({ force: true }); _syncOn = true;
    }, { ordenes });
    return p;
  };
  const ids = () => nube.data.ordenes.map(o => o.id).sort();
  const A = await equipo([orden('RO-1', 'Base')]);
  await A.evaluate(() => syncPull());
  is('la fila nueva se crea', [ids(), nube.rev], [['RO-1'], 1]);
  const B = await equipo([]); await B.evaluate(() => syncPull());

  // 1. los dos crean una orden sin haber visto la del otro
  await A.evaluate(o => { DB.ordenes.push(o); return syncPush(); }, orden('RO-A', 'De A'));
  await B.evaluate(o => { DB.ordenes.push(o); return syncPush(); }, orden('RO-B', 'De B'));
  is('la nube tiene las dos ordenes', ids(), ['RO-1', 'RO-A', 'RO-B']);
  is('B tambien ve la de A', await B.evaluate(() => DB.ordenes.map(o => o.id).sort()), ['RO-1', 'RO-A', 'RO-B']);

  // 2. pagos en la misma orden desde los dos
  await A.evaluate(() => syncPull());
  const paga = (id, m, t) => { const o = DB.ordenes.find(x => x.id === 'RO-1'); o.pagos = (o.pagos || []).concat({ id, ts: t, monto: m, metodo: 'ATH' }); o.abonado = m; o._editedAt = t; return syncPush(); };
  await A.evaluate(`(${paga})('PA',50,'${T1}')`); await B.evaluate(`(${paga})('PB',38,'${T2}')`);
  const r1 = nube.data.ordenes.find(o => o.id === 'RO-1');
  is('los dos cobros quedan', [r1.pagos.map(x => x.id).sort(), r1.abonado], [['PA', 'PB'], 88]);

  // 3. ajustes: cada uno cambia uno distinto
  await A.evaluate(() => syncPull()); await B.evaluate(() => syncPull());
  await A.evaluate(() => { DB.settings.shopPhone = '787-A'; return syncPush(); });
  await B.evaluate(() => { DB.settings.shopName = 'Nombre de B'; return syncPush(); });
  is('se quedan los dos ajustes', [nube.data.settings.shopPhone, nube.data.settings.shopName], ['787-A', 'Nombre de B']);

  // 4. alguien guarda JUSTO entre que se prepara y se sube
  await A.evaluate(() => syncPull());
  antesDeUpdate = () => { nube.rev++; nube.data.ordenes.push(orden('RO-C', 'Entre medio')); };
  await A.evaluate(o => { DB.ordenes.push(o); return syncPush(); }, orden('RO-D', 'De A'));
  is('sobrevive la que entro entre medio', ids().includes('RO-C') && ids().includes('RO-D'), true);

  // 5. sin choque: una sola subida, rev +1
  const rv = nube.rev; await A.evaluate(() => syncPush()); is('sin choque sube una vez', nube.rev, rv + 1);
  // 6. fallas: no se queda trancado
  falla = 'error'; await A.evaluate(() => syncPush());
  is('error: se suelta y lo dice', await A.evaluate(() => [_syncBusy, _lastSyncErr]), [false, 'simulado']);
  falla = 'choca'; const n0 = await A.evaluate(() => { window.__otra = 0; return syncPush().then(() => [_syncBusy, window.__otra]); });
  is('choque sin fin: para y se vuelve a programar', n0, [false, 1]);
  falla = null; await A.evaluate(() => syncPush()); is('despues sube normal', await A.evaluate(() => _lastSyncErr), '');
  // 7. (Codex) respuesta atrasada: llega algo mas nuevo mientras se sube -> el ajuste nuevo no se vuelve "mio"
  is('una respuesta atrasada no confunde los ajustes', await A.evaluate(async () => {
    await syncPull(); DB.settings.theme = 'claro'; const viejo = sbReady; let nubeR;
    window.sbReady = () => { const c = viejo(); return { auth: c.auth, from: () => { const q = c.from(); const t0 = q.then;
      q.then = (a, b) => t0(x => { if (x.data && x.data.length && !nubeR) { nubeR = _lastPushRev + 2; const d = cloudDataPayload(); d.settings.theme = 'oscuro'; _lastPushRev = nubeR - 1; _ajustesBase = JSON.stringify(ajustesNube()); aplicarRemoto(d, nubeR); } return a(x); }, b); return q; } }; };
    await syncPush(); window.sbReady = viejo; return [DB.settings.theme, Object.keys(ajustesCambiados())];
  }), ['oscuro', []]);
  await A.evaluate(() => syncPull());
  // 8. (Codex) data danada en la nube: revienta, pero no se tranca
  is('data danada no tranca la sincronizacion', await A.evaluate(() => { try { aplicarRemoto({ ordenes: {} }, 99); } catch (e) {} return _syncApplying; }), false);
  // 9. (Codex) un ajuste borrado aqui no resucita
  is('ajuste borrado no resucita', await A.evaluate(() => { DB.settings.prueba9 = 1; _ajustesBase = JSON.stringify(ajustesNube()); const d = cloudDataPayload(); delete DB.settings.prueba9; aplicarRemoto(d, _lastPushRev); return 'prueba9' in DB.settings; }), false);
  // 10. (Codex) otra pestana del mismo equipo guardo una orden; esta recibe algo de la nube
  is('la orden de la otra pestana no se borra del disco', await A.evaluate(o => {
    const d = JSON.parse(localStorage.getItem('sf_v1')); d.ordenes.push(o); d._rev = (d._rev || 0) + 1; localStorage.setItem('sf_v1', JSON.stringify(d));
    aplicarRemoto(cloudDataPayload(), _lastPushRev); const f = JSON.parse(localStorage.getItem('sf_v1'));
    return [f.ordenes.some(x => x.id === 'RO-P'), DB.ordenes.some(x => x.id === 'RO-P'), f._rev > d._rev, _revEscrita === f._rev]; }, orden('RO-P', 'Otra pestana')), [true, true, true, true]);
  // 11. (Codex) disco lleno al bajar: no se marca como escrito y el ajuste nuevo no vuelve atras al guardar
  is('disco lleno: el ajuste de la nube no se devuelve', await A.evaluate(() => {
    _ajustesBase = JSON.stringify(ajustesNube()); const d = cloudDataPayload(); d.settings.shopPhone = 'DE-LA-NUBE';
    const g = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sf_v1') throw new Error('lleno'); return g.call(this, k, v); };
    const r0 = _revEscrita; aplicarRemoto(d, _lastPushRev); const marcado = _revEscrita !== r0; Storage.prototype.setItem = g; saveDB();
    return [marcado, DB.settings.shopPhone, JSON.parse(localStorage.getItem('sf_v1')).settings.shopPhone]; }), [false, 'DE-LA-NUBE', 'DE-LA-NUBE']);
  // 12. (Codex) equipo sin ordenes y sin senal: se suelta
  is('vacio y sin senal no se tranca', await B.evaluate(async () => { const v = sbReady, o = DB.ordenes; DB.ordenes = [];
    window.sbReady = () => ({ auth: v().auth, from: () => { throw new Error('sin red'); } }); await syncPush(); window.sbReady = v; DB.ordenes = o; return [_syncBusy, _lastSyncErr]; }), [false, 'sin red']);
  // 13. (Codex) A restaura de la papelera; B, atrasado, sube otra cosa: la orden sigue viva. Y si se vuelve a borrar, se borra
  await A.evaluate(o => { DB.ordenes = DB.ordenes.filter(x => x.id !== 'RO-R'); DB.papelera.push(Object.assign(o, { _delAt: '2026-12-20T10:00:00.000Z' })); return syncPush(); }, orden('RO-R', 'Restaurada'));
  await A.evaluate(() => syncPull()); await B.evaluate(() => syncPull());
  const antesB = await B.evaluate(() => DB.papelera.some(x => x.id === 'RO-R'));
  await A.evaluate(() => { restaurarDePapelera('RO-R'); return syncPush(); });
  await B.evaluate(() => { DB.settings.shopName = 'B otra vez'; return syncPush(); });
  is('la restaurada no se vuelve a borrar', [antesB, ids().includes('RO-R'), nube.data.papelera.some(x => x.id === 'RO-R')], [true, true, false]);
  await A.evaluate(() => syncPull());
  await A.evaluate(() => { const i = DB.ordenes.findIndex(x => x.id === 'RO-R'), o = DB.ordenes.splice(i, 1)[0]; o._delAt = new Date(Date.now() + 1000).toISOString(); DB.papelera.push(o); return syncPush(); });
  await B.evaluate(() => { DB.settings.shopName = 'B tres'; return syncPush(); });
  is('si se borra de nuevo, se queda borrada', [ids().includes('RO-R'), nube.data.papelera.some(x => x.id === 'RO-R')], [false, true]);
  // 14. (Codex) la copia de la papelera trae un cobro que la activa no tiene: al soltarla no se pierde
  const caso14 = (editada) => A.evaluate(ed => { const base = { id: 'RO-Z', fecha: '2026-12-24T10:00:00.000Z', cliente: 'Vieja', vehiculo: {}, servicios: [], denegados: [], insp: {}, total: 100, estado: 'pendiente' };
    const o = DB.ordenes, p = DB.papelera;
    DB.ordenes = [Object.assign({}, base, { _editedAt: '2026-12-24T10:10:00.000Z', _restAt: '2026-12-24T10:10:00.000Z', pagos: [{ id: 'P1', ts: '1', monto: 20 }], abonado: 20 })];
    DB.papelera = [Object.assign({}, base, { cliente: 'De B', _editedAt: ed, _delAt: '2026-12-24T10:06:00.000Z', pagos: [{ id: 'P2', ts: '2', monto: 30 }], abonado: 30 })];
    reconciliarPapelera(); const r = DB.ordenes[0], n = DB.papelera.length; DB.ordenes = o; DB.papelera = p;
    return [n, r.pagos.map(x => x.id), r.abonado, r.cliente, '_delAt' in r, !!r._restAt]; }, editada);
  is('el cobro de la copia borrada se une', await caso14('2026-12-24T10:05:00.000Z'), [0, ['P1', 'P2'], 50, 'Vieja', false, true]);
  is('si la copia es mas nueva, gana su edicion', await caso14('2026-12-24T10:20:00.000Z'), [0, ['P1', 'P2'], 50, 'De B', false, true]);
  // 15. (Codex) restaurar cuenta como edicion, aunque la huella ya este al dia: la copia borrada no le gana
  is('restaurar cuenta como edicion', await A.evaluate(o => { DB.papelera.push(Object.assign(o, { _editedAt: '2026-12-20T09:00:00.000Z', _delAt: '2026-12-20T10:00:00.000Z' }));
    const g = window.marcarEditadas; window.marcarEditadas = () => 0; restaurarDePapelera('RO-E'); window.marcarEditadas = g;
    const r = DB.ordenes.find(x => x.id === 'RO-E'); return !!r && r._editedAt === r._restAt && r._restAt > '2026-12-20T10'; }, orden('RO-E', 'Editada')), true);
  is('sin errores de JavaScript', errs, []);
  await browser.close(); console.log(`\n${pass} PASS / ${fail} FAIL`); process.exit(fail ? 1 : 0);
})();
