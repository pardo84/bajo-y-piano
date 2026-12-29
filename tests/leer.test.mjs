// Leer: la prueba de nivel empieza por lo más básico y cada ejercicio de letras tiene su respuesta entre las opciones
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), a = h.indexOf('// ===== Aprender a leer'), b = h.indexOf('const HINT_RD = '), a2 = h.indexOf('const RD0T = ');
if (a < 0 || b < a || a2 < 0) throw new Error('no encuentro el curso de leer');
const pick = L => L[Math.random() * L.length | 0], shuffle = L => { for (let i = L.length; i--;) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
const P = { inst:'leer' }, LESSONS = {}, I18N = { ca:{} }, levSim = (x, y) => [...x].filter((c, i) => c === y[i]).length / Math.max(x.length, y.length);
const { RD, RGEN, RD0P, RD0N } = new Function('P', 'LESSONS', 'I18N', 'pick', 'shuffle', 'levSim', h.slice(a, b) + '\nreturn { RD, RGEN, RD0P, RD0N };')(P, LESSONS, I18N, pick, shuffle, levSim);
const mal = [], no = x => mal.push(P.inst + ': ' + x), txt = o => o.h.replace(/<[^>]*>/g, '');
for (P.inst of ['leer', 'llegir']) {
  const L = LESSONS[P.inst], lv = [...new Set(L.map(l => l.lvl))];
  if (new Set(L.map(l => l.id)).size !== L.length) no('lecciones con el mismo nombre interno');
  if (lv.join() !== RD[P.inst].lv.map((_, i) => i + 1).join()) no('niveles sin título o sin lecciones: ' + lv);
  // Los nombres internos de las lecciones de antes no se mueven: con ellos se guarda lo que ya está hecho
  if (L.find(l => l.id === (P.inst === 'leer' ? 'r1' : 'q1')).lvl !== RD0N + 1) no('las sílabas no van detrás de las letras');
  if (RD0P.length !== RD0N) no('la prueba no cubre los primeros niveles');
  const orden = RD0P.map(x => x.join(' ')); if (!/^let:v\.p/.test(orden[0]) || !/c1\.p/.test(orden[1]) || !/pal\.p/.test(orden[2]) || !/pal\.l/.test(orden[3]) || !/pal\.i/.test(orden[4])) no('orden de la prueba');
  for (const g of new Set([...RD0P.flat(), ...L.filter(l => l.lvl <= RD0N).flatMap(l => l.gen)])) for (let i = 0; i < 200; i++) {
    const [k, x] = g.split(':'), q = RGEN[k](x), v = q.opts.map(o => o.v);
    if (!v.includes(q.a) || v.length < 3 || new Set(v).size !== v.length) { no(g + ' ' + q.a + ' ' + v); break; }
    if (/\.p$/.test(g) && k !== 'lwp' && q.opts.some(o => txt(o) !== txt(o).toUpperCase())) { no(g + ' no sale en letra de palo'); break; }
    if (/l$/.test(x) && k !== 'lwp' && !q.opts.every(o => /ltL/.test(o.h))) { no(g + ' no sale en ligada'); break; }
  }
}
if (mal.length) { console.error(mal.join('\n')); process.exit(1); } console.log('leer: bien');
