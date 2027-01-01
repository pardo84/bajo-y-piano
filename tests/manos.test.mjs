// Las manos en los cursos de música: que cada animación y cada lección estén bien escritas y traducidas, que las lecciones que llegaron después no le quiten
// nada a quien ya iba más adelante, y que los dedos que la app elige en el piano sean los de los libros: node tests/manos.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); }, linea = a => trozo(a, '\n');
// Los diccionarios de catalán están repartidos por toda la página
const DIC = []; for (const { index:i } of t.matchAll(/\n *Object\.assign\(I18N\.ca, \{/g)) for (let j = t.indexOf('})', i), n = 0; j > 0 && n < 400; j = t.indexOf('})', j + 1), n++) { const s = t.slice(i, j + 2); try { new Function('I18N', s)({ ca:{} }); DIC.push(s); break; } catch (e) { if (!(e instanceof SyntaxError)) break; } }
const V = {}, { LESSONS, INSTS, MANOS, MANO_AC, GRUM, MANO3, P, levelOf, cuentan, unlocked, nextLesson, teclaDedos, tr } = new Function('document', 'window', `const P = { ins:{}, done:{}, skip:{} }, Mic = {}, VIEWS = {}, CLAS_LVL = {}, mudaNiv = () => {};
  ${[trozo('const I18N = { ca: {', 'const I18_OBS = '), linea('const isObj = '), linea('const levelOf = '), linea('const DEDOS = '), trozo('// ===== Datos musicales', '// Camisetas: color base'), trozo("const ES_N = ['Do'", '// Diagramas de acordes (guitarra'), trozo('const CH_PC =', 'function chordTones'), trozo('// Notas escritas en español: "Mi1', '// ===== Audio propio'),
    trozo('// ===== Más música', '// ===== Afinador: la pala'), linea('const cuentan = '), linea('const passed = '), trozo('function lessonList()', 'function openLesson('), trozo('// ===== Las manos de «Mira la mano», en 3D', 'VIEWS.path = () => {'), ...DIC].join('\n')}
  LANG = 'ca'; I18_PAT = I18_RX = null; return { LESSONS, INSTS, MANOS, MANO_AC, GRUM, MANO3, P, levelOf, cuentan, unlocked, nextLesson, teclaDedos, tr };`)({ createElement:() => ({}) }, V);
const mal = [], ve = (ok, ...x) => { if (!ok) mal.push(x.join(' ')); }, cuerda = ['bajo', 'guitarra', 'ukelele'], cursos = [...cuerda, 'piano'], VISTAS = { mastil:['frente', 'lado', 'atras', 'toca', 'perfil'], piano:['arriba', 'lado'] };
// ¿Está en catalán? Los textos se traducen a trozos, partidos por las negritas
const ca = (x, de) => x.split(/<[^>]+>/).map(s => s.trim()).filter(s => /[a-zñáéíóú]{2}/i.test(s) && !/^(Do|Re|Mi|Fa|Sol|La|Si)\d?$/.test(s)).forEach(s => { V.__i18miss = new Set(); tr(s); ve(!V.__i18miss.size, de, 'sin catalán:', s); });

// 1) Las animaciones: cada una se puede tocar, con dedos que existen y sin que la mano tenga que estar en dos sitios a la vez
let nC = 0;
for (const c of cursos) {
  const S = c !== 'piano' && INSTS[c].str, N = S ? S.length : 0, ids = MANOS[c].map(x => x.id), grupos = GRUM[c].flatMap(g => g[1].split(' ')); ve(new Set(ids).size === ids.length, c, 'animaciones repetidas'); ve([...ids].sort().join() === [...grupos].sort().join(), c, 'los grupos no llevan todas las animaciones');
  for (const C of MANOS[c]) {
    const de = `${c}/${C.id}`; nC++; ca(C.t, de); ca(C.x, de); ve(C.v >= 40 && C.v <= 110, de, 'velocidad', C.v); ve(C.vi.length && C.vi.every(v => VISTAS[S ? 'mastil' : 'piano'].includes(v)), de, 'vista', C.vi);
    for (const [n, izq] of [[C.n, 0], [C.z, 1]]) for (const w of n ? n.split(/\s+/) : []) { const [a, d] = w.split('*'); ve(d == null || +d > 0 && +d <= 4, de, 'duración', w); if (a === '-') continue;
      if (!S) { const p = a.split('+').map(x => /^(\d+)\.([1-5])e?$/.exec(x)); ve(p.every(Boolean), de, 'tecla', w); if (!p.every(Boolean)) continue; const q = p.map(x => [+x[1], +x[2]]).sort((a, b) => a[0] - b[0]); ve(q.every(x => x[0] >= 36 && x[0] <= 84), de, 'tecla fuera', w); ve(q.every((x, k) => !k || (izq ? x[1] < q[k - 1][1] : x[1] > q[k - 1][1])), de, 'dedos cruzados en un acorde', w); continue; }
      if (a[0] === '@') { const m = /^@([A-Za-z0-9]+)(?::(\d))?([imapdu])$/.exec(a), A = m && MANO_AC[m[1]]; ve(A && A[1].length === N && A[2].length === N && (!m[2] || +m[2] >= 1 && +m[2] <= N), de, 'acorde', w); if (A) { ca(A[0], de); ve(A[1].every((f, k) => f > 0 === A[2][k] > 0), de, 'dedos del acorde', w); } continue; }
      const m = /^(\d)\.(\d+)\.([0-4])([imapdux])!?$/.exec(a); ve(m && +m[1] >= 1 && +m[1] <= N && +m[2] <= 12 && (+m[2] > 0) === (+m[3] > 0), de, 'nota', w); } } }

// 2) Las lecciones: las de colocar las manos, antes de la primera nota; y ninguna animación se queda fuera del camino
let nM = 0; const textos = (l, de) => { ca(l.t, de); l.blocks.forEach(b => b.p && ca(b.p, de)); const q = l.quiz; [q.q, q.why, ...q.opts].forEach(x => ca(x, de)); };
for (const c of cursos) {
  const L = LESSONS[c], mn = L.filter(l => l.mn), ids = L.map(l => l.id), usa = new Set(); nM += mn.length; ve(new Set(ids).size === ids.length, c, 'lecciones repetidas'); ve(mn.length > 3, c, 'faltan lecciones de manos'); ve(mn[0].t === 'Coloca las manos' && L.indexOf(mn[0]) < L.findIndex(l => l.type === 'play'), c, '«Coloca las manos» no va antes de tocar');
  ve(mn[0].blocks.some(b => b.postura) && mn[0].blocks.some(b => b.dedos), c, '«Coloca las manos» sin postura o sin el juego de los dedos'); ve(mn.filter(l => l.quiz.opts[0] === l.quiz.a).length < 2, c, 'la respuesta buena sale siempre la primera'); L.forEach((l, k) => ve(!k || levelOf(l) >= levelOf(L[k - 1]), c, l.id, 'fuera de su nivel'));
  for (const l of L) { const B = (l.blocks || []).filter(b => b.mano); B.forEach(b => { const C = MANOS[c].find(x => x.id === b.mano); ve(C && (!b.vista || C.vi.includes(b.vista)), c, l.id, 'animación', b.mano, b.vista || ''); usa.add(b.mano); }); if (B.length || l.mn) textos(l, `${c}/${l.id}`); if (l.quiz && l.quiz.opts) ve(l.quiz.opts.length > 2 && new Set(l.quiz.opts).size === l.quiz.opts.length && l.quiz.opts.includes(l.quiz.a) && !/\*/.test(l.quiz.opts.join()), c, l.id, 'pregunta'); }
  MANOS[c].forEach(C => ve(usa.has(C.id) || GRUM[c].some(g => g[1].includes(C.id)), c, C.id, 'no sale en ninguna parte')); const fuera = MANOS[c].filter(C => !usa.has(C.id)).map(C => C.id); console.log(`${c}: ${mn.length} lecciones de manos, ${usa.size} de ${MANOS[c].length} animaciones en el camino${fuera.length ? ' (solo en «Mira la mano»: ' + fuera.join(', ') + ')' : ''}`); }

// 3) Nadie pierde nada: en cada punto del camino, lo que estaba abierto sigue abierto, y el nivel que estaba completo sigue completo
let nP = 0;
for (const c of cursos) {
  P.inst = c; const L = LESSONS[c], V = L.filter(l => !l.mn), vs = [...new Set(V.map(levelOf))]; const mira = (txt, hasta, hechas, skip) => { nP++; P.done = hechas; P.skip = skip; const Q = cuentan(c, P);
    V.slice(0, hasta + 1).forEach(l => ve(unlocked(L.indexOf(l)), c, txt, 'se cierra', l.id)); const nx = nextLesson(); ve(hasta >= V.length || nx.mn || nx === V[hasta], c, txt, 'sigue por', nx.id); vs.forEach(v => { if (V.filter(l => levelOf(l) === v).every(l => hechas[l.id])) ve(Q.filter(l => levelOf(l) === v).every(l => hechas[l.id]), c, txt, 'nivel', v, 'deja de estar completo'); }); };
  for (let k = 0; k <= V.length; k++) mira(`con ${k} hechas`, k, Object.fromEntries(V.slice(0, k).map(l => [l.id, 2])), {});
  for (const v of vs.slice(1)) mira(`empezando en el nivel ${v}`, V.findIndex(l => levelOf(l) === v), {}, Object.fromEntries(V.filter(l => levelOf(l) < v).map(l => [l.id, 1])));
  P.done = {}; P.skip = {}; ve(cuentan(c, P).length === L.length, c, 'quien empieza no las ve todas'); }

// 4) Los dedos del piano, como en los libros
const da = (ms, izq) => { const E = ms.map(m => ({ m:[].concat(m) })); teclaDedos(E, izq); return E.map(e => e.f.join('')).join(' '); }, DO = [60, 62, 64, 65, 67, 69, 71, 72], baja = L => L.map(x => x - 12), DED = [
  ['Do sube', DO, 0, '1 2 3 1 2 3 4 5'], ['Do baja', [...DO].reverse(), 0, '5 4 3 2 1 3 2 1'], ['Re sube', [62, 64, 66, 67, 69, 71, 73, 74], 0, '1 2 3 1 2 3 4 5'], ['Fa sube', [65, 67, 69, 70, 72, 74, 76, 77], 0, '1 2 3 4 1 2 3 4'], ['Do sube con la izquierda', baja(DO), 1, '5 4 3 2 1 3 2 1'], ['y baja', baja(DO).reverse(), 1, '1 2 3 1 2 3 4 5'],
  ['Oda a la alegría', [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], 0, '3 3 4 5 5 4 3 2 1 1 2 3 3 2 2'], ['Estrellita', [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60], 0, '1 1 5 5 5 5 5 4 4 3 3 2 2 1'], ['Para Elisa', [76, 75, 76, 75, 76, 71, 74, 72, 69], 0, '5 4 5 4 5 2 4 3 1'],
  ['Alberti', [48, 55, 52, 55, 48, 55, 52, 55], 1, '5 1 3 1 5 1 3 1'], ['Do, Fa, Sol7, Do', [[60, 64, 67], [60, 65, 69], [59, 65, 67], [60, 64, 67]], 0, '135 135 145 135'], ['arpegio de Do', [60, 64, 67, 72], 0, '1 2 3 5'], ['acorde de Do con la izquierda', [[48, 52, 55]], 1, '531']];
DED.forEach(([n, m, izq, x]) => { const d = da(m, izq); ve(d === x, 'dedos de', n + ':', d, 'y en los libros', x); });

console.log(`${nC} animaciones, ${nM} lecciones de manos, ${nP} puntos del camino y ${DED.length} digitaciones.`, mal.length ? `${mal.length} FALLOS\n` + mal.slice(0, 40).join('\n') : 'Todo bien.'); process.exit(mal.length ? 1 : 0);
