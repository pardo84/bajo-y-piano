// Prueba el separador y la tablatura con una canción sintética (bajo, batería, guitarras y voz; el bajo calla cuatro compases), y que su partitura, de ocho compases, se cuadra con ella: node tests/bajo.test.mjs
import fs from 'node:fs';
const lee = f => fs.readFileSync(new URL('../' + f, import.meta.url)), t = lee('index.html').toString(), a = t.indexOf('// ===== Bajo de una canción'), b = t.indexOf('// Separa el bajo de un audio y, con linea');
const bajoMotor = new Function(t.slice(a, b) + ';return bajoMotor;')(), pesos = lee('bajo.bin');
if (pesos.length !== +/\bPESOS:(\d+)/.exec(t)[1]) { console.error('bajo.bin no es el archivo que espera la app'); process.exit(1); }
const sr = 11025, bpm = 110, s = 60 / bpm, roots = [33, 29, 36, 31], bars = 20, calla = c => c >= 8 && c < 12, n = Math.ceil((bars * 4 * s + 1) * sr), l = new Float32Array(n), r = new Float32Array(n), truth = [];
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const tone = (m, at, d, g, pan, parts) => { const f = 440 * 2 ** ((m - 69) / 12), i0 = Math.round(at * sr), k = Math.round(d * sr); for (let i = 0; i < k && i0 + i < n; i++) { let v = 0; for (let h = 0; h < parts.length && f * (h + 1) < sr / 2; h++) v += parts[h] * Math.sin(2 * Math.PI * f * (h + 1) * i / sr + h); v *= g * Math.min(1, i / 50, (k - i) / 100) * Math.exp(-i / sr * 1.5); l[i0 + i] += v * (1 - pan); r[i0 + i] += v * pan; } };
for (let c = 0; c < bars; c++) for (let j = 0; j < 8; j++) {
  const m0 = roots[c % 4], at = .5 + (c * 4 + j / 2) * s, m = j === 6 ? m0 + 7 : m0;
  if (!calla(c)) { truth.push([at + s / 4, m]); tone(m, at, s / 2 * .95, .3, .5, [1, .8, .5, .3, .2]); }
  for (const q of [24, 28, 31]) { tone(m0 + q, at, s / 2, .1, .15, [1, .9, .8, .6, .5]); tone(m0 + q, at, s / 2, .1, .85, [1, .7, .8, .5, .5]); }
  if (j % 2 === 0) { tone(m0 + 36, at, s, .2, .5, [1, .5, .3]); const i0 = Math.round(at * sr); for (let i = 0; i < 3000 && i0 + i < n; i++) { const u = i / sr, v = j % 4 ? (rnd() * 2 - 1) * .5 * Math.exp(-u / .06) : .9 * Math.sin(2 * Math.PI * (52 * u + 2.1 * (1 - Math.exp(-u / .03)))) * Math.exp(-u / .11); l[i0 + i] += v; r[i0 + i] += v; } }
}
for (let i = 0; i < n; i++) { l[i] = Math.tanh(l[i]); r[i] = Math.tanh(r[i]); }
const P8 = [0, 1, 2, 3, 4, 5, 6, 7], parti = { ini: P8.map(c => c * 4), lar: P8.map(() => 4), notas: P8.flatMap(c => P8.map(j => [c * 4 + j / 2, .5, roots[c % 4] + (j === 6 ? 7 : 0)])), bpm: 100 };
const R = await bajoMotor({ l, r, pesos: pesos.buffer.slice(pesos.byteOffset, pesos.byteOffset + pesos.length), linea: true, parti }, () => {});
const T = q => { const i = Math.min(R.beats.length - 2, Math.floor(q)); return R.off + R.beats[i] + (q - i) * (R.beats[i + 1] - R.beats[i]); }, N = R.notas.map(v => [T(v.b), T(v.b + v.d), v.m]);
const bien = truth.filter(([at, m]) => N.some(x => x[0] <= at && at < x[1] && x[2] === (m < 28 ? m + 12 : m))).length / truth.length, t0 = .5 + 32 * s + .2, t1 = .5 + 48 * s - .1, sobra = N.reduce((q, x) => q + Math.max(0, Math.min(x[1], t1) - Math.max(x[0], t0)), 0) / (t1 - t0);
const y = new Int16Array(R.wav, 44), rms = (p, q) => { let e = 0; for (let i = Math.round(p * sr); i < q * sr; i++) e += y[i] * y[i]; return 10 * Math.log10(e / ((q - p) * sr) + 1e-9); }, baja = rms(.5, .5 + 32 * s) - rms(t0, t1);
console.log(`Bajo: ${Math.round(bien * 100)} % de aciertos a ${R.bpm} ppm; donde calla, escribe el ${Math.round(sobra * 100)} % del tiempo y suena ${baja.toFixed(0)} dB menos`);
if (bien < .85 || Math.abs(R.bpm - bpm) > 2 || sobra > .1 || baja < 10 || y.length !== n) { console.error('La tablatura del bajo falla'); process.exit(1); }
const Q = R.cua, orden = Q.ok ? Q.C.map(([p]) => p < 0 ? '-' : p % 4).join('') : 'no la reconoce', a0 = Q.ok ? Q.off - .5 : 9; console.log(`Partitura sobre la canción: ${orden}, empieza con ${Math.round(a0 * 1000)} ms de diferencia`);
if (orden !== '01230123----01230123' || Q.tr || Math.abs(a0) > .05 || Math.abs(Q.beats[79] - 79 * s) > .06) { console.error('La partitura no se cuadra con la canción'); process.exit(1); }
