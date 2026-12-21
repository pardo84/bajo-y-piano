// Prueba del ajedrez: reglas (recuento exacto de jugadas, «perft») y que todos los problemas tengan solución.
// Uso: node tests/chess.test.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = html.indexOf('// ===== Ajedrez: reglas completas ====='), b = html.indexOf('// Dibujo de las piezas');
const E = new Function('const LESSONS = {};\n' + html.slice(a, b) +
  ';return { LESSONS, TRAIN, CLEVELS, START_POS, chessPos, mkState, genMoves, makeMove, gameStatus, inCheck, moveStr, mateIn2Moves, aiMove };')();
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
    if (goal === 'mate2' && ms.some(m => E.gameStatus(E.makeMove(st, m)) === 'mate')) fail(`${l.id}/${k}: tiene mate en 1`);
  });
  if (l.type === 'cline') { let st = E.mkState(E.chessPos(E.START_POS), 'w', 'KQkq');
    l.moves.split(' ').forEach(s => { const m = E.genMoves(st).find(x => E.moveStr(x) === s); if (!m) fail(`${l.id}: ${s} no es legal`); else st = E.makeMove(st, m); }); }
}
// El móvil da mate con dama y rey contra rey
let st = E.mkState(E.chessPos('Ke1 Qd1 ke5'), 'w'), n = 0;
while (!E.gameStatus(st) && n < 80) { st = E.makeMove(st, E.aiMove(st, st.turn === 'w' ? 3 : 2)); n++; }
if (E.gameStatus(st) !== 'mate') fail('el móvil no da mate con dama: ' + E.gameStatus(st));
console.log(`${E.LESSONS.ajedrez.length} lecciones de ajedrez en ${E.CLEVELS.length} niveles · ${E.TRAIN.reduce((n, l) => n + l.puzzles.length, 0)} mates típicos · mate con dama en ${n} medias jugadas`);
console.log(bad ? `${bad} fallos` : 'Todo correcto');
process.exit(bad ? 1 : 0);
