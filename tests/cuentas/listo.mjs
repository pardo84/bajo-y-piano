// La ayuda de la compilación (android/google/google.py): lee bien google-services.json y sabe si el proyecto de Firebase está listo.
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { execFile } from 'node:child_process';
import { limpia, PR } from './base.mjs';
const RAIZ = new URL('../../', import.meta.url).pathname; let mal = 0, n = 0;
const vale = (t, a, mas = '') => { n++; if (!a) { mal++; console.log('✗', t, mas); } };
const archivo = (x = {}) => JSON.stringify({ project_info:{ project_id:PR }, client:[{ client_info:{ android_client_info:{ package_name:'otra.app' } } }, { client_info:{ android_client_info:{ package_name:'app.bajoypiano' } }, api_key:[{ current_key:'AIza_clave-1' }],
  oauth_client:[{ client_id:'1-a.apps.googleusercontent.com', client_type:1, android_info:{ package_name:'app.bajoypiano', certificate_hash:'aabbcc' } }, { client_id:'1-web.apps.googleusercontent.com', client_type:3 }].filter(() => !x.sinGoogle), ...x }] });
const py = (dir, args, env) => new Promise(o => execFile('python3', [path.join(dir, 'android/google/google.py'), ...args], { env:{ PATH:process.env.PATH, NO_PROXY:'127.0.0.1', no_proxy:'127.0.0.1', ...env } }, (e, a, b) => o({ s:e ? e.code : 0, t:(a + b).trim() })));

// Sella la página en una copia
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cuentas-')); for (const f of ['android/google/google.py', 'firebase/firestore.rules']) { fs.mkdirSync(path.join(D, path.dirname(f)), { recursive:true }); fs.copyFileSync(RAIZ + f, path.join(D, f)); }
const pag = path.join(D, 'index.html'), sella = async j => { fs.writeFileSync(pag, 'a\n<meta name="app-nube" content="" data-k="" data-w="">\nb'); const r = await py(D, ['datos'], { FIREBASE_JSON:j }); return { ...r, p:fs.readFileSync(pag, 'utf8') }; };
let r = await sella(''); vale('sin archivo, sin cuentas', r.t === 'no' && r.p.includes('content="" data-k="" data-w=""'), r.t);
r = await sella(archivo()); vale('con todo', r.t === 'google' && r.p === `a\n<meta name="app-nube" content="${PR}" data-k="AIza_clave-1" data-w="1-web.apps.googleusercontent.com">\nb`, r.t + r.p);
r = await sella(Buffer.from(archivo()).toString('base64')); vale('también en base64', r.t === 'google', r.t);
r = await sella(archivo({ sinGoogle:1 })); vale('sin Google', r.t === 'correo' && r.p.includes('data-w=""'), r.t);
r = await sella('hola'); vale('otra cosa', r.s === 1 && /no es el contenido/.test(r.t), r.t);
r = await sella(archivo().replace('app.bajoypiano', 'mi.app')); vale('otra app', r.s === 1 && /no está la app/.test(r.t), r.t);
r = await sella(archivo().replace('AIza_clave-1', 'x\\"><script>')); vale('nada raro en la página', r.s === 1 && !r.p.includes('script'), r.t);
r = await py(D, ['huella', 'AA:BB:CC'], { FIREBASE_JSON:archivo() }); vale('la firma está', r.s === 0, r.t);
r = await py(D, ['huella', 'AA:BB:CD'], { FIREBASE_JSON:archivo() }); vale('la firma no está', r.s === 1 && /AA:BB:CD/.test(r.t), r.t);

// ¿Está listo el proyecto? Primero con los simuladores; luego, con lo que contesta Firebase cuando falta algo
await limpia(); const SIM = { FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099', FIRESTORE_EMULATOR_HOST:'127.0.0.1:8085' };
r = await py(D, ['comprueba'], { FIREBASE_JSON:archivo(), ...SIM }); vale('listo', r.s === 0 && /está listo\.$/.test(r.t), r.t);
r = await py(D, ['comprueba'], { FIREBASE_JSON:archivo({ sinGoogle:1 }), ...SIM }); vale('listo, solo correo', r.s === 0 && /sin Google/.test(r.t), r.t);
r = await py(D, ['comprueba'], { FIREBASE_JSON:'' }); vale('sin cuentas', r.s === 0, r.t);
const er = (s, m, st = '') => [s, { error:{ code:s, message:m, status:st } }], BIEN = { correo:er(400, 'INVALID_LOGIN_CREDENTIALS'), google:er(400, 'INVALID_IDP_RESPONSE : x'), marca:er(404, 'Document "projects/x/databases/(default)/documents/reglas/1" not found.', 'NOT_FOUND'), otra:er(403, 'Missing or insufficient permissions.', 'PERMISSION_DENIED') };
let H = {}; const S = http.createServer((q, s) => { const u = q.url, x = H[u.includes('signInWithPassword') ? 'correo' : u.includes('signInWithIdp') ? 'google' : u.includes('/reglas/') ? 'marca' : 'otra']; q.resume(); s.writeHead(x[0], { 'Content-Type':'application/json' }); s.end(JSON.stringify(x[1])); });
await new Promise(o => S.listen(0, '127.0.0.1', o)); const F = { FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:' + S.address().port, FIRESTORE_EMULATOR_HOST:'127.0.0.1:' + S.address().port };
const falla = async (t, h, dice) => { H = { ...BIEN, ...h }; const r = await py(D, ['comprueba'], { FIREBASE_JSON:archivo(), ...F }); vale(t, r.s === (dice ? 1 : 0) && (!dice || dice.test(r.t) && r.t.split('\n').length === 1), r.s + ' ' + r.t); };
await falla('todo bien', {}, null);
await falla('Authentication sin empezar', { correo:er(400, 'CONFIGURATION_NOT_FOUND'), google:er(400, 'CONFIGURATION_NOT_FOUND') }, /poner en marcha Authentication/);
await falla('correo sin activar', { correo:er(400, 'PASSWORD_LOGIN_DISABLED') }, /Correo electrónico/);
await falla('Google sin activar', { google:er(400, 'OPERATION_NOT_ALLOWED : The identity provider configuration is not found.') }, /activar «Google»/);
await falla('clave mala', { correo:er(400, 'API key not valid. Please pass a valid API key.'), marca:er(400, 'API key not valid.') }, /current_key/);
await falla('sin base de datos', { marca:er(404, 'The database (default) does not exist for project x', 'NOT_FOUND'), otra:er(404, 'The database (default) does not exist for project x', 'NOT_FOUND') }, /crear la base de datos/);
await falla('Firestore sin activar', { marca:er(403, 'Cloud Firestore API has not been used in project 1 before or it is disabled.', 'PERMISSION_DENIED'), otra:er(403, 'Cloud Firestore API has not been used in project 1 before or it is disabled.', 'PERMISSION_DENIED') }, /crear la base de datos/);
await falla('sin reglas', { marca:BIEN.otra }, /faltan las reglas/);
S.close(); H = { ...BIEN, otra:er(404, 'Document not found', 'NOT_FOUND') }; await new Promise(o => S.listen(0, '127.0.0.1', o)); const p2 = '127.0.0.1:' + S.address().port;
r = await py(D, ['comprueba'], { FIREBASE_JSON:archivo(), FIREBASE_AUTH_EMULATOR_HOST:p2, FIRESTORE_EMULATOR_HOST:p2 }); vale('reglas abiertas', r.s === 1 && /a cualquiera/.test(r.t), r.t);
S.close(); fs.rmSync(D, { recursive:true }); console.log(mal ? `${mal} de ${n} mal` : `Compilación con cuentas: ${n} comprobaciones bien`); process.exit(mal ? 1 : 0);
