// Lo que comparten las pruebas de las cuentas: comparar, crear familias invitadas, entrar en un dispositivo y mirar lo que hay en la nube.
import { limpia, persona, commit, pon, get } from './base.mjs';
import { empieza, acaba, dispositivo } from './dispositivo.mjs';
export const duerme = ms => new Promise(o => setTimeout(o, ms));
// Los simuladores guardan los correos enviados aunque se borren las cuentas: en cada vuelta, direcciones nuevas
export const VEZ = Date.now().toString(36).slice(-6);
let mal = 0, bien = 0, nc = 0; const linea = [];
const enOrden = v => Array.isArray(v) ? v.map(enOrden) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, enOrden(v[k])])) : v;
export const igual = (T, t, a, b) => { const x = JSON.stringify(enOrden(a)), y = JSON.stringify(enOrden(b)); if (x === y) { bien++; return; } mal++; linea.push(`  ✗ ${T}: ${t}\n      hay ${x}\n      esperaba ${y}`); };
export const vale = (T, t, a) => igual(T, t, !!a, true);
// Persona con el correo confirmado e invitada. Devuelve su correo, su cuenta y su sesión
export async function invitada(nombre) { const n = `${nombre}${++nc}${VEZ}`.toLowerCase(), m = `${n}@example.com`, c = `cuenta${n}`.padEnd(14, '0'), p = await persona(m); await commit('owner', pon(`accesos/${m}`, { cuenta:c, alta:1 })); return { m, c, p }; }
export async function entra(D, m, clave = 'secreta123') { await D.es('Iniciar sesión'); await D.pon('m', m); await D.pon('p', clave); await D.toca('Entrar', 'button[type=submit]'); }
// Primera vez: acepta, y crea el primer usuario
export async function estrena(D, u, nombre) { await entra(D, u.m); await D.es('Antes de empezar'); await D.toca('Soy madre'); await D.es('¿Quién va a aprender?'); await D.p.fill('#pn', nombre); await D.toca('Siguiente'); await D.toca('Saltar'); await D.sube(); }
export const todoAqui = D => D.p.waitForFunction(() => /todo aquí|tot aquí/.test((document.querySelector('#app h1') || {}).innerText || ''), null, { timeout:9000 });
export async function otro(D, u, clave) { await entra(D, u.m, clave); await todoAqui(D); await D.toca('Empezar'); await D.quieto(); }
const campo = v => v == null ? v : 'integerValue' in v ? +v.integerValue : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, campo(x)])) : Object.values(v)[0];
// Un documento de la nube, tal como está
export const doc = async d => { const r = await get('owner', d); return r.s === 200 ? Object.fromEntries(Object.entries(r.d.fields || {}).map(([k, v]) => [k, campo(v)])) : null; };
export const nube = c => doc('cuentas/' + c);
export const enNube = async c => { const h = await nube(c); return h && Object.fromEntries(JSON.parse(h.perfiles).list.map(u => [u.name, h.pts[u.id]])); };
export const xp = async (D, n) => { const u = (await D.us())[n]; return u ? u.xp : null; };
// Hace las pruebas de tres en tres. Con un texto en la orden, solo las que lo llevan en el nombre
export async function corre(P) {
  const solo = process.argv[2] || '', L = Object.entries(P).filter(([t]) => t.includes(solo)); let i = 0; await limpia(); await empieza();
  await Promise.all([0, 1, 2].map(async () => { while (i < L.length) { const [t, f] = L[i++], t0 = Date.now(); try { await f(t); } catch (e) { mal++; linea.push(`  ✗ ${t}: ${e.message.split('\n')[0]}`); } console.log(`${t} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); } }));
  await acaba(); linea.forEach(x => console.log(x)); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
}
export { dispositivo };
