// La biblioteca de piezas libres: que todas se abran y que cada nota se pueda tocar en su instrumento
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = h.indexOf('  // ----- Biblioteca: piezas'), b = h.indexOf('  // El estilo de las que ya estaban', a);
if (a < 0 || b < 0) throw new Error('no encuentro la biblioteca');
const SONGS = {}; new Function('SONGS', h.slice(a, b))(SONGS);
const RANGO = { bajo:[28, 67], guitarra:[40, 84], ukelele:[60, 84], piano:[21, 108] }, mal = [], cuenta = {}, L = Object.entries(SONGS);
for (const [id, s] of L) {
  const no = x => mal.push(id + ': ' + x), [lo, hi] = RANGO[s.inst]; cuenta[s.inst] = (cuenta[s.inst] || 0) + 1;
  const N = s.n, fin = Math.max(...N.map(n => n.b + n.d));
  if (N.length < 20) no('muy corta');
  if (N.some(n => !(n.m >= lo && n.m <= hi))) no('notas fuera del instrumento');
  if (N.some((n, i) => !(n.d > 0) || !(n.b >= 0) || (i && n.b < N[i - 1].b))) no('tiempos');
  if (s.ch && s.ch.reduce((t, x) => t + x[1], 0) < fin - .1) no('faltan acordes');
  if (s.mel && s.mel.some(n => !(n.m >= 40 && n.m <= 90 && n.d > 0))) no('melodía');
  if (s.inst === 'piano' && N.some(n => n.h > 1) && !N.some(n => n.h === 1)) no('manos');
  if (!(s.bpm >= 40 && s.bpm <= 220) || !(s.bar > 0) || !s.t || !s.info) no('datos');
  if (s.n !== N) no('se abre dos veces');
}
if (L.length < 100) mal.push('solo ' + L.length);
console.log(L.length + ' piezas', JSON.stringify(cuenta)); if (mal.length) { console.error(mal.join('\n')); process.exit(1); } console.log('biblioteca: bien');
