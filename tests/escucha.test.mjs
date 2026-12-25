// Prueba la escucha de la práctica: alguien toca una melodía (con cuerdas que siguen sonando, el clic del metrónomo y algunas
// notas equivocadas) y la app tiene que decir qué nota era y cuándo: node tests/escucha.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const { Mic, P, hora } = new Function(`let ac = { currentTime:0 }; const P = { inst:'bajo' }, hz = m => 440 * 2 ** ((m - 69) / 12), pcOf = m => ((Math.round(m) % 12) + 12) % 12;
  ${trozo('function yin(x, sr, lo)', '</script>')} ${trozo('function fft(re, im)', '\n}\n')}\n}\n ${trozo('const RANGO = ', 'window.__mic = Mic;')} return { Mic, P, hora: v => { ac.currentTime = v; } };`)();
const sr = 48000, pc = m => m % 12; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const CUERDAS = { bajo:[28, 33, 38, 43], guitarra:[40, 45, 50, 55, 59, 64], ukelele:[67, 60, 64, 69], piano:null };
// Cuerda pulsada (Karplus-Strong)
function pulsa(buf, at, m, dur, inst) {
  const f = 440 * 2 ** ((m - 69) / 12), per = sr / f - .5, N = Math.floor(per), fr = per - N, r = new Float32Array(N + 1), k = Math.floor(N * .18); let lp = 0, e = 0;
  for (let i = 0; i <= N; i++) { lp += (inst === 'bajo' ? .25 : .5) * (rnd() * 2 - 1 - lp); r[i] = lp; } const c = r.slice(); for (let i = 0; i <= N; i++) { r[i] = c[i] - c[(i + k) % (N + 1)]; e += r[i] * r[i]; }
  const g = .09 * (.85 + .3 * rnd()) / Math.sqrt(e / N), dec = 10 ** (-3 / ((inst === 'ukelele' ? 1.6 : 3.5) * f)), a1 = (1 - fr) / (1 + fr), s0 = Math.floor(at * sr); let p = 0, prev = 0, ap = 0, apx = 0;
  for (let i = 0; i < (dur + .05) * sr && s0 + i < buf.length; i++) { const y = r[p], z = dec * .5 * (y + prev); prev = y; ap = a1 * z + apx - a1 * ap; apx = z; r[p] = ap; p = (p + 1) % N; buf[s0 + i] += y * g * Math.min(1, i / 60) * Math.max(0, Math.min(1, 1 - (i / sr - dur) / .05)); }
}
let mal = 0;
for (const inst of Object.keys(CUERDAS)) {
  P.inst = inst; const sec = .6, S = CUERDAS[inst], N = []; let b = 0, c = 0;
  while (N.length < 48) { // paseo por las cuerdas: negras, corcheas y algún silencio
    const d = [1, .5, .5, 1, .5][Math.floor(rnd() * 5)]; if (rnd() < .1) { b += .5; continue; }
    c = S ? Math.max(0, Math.min(S.length - 1, c + Math.floor(rnd() * 3) - 1)) : 0; const f = S ? Math.floor(rnd() * 5) : [0, 2, 4, 5, 7, 9, 11, 12][Math.floor(rnd() * 8)]; N.push({ b, d, c, m:(S ? S[c] : 60) + f }); b += d;
  }
  N.forEach(n => { n.toca = rnd() < .2 ? n.m + [1, -1, 2, 5, 3][Math.floor(rnd() * 5)] : n.m; n.at = 1 + n.b * sec + (rnd() - .5) * .04; });
  const fin = 1 + b * sec + 1.5, buf = new Float32Array(Math.ceil(fin * sr));
  N.forEach((n, i) => { const j = S ? N.findIndex((x, k) => k > i && x.c === n.c) : i + 1; pulsa(buf, n.at, n.toca, S ? ((j > i ? N[j].at : fin) - n.at) : n.d * sec * .92, inst); });
  { let y = 0, x1 = 0; const a = 1 / (1 + 2 * Math.PI * 90 / sr); for (let i = 0; i < buf.length; i++) { const x = buf[i]; y = a * (y + x - x1); x1 = x; buf[i] = y + (rnd() - .5) * .003; } } // un móvil casi no oye los graves
  for (let k = 0; k * sec + 1 < fin; k++) for (let i = 0, s0 = Math.floor((1 + k * sec) * sr); i < .045 * sr && s0 + i < buf.length; i++) buf[s0 + i] += .02 * Math.sign(Math.sin(2 * Math.PI * (k % 4 ? 1100 : 1600) * i / sr)) * Math.exp(-i / sr / .01);
  N.forEach((n, i) => { const g = Math.min(i ? n.b - N[i - 1].b : 9, i < N.length - 1 ? N[i + 1].b - n.b : 9); n.w = Math.min(.45, .6 * sec, .55 * g * sec); });
  const cerca = at => N.reduce((m, n) => { const d = Math.abs(at - 1 - n.b * sec); return !n.res && d < n.w && d < (m ? Math.abs(at - 1 - m.b * sec) : 9) ? n : m; }, null);
  let ahora = 0; Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = buf[e - o.length + i] || 0; } };
  Mic.want = at => { const n = cerca(at); return n ? n.m : null; }; let error = 0;
  const oye = ev => { if (ev.kind !== 'note') return; const n = cerca(ev.t); if (!n || (ev.soft && pc(ev.m) !== pc(n.m))) return; n.res = pc(ev.m) === pc(n.m) ? 'bien' : 'mal'; error = Math.max(error, n.res === 'bien' ? Math.abs(ev.t - n.at) : 0); };
  Mic.subs.add(oye); for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); } Mic.subs.delete(oye);
  const B = N.filter(n => n.toca === n.m), M = N.filter(n => n.toca !== n.m), ok = B.filter(n => n.res === 'bien').length, inj = B.filter(n => n.res === 'mal').length, cue = M.filter(n => n.res === 'bien').length;
  console.log(`${inst}: ${ok} de ${B.length} notas bien tocadas reconocidas (${inj} dadas por malas); ${cue} de ${M.length} equivocadas dadas por buenas; desvío máximo ${Math.round(error * 1000)} ms`);
  if (ok < B.length * .95 || inj > 1 || cue > 1 || error > .06) mal++;
}
if (mal) { console.error('La escucha falla'); process.exit(1); }
