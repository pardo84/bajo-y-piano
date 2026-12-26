// Prueba la escucha de la práctica: alguien toca una melodía (con cuerdas que siguen sonando, el clic del metrónomo y algunas
// notas equivocadas) y la app tiene que decir qué nota era y cuándo. También con el instrumento desafinado o muy flojo, y tiene que
// darse cuenta de que lo que falla es el sonido: node tests/escucha.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const { Mic, P, hora, diagno } = new Function(`let ac = { currentTime:0 }; const P = { inst:'bajo' }, hz = m => 440 * 2 ** ((m - 69) / 12), pcOf = m => ((Math.round(m) % 12) + 12) % 12;
  ${trozo('function yin(', '</script>')} ${trozo('function fft(re, im)', '\n}\n')}\n}\n ${trozo('const RANGO = ', 'window.__mic = Mic;')} ${trozo('function diagno() {', 'window.__diagno')} return { Mic, P, diagno, hora: v => { ac.currentTime = v; } };`)();
const sr = 48000, pc = m => m % 12; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const CUERDAS = { bajo:[28, 33, 38, 43], guitarra:[40, 45, 50, 55, 59, 64], ukelele:[67, 60, 64, 69], piano:null };
// Cuerda pulsada (Karplus-Strong)
function pulsa(buf, at, m, dur, inst, ap0 = .05) { // ap0: lo que tarda en apagarse
  const f = 440 * 2 ** ((m - 69) / 12), per = sr / f - .5, N = Math.floor(per), fr = per - N, r = new Float32Array(N + 1), k = Math.floor(N * .18); let lp = 0, e = 0;
  for (let i = 0; i <= N; i++) { lp += (inst === 'bajo' ? .25 : .5) * (rnd() * 2 - 1 - lp); r[i] = lp; } const c = r.slice(); for (let i = 0; i <= N; i++) { r[i] = c[i] - c[(i + k) % (N + 1)]; e += r[i] * r[i]; }
  const g = .09 * (.85 + .3 * rnd()) / Math.sqrt(e / N), dec = 10 ** (-3 / ((inst === 'ukelele' ? 1.6 : 3.5) * f)), a1 = (1 - fr) / (1 + fr), s0 = Math.floor(at * sr); let p = 0, prev = 0, ap = 0, apx = 0;
  for (let i = 0; i < (dur + ap0) * sr && s0 + i < buf.length; i++) { const y = r[p], z = dec * .5 * (y + prev); prev = y; ap = a1 * z + apx - a1 * ap; apx = z; r[p] = ap; p = (p + 1) % N; buf[s0 + i] += y * g * Math.min(1, i / 60) * Math.max(0, Math.min(1, 1 - (i / sr - dur) / ap0)); }
}
let mal = 0;
// de: semitonos que está desafinado; niv: lo fuerte que llega; ce: la única cuerda desafinada; que: lo que tiene que decir la app
for (const { inst, de = 0, niv = 1, ce, que, d } of [...Object.keys(CUERDAS).map(inst => ({ inst })), { inst:'bajo', de:-.45, que:'afina', d:-.45 }, { inst:'guitarra', de:.4, que:'afina', d:.4 }, { inst:'bajo', de:-1, que:'afina', d:-1 }, { inst:'bajo', de:-.5, ce:1, que:'afina', d:-.5 }, { inst:'bajo', niv:.12 }, { inst:'guitarra', niv:.06 }]) {
  P.inst = inst; const sec = .6, S = CUERDAS[inst], N = []; let b = 0, c = 0;
  while (N.length < 48) { // paseo por las cuerdas: negras, corcheas y algún silencio
    const d = [1, .5, .5, 1, .5][Math.floor(rnd() * 5)]; if (rnd() < .1) { b += .5; continue; }
    c = S ? Math.max(0, Math.min(S.length - 1, c + Math.floor(rnd() * 3) - 1)) : 0; const f = S ? Math.floor(rnd() * 5) : [0, 2, 4, 5, 7, 9, 11, 12][Math.floor(rnd() * 8)]; N.push({ b, d, c, m:(S ? S[c] : 60) + f }); b += d;
  }
  N.forEach((n, i) => { n.toca = rnd() < .2 && (!de || i > 6) ? n.m + [1, -1, 2, 5, 3][Math.floor(rnd() * 5)] : n.m; n.at = 1 + n.b * sec + (rnd() - .5) * .04; }); // desafinado, las primeras son buenas: el oído se hace al instrumento
  const fin = 1 + b * sec + 1.5, buf = new Float32Array(Math.ceil(fin * sr));
  N.forEach((n, i) => { const j = S ? N.findIndex((x, k) => k > i && x.c === n.c) : i + 1; pulsa(buf, n.at, n.toca + (ce == null || ce === n.c ? de : 0), S ? ((j > i ? N[j].at : fin) - n.at) : n.d * sec * .92, inst); });
  { let y = 0, x1 = 0; const a = 1 / (1 + 2 * Math.PI * 90 / sr); for (let i = 0; i < buf.length; i++) { const x = buf[i]; y = a * (y + x - x1); x1 = x; buf[i] = y * niv + (rnd() - .5) * .003 * Math.min(1, niv * 2); } } // un móvil casi no oye los graves
  for (let k = 0; k * sec + 1 < fin; k++) for (let i = 0, s0 = Math.floor((1 + k * sec) * sr); i < .045 * sr && s0 + i < buf.length; i++) buf[s0 + i] += .02 * niv * Math.sign(Math.sin(2 * Math.PI * (k % 4 ? 1100 : 1600) * i / sr)) * Math.exp(-i / sr / .01);
  N.forEach((n, i) => { const g = Math.min(i ? n.b - N[i - 1].b : 9, i < N.length - 1 ? N[i + 1].b - n.b : 9); n.w = Math.min(.45, .6 * sec, .55 * g * sec); });
  const cerca = at => N.reduce((m, n) => { const d = Math.abs(at - 1 - n.b * sec); return !n.res && d < n.w && d < (m ? Math.abs(at - 1 - m.b * sec) : 9) ? n : m; }, null);
  let ahora = 0; const son = diagno(); Mic.olvida(); Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = buf[e - o.length + i] || 0; } };
  Mic.want = at => { const n = cerca(at); return n ? n.m : null; }; let error = 0;
  const oye = ev => { if (ev.kind === 'afina') { const n = N.find(n => n.tt === ev.t); if (n) son.afina(S ? n.c : null, n.m, ev.d); } if (ev.kind !== 'note') return; const n = cerca(ev.t); if (!n || (ev.soft && pc(ev.m) !== pc(n.m))) return; n.res = pc(ev.m) === pc(n.m) ? 'bien' : 'mal'; if (!ev.soft) { n.tt = ev.t; son.oye(n.res === 'bien', ev.n, ev.rota, 0); } error = Math.max(error, n.res === 'bien' ? Math.abs(ev.t - n.at) : 0); };
  Mic.subs.add(oye); for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); } Mic.subs.delete(oye);
  const B = N.filter(n => n.toca === n.m), M = N.filter(n => n.toca !== n.m), ok = B.filter(n => n.res === 'bien').length, inj = B.filter(n => n.res === 'mal').length, cue = M.filter(n => n.res === 'bien').length;
  N.forEach(n => { if (!n.res) son.nada(0); }); const q = son.que(Mic.noise), entero = Math.abs(de) > .75, avisa = que ? q && q.k === que && Math.abs(q.d - d) < .2 && (q.c == null) === (ce == null) : !q;
  console.log(`${inst}${de ? ` ${de > 0 ? '+' : ''}${de}${ce == null ? '' : ' en una cuerda'}` : niv < 1 ? ' muy flojo' : ''}: ${ok} de ${B.length} notas bien tocadas reconocidas (${inj} dadas por malas); ${cue} de ${M.length} equivocadas dadas por buenas; desvío máximo ${Math.round(error * 1000)} ms; aviso: ${q ? [q.k, q.c, q.d && q.d.toFixed(2)].filter(x => x != null).join(' ') : 'ninguno'}`);
  if (!avisa || (entero ? ok > 1 : ok < B.length * .95 || inj > 1 || cue > 1) || error > .06) mal++;
}
// Piano: además de qué tecla es, cuánto se mantiene. Unas se aguantan casi toda la nota y otras se sueltan antes de lo que pide la app
seed = 11;
{
  const aguanta = new Function('mode', trozo('const saltoS = ', '\n') + ' return aguanta;')('mic'), sec = .75, N = []; let b = 0, i = 5; P.inst = 'piano';
  while (N.length < 60) {
    const d = [1, 1, 2, .5, 2, 1.5][Math.floor(rnd() * 6)], D = d * sec, pide = aguanta(D), corta = pide > .15 && rnd() < .35; i = Math.max(0, Math.min(12, i + Math.floor(rnd() * 5) - 2));
    N.push({ b, d, pide, corta, m:[48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69][i], at:1 + b * sec + (rnd() - .5) * .04, dur:corta ? Math.max(.1, pide * (.3 + .4 * rnd())) : D * (.82 + .14 * rnd()) }); b += d;
  }
  // Cuerda de piano: dos cuerdas casi afinadas por tecla, armónicos algo altos que se apagan a distinta velocidad y un apagador que las corta al soltar
  const fin = 1 + b * sec + 1.5, buf = new Float32Array(Math.ceil(fin * sr));
  N.forEach(n => { const f = 440 * 2 ** ((n.m - 69) / 12), g = .07 * (.6 + .8 * rnd()), s0 = Math.floor(n.at * sr), L = Math.floor((n.dur + .5) * sr);
    for (let h = 1; h <= 10; h++) for (const de of [-.00035, .00035]) { const w = 2 * Math.PI * f * h * Math.sqrt(1 + 4e-4 * h * h) * (1 + de) / sr, A = g * .5 / h ** 1.3, q = Math.exp(-1 / (sr * 2.2 / h ** .7)), fi = rnd() * 6.28; let e = 1; if (w > 2.6) break;
      for (let k = 0; k < L && s0 + k < buf.length; k++) { e *= q; const s = k / sr - n.dur; buf[s0 + k] += A * Math.sin(w * k + fi) * e * Math.min(1, k / 90) * (s > 0 ? Math.exp(-s / .03) : 1); } }
    for (let k = 0; k < .012 * sr; k++) buf[s0 + k] += g * .5 * (rnd() - .5) * (1 - k / (.012 * sr)); });
  for (let i = 0; i < buf.length; i++) buf[i] += (rnd() - .5) * .003;
  for (let k = 0; k * sec + 1 < fin; k++) for (let i = 0, s0 = Math.floor((1 + k * sec) * sr); i < .045 * sr && s0 + i < buf.length; i++) buf[s0 + i] += .02 * Math.sign(Math.sin(2 * Math.PI * (k % 4 ? 1100 : 1600) * i / sr)) * Math.exp(-i / sr / .01);
  const cerca = at => N.reduce((m, n) => { const d = Math.abs(at - 1 - n.b * sec); return !n.oida && d < .3 && d < (m ? Math.abs(at - 1 - m.b * sec) : 9) ? n : m; }, null);
  let ahora = 0, man = null; Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.dura = true; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = buf[e - o.length + i] || 0; } }; Mic.want = (at, ya) => { const n = cerca(at); return n && (!ya || Math.abs(at - 1 - n.b * sec) < .15) ? n.m : null; };
  const suelta = at => { if (man) { man.fin = at; man = null; } }, oye = ev => { if (ev.kind === 'off' && man && pc(man.m) === pc(ev.m)) suelta(ev.t); if (ev.kind !== 'note') return; const n = cerca(ev.t); if (n && pc(ev.m) === pc(n.m)) { suelta(ev.t); n.oida = ev.t; man = n; } };
  Mic.subs.add(oye); for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); } Mic.subs.delete(oye); Mic.dura = false;
  const V = N.filter(n => n.oida && n.pide), esCorta = n => n.fin != null && n.fin - Math.min(n.oida, 1 + n.b * sec) < n.pide, L = V.filter(n => !n.corta), C = V.filter(n => n.corta), falsas = L.filter(esCorta).length, vistas = C.filter(esCorta).length;
  console.log(`piano, cuánto se mantiene la tecla: ${N.filter(n => n.oida).length} de ${N.length} notas oídas; ${falsas} de ${L.length} mantenidas dadas por cortas; ${vistas} de ${C.length} cortas reconocidas`);
  if (V.length < N.filter(n => n.pide).length - 2 || C.length < 10 || falsas > 1 || vistas < C.length * .9) mal++;
}
// Bajo: lo mismo con una cuerda pulsada. Hay notas cortadas antes de tiempo, notas repetidas (el dedo para la cuerda un instante) y
// repetidas que no se tocan: la cuerda sigue sonando y no se puede dar por tocada otra vez
seed = 11;
{
  const aguanta = new Function('mode', trozo('const saltoS = ', '\n') + ' return aguanta;')('mic'), sec = .75, N = [], E = [28, 29, 31, 33, 35, 36, 38, 40, 41, 43, 45, 47, 48]; let b = 0, i = 4; P.inst = 'bajo';
  while (N.length < 72) {
    const d = [1, 1, 2, .5, 2, 1.5][Math.floor(rnd() * 6)], D = d * sec, pide = aguanta(D), ant = N[N.length - 1], rep = ant && rnd() < .45, no = rep && !ant.no && !ant.corta && rnd() < .5, corta = !no && pide > .15 && rnd() < .35; if (!rep) i = Math.max(0, Math.min(12, i + Math.floor(rnd() * 5) - 2));
    N.push({ b, d, pide, corta, no, m:E[i], at:1 + b * sec + (rnd() - .5) * .04, dur:corta ? Math.max(.1, pide * (.3 + .4 * rnd())) : D * (.82 + .14 * rnd()) }); b += d;
  }
  const fin = 1 + b * sec + 1.5, buf = new Float32Array(Math.ceil(fin * sr)), S = CUERDAS.bajo, cuerda = m => S.filter(s => s <= m).length;
  N.forEach((n, k) => { if (n.no) return; let j = k + 1, dur = n.dur; if (N[j] && N[j].no) { dur = N[j].at + N[j].dur - n.at; j++; } const y = N[j], pega = y && cuerda(y.m) === cuerda(n.m) && y.at - n.at - dur < .05; if (pega) dur = y.at - n.at - .02; pulsa(buf, n.at, n.m, dur, 'bajo', pega ? .015 : .05); });
  { let y = 0, x1 = 0; const a = 1 / (1 + 2 * Math.PI * 90 / sr); for (let i = 0; i < buf.length; i++) { const x = buf[i]; y = a * (y + x - x1); x1 = x; buf[i] = y + (rnd() - .5) * .003; } }
  for (let k = 0; k * sec + 1 < fin; k++) for (let i = 0, s0 = Math.floor((1 + k * sec) * sr); i < .045 * sr && s0 + i < buf.length; i++) buf[s0 + i] += .02 * Math.sign(Math.sin(2 * Math.PI * (k % 4 ? 1100 : 1600) * i / sr)) * Math.exp(-i / sr / .01);
  const cerca = at => N.reduce((m, n) => { const d = Math.abs(at - 1 - n.b * sec); return !n.oida && d < .3 && d < (m ? Math.abs(at - 1 - m.b * sec) : 9) ? n : m; }, null);
  let ahora = 0, man = null; Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.dura = true; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = buf[e - o.length + i] || 0; } }; Mic.want = (at, ya) => { const n = cerca(at); return n && (!ya || Math.abs(at - 1 - n.b * sec) < .15) ? n.m : null; };
  const suelta = at => { if (man) { man.fin = at; man = null; } }, oye = ev => { if (ev.kind === 'off' && man && pc(man.m) === pc(ev.m)) suelta(ev.t); if (ev.kind !== 'note') return; const n = cerca(ev.t); if (n && pc(ev.m) === pc(n.m)) { suelta(ev.t); n.oida = ev.t; man = n; } };
  Mic.subs.add(oye); for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); } Mic.subs.delete(oye); Mic.dura = false;
  const T = N.filter(n => !n.no), NO = N.filter(n => n.no), V = T.filter(n => n.oida && n.pide), esCorta = n => n.fin != null && n.fin - Math.min(n.oida, 1 + n.b * sec) < n.pide, L = V.filter(n => !n.corta), C = V.filter(n => n.corta), oidas = T.filter(n => n.oida).length, falsas = L.filter(esCorta).length, vistas = C.filter(esCorta).length, gratis = NO.filter(n => n.oida).length;
  console.log(`bajo, cuánto se mantiene la nota: ${oidas} de ${T.length} notas oídas; ${falsas} de ${L.length} mantenidas dadas por cortas; ${vistas} de ${C.length} cortas reconocidas; ${gratis} de ${NO.length} repetidas sin tocar dadas por buenas`);
  if (oidas < T.length - 2 || C.length < 10 || NO.length < 5 || falsas > 1 || vistas < C.length * .9 || gratis > 1) mal++;
}
// Varias cuerdas que se quedan sonando no son ruido de fondo: si la app las toma por ruido, sube el listón y deja de oír las notas
seed = 11;
for (const inst of ['bajo', 'guitarra']) {
  P.inst = inst; const fin = 16, buf = new Float32Array(fin * sr), aprende = b => { let ahora = 0, max = 0; Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.want = null; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = b[e - o.length + i] || 0; } }; for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); max = Math.max(max, Mic.noise); } return max; };
  for (let at = .5; at < fin - 3; at += 3) CUERDAS[inst].forEach((m, k) => pulsa(buf, at + k * .02, m, 2.9, inst)); let e = 0; for (const v of buf) e += v * v; const g = .012 / Math.sqrt(e / buf.length), cuerdas = aprende(buf.map(v => v * g + (rnd() - .5) * .003)), ruido = aprende(buf.map(() => (rnd() - .5) * .035));
  console.log(`${inst}, ruido de fondo que aprende: ${cuerdas.toFixed(4)} con las cuerdas sonando y ${ruido.toFixed(4)} con ruido de verdad`);
  if (cuerdas > .005 || ruido < .006) mal++;
}
if (mal) { console.error('La escucha falla'); process.exit(1); }
