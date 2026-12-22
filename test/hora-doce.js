// La hora de la cita sale "5:00 PM" en pantalla y en los mensajes, nunca "17:00", y al cliente no
// se le mandan coordenadas. (22-dic: casi le sale "a las 17:00" a una clienta real.)
// Usage:  python -m http.server 8931  (raiz del repo) + node test/hora-doce.js
const { chromium } = require('playwright');
const BASE = process.env.SHOPFLOW_URL || 'http://localhost:8931/index.html';
(async () => {
  let fail = 0, pass = 0;
  const yes = (n, c, d) => { c ? pass++ : fail++; console.log((c ? '[PASS] ' : '[FAIL] ') + n + (c ? '' : ' — ' + JSON.stringify(d))); };
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(BASE); await pg.waitForTimeout(1500);
  const h = await pg.evaluate(() => ['00:15', '09:00', '11:59', '12:00', '13:05', '17:00', '23:30', '', undefined, 'tarde', '<img src=x>'].map(hora12));
  yes('conversion de horas', JSON.stringify(h) === JSON.stringify(['12:15 AM', '9:00 AM', '11:59 AM', '12:00 PM', '1:05 PM', '5:00 PM', '11:30 PM', '', '', 'tarde', 'img src=x']), h);
  const a = await pg.evaluate(() => ['01:00', '13:00', '17:00', '11:00'].map(aLas));
  yes('a la / a las', JSON.stringify(a) === JSON.stringify(['a la 1:00 AM', 'a la 1:00 PM', 'a las 5:00 PM', 'a las 11:00 AM']), a);
  const l = await pg.evaluate(() => ['18.424912,-66.242618 Campanilla, Toa Baja', '18.42, -66.24', 'Urb. Levittown 12, Toa Baja', '100.5 Calle Sol', '', 'Campanilla (18.42,-66.24)', '18.42° N, 66.24° W Campanilla', 'Km 5.2, Calle 3'].map(lugarCliente));
  yes('lugar sin coordenadas', JSON.stringify(l) === JSON.stringify(['Campanilla, Toa Baja', 'la ubicación que nos envió', 'Urb. Levittown 12, Toa Baja', '100.5 Calle Sol', '', 'Campanilla', 'Campanilla', 'Km 5.2, Calle 3']), l);
  const r = await pg.evaluate(() => {
    const o = window.waSend, m = []; window.waSend = (t, x) => m.push(x);
    const c = (id, hora) => ({ id, cliente: 'Ana Prueba', tel: '787-555-0100', fecha: localDateStr(), hora, vehiculo: '2008 Ford F-150', servicio: 'Diagnóstico', direccion: '18.42,-66.24 Campanilla', estado: 'agendada' });
    DB.citas = [c('C1', '17:00'), c('C2', '13:00'), c('C3', ''), c('C4', '08:30')];
    waCita('C1'); waCitaRem('C1'); waCita('C2'); waCita('C3'); waCitaRem('C3'); window.waSend = o;
    go('home'); const home = document.getElementById('home-citas').innerText;
    go('citas'); const t = document.getElementById('citas-body');
    editCita('C1'); const input = document.getElementById('ct-h').value; cancelEditCita();
    return { m, home, citas: t.innerText, orden: t.innerText.indexOf('8:30 AM') < t.innerText.indexOf('5:00 PM'), input, guardada: DB.citas[0].hora };
  });
  yes('confirmacion y recordatorio dicen 5:00 PM', r.m[0].includes('a las 5:00 PM*') && r.m[1].includes('a las 5:00 PM'), r.m.slice(0, 2));
  yes('a la 1:00 PM', r.m[2].includes('a la 1:00 PM'), r.m[2]);
  yes('sin hora no queda "a las" colgando', !/a las/.test(r.m[3] + r.m[4]), r.m.slice(3));
  yes('ningun mensaje lleva hora militar ni coordenadas', !/17:00|13:00|66\.24/.test(r.m.join('')), r.m);
  yes('inicio y agenda en 12 h', r.home.includes('5:00 PM') && r.citas.includes('5:00 PM') && !/17:00/.test(r.home + r.citas), r);
  yes('la agenda sigue en orden de hora', r.orden);
  yes('se guarda y se edita en 24 h', r.input === '17:00' && r.guardada === '17:00', r);
  yes('cero errores de JS', !errs.length, errs);
  if (process.argv[2]) { await pg.evaluate(() => go('home')); await pg.waitForTimeout(500); await pg.locator('#home-citas').scrollIntoViewIfNeeded(); await pg.screenshot({ path: process.argv[2] }); }
  console.log('\n' + pass + ' pass, ' + fail + ' fail'); await b.close(); process.exit(fail ? 1 : 0);
})();
