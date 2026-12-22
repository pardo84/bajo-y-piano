// Crea códigos con una clave inventada y los comprueba con el mismo código Java que lleva la app
import { execFileSync } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { claves, crear, hoy } from '../tools/licencia.mjs';
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lic-')), raiz = new URL('..', import.meta.url).pathname, KS = crypto.randomBytes(2000).toString('base64'), otra = crypto.randomBytes(2000).toString('base64');
fs.writeFileSync(path.join(d, 'Prueba.java'), `package app.bajoypiano; import java.util.*; public class Prueba { public static void main(String[] a) throws Exception { if (a[0].equals("id")) { System.out.println(Licencia.idMovil(a[1])); return; }
  List<Licencia> l = new ArrayList<>(); StringBuilder o = new StringBuilder(); for (int i = 3; i < a.length; i++) { String c = Licencia.buscar(a[i]); Licencia x = c == null ? null : Licencia.leer(c, a[1]); o.append(c == null ? "nada" : x == null ? "mal" : !x.esDe(a[2]) ? "otro" : "ok:" + x.numero).append(' '); if (x != null && x.esDe(a[2])) l.add(x); } System.out.println(o + "| " + Licencia.hasta(l)); } }`);
execFileSync('javac', ['-d', d, path.join(raiz, 'android/src/app/bajoypiano/Licencia.java'), path.join(d, 'Prueba.java')], { stdio:'pipe' });
const J = (...a) => execFileSync('java', ['-cp', d, 'app.bajoypiano.Prueba', ...a], { stdio:['ignore', 'pipe', 'ignore'] }).toString().trim();
let mal = 0; const ok = (n, c, x) => { if (!c) { mal++; console.log('FALLO', n, x ?? ''); } };
const id = J('id', 'abc123'), id2 = J('id', 'otro'), pub = claves(KS).pub, h = hoy();
ok('identificador', /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(id) && id !== id2, id); ok('clave estable', claves(KS).pub === pub && claves(otra).pub !== pub);
for (let i = 0; i < 12; i++) { const s = J('id', 'm' + i), c = crear(KS, s.toLowerCase().replace('-', ' '), 30); ok('buena ' + i, J('v', pub, s, c.codigo) === `ok:${c.numero} | ${h + 30}`, J('v', pub, s, c.codigo)); }
const c = crear(KS, id, 30), c2 = crear(KS, id, 30), viejo = crear(KS, id, 30, h - 100);
ok('dentro de un mensaje', J('v', pub, id, `Hola, tu código:\n${c.codigo}\n¡Gracias!`).startsWith('ok')); ok('con texto detrás', J('v', pub, id, `Hola ${c.codigo} adiós`).startsWith('ok')); ok('partido en líneas', J('v', pub, id, c.codigo.slice(0, 40) + '\n' + c.codigo.slice(40)).startsWith('ok'));
ok('otro móvil', J('v', pub, id2, c.codigo).startsWith('otro')); ok('otra clave', J('v', pub, id, crear(otra, id, 30).codigo).startsWith('mal')); ok('último día', (new Date(c.hasta) - Date.UTC(2026, 0, 1)) / 864e5 === h + 29); ok('vacío', J('v', pub, id, 'hola').startsWith('nada'));
const b = Buffer.from(c.codigo.slice(5), 'base64url'); for (const k of [2, 6, 8, 9, 11, 20, 60]) { const x = Buffer.from(b); x[k] ^= 1; ok('retocado ' + k, J('v', pub, id, 'TYA1.' + x.toString('base64url')).startsWith('mal')); }
ok('renovar suma', J('v', pub, id, c.codigo, c2.codigo).endsWith(`| ${h + 60}`)); ok('tras un hueco no suma', J('v', pub, id, viejo.codigo, c.codigo).endsWith(`| ${h + 30}`)); ok('da igual el orden', J('v', pub, id, c.codigo, viejo.codigo).endsWith(`| ${h + 30}`));
for (const m of ['', 'K7QM', 'K7QM-2RTU']) { let e = 0; try { crear(KS, m, 30); } catch (x) { e = 1; } ok('móvil mal escrito ' + m, e); } for (const n of [0, -1, 1.5, NaN, 99999]) { let e = 0; try { crear(KS, id, n); } catch (x) { e = 1; } ok('días ' + n, e); }
console.log(mal ? mal + ' fallos' : 'Licencias correctas'); process.exit(mal ? 1 : 0);
