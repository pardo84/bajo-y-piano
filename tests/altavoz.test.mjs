// Lo que sale por el altavoz del móvil no cuenta como tocado: tras la cuenta con baquetas suena una canción entera (batería, acordes y hasta
// la melodía que hay que tocar), llega al micrófono tarde, sin graves, algo distorsionada y con el eco del cuarto, y la app la tiene que restar.
// Si nadie toca, no puede dar notas por buenas; si alguien toca encima, las tiene que oír: node tests/altavoz.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const motor = inst => new Function(`let ac = { currentTime:0, sampleRate:48000 }; const P = { inst:'${inst}' }, hz = m => 440 * 2 ** ((m - 69) / 12), pcOf = m => ((Math.round(m) % 12) + 12) % 12, todoSuena = c => c.createGain();
  ${trozo('function yin(x, sr, lo)', '</script>')} ${trozo('function fft(re, im)', '\n}\n')}\n}\n ${trozo('// ===== Lo que sale por el altavoz', '// ===== Micrófono =====')} ${trozo('const RANGO = ', 'window.__mic = Mic;')} return { Mic, ac };`)();
const sr = 24000, hz = m => 440 * 2 ** ((m - 69) / 12), pc = m => ((m % 12) + 12) % 12; let sem = 7; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647;
// Cuerda pulsada (Karplus-Strong)
function pulsa(buf, at, m, dur, vol) {
  const f = hz(m), per = sr / f - .5, N = Math.floor(per), fr = per - N, r = new Float32Array(N + 1), k = Math.max(1, Math.floor(N * .18)); let lp = 0, e = 0; for (let i = 0; i <= N; i++) { lp += .4 * (rnd() * 2 - 1 - lp); r[i] = lp; } const c = r.slice(); for (let i = 0; i <= N; i++) { r[i] = c[i] - c[(i + k) % (N + 1)]; e += r[i] * r[i]; }
  const g = vol / Math.sqrt(e / N), dec = 10 ** (-3 / (3 * f)), a1 = (1 - fr) / (1 + fr), s0 = Math.floor(at * sr); let p = 0, ant = 0, ap = 0, apx = 0; for (let i = 0; i < (dur + .05) * sr && s0 + i < buf.length; i++) { const y = r[p], z = dec * .5 * (y + ant); ant = y; ap = a1 * z + apx - a1 * ap; apx = z; r[p] = ap; p = (p + 1) % N; buf[s0 + i] += y * g * Math.min(1, i / 30) * Math.max(0, Math.min(1, 1 - (i / sr - dur) / .05)); }
}
const paso = (x, f, alto) => { const a = Math.exp(-2 * Math.PI * f / sr); let y = 0; for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; x[i] = alto ? x[i] - y : y; } return x; };
// La canción: negras y corcheas sobre cuatro acordes, con batería, el clic del metrónomo y la misma melodía que hay que tocar
function cancion(base, sec) {
  const N = [], T0 = 1 + 4 * sec; let b = 0; while (b < 48) { const d = [1, .5, .5, 1][Math.floor(rnd() * 4)]; N.push({ b, d, m:base + [0, 2, 4, 5, 7, 9][Math.floor(rnd() * 6)] }); b += d; }
  const n = Math.ceil((T0 + b * sec + 1) * sr), son = new Float32Array(n), toca = new Float32Array(n); N.forEach(x => { x.t = T0 + x.b * sec; pulsa(son, x.t, x.m, x.d * sec * .9, .07); pulsa(toca, x.t + (rnd() - .5) * .04, x.m, x.d * sec * .95, .09); });
  for (let k = 0; k < b; k += 2) for (const m of [[60, 64, 67], [65, 69, 72], [67, 71, 74], [57, 60, 64]][k >> 2 & 3]) pulsa(son, T0 + k * sec, m, 1.9 * sec, .03);
  const pon = (at, f, dur, vol) => { const s0 = Math.floor(at * sr); for (let i = 0; i < dur * 5 * sr && s0 + i < n; i++) son[s0 + i] += f(i / sr) * vol * Math.exp(-i / sr / dur); };
  for (let k = 0; k < 4; k++) { pon(1 + k * sec, () => rnd() * 2 - 1, .024, .2); pon(1 + k * sec, x => Math.sin(2 * Math.PI * (k ? 2000 : 2600) * x), .008, .25); }
  for (let k = 0; k < b * 2; k++) { const at = T0 + k * sec / 2; pon(at, () => rnd() * 2 - 1, .02, .05); if (k % 4 === 0) pon(at, x => Math.sin(2 * Math.PI * (50 * x + 4 * (1 - Math.exp(-x / .03)))), .1, .35); if (k % 4 === 2) pon(at, x => (rnd() * 2 - 1) * .6 + Math.sin(2 * Math.PI * 190 * x), .06, .18); if (k % 2 === 0) pon(at, x => Math.sign(Math.sin(2 * Math.PI * (k % 8 ? 1100 : 1600) * x)), .01, .08); }
  return { N, son, toca, fin:n / sr };
}
// Del altavoz al micrófono: tarda, pierde los graves, distorsiona un poco y deja el eco del cuarto
function altavoz(son, vol, tarda) {
  const x = paso(paso(Float32Array.from(son), 450, true), 450, true), r = Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), y = new Float32Array(x.length), d = Math.round(tarda * sr), eco = Array.from({ length:60 }, (_, i) => [Math.round(sr * (.004 + .1 * rnd())), 0]).map(([k]) => [k, .12 * (rnd() * 2 - 1) * Math.exp(-k / sr / .04)]);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(1.2 * x[i] / r / 6) * vol * 5; for (let i = d; i < y.length; i++) { let s = x[i - d]; for (const [k, a] of eco) if (i - d - k >= 0) s += a * x[i - d - k]; y[i] = s; } return y;
}
const nodo = () => ({ gain:{ value:1 }, connect() {}, disconnect() {}, start() {}, stop() {} }), falso = { sampleRate:48000, createGain:nodo, createAnalyser:nodo, createBufferSource:nodo, createBuffer:() => ({ getChannelData:() => new Float32Array(8) }) };
// Lo que puntúa la app en el juego, oyendo mic mientras suena son (null: con la app callada). Se lee como en el móvil: a 48 kHz y por bloques de 128
function juzga(inst, mic, son, N, fin) {
  const { Mic, ac } = motor(inst), L = N.map(x => ({ ...x })), c = { bien:0, mal:0, nada:0 }; let q = 0; L.forEach((x, i) => { x.w = Math.min(.45, .3, .55 * Math.min(i ? x.t - L[i - 1].t : 9, i < L.length - 1 ? L[i + 1].t - x.t : 9)); });
  const cerca = at => L.reduce((m, x) => { const d = Math.abs(at - x.t); return !x.res && d < x.w && d < (m ? Math.abs(at - m.t) : 9) ? x : m; }, null), pil = Float32Array.from({ length:48000 }, () => (rnd() - .5) * 2e-6), ruido = Float32Array.from({ length:48000 }, () => (rnd() - .5) * .003);
  const lee = (x, p) => ({ connect() {}, disconnect() {}, getFloatTimeDomainData(o) { const e = q * 128; for (let i = 0; i < o.length; i++) { const k = e - 16384 + i; o[i] = k < 0 ? 0 : (x && x[k >> 1] || 0) + p[k % 48000]; } } });
  Mic.prep(48000); Mic.an = nodo(); Mic.eco = Mic.oidos(falso); Mic.eco.a = lee(son, pil); Mic.eco.b = lee(son, pil); Mic.reset(); Mic.noise = .003; Mic.dura = inst === 'bajo' || inst === 'piano'; Mic.an = lee(mic, ruido); Mic.want = (at, ya) => { const x = cerca(at); return x && (!ya || Math.abs(at - x.t) < .15) ? x.m : null; };
  Mic.subs.add(ev => { if (ev.kind !== 'note') return; const x = cerca(ev.t); if (x && !(ev.soft && pc(ev.m) !== pc(x.m))) x.res = pc(ev.m) === pc(x.m) ? 'bien' : 'mal'; });
  for (let k = 0; k / 60 < fin; k++) { q = Math.floor(k / 60 * 375); ac.currentTime = q * 128 / 48000; Mic.tick(); } L.forEach(x => c[x.res || 'nada']++); return c;
}
let mal = 0; const di = c => `${c.bien} por buenas y ${c.mal} por malas`;
for (const [inst, base, vol, tarda] of [['bajo', 33, .1, .06], ['guitarra', 52, .05, .15], ['ukelele', 64, .1, .1], ['piano', 60, .15, .2]]) {
  const { N, son, toca, fin } = cancion(base, .55), oye = altavoz(son, vol, tarda), grave = paso(Float32Array.from(toca), 90, true), los2 = grave.map((v, i) => v + oye[i]), nadie = juzga(inst, oye, son, N, fin), con = juzga(inst, los2, son, N, fin), solo = juzga(inst, grave, null, N, fin);
  console.log(`${inst}, ${N.length} notas. Suena el altavoz y nadie toca: ${di(nadie)}. Se toca encima: ${di(con)}. Se toca con la app callada: ${di(solo)}`);
  if (nadie.bien + nadie.mal > 1 || con.bien < N.length * .9 || con.mal > 2 || solo.bien < N.length * .95 || solo.mal > 1) mal++;
}
if (mal) { console.log('MAL: el altavoz cuenta como tocado, o tapa lo que se toca'); process.exit(1); }
console.log('El altavoz no cuenta');
