// Ayudas para probar las cuentas con los simuladores oficiales de Firebase (nada sale a Internet).
//   npx firebase-tools@14 emulators:start --only auth,firestore --project demo-lolala
import fs from 'node:fs';
export const PR = 'demo-lolala', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8085';
const DOC = `projects/${PR}/databases/(default)/documents`, J = { 'Content-Type':'application/json' };
export async function j(url, body, h = {}, method) {
  const r = await fetch(url, { method:method || (body ? 'POST' : 'GET'), headers:{ ...J, ...h }, body:body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (e) { d = t; }
  return { s:r.status, d };
}
const it = `${AUTH}/identitytoolkit.googleapis.com/v1`;
// Persona de prueba: correo con contraseña, ya confirmado si se pide
export async function persona(m, ok = true) {
  const u = (await j(`${it}/accounts:signUp?key=x`, { email:m, password:'secreta123', returnSecureToken:true })).d;
  if (ok) await j(`${it}/projects/${PR}/accounts:update`, { localId:u.localId, emailVerified:true }, { Authorization:'Bearer owner' });
  const s = (await j(`${it}/accounts:signInWithPassword?key=x`, { email:m, password:'secreta123', returnSecureToken:true })).d;
  return { m, uid:s.localId, t:s.idToken, rt:s.refreshToken };
}
export const val = v => v === null ? { nullValue:null } : v instanceof Date ? { timestampValue:v.toISOString() } : typeof v === 'string' ? { stringValue:v } : typeof v === 'boolean' ? { booleanValue:v }
  : Number.isInteger(v) ? { integerValue:String(v) } : typeof v === 'number' ? { doubleValue:v } : { mapValue:{ fields:campos(v) } };
export const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
export const au = p => ({ Authorization:`Bearer ${p === 'owner' ? 'owner' : p.t}` });
export const get = (p, d) => j(`${FS}/v1/${DOC}/${d}`, null, p ? au(p) : {});
// Escribe varios documentos a la vez. ahora: campos con la hora del servidor
export const pon = (d, o, x = {}) => ({ update:{ name:`${DOC}/${d}`, fields:campos(o) }, ...(x.ahora ? { updateTransforms:x.ahora.map(f => ({ fieldPath:f, setToServerValue:'REQUEST_TIME' })) } : {}), ...(x.si ? { currentDocument:x.si } : {}) });
export const quita = d => ({ delete:`${DOC}/${d}` });
export const commit = (p, ...writes) => j(`${FS}/v1/${DOC}:commit`, { writes }, p ? au(p) : {});
export async function limpia() {
  await j(`${FS}/emulator/v1/${DOC}`, null, {}, 'DELETE'); await j(`${AUTH}/emulator/v1/projects/${PR}/accounts`, null, { Authorization:'Bearer owner' }, 'DELETE');
  const r = await j(`${FS}/emulator/v1/projects/${PR}:securityRules`, { rules:{ files:[{ name:'firestore.rules', content:fs.readFileSync(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8') }] } }, {}, 'PUT');
  if (r.s !== 200) throw new Error('Reglas: ' + JSON.stringify(r.d));
}
export const correos = async m => ((await j(`${AUTH}/emulator/v1/projects/${PR}/oobCodes`)).d.oobCodes || []).filter(x => x.email === m);
