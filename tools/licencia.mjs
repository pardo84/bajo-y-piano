// Licencias de Toca y aprende. Sin dependencias: solo Node.
//   clave                               clave pública que va dentro de la app
//   crear --movil K7QM-2RTX [--dias 30] código para ese móvil
// La clave privada se calcula a partir de la clave de firma de la app (secreto KEYSTORE_B64):
// no hay que guardar ningún secreto más y nunca sale de GitHub.
import crypto from 'node:crypto';
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ORDEN = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');
const DIA0 = Date.UTC(2026, 0, 1), u64 = b => Buffer.from(b).toString('base64url');
export function claves(b64) {
  const ks = Buffer.from(b64 || '', 'base64'); if (ks.length < 500) throw new Error('Falta la clave de firma (KEYSTORE_B64).');
  const h = crypto.createHmac('sha512', ks).update('toca-y-aprende/licencias/v1').digest('hex'), d = BigInt('0x' + h) % (ORDEN - 1n) + 1n;
  const pr = Buffer.from(d.toString(16).padStart(64, '0'), 'hex'), e = crypto.createECDH('prime256v1'); e.setPrivateKey(pr); const p = e.getPublicKey();
  const jwk = { kty:'EC', crv:'P-256', x:u64(p.subarray(1, 33)), y:u64(p.subarray(33)) };
  return { priv:crypto.createPrivateKey({ key:{ ...jwk, d:u64(pr) }, format:'jwk' }), pub:crypto.createPublicKey({ key:jwk, format:'jwk' }).export({ type:'spki', format:'der' }).toString('base64') };
}
export function movil(t) {
  const s = String(t || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== 8 || [...s].some(c => !ABC.includes(c))) throw new Error('El identificador del móvil tiene 8 letras o cifras, por ejemplo K7QM-2RTX.');
  let n = 0n; for (const c of s) n = n * 32n + BigInt(ABC.indexOf(c)); return Buffer.from(n.toString(16).padStart(10, '0'), 'hex');
}
export const hoy = (d = new Date()) => { const [y, m, x] = d.toLocaleDateString('en-CA', { timeZone:'Europe/Madrid' }).split('-').map(Number); return Math.round((Date.UTC(y, m - 1, x) - DIA0) / 864e5); };
export function crear(b64, id, dias, dia = hoy()) {
  if (!Number.isInteger(dias) || dias < 1 || dias > 36500) throw new Error('Los días van de 1 a 36500.');
  const p = Buffer.alloc(12); p[0] = 1; movil(id).copy(p, 1); p.writeUInt16BE(dia, 6); p.writeUInt16BE(dias, 8); crypto.randomFillSync(p, 10, 2);
  const s = crypto.sign('sha256', Buffer.concat([Buffer.from('TYA-LIC-1|'), p]), { key:claves(b64).priv, dsaEncoding:'ieee-p1363' });
  return { codigo:'TYA1.' + u64(Buffer.concat([p, s])), numero:crypto.createHash('sha256').update(p).digest('hex').slice(0, 8), hasta:new Date(DIA0 + (dia + dias - 1) * 864e5) };
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const [, , que, ...r] = process.argv, op = k => { const i = r.indexOf('--' + k); return i < 0 ? undefined : r[i + 1]; };
  try {
    if (que === 'clave') console.log(claves(process.env.KEYSTORE_B64).pub);
    else if (que === 'crear') { const c = crear(process.env.KEYSTORE_B64, op('movil'), +(op('dias') || 30)); console.log(JSON.stringify({ ...c, hasta:c.hasta.toLocaleDateString('es-ES', { timeZone:'UTC' }) })); }
    else throw new Error('Uso: licencia.mjs clave | crear --movil XXXX-XXXX [--dias 30]');
  } catch (e) { console.error('Error: ' + e.message); process.exit(1); }
}
