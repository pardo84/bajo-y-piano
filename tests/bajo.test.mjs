// Prueba el borrador de bajo con una mezcla sintética (bajo, bombo, guitarras y voz): node tests/bajo.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), a = t.indexOf('const FFTN = 4096'), b = t.indexOf('function strum(ms, inst)');
const transcribeBass = new Function(t.slice(a, b) + ';return transcribeBass;')();
const sr = 44100, bpm = 110, s = 60 / bpm, roots = [33, 29, 36, 31], bars = 16, n = Math.ceil((bars * 4 * s + 1) * sr), L = new Float32Array(n), R = new Float32Array(n), truth = [];
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const tone = (m, at, d, g, pan, parts) => { const f = 440 * 2 ** ((m - 69) / 12), i0 = Math.round(at * sr), k = Math.round(d * sr); for (let i = 0; i < k && i0 + i < n; i++) { let v = 0; for (let h = 0; h < parts.length; h++) v += parts[h] * Math.sin(2 * Math.PI * f * (h + 1) * i / sr + h); v *= g * Math.min(1, i / 200, (k - i) / 400) * Math.exp(-i / sr * 1.5); L[i0 + i] += v * (1 - pan); R[i0 + i] += v * pan; } };
for (let c = 0; c < bars; c++) for (let j = 0; j < 8; j++) {
  const r = roots[c % 4], at = .5 + (c * 4 + j / 2) * s, m = j === 6 ? r + 7 : r; truth.push([at + s / 4, m]);
  tone(m, at, s / 2 * .95, .3, .5, [1, .8, .5, .3, .2]);
  for (const q of [12, 19, 24]) { tone(r + q, at, s / 2, .16, .15, [1, .9, .8, .6, .5]); tone(r + q, at, s / 2, .16, .85, [1, .7, .8, .5, .5]); }
  if (j % 2 === 0) { tone(r + 36, at, s, .25, .5, [1, .5, .3]); const i0 = Math.round(at * sr); for (let i = 0; i < 12000 && i0 + i < n; i++) { const u = i / sr, v = j % 4 ? (rnd() * 2 - 1) * .5 * Math.exp(-u / .06) : 1.1 * Math.sin(2 * Math.PI * (52 * u + 2.1 * (1 - Math.exp(-u / .03)))) * Math.exp(-u / .11); L[i0 + i] += v; R[i0 + i] += v; } }
}
for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i]); R[i] = Math.tanh(R[i]); }
const r = await transcribeBass({ sampleRate:sr, numberOfChannels:2, duration:n / sr, getChannelData:c => c ? R : L }, null, () => {}, null);
const PC = { Do:0, Re:2, Mi:4, Fa:5, Sol:7, La:9, Si:11 }, T = q => r.off + q * 60 / r.bpm, notes = []; let p = 0;
r.text.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).forEach(w => { const [x, d] = w.split('*'), k = /^(Do|Re|Mi|Fa|Sol|La|Si)([#b]?)/.exec(x), e = d ? +d : 1; if (k) notes.push([T(p), T(p + e), (PC[k[1]] + (k[2] === '#' ? 1 : k[2] ? 11 : 0)) % 12]); p += e; });
const ok = truth.filter(([at, m]) => notes.some(x => x[0] <= at && at < x[1] && x[2] === m % 12)).length / truth.length;
console.log(`Bajo: ${Math.round(ok * 100)} % de aciertos a ${r.bpm} ppm`);
if (ok < .85 || Math.abs(r.bpm - bpm) > 2) { console.error('El borrador de bajo falla'); process.exit(1); }
