// Prueba al azar: tres dispositivos de la misma cuenta juegan, se quedan sin internet, pierden respuestas y se cierran a medias.
// Al final tiene que estar en todas partes la suma exacta de lo jugado: ni un punto perdido, ni uno repetido.
//   NO_PROXY=127.0.0.1 node tests/cuentas/azar.mjs [semilla] [pasos]
import { persona, commit, pon, get } from './base.mjs';
import { empieza, acaba, dispositivo } from './dispositivo.mjs';
const sem = +process.argv[2] || 1, N = +process.argv[3] || 60, duerme = ms => new Promise(o => setTimeout(o, ms));
let z = sem * 7919; const az = n => { z = (z * 1103515245 + 12345) & 0x7fffffff; return Math.floor(z / 0x7fffffff * n) % n; };
const m = `azar${sem}x${Date.now().toString(36)}@example.com`, c = `cuentaazar${sem}x${Date.now().toString(36)}`; await persona(m); await commit('owner', pon('accesos/' + m, { cuenta:c, alta:1 })); await empieza();
const entra = async D => { await D.es('Iniciar sesión'); await D.pon('m', m); await D.pon('p', 'secreta123'); await D.toca('Entrar', 'button[type=submit]'); };
const D = [await dispositivo(), await dispositivo(), await dispositivo()], suma = {}, mon = {}, cosas = []; let mal = 0;
await entra(D[0]); await D[0].es('Antes de empezar'); await D[0].toca('Soy madre'); await D[0].es('¿Quién va a aprender?'); await D[0].p.fill('#pn', 'Nora'); await D[0].toca('Siguiente'); await D[0].toca('Saltar');
await D[0].p.evaluate(() => { const A = window.__app; A.PROF.list.push({ id:'upau1234567', name:'Pau', kind:'nino', color:'#ff6a3d', courses:['mates'] }); localStorage.setItem('bp-perfiles', JSON.stringify(A.PROF)); A.setInst(A.P.inst); }); await D[0].sube(); suma.Nora = 0; suma.Pau = 0;
for (const x of D.slice(1)) { await entra(x); await x.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await x.toca('Empezar'); await x.quieto(); }
const h = { juega:0, corta:0, vuelve:0, pierde:0, cierra:0, cambia:0, sube:0 };
for (let k = 0; k < N; k++) {
  const i = az(3), x = D[i], q = az(100); x.fallo = x.fallo || null;
  try {
    if (q < 45) { const n = 1 + az(40), u = await x.p.evaluate(() => { const A = window.__app; return A.PROF.list.find(u => u.id === A.PROF.cur).name; }); await x.juega(n, 'b' + az(9)); suma[u] += n; h.juega++; cosas.push(`${i} ${u} +${n}`); }
    else if (q < 55) { x.red = false; h.corta++; cosas.push(`${i} sin red`); }
    else if (q < 68) { x.red = true; h.vuelve++; cosas.push(`${i} con red`); await x.p.evaluate(() => dispatchEvent(new Event('online'))); }
    else if (q < 78) { let n = 1 + az(2); x.pierde = que => que === 'commit' && n-- > 0; h.pierde++; cosas.push(`${i} perderá respuestas`); }
    else if (q < 88) { h.cierra++; cosas.push(`${i} cierra`); if (az(2)) { await x.p.evaluate(() => dispatchEvent(new Event('online'))); await duerme(480 + az(160)); } await x.abre(); if (/quién va|Quién va/.test(await x.h1())) { /* sigue */ } }
    else if (q < 94) { h.cambia++; const u = await x.p.evaluate(() => { const A = window.__app, l = A.PROF.list, o = l.find(u => u.id !== A.PROF.cur); if (o) { A.setInst(A.P.inst); window.__perfil(o.id); } return o && o.name; }); cosas.push(`${i} pasa a ${u}`); const g = x.p.locator('#agI'); if (await g.count()) { const t = await x.p.locator('.celmsg').first().innerText(), r = /(\d+) × (\d+)/.exec(t); await g.fill(String(r[1] * r[2])); await x.p.click('#agO'); } }
    else { h.sube++; cosas.push(`${i} sincroniza`); await x.p.evaluate(() => dispatchEvent(new Event('online'))); }
    await duerme(az(700));
  } catch (e) { mal++; console.log('paso', k, cosas.slice(-3), e.message.split('\n')[0]); }
}
for (const x of D) { x.red = true; x.pierde = null; } for (let v = 0; v < 3; v++) for (const x of D) await x.sube();
const r = await get('owner', 'cuentas/' + c), f = r.d.fields, l = JSON.parse(f.perfiles.stringValue).list, nube = Object.fromEntries(l.map(u => [u.name, +f.pts.mapValue.fields[u.id].integerValue]));
const V = [['nube', nube]]; for (let i = 0; i < 3; i++) { const us = await D[i].us(); V.push([`dispositivo ${i}`, Object.fromEntries(Object.entries(us).map(([n, u]) => [n, u.xp || 0]))]); const dias = Object.fromEntries(Object.entries(us).map(([n, u]) => [n, Object.values(u.days || {}).reduce((a, d) => a + d.xp, 0)])); V.push([`días en ${i}`, dias]); }
for (const [t, v] of V) if (v.Nora !== suma.Nora || v.Pau !== suma.Pau) { mal++; console.log(`✗ ${t}: ${JSON.stringify(v)}, esperaba ${JSON.stringify(suma)}`); }
const er = D.flatMap(x => x.er); if (er.length) { mal++; console.log('✗ errores', er.slice(0, 5)); }
await acaba(); console.log(`semilla ${sem}: ${N} pasos ${JSON.stringify(h)}, suma ${JSON.stringify(suma)} → ${mal ? 'MAL' : 'bien'}`); if (mal) console.log(cosas.join(' · ')); process.exit(mal ? 1 : 0);
