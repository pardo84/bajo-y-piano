// Pruebas del motor de las cuentas: la app de verdad en varios dispositivos a la vez, con los simuladores de Firebase.
//   NO_PROXY=127.0.0.1 node tests/cuentas/motor.mjs [texto]     con texto, solo las pruebas que lo llevan en el nombre
import { limpia, persona, commit, pon, quita, get, j, AUTH, PR } from './base.mjs';
import { empieza, acaba, dispositivo } from './dispositivo.mjs';
const duerme = ms => new Promise(o => setTimeout(o, ms)), solo = process.argv[2] || '';
let mal = 0, bien = 0; const linea = [];
const enOrden = v => Array.isArray(v) ? v.map(enOrden) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, enOrden(v[k])])) : v;
const igual = (T, t, a, b) => { const x = JSON.stringify(enOrden(a)), y = JSON.stringify(enOrden(b)); if (x === y) { bien++; return; } mal++; linea.push(`  ✗ ${T}: ${t}\n      hay ${x}\n      esperaba ${y}`); };
const vale = (T, t, a) => igual(T, t, !!a, true);
let nc = 0;
// Persona con el correo confirmado e invitada. Devuelve su correo y su cuenta
async function invitada(nombre) { const n = `${nombre}${++nc}`.toLowerCase(), m = `${n}@example.com`, c = `cuenta${n}`.padEnd(14, '0'); await persona(m); await commit('owner', pon(`accesos/${m}`, { cuenta:c, alta:1 })); return { m, c }; }
async function entra(D, m, clave = 'secreta123') { await D.es('Iniciar sesión'); await D.pon('m', m); await D.pon('p', clave); await D.toca('Entrar', 'button[type=submit]'); }
// Primera vez: acepta, y crea el primer usuario
async function estrena(D, u, nombre) { await entra(D, u.m); await D.es('Antes de empezar'); await D.toca('Soy madre'); await D.es('¿Quién va a aprender?'); await D.p.fill('#pn', nombre); await D.toca('Siguiente'); await D.toca('Saltar'); await D.sube(); }
async function otro(D, u, clave) { await entra(D, u.m, clave); await D.p.waitForFunction(() => /todo aquí/.test((document.querySelector('#app h1') || {}).innerText || ''), null, { timeout:9000 }); await D.toca('Empezar'); await D.quieto(); }
const campo = v => v == null ? v : 'integerValue' in v ? +v.integerValue : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, campo(x)])) : Object.values(v)[0];
const nube = async c => { const r = await get('owner', 'cuentas/' + c); return r.s === 200 ? Object.fromEntries(Object.entries(r.d.fields).map(([k, v]) => [k, campo(v)])) : null; };
const enNube = async c => { const h = await nube(c); return h && Object.fromEntries(JSON.parse(h.perfiles).list.map(u => [u.name, h.pts[u.id]])); };
const xp = async (D, n) => { const u = (await D.us())[n]; return u ? u.xp : null; };

const P = {
  async 'cuenta nueva y segundo dispositivo'(T) {
    const u = await invitada('nora'), A = await dispositivo({ movil:{ nombre:'OPPO A80' } }); await estrena(A, u, 'Nora');
    const h = await nube(u.c), l = JSON.parse(h.perfiles).list; igual(T, 'un perfil en la nube', l.map(x => x.name), ['Nora']); vale(T, 'con número propio', /^u[a-z0-9]{8,}$/.test(l[0].id)); igual(T, 'un dispositivo', Object.values(h.disp).map(x => x.n), ['OPPO A80']);
    const lic = await get('owner', 'licencias/' + u.c); vale(T, 'la prueba empieza con la hora de la nube', Math.abs(Date.parse(lic.d.fields.ini.timestampValue) - Date.now()) < 6e4); igual(T, 'sin días regalados', lic.d.fields.hasta, undefined);
    await A.juega(30, 'b1'); await A.p.evaluate(() => { const A = window.__app; A.P.goal = 60; A.P.tl = { wd:30, we:60, from:0, to:0, cut:0 }; A.setInst(A.P.inst); }); await A.sube();
    const B = await dispositivo({ movil:{ nombre:'Tableta' } }); await otro(B, u); const b = (await B.us()).Nora;
    igual(T, 'puntos', b.xp, 30); igual(T, 'lección hecha', b.done.b1, 3); igual(T, 'meta', b.goal, 60); igual(T, 'control de tiempo', b.tl.wd, 30); igual(T, 'lo mismo en los dos', b.av, (await A.us()).Nora.av);
    igual(T, 'dos dispositivos', Object.values((await nube(u.c)).disp).map(x => x.n).sort(), ['OPPO A80', 'Tableta']); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'juegan a la vez sin internet: se suma'(T) {
    const u = await invitada('pau'), A = await dispositivo(), B = await dispositivo(); await estrena(A, u, 'Pau'); await A.juega(10, 'b1'); await A.sube(); await otro(B, u);
    A.red = B.red = false; await A.juega(30, 'b2'); await B.juega(20, 'g1'); await A.sube(); await B.sube(); igual(T, 'en la nube, nada aún', await enNube(u.c), { Pau:10 });
    A.red = B.red = true; await A.sube(); await B.sube(); await A.sube(); const a = (await A.us()).Pau, b = (await B.us()).Pau;
    igual(T, 'puntos en A', a.xp, 60); igual(T, 'puntos en B', b.xp, 60); igual(T, 'monedas', [a.coins, b.coins], [60, 60]); igual(T, 'lecciones', Object.keys(b.done).sort(), ['b1', 'b2', 'g1']); igual(T, 'nube', await enNube(u.c), { Pau:60 });
    // A la vez de verdad: guardan en el mismo instante
    let suma = 60; for (let k = 0; k < 4; k++) { const x = 5 + k, y = 11 + k; suma += x + y; await Promise.all([A.juega(x), B.juega(y)]); await Promise.all([A.sube(), B.sube()]); await A.sube(); await B.sube(); }
    igual(T, 'cuatro choques seguidos', [await xp(A, 'Pau'), await xp(B, 'Pau'), (await enNube(u.c)).Pau], [suma, suma, suma]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'la respuesta se pierde'(T) {
    const u = await invitada('leo'), A = await dispositivo(), B = await dispositivo(); await estrena(A, u, 'Leo'); await A.juega(10); await A.sube(); await otro(B, u);
    // La nube lo guarda y el dispositivo no se entera; luego sigue jugando
    let n = 0; A.pierde = que => que === 'commit' && !n++; await A.juega(7); await A.sube(); igual(T, 'la nube sí lo tiene', await enNube(u.c), { Leo:17 }); A.pierde = null; await A.juega(5); await A.sube(); igual(T, 'sigue jugando: una sola vez', [await xp(A, 'Leo'), (await enNube(u.c)).Leo], [22, 22]);
    // Igual, pero la app se cierra antes de saberlo
    n = 0; A.pierde = que => que === 'commit' && !n++; await A.juega(8); await A.sube(); igual(T, 'la nube sí lo tiene (2)', await enNube(u.c), { Leo:30 }); A.pierde = null; await A.abre(); await A.quieto(); igual(T, 'cierra la app: una sola vez', [await xp(A, 'Leo'), (await enNube(u.c)).Leo], [30, 30]);
    // Y con otro dispositivo guardando en medio
    n = 0; A.pierde = que => que === 'commit' && !n++; await A.juega(4); await A.sube(); A.pierde = null; A.red = false; await A.juega(1); await B.juega(9); await B.sube(); await B.sube(); A.red = true; await A.abre(); await A.quieto(); await A.sube(); await B.sube();
    igual(T, 'con otro en medio', [await xp(A, 'Leo'), await xp(B, 'Leo'), (await enNube(u.c)).Leo], [44, 44, 44]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'la app se cierra en mitad de la subida'(T) {
    const u = await invitada('mar'), A = await dispositivo(); await estrena(A, u, 'Mar'); await A.juega(10); await A.sube(); let suma = 10;
    for (const [paso, llega] of [['commit', true], ['commit', false], ['batchGet', false]]) {
      await A.juega(3); suma += 3; let cierra; const ya = new Promise(o => { cierra = o; });
      if (llega) A.pierde = que => { if (que === paso) { cierra(); return true; } }; else A.antes = async que => { if (que === paso) { cierra(); await duerme(300); throw 0; } };
      await A.p.evaluate(() => dispatchEvent(new Event('online'))); await ya; await A.p.close(); A.p = null; A.pierde = A.antes = null; await duerme(350); await A.abre(); await A.quieto(); await A.sube();
      igual(T, `cierre en ${paso}, ${llega ? 'llegó' : 'no llegó'}`, [await xp(A, 'Mar'), (await enNube(u.c)).Mar], [suma, suma]);
    }
    igual(T, 'sin errores', A.er, []); await A.x.close();
  },
  async 'se pierden los datos del dispositivo'(T) {
    const u = await invitada('jan'), A = await dispositivo(); await estrena(A, u, 'Jan'); await A.juega(40, 'b1'); await A.sube(); const id = (await A.us()).Jan.id;
    await A.p.evaluate(id => localStorage.removeItem('bajo-piano-v1-' + id), id); await A.p.evaluate(() => { Storage.prototype.setItem = () => {}; }); await A.abre(); await A.quieto(); igual(T, 'falta el progreso: vuelve de la nube', [await xp(A, 'Jan'), await enNube(u.c)], [40, { Jan:40 }]);
    await A.p.evaluate(id => localStorage.setItem('bajo-piano-v1-' + id, '{"roto'), id); await A.p.evaluate(() => { Storage.prototype.setItem = () => {}; }); await A.abre(); await A.quieto(); igual(T, 'ilegible: vuelve de la nube', [await xp(A, 'Jan'), await enNube(u.c)], [40, { Jan:40 }]); vale(T, 'y se quita el aviso', await A.p.evaluate(() => document.getElementById('saveWarn').hidden));
    await A.p.evaluate(() => { const c = localStorage.getItem('bp-cta'); Object.keys(localStorage).filter(k => k !== 'puesto').forEach(k => localStorage.removeItem(k)); localStorage.setItem('bp-cta', c); Storage.prototype.setItem = () => {}; }); await A.abre(); await A.quieto(); await A.sube(); igual(T, 'falta todo: vuelve de la nube', [await xp(A, 'Jan'), await enNube(u.c)], [40, { Jan:40 }]);
    await A.p.evaluate(() => { localStorage.removeItem('bp-perfiles'); Storage.prototype.setItem = () => {}; }); await A.abre(); await A.quieto(); await A.sube(); igual(T, 'falta la lista de usuarios', await enNube(u.c), { Jan:40 }); vale(T, 'y sigue aquí', (await A.us()).Jan); igual(T, 'sin errores', A.er, []); await A.x.close();
  },
  async 'usuarios y cursos en dos dispositivos'(T) {
    const u = await invitada('ivet'), A = await dispositivo(), B = await dispositivo(); await estrena(A, u, 'Ivet'); await A.juega(25, 'b1'); await A.sube(); await otro(B, u);
    // B añade a alguien; A cambia el nombre a la vez
    await B.p.evaluate(() => { const A = window.__app; A.PROF.list.push({ id:'unuevo12345', name:'Biel', kind:'nino', color:'#ff6a3d', courses:['mates'] }); A.setInst(A.P.inst); localStorage.setItem('bp-perfiles', JSON.stringify(A.PROF)); }); await A.p.evaluate(() => { const A = window.__app; A.PROF.list[0].name = 'Ivet M'; localStorage.setItem('bp-perfiles', JSON.stringify(A.PROF)); A.setInst(A.P.inst); });
    await Promise.all([A.sube(), B.sube()]); await A.sube(); await B.sube(); igual(T, 'los dos cambios, en los dos', [Object.keys(await A.us()).sort(), Object.keys(await B.us()).sort()], [['Biel', 'Ivet M'], ['Biel', 'Ivet M']]);
    // A borra a Biel
    await A.p.evaluate(() => { const A = window.__app; A.PROF.list = A.PROF.list.filter(u => u.name !== 'Biel'); localStorage.setItem('bp-perfiles', JSON.stringify(A.PROF)); localStorage.removeItem('bajo-piano-v1-unuevo12345'); A.setInst(A.P.inst); }); await A.sube(); await B.sube();
    igual(T, 'borrado también en el otro', Object.keys(await B.us()), ['Ivet M']); igual(T, 'y su progreso, de la nube', (await get('owner', `cuentas/${u.c}/perfiles/unuevo12345`)).s, 404); igual(T, 'el otro, intacto', await enNube(u.c), { 'Ivet M':25 });
    // Reiniciar un curso quita lo hecho en los dos y conserva los puntos
    await A.p.evaluate(() => { delete window.__app.P.done.b1; window.__app.setInst('bajo'); }); await A.sube(); await B.sube(); const b = (await B.us())['Ivet M']; igual(T, 'curso reiniciado', [b.done.b1, b.xp], [undefined, 25]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'quitar un dispositivo y volver'(T) {
    const u = await invitada('oriol'), A = await dispositivo({ movil:{ nombre:'Móvil viejo' } }), B = await dispositivo({ movil:{ nombre:'Móvil nuevo' } }); await estrena(A, u, 'Oriol'); await A.juega(10); await A.sube(); await otro(B, u);
    A.red = false; await A.juega(6); await A.sube(); await B.toca('Oriol', '#profBtn'); await B.toca('Abrir la cuenta'); await B.es('Cuenta'); await B.quieto(); await B.toca('Quitar', '#cuD button'); await B.toca('¿Seguro?', '#cuD button'); await B.quieto(); igual(T, 'queda uno', Object.values((await nube(u.c)).disp).map(x => x.n), ['Móvil nuevo']);
    A.red = true; await A.sube(); await A.es('Iniciar sesión'); vale(T, 'el quitado lo sabe', /se ha quitado de la cuenta/.test(await A.txt())); igual(T, 'lo que no había subido sigue sin subir', await enNube(u.c), { Oriol:10 });
    await otro(A, u); await A.sube(); igual(T, 'al volver, se suma', [await xp(A, 'Oriol'), await enNube(u.c)], [16, { Oriol:16 }]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'cambiar la contraseña echa a los demás'(T) {
    const u = await invitada('laia'), A = await dispositivo(), B = await dispositivo(); await estrena(A, u, 'Laia'); await A.juega(10); await A.sube(); await otro(B, u);
    await B.toca('Laia', '#profBtn'); await B.toca('Abrir la cuenta'); await B.es('Cuenta'); await B.toca('Cambiar la contraseña'); await B.es('Cambiar la contraseña'); await B.pon('o', 'mala12345'); await B.pon('p', 'nueva45678'); await B.pon('q', 'nueva45678'); await B.toca('Guardar'); await duerme(600); vale(T, 'pide la actual', /contraseña actual no es correcta/.test(await B.txt()));
    await duerme(1100); await B.pon('o', 'secreta123'); await B.toca('Guardar'); await B.es('Cuenta'); await B.sube(); await B.abre(); await B.quieto(); vale(T, 'quien la cambia sigue dentro', !/Iniciar sesión/.test(await B.h1()));
    // El simulador no caduca las sesiones al cambiar la contraseña; el servicio de verdad contesta esto
    A.red = false; await A.juega(9); await A.sube(); A.red = true; A.falsa = (que, host) => host.startsWith('securetoken') ? { s:400, m:'TOKEN_EXPIRED' } : null; await A.abre(); await A.es('Iniciar sesión'); A.falsa = null; vale(T, 'el otro lo sabe', /contraseña ha cambiado/.test(await A.txt()));
    await entra(A, u.m, 'secreta123'); await duerme(500); vale(T, 'la antigua no vale', /no son correctos/.test(await A.txt())); await A.pon('p', 'nueva45678'); await A.toca('Entrar', 'button[type=submit]'); await A.toca('Empezar'); await A.quieto(); await A.sube(); igual(T, 'y no pierde nada', [await xp(A, 'Laia'), await enNube(u.c)], [19, { Laia:19 }]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'dejar de estar invitado, y volver'(T) {
    const u = await invitada('nil'), A = await dispositivo(); await estrena(A, u, 'Nil'); await A.juega(10); await A.sube();
    await commit('owner', pon('accesos/' + u.m, { cuenta:u.c, alta:1, baja:true })); await A.juega(4); await A.sube(); await A.es('Iniciar sesión'); vale(T, 'se le dice', /ya no está en la lista de invitados/.test(await A.txt()));
    await entra(A, u.m); await A.es('Todavía no tienes invitación'); await commit('owner', pon('accesos/' + u.m, { cuenta:u.c, alta:1 })); await A.toca('Pedir que me inviten'); await A.toca('Mirar otra vez'); await A.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await A.toca('Empezar'); await A.sube(); igual(T, 'todo sigue, y se suma', [await xp(A, 'Nil'), await enNube(u.c)], [14, { Nil:14 }]); igual(T, 'sin errores', A.er, []); await A.x.close();
  },
  async 'borrar la cuenta'(T) {
    const u = await invitada('gala'), A = await dispositivo(), B = await dispositivo(); await estrena(A, u, 'Gala'); await A.juega(10); await A.sube(); await otro(B, u);
    await B.toca('Gala', '#profBtn'); await B.toca('Abrir la cuenta'); await B.es('Cuenta'); await B.toca('Borrar la cuenta'); await B.es('¿Borrar la cuenta?'); await B.pon('o', 'secreta123'); await B.toca('Sí, borrarlo todo'); await B.es('Iniciar sesión'); await B.quieto();
    igual(T, 'nada en la nube', [(await get('owner', 'cuentas/' + u.c)).s, (await get('owner', 'licencias/' + u.c)).s, (await get('owner', 'accesos/' + u.m)).s, ((await get('owner', `cuentas/${u.c}/perfiles`)).d.documents || []).length], [404, 404, 404, 0]); igual(T, 'nada en el dispositivo', Object.keys(await B.us()), ['Yo']);
    const us = (await j(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PR}/accounts:query`, {}, { Authorization:'Bearer owner' })).d.userInfo || []; vale(T, 'ni el correo', !us.some(x => x.email === u.m));
    await A.sube(); await A.es('Iniciar sesión'); vale(T, 'el otro lo sabe', /se ha borrado/.test(await A.txt())); igual(T, 'y no guarda nada', Object.keys(await A.us()), ['Yo']); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'cinco dispositivos'(T) {
    const u = await invitada('roc'), D = []; for (let k = 0; k < 6; k++) D.push(await dispositivo({ movil:{ nombre:'Móvil ' + (k + 1) } })); await estrena(D[0], u, 'Roc'); await D[0].juega(5); await D[0].sube(); for (let k = 1; k < 5; k++) await otro(D[k], u);
    const S = D[5]; await entra(S, u.m); await S.es('Ya hay 5 dispositivos'); igual(T, 'cinco en la lista', await S.p.locator('[data-echa]').count(), 5); await S.p.locator('.nbr', { hasText:'Móvil 3' }).locator('button').click(); await S.p.locator('.nbr', { hasText:'Móvil 3' }).locator('button').click(); await S.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await S.toca('Empezar'); await S.quieto();
    igual(T, 'entra en su sitio', [await xp(S, 'Roc'), Object.values((await nube(u.c)).disp).map(x => x.n).sort()], [5, ['Móvil 1', 'Móvil 2', 'Móvil 4', 'Móvil 5', 'Móvil 6']]); await D[2].sube(); await D[2].es('Iniciar sesión'); await entra(D[2], u.m); await D[2].es('Ya hay 5 dispositivos'); igual(T, 'sin errores', D.flatMap(x => x.er), []); for (const x of D) await x.x.close();
  },
  async 'siete días sin internet'(T) {
    const u = await invitada('teo'), A = await dispositivo(); await estrena(A, u, 'Teo'); await A.juega(5); await A.sube(); A.red = false; const atras = d => A.p.evaluate(d => { const c = JSON.parse(localStorage.getItem('bp-cta')); c.ok -= d * 864e5; localStorage.setItem('bp-cta', JSON.stringify(c)); Storage.prototype.setItem = () => {}; }, d);
    await atras(6); await A.abre(); vale(T, 'con seis días se sigue', /Hola/.test(await A.h1())); await A.juega(3); await A.quieto(); await atras(1.1); await A.abre(); await A.es('Conéctate un momento'); await A.toca('Probar ahora'); await duerme(500); vale(T, 'sin internet no se pasa', /No hay conexión/.test(await A.txt()));
    A.red = true; await A.toca('Probar ahora'); await A.p.waitForFunction(() => /Hola/.test(document.querySelector('#app h1').innerText)); await A.sube(); igual(T, 'al conectarse, todo sigue', [await xp(A, 'Teo'), await enNube(u.c)], [8, { Teo:8 }]);
    // Atrasar el reloj no da más días
    A.red = false; await atras(8); await A.p.addInitScript(() => { const N = Date.now, D0 = Date; Date.now = () => N() - 5 * 864e5; }); await A.abre(); await A.es('Conéctate un momento'); igual(T, 'sin errores', A.er, []); await A.x.close();
  },
  async 'la familia que ya usaba la app'(T) {
    const viejo = (us, cur) => ({ 'bp-perfiles':{ cur, list:us.map(x => ({ id:x[0], name:x[1], kind:x[3] || 'nino', color:'#3fd1c0', courses:['bajo', 'mates'] })) }, 'bp-hola':'si', ...Object.fromEntries(us.map(x => ['bajo-piano-v1' + (x[0] === 'p1' ? '' : '-' + x[0]), { inst:'bajo', xp:x[2], coins:x[2], done:x[4] || {}, days:{}, rv:1, voice:false }])) });
    const u = await invitada('familia'), A = await dispositivo({ ls:viejo([['p1', 'Nora', 100, 'adulto', { b1:3 }], ['uaaa1', 'Pau', 50]], 'p1') }), lb = viejo([['p1', 'Pau', 80, 'nino', { b2:2 }], ['ubbb1', 'nora ', 40, 'adulto', { b3:1 }], ['uccc1', 'Tieta', 7, 'adulto']], 'p1'); lb['bp-perfiles'].list[0].courses = ['bajo', 'ajedrez']; const B = await dispositivo({ ls:lb });
    vale(T, 'dice que siguen aquí', /Tus usuarios siguen aquí y pasarán a ella: Nora, Pau/.test((await A.txt()).replace(/\s+/g, ' '))); await entra(A, u.m); await A.es('Antes de empezar'); await A.toca('Soy madre'); await A.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); igual(T, 'suben los dos', await enNube(u.c), { Nora:100, Pau:50 }); vale(T, 'sin el número repetido', !JSON.parse((await nube(u.c)).perfiles).list.some(x => x.id === 'p1')); await A.toca('Empezar');
    await entra(B, u.m); await B.es('Este dispositivo ya tenía usuarios'); const t = (await B.txt()).replace(/\s+/g, ' '); vale(T, 'explica quién se junta', /Pau 80 puntos Ya está en la cuenta con 50 puntos/.test(t) && /Tieta 7 puntos Se añadirá/.test(t)); await B.toca('Juntarlos'); await B.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await B.toca('Empezar'); await B.quieto(); await A.sube();
    igual(T, 'queda lo más alto', await enNube(u.c), { Nora:100, Pau:80, Tieta:7 }); igual(T, 'en el orden de la cuenta', JSON.parse((await nube(u.c)).perfiles).list.map(x => x.name), ['Nora', 'Pau', 'Tieta']); const a = await A.us(); igual(T, 'lecciones de los dos sitios', [a.Nora.done, a.Pau.done], [{ b1:3, b3:1 }, { b2:2 }]); igual(T, 'cursos de los dos sitios', a.Pau.courses.sort(), ['ajedrez', 'bajo', 'mates']); vale(T, 'queda una copia de antes', await B.ls('bp-copia'));
    const C = await dispositivo({ ls:viejo([['p1', 'Extraña', 999]], 'p1') }); await entra(C, u.m); await C.es('Este dispositivo ya tenía usuarios'); await C.toca('Usar solo los de la cuenta'); await C.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await C.toca('Empezar'); await C.quieto(); igual(T, 'solo los de la cuenta', [Object.keys(await C.us()).sort(), await enNube(u.c)], [['Nora', 'Pau', 'Tieta'], { Nora:100, Pau:80, Tieta:7 }]);
    igual(T, 'sin errores', [...A.er, ...B.er, ...C.er], []); for (const x of [A, B, C]) await x.x.close();
  },
  async 'dos cuentas en el mismo dispositivo'(T) {
    const u = await invitada('uma'), v = await invitada('vera'), A = await dispositivo(); await estrena(A, u, 'Uma'); await A.juega(12); await A.sube(); await A.toca('Uma', '#profBtn'); await A.toca('Abrir la cuenta'); await A.es('Cuenta'); await A.toca('Cerrar la sesión'); await A.es('¿Cerrar la sesión?'); await A.toca('Cerrar la sesión'); await A.es('Iniciar sesión');
    igual(T, 'no queda nada aquí', [Object.keys(await A.us()), await A.ls('bp-nube')], [['Yo'], null]); igual(T, 'libera su sitio', Object.keys((await nube(u.c)).disp).length, 0); await estrena(A, v, 'Vera'); await A.juega(3); await A.sube(); igual(T, 'cada una lo suyo', [await enNube(u.c), await enNube(v.c)], [{ Uma:12 }, { Vera:3 }]);
    // La sesión se corta con cosas sin subir y entra otra persona
    A.red = false; await A.juega(5); await A.sube(); A.red = true; await commit('owner', pon('accesos/' + v.m, { cuenta:v.c, alta:1, baja:true })); await A.sube(); await A.es('Iniciar sesión'); await entra(A, u.m); await A.es('Hay progreso de otra cuenta'); await A.toca('Entrar con la otra'); await A.es('Iniciar sesión'); await entra(A, u.m); await A.es('Hay progreso de otra cuenta'); await A.toca('Entrar con esta y perderlo'); await A.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText)); await A.toca('Empezar'); await A.quieto(); await A.sube();
    igual(T, 'nada se mezcla', [Object.keys(await A.us()), await enNube(u.c), await enNube(v.c)], [['Uma'], { Uma:12 }, { Vera:3 }]); igual(T, 'sin errores', A.er, []); await A.x.close();
  },
  async 'no cabe en el dispositivo'(T) {
    const u = await invitada('bru'), A = await dispositivo(); await estrena(A, u, 'Bru'); await A.p.evaluate(() => { const P = window.__app.P; P.mine = [{ id:'c1', t:'Mi canción', n:'x'.repeat(4e5) }]; window.__app.setInst(P.inst); }); await A.juega(20); await A.sube(); igual(T, 'sube comprimido', await enNube(u.c), { Bru:20 });
    const B = await dispositivo({ ls:{ relleno:'x'.repeat(5.1e6) } }); await entra(B, u.m); await duerme(1500); vale(T, 'se dice', /No queda sitio/.test(await B.txt())); igual(T, 'la nube no cambia', await enNube(u.c), { Bru:20 }); await B.p.evaluate(() => localStorage.setItem('relleno', '')); await B.toca('Entrar', 'button[type=submit]').catch(() => {}); await B.toca('Probar otra vez').catch(() => {}); await B.p.waitForFunction(() => /todo aquí/.test(document.querySelector('#app h1').innerText), null, { timeout:9000 }); await B.toca('Empezar'); await B.quieto();
    igual(T, 'con sitio, entra', [await xp(B, 'Bru'), (await B.us()).Bru.mine[0].n.length, await enNube(u.c)], [20, 4e5, { Bru:20 }]); igual(T, 'sin errores', [...A.er, ...B.er], []); await A.x.close(); await B.x.close();
  },
  async 'fallos de la nube'(T) {
    const u = await invitada('zoe'), A = await dispositivo(); await estrena(A, u, 'Zoe'); await A.juega(10); await A.sube(); const dentro = async t => { vale(T, t + ': sigue dentro', !/Iniciar/.test(await A.h1())); A.falsa = null; await duerme(100); await A.sube(); igual(T, t + ': luego se guarda', [await xp(A, 'Zoe'), (await enNube(u.c)).Zoe], [suma, suma]); }; let suma = 10;
    for (const [t, f] of [['error 500', { s:500 }], ['cuota agotada', { s:429, e:'RESOURCE_EXHAUSTED' }], ['permiso dudoso', { s:403, e:'PERMISSION_DENIED' }], ['petición rara', { s:400, e:'INVALID_ARGUMENT' }]]) { suma += 3; A.falsa = (que, host) => host.startsWith('firestore') ? f : null; await A.juega(3); await A.sube(); await dentro(t); }
    // El pase caduca antes de tiempo: se pide otro y se repite solo
    let n = 0; suma += 3; A.falsa = (que, host) => host.startsWith('firestore') && !n++ ? { s:401, e:'UNAUTHENTICATED' } : null; await A.juega(3); await A.sube(); igual(T, 'pase caducado', (await enNube(u.c)).Zoe, suma);
    // La sesión caduca pero el servicio de identidad falla: no se echa a nadie
    A.falsa = (que, host) => host.startsWith('securetoken') ? { s:503 } : null; await A.abre(); await A.quieto(); await dentro('identidad caída'); igual(T, 'sin errores', A.er, []); await A.x.close();
  }
};
await limpia(); await empieza();
const L = Object.entries(P).filter(([t]) => t.includes(solo)); let i = 0;
await Promise.all([0, 1, 2].map(async () => { while (i < L.length) { const [t, f] = L[i++], t0 = Date.now(); try { await f(t); } catch (e) { mal++; linea.push(`  ✗ ${t}: ${e.message.split('\n')[0]}`); } console.log(`${t} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); } }));
await acaba(); linea.forEach(x => console.log(x)); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
