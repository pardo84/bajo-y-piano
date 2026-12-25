// Prueba del ajedrez: reglas (recuento exacto de jugadas, «perft») y que todos los problemas tengan solución.
// Uso: node tests/chess.test.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = html.indexOf('// ===== Ajedrez: reglas completas ====='), b = html.indexOf('// Dibujo de las piezas');
const E = new Function('const LESSONS = {}, I18N = { ca:{} };\n' + html.slice(a, b) +
  ';return { LESSONS, TRAIN, CLEVELS, START_POS, chessPos, mkState, genMoves, makeMove, gameStatus, inCheck, moveStr, mateIn2Moves, aiMove, insufficient, posKey, sqIdx };')();
let bad = 0;
const fail = m => { bad++; console.log('FALLO', m); };
const perft = (st, d) => d === 0 ? 1 : E.genMoves(st).reduce((n, m) => n + perft(E.makeMove(st, m), d - 1), 0);
[['inicial', E.START_POS, 'KQkq', [20, 400, 8902]],
 ['kiwipete', 'ra8 ke8 rh8 pa7 pc7 pd7 qe7 pf7 bg7 ba6 nb6 pe6 nf6 pg6 Pd5 Ne5 pb4 Pe4 Nc3 Qf3 ph3 Pa2 Pb2 Pc2 Bd2 Be2 Pf2 Pg2 Ph2 Ra1 Ke1 Rh1', 'KQkq', [48, 2039]],
 ['posición 3', 'Ka5 Pb5 rh5 pf4 kh4 Rb4 pc7 pd6 Pe2 Pg2', '', [14, 191, 2812]]
].forEach(([n, pos, cr, want]) => want.forEach((w, d) => { const got = perft(E.mkState(E.chessPos(pos), 'w', cr), d + 1); if (got !== w) fail(`perft ${n} profundidad ${d + 1}: ${got} (esperado ${w})`); }));
for (const l of [...E.LESSONS.ajedrez, ...E.TRAIN]) {
  if (!l.train && (!l.lvl || l.lvl > E.CLEVELS.length)) fail(l.id + ' sin nivel');
  if (l.type === 'cpuzzle') l.puzzles.forEach((x, k) => {
    const z = typeof x === 'string' ? { p:x } : x, goal = z.goal || l.goal, st = E.mkState(E.chessPos(z.p), 'w', z.cr || '', z.ep);
    if (E.inCheck(st.b, 'b')) fail(`${l.id}/${k}: las negras ya están en jaque`);
    const ms = E.genMoves(st), ok = goal === 'mate2' ? E.mateIn2Moves(st) : ms.filter(m => { const n = E.makeMove(st, m);
      return goal === 'check' ? E.inCheck(n.b, 'b') : goal === 'mate' ? E.gameStatus(n) === 'mate' : goal === 'promote' ? m.pr : z.sol.includes(E.moveStr(m)); });
    if (!ok.length) fail(`${l.id}/${k}: sin solución (${goal})`);
    if (z.sol && ok.length !== z.sol.length) fail(`${l.id}/${k}: alguna solución no es legal`);
    // La explicación nombra piezas que están de verdad en esa casilla (también en los problemas reflejados)
    for (const [, pz, sq] of (z.why || '').matchAll(/(dama|torre|alfil|caballo|rey|peón) de ([a-h][1-8])/g)) if ((st.b[E.sqIdx(sq)] || '').toLowerCase() !== { dama:'q', torre:'r', alfil:'b', caballo:'n', rey:'k', 'peón':'p' }[pz]) fail(`${l.id}/${k}: no hay ${pz} en ${sq}: «${z.why}»`);
    if (goal === 'mate2' && ms.some(m => E.gameStatus(E.makeMove(st, m)) === 'mate')) fail(`${l.id}/${k}: tiene mate en 1`);
  });
  if (l.type === 'cline') { let st = E.mkState(E.chessPos(E.START_POS), 'w', 'KQkq');
    l.moves.split(' ').forEach(s => { const m = E.genMoves(st).find(x => E.moveStr(x) === s); if (!m) fail(`${l.id}: ${s} no es legal`); else st = E.makeMove(st, m); }); }
}
// Tablas por falta de piezas y posiciones repetidas
[['Kg1 kg8', true], ['Kg1 Nc3 kg8', true], ['Kg1 Bf1 kg8 bc8', true], ['Kg1 Bf1 kg8 bf8', false], ['Kg1 Rf1 kg8', false], ['Kg1 Pa2 kg8', false]].forEach(([pos, w]) => { if (E.insufficient(E.chessPos(pos)) !== w) fail(`piezas insuficientes en «${pos}»: se esperaba ${w}`); });
{ const k = (pos, ep) => E.posKey(E.mkState(E.chessPos(pos), 'b', '', ep)); // comer al paso solo distingue la posición si se puede hacer
  if (k('Kg1 Pe4 kg8 pa5', 'e3') !== k('Kg1 Pe4 kg8 pa5')) fail('la posición cambia por una captura al paso imposible');
  if (k('Kg1 Pe4 kg8 pd4', 'e3') === k('Kg1 Pe4 kg8 pd4')) fail('la posición no distingue una captura al paso posible'); }
// El móvil da mate con dama, en difícil y en medio, y con torre, en medio, sin repetir jugadas
let n = 0;
for (const [lv, pos] of [[3, 'Ke1 Qd1 ke5'], [2, 'Ke1 Qd1 ke5'], [2, 'Ke1 Ra1 ke5']]) { let st = E.mkState(E.chessPos(pos), 'w'), h = 0, end; const reps = { [E.posKey(st)]:1 };
  while (!end && h < 100) { st = E.makeMove(st, E.aiMove(st, st.turn === 'w' ? lv : 2, st.turn === 'w' ? reps : null)); h++; const k = E.posKey(st); reps[k] = (reps[k] || 0) + 1; end = E.gameStatus(st) || (reps[k] > 2 ? 'rep' : null); }
  if (end !== 'mate') fail(`el móvil no da mate con «${pos}» en el nivel ${lv}: ${end}`); if (lv === 3) n = h; }
console.log(`${E.LESSONS.ajedrez.length} lecciones de ajedrez en ${E.CLEVELS.length} niveles · ${E.TRAIN.reduce((n, l) => n + l.puzzles.length, 0)} mates típicos · mate con dama en ${n} medias jugadas`);
console.log(bad ? `${bad} fallos` : 'Todo correcto');
process.exit(bad ? 1 : 0);
