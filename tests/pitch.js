// Detección de tono (YIN). Se usa en la app (copiado en index.html) y en las pruebas.
function yin(x, sr, lo, min) {
  const n = x.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += x[i] * x[i];
  const rms = Math.sqrt(s / n);
  if (rms < (min || 0.004)) return { f: 0, rms, c: 0 };
  const maxTau = Math.min(Math.floor(sr / (lo || 35)), n >> 1);
  const minTau = Math.max(2, Math.floor(sr / 1300));
  const W = n - maxTau;
  const d = new Float32Array(maxTau + 1);
  for (let t = 1; t <= maxTau; t++) {
    let a = 0;
    for (let i = 0; i < W; i++) { const v = x[i] - x[i + t]; a += v * v; }
    d[t] = a;
  }
  d[0] = 1;
  let run = 0;
  for (let t = 1; t <= maxTau; t++) { run += d[t]; d[t] = run ? d[t] * t / run : 1; }
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (d[t] < 0.15) { while (t + 1 <= maxTau && d[t + 1] < d[t]) t++; tau = t; break; }
  }
  if (tau < 0) {
    let best = minTau;
    for (let t = minTau; t <= maxTau; t++) if (d[t] < d[best]) best = t;
    if (d[best] > 0.35) return { f: 0, rms, c: 1 - d[best] };
    tau = best;
  }
  let bt = tau;
  if (tau > 1 && tau < maxTau) {
    const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b;
    if (den) bt = tau + (a - c) / (2 * den);
  }
  return { f: sr / bt, rms, c: 1 - d[tau] };
}
// Reduce a la mitad la frecuencia de muestreo (media de pares) para ahorrar cálculo.
function half(raw, out) {
  for (let i = 0; i < out.length; i++) out[i] = (raw[2 * i] + raw[2 * i + 1]) * 0.5;
  return out;
}
if (typeof module !== 'undefined') module.exports = { yin, half };
