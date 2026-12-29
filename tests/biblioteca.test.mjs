// La biblioteca de piezas libres: que todas se abran y que cada nota se pueda tocar en su instrumento
import { readFileSync, readdirSync, statSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = h.indexOf('  // ----- Biblioteca: piezas'), b = h.indexOf('  // El estilo de las que ya estaban', a);
if (a < 0 || b < 0) throw new Error('no encuentro la biblioteca');
const SONGS = {}; new Function('SONGS', h.slice(a, b))(SONGS);
const RANGO = { bajo:[28, 67], guitarra:[40, 84], ukelele:[60, 84], piano:[21, 108] }, mal = [], con = new Set(), musica = readdirSync(new URL('../musica/', import.meta.url)).filter(f => f.endsWith('.webm')), cred = readFileSync(new URL('../musica/creditos.txt', import.meta.url), 'utf8'), cuenta = {}, L = Object.entries(SONGS);
for (const [id, s] of L) {
  const no = x => mal.push(id + ': ' + x), [lo, hi] = RANGO[s.inst]; cuenta[s.inst] = (cuenta[s.inst] || 0) + 1;
  const N = s.n, fin = Math.max(...N.map(n => n.b + n.d));
  if (N.length < 20) no('muy corta');
  if (N.some(n => !(n.m >= lo && n.m <= hi))) no('notas fuera del instrumento');
  if (N.some((n, i) => !(n.d > 0) || !(n.b >= 0) || (i && n.b < N[i - 1].b))) no('tiempos');
  if (s.ch && s.ch.reduce((t, x) => t + x[1], 0) < fin - .1) no('faltan acordes');
  if (s.mel && s.mel.some(n => !(n.m >= 40 && n.m <= 90 && n.d > 0))) no('melodía');
  if (s.inst === 'piano' && N.some(n => n.h > 1) && !N.some(n => n.h === 1)) no('manos');
  if (!(s.bpm >= (s.audio ? 20 : 40) && s.bpm <= 220) || !(s.bar > 0) || !s.t || !s.info) no('datos');
  if (s.n !== N) no('se abre dos veces');
  // La grabación: el archivo está, tiene su crédito y su licencia, y cada tiempo cae después del anterior
  const g = s.audio; if (g) {
    con.add(g.f + '.webm'); const B = g.beats, m = (B[B.length - 1] - B[0]) / (B.length - 1);
    if (!musica.includes(g.f + '.webm')) no('falta la grabación'); if (!cred.includes(g.f + '.webm')) no('grabación sin crédito');
    if (!/\((CC BY 4\.0|CC0|dominio público)\)$/.test(g.de)) no('grabación sin licencia'); if (g.mapBpm !== s.bpm || !(g.off >= 0)) no('compás de la grabación');
    if (B.length < fin || B.some((x, i) => i && !(x - B[i - 1] > m * .4 && x - B[i - 1] < m * 3))) no('tiempos de la grabación');
  }
}
for (const f of musica) if (!con.has(f)) mal.push('grabación sin usar: ' + f);
if (musica.reduce((t, f) => t + statSync(new URL('../musica/' + f, import.meta.url)).size, 0) > 25e6) mal.push('las grabaciones pesan demasiado');
if (L.length < 100) mal.push('solo ' + L.length);
console.log(L.length + ' piezas', JSON.stringify(cuenta), L.filter(([, s]) => s.audio).length + ' con grabación'); if (mal.length) { console.error(mal.join('\n')); process.exit(1); } console.log('biblioteca: bien');
