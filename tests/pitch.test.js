// Prueba la detección de notas con tonos sintéticos de bajo y piano: node tests/pitch.test.js
const { yin, half } = require('./pitch.js');
const sr = 48000, N = 4096, pc = m => ((Math.round(m) % 12) + 12) % 12;
const kinds = { bajo: [0.2, 1, 0.7, 0.5, 0.3], piano: [1, 0.5, 0.3, 0.2, 0.1, 0.05] };
let fails = 0, total = 0;
for (const [k, parts] of Object.entries(kinds)) {
  const [lo, hi] = k === 'bajo' ? [28, 52] : [48, 84];
  for (let m = lo; m <= hi; m++) {
    const f = 440 * 2 ** ((m - 69) / 12), x = new Float32Array(N);
    for (let i = 0; i < N; i++) { let v = 0; parts.forEach((a, j) => v += a * Math.sin(2 * Math.PI * f * (j + 1) * i / sr + j)); x[i] = 0.2 * v + 0.01 * (Math.random() * 2 - 1); }
    const r = yin(half(x, new Float32Array(N / 2)), sr / 2), dm = r.f ? 69 + 12 * Math.log2(r.f / 440) : NaN;
    total++; if (pc(dm) !== pc(m)) { fails++; console.log(`Fallo: ${k} nota ${m} → ${dm}`); }
  }
}
console.log(`${total - fails} de ${total} notas reconocidas`);
process.exit(fails ? 1 : 0);
