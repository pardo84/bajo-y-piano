// Prueba los acordes: alguien acompaña con la guitarra, el ukelele o el piano (cuerdas y teclas que siguen sonando, el clic del metrónomo, algún
// acorde equivocado, alguna tecla que falta y veces que no toca) y la app tiene que decir si era el acorde que tocaba. También mira que las formas
// de los diagramas lleven las notas de su acorde, y que con otra afinación se encuentre otra forma: node tests/acordes.test.mjs
import fs from 'node:fs';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const { Mic, P, hora, rasgueos, formaDe, chordTones, CHORD_SH, compases, INSTS, afina } = new Function(`let ac = { currentTime:0 }, LA = 440, TRA = 0, CU = null; const P = { inst:'guitarra' }, hz = m => LA * 2 ** ((m - 69 + TRA) / 12), pcOf = m => ((Math.round(m) % 12) + 12) % 12;
  ${trozo('const INSTS = {', '\n};')}\n}; const isFret = i => !!INSTS[i].fret, strsOf = i => CU || INSTS[i].str;
  ${trozo('function yin(', '</script>')} ${trozo('function fft(re, im)', '\n}\n')}\n}\n ${trozo('function fftReal(', '\n}\n')}\n}\n ${trozo('function compases(', '\n}\n')}\n}\n
  ${trozo('const CH_PC =', '// El nombre de un acorde')} ${trozo('const CHORD_SH = {', 'function chordMini')} ${trozo('const FORMAS = new Map();', '// Notas escritas en español: "Mi1')} ${trozo('const ACOT = {', '// Las otras formas')}
  ${trozo('// ===== Acordes por micrófono', 'window.__mic = Mic;')} return { Mic, P, rasgueos, formaDe, chordTones, CHORD_SH, compases, INSTS, hora: v => { ac.currentTime = v; }, afina: c => { CU = c; } };`)();
const sr = 48000, pc = m => ((m % 12) + 12) % 12; let mal = 0, seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, uno = L => L[Math.floor(rnd() * L.length)];

// --- Las formas: todas las notas son del acorde, no falta ninguna (como mucho, la quinta) y en la guitarra la más grave es la que da nombre
const mira = (inst, name) => {
  const F = formaDe(name, inst), S = inst === 'guitarra' && afina.c ? afina.c : INSTS[inst].str, N = F && F.map((f, i) => f < 0 ? null : S[i].m + f).filter(m => m != null), T = chordTones(name).map(pc), Q = T.filter(p => p !== (T[0] + 7) % 12);
  return !F ? 'sin forma' : N.some(m => !T.includes(pc(m))) ? 'lleva una nota de otro acorde' : Q.some(p => !N.some(m => pc(m) === p)) ? 'le falta una nota' : inst === 'guitarra' && pc(Math.min(...N)) !== T[0] ? 'no empieza por su nota' : '';
};
let formas = 0; for (const inst of ['guitarra', 'ukelele']) for (const name of [...Object.keys(CHORD_SH[inst]), 'E5', 'Asus4', 'Dsus2', 'Gmaj7', 'C#m7', 'Bbm7', 'F#7']) { const q = mira(inst, name); formas++; if (q) { mal++; console.log(`${inst} ${name}: ${q}`); } }
{ const c = [38, 45, 50, 55, 59, 64].map((m, i) => ({ m, num:6 - i })); afina.c = c; afina(c); for (const name of ['D', 'Dm', 'G', 'Em', 'A7', 'C']) { const q = mira('guitarra', name); formas++; if (q) { mal++; console.log(`guitarra con la sexta en Re, ${name}: ${q}`); } } afina.c = null; afina(null); }
console.log(`${formas} formas de acordes miradas`);

// Cuerda pulsada (Karplus-Strong), hasta que se vuelve a tocar o se tapa. Empieza con la forma que le da la púa, no con ruido: así sus armónicos son los de una cuerda
function pulsa(buf, at, m, dur, inst, vol) {
  const f = 440 * 2 ** ((m - 69) / 12), per = sr / f - .5, N = Math.floor(per), fr = per - N, r = new Float32Array(N + 1), pua = .14 + .1 * rnd(); let lp = 0, e = 0;
  for (let v = 0; v < 2; v++) for (let i = 0; i <= N; i++) { lp += .5 * ((i < pua * N ? 1 - pua : -pua) + .1 * (rnd() - .5) - lp); r[i] = lp; } for (const x of r) e += x * x;
  const g = vol * (.8 + .4 * rnd()) / Math.sqrt(e / N), dec = 10 ** (-3 / ((inst === 'ukelele' ? 1.6 : 3.5) * f)), a1 = (1 - fr) / (1 + fr), s0 = Math.floor(at * sr); let p = 0, prev = 0, ap = 0, apx = 0;
  for (let i = 0; i < (dur + .03) * sr && s0 + i < buf.length; i++) { const y = r[p], z = dec * .5 * (y + prev); prev = y; ap = a1 * z + apx - a1 * ap; apx = z; r[p] = ap; p = (p + 1) % N; buf[s0 + i] += y * g * Math.min(1, i / 60) * Math.max(0, Math.min(1, 1 - (i / sr - dur) / .03)); }
}
// Tecla de piano: dos cuerdas casi afinadas que el martillo mueve a la vez, armónicos algo altos que se apagan a distinta velocidad y un apagador que las corta al soltar
function pulsaP(buf, at, m, dur, vol) {
  const f = 440 * 2 ** ((m - 69) / 12), g = vol * (.7 + .6 * rnd()), s0 = Math.floor(at * sr), L = Math.floor((dur + .15) * sr);
  for (let h = 1; h <= 8; h++) { const fi = rnd() * 6.28; for (const de of [-.00035, .00035]) { const w = 2 * Math.PI * f * h * Math.sqrt(1 + 4e-4 * h * h) * (1 + de) / sr, A = g * .5 / h ** 1.3, q = Math.exp(-1 / (sr * 2.2 / h ** .7)); let e = 1; if (w > 2.6) break; for (let k = 0; k < L && s0 + k < buf.length; k++) { e *= q; const s = k / sr - dur; buf[s0 + k] += A * Math.sin(w * k + fi) * e * Math.min(1, k / 90) * (s > 0 ? Math.exp(-s / .03) : 1); } } }
  for (let k = 0; k < .012 * sr; k++) buf[s0 + k] += g * .5 * (rnd() - .5) * (1 - k / (.012 * sr));
}
// Lo que llega al micrófono del móvil: casi sin graves, con algo de ruido y el clic del metrónomo
function movil(buf, sec) {
  let y = 0, x1 = 0; const a = 1 / (1 + 2 * Math.PI * 100 / sr); for (let i = 0; i < buf.length; i++) { const x = buf[i]; y = a * (y + x - x1); x1 = x; buf[i] = y + (rnd() - .5) * .003; }
  for (let k = 0; 1 + k * sec < buf.length / sr; k++) for (let i = 0, s0 = Math.floor((1 + k * sec) * sr); i < .045 * sr && s0 + i < buf.length; i++) buf[s0 + i] += .02 * Math.sign(Math.sin(2 * Math.PI * (k % 4 ? 1100 : 1600) * i / sr)) * Math.exp(-i / sr / .01);
}

for (const [inst, ras, sec, CH] of [['guitarra', 'r', .75, 'G D Em C Am F E7 A7'], ['ukelele', 'r', .75, 'C Am F G7 Dm A7 Em D'], ['piano', '4', .7, 'C F G Am Dm G7 C F Em']]) {
  P.inst = inst; const ch = CH.split(' ').map(c => [c, 4]), G = [], piano = inst === 'piano'; rasgueos(ch, inst, ras, compases(null, 4, ch.length * 4)).forEach(n => { const g = G[G.length - 1]; if (g && Math.abs(g.b - n.b) < .01) g.N.push(n); else G.push({ b:n.b, ch:n.ch, up:n.up, N:[n] }); });
  const fin = 1 + ch.length * 4 * sec + 1, buf = new Float32Array(Math.ceil(fin * sr)), Q = []; // Q: lo que suena, cuerda a cuerda (o tecla a tecla)
  let ant = null; G.forEach((g, i) => {
    const r = rnd(), nue = !i || G[i - 1].ch !== g.ch; g.k = i < 3 || r > .3 ? 'bien' : r > .15 || nue ? 'otro' : 'nada'; g.at = 1 + g.b * sec + (rnd() - .5) * .04; g.w = Math.min(.45, .6 * sec, .55 * sec * Math.min(i ? g.b - G[i - 1].b : 9, i < G.length - 1 ? G[i + 1].b - g.b : 9)); if (g.k === 'nada') return;
    let L, c = g.ch; if (piano) { L = g.N.map(n => ({ m:n.m, c:n.m })); if (g.k === 'otro') { const j = L.length - 1 - Math.floor(rnd() * 3), T = chordTones(g.ch).map(pc); let m = L[j].m; do m++; while (T.includes(pc(m))); g.mala = m; L[j] = { m, c:m }; } }
    else { c = g.k === 'bien' ? g.ch : uno(ch.map(x => x[0]).filter(x => x !== g.ch && chordTones(x).filter(m => chordTones(g.ch).some(q => pc(q) === pc(m))).length < 2)); const S = INSTS[inst].str; L = formaDe(c, inst).map((f, j) => f < 0 ? null : { m:S[j].m + f, c:j }).filter(Boolean).sort((a, b) => a.m - b.m); if (g.up) L = L.reverse().slice(0, 4); }
    // Al cambiar de acorde se callan todas las cuerdas; en el piano, para repetir una tecla hay que levantar antes el dedo
    const suelta = g.at - (piano ? .05 + .03 * rnd() : .01), otras = piano || c !== ant; ant = c; Q.forEach(q => { if (otras || L.some(x => x.c === q.c)) q.fin = Math.min(q.fin, suelta); }); L.forEach((x, j) => Q.push({ ...x, at:g.at + j * (piano ? .006 : .009), fin:fin }));
  });
  Q.forEach(q => { const d = Math.min(q.fin, fin) - q.at; if (d > 0) piano ? pulsaP(buf, q.at, q.m, d, .05) : pulsa(buf, q.at, q.m, d, inst, .045); }); movil(buf, sec);
  G.forEach(g => { g.faltan = piano ? g.N.map(n => n.m) : g.N[0].ac.map(x => x.m); });
  const cerca = at => G.reduce((m, g) => { const d = Math.abs(at - 1 - g.b * sec); return !g.res && d < g.w && d < (m ? Math.abs(at - 1 - m.b * sec) : 9) ? g : m; }, null); let ahora = 0;
  Mic.olvida(); Mic.prep(sr); Mic.reset(); Mic.noise = .003; Mic.dura = piano; Mic.an = { getFloatTimeDomainData(o) { const e = Math.floor(ahora * sr); for (let i = 0; i < o.length; i++) o[i] = buf[e - o.length + i] || 0; } };
  Mic.want = (at, ya) => { const g = cerca(at); return g && (!ya || Math.abs(at - 1 - g.b * sec) < .15) ? g.faltan[0] : null; };
  Mic.acorde = at => { const g = cerca(at); if (!g) return null; const i = G.indexOf(g), ms = !piano && g.up ? g.N[0].ac.slice(-4).map(x => x.m) : g.faltan; return { ms, pcs:[...new Set(ms.map(pc))], con:piano ? g.N.map(n => n.m).filter(m => !g.faltan.includes(m)).map(pc) : [], app:null, dt:at - 1 - g.b * sec, uno:!piano, g:Math.max(.1, Math.min(.28, i < G.length - 1 ? (G[i + 1].b - g.b) * sec / 2 : .28)) }; };
  const oye = ev => {
    if (ev.kind === 'acorde') { const g = cerca(ev.t); if (!g) return; if (!piano) { g.res = ev.q || 'otro'; return; } g.faltan = g.faltan.filter(m => !ev.si.includes(m)); if (ev.mal != null) g.visto = pc(ev.mal); if (!g.faltan.length) g.res = 'ok'; }
    if (ev.kind === 'note' && piano) { const g = cerca(ev.t); if (!g) return; const n = g.faltan.find(m => pc(m) === pc(ev.m)); if (n != null) { g.faltan = g.faltan.filter(m => m !== n); if (!g.faltan.length) g.res = 'ok'; } else if (!ev.soft) g.visto = pc(ev.m); }
  };
  Mic.subs.add(oye); for (let k = 0; k / 60 < fin; k++) { ahora = k / 60; hora(ahora); Mic.tick(); } Mic.subs.delete(oye); Mic.want = Mic.acorde = null; Mic.dura = false;
  const de = k => G.filter(g => g.k === k), ok = k => de(k).filter(g => g.res === 'ok').length, B = de('bien').length, falsos = de('bien').filter(g => piano ? g.visto != null : g.res && g.res !== 'ok').length;
  console.log(`${inst}: ${ok('bien')} de ${B} acordes bien tocados reconocidos (${falsos} dados por malos); ${ok('otro')} de ${de('otro').length} equivocados dados por buenos${piano ? ` y en ${de('otro').filter(g => g.visto === pc(g.mala)).length} se dice qué tecla sobra` : ''}; ${ok('nada')} de ${de('nada').length} sin tocar dados por buenos`);
  if (ok('bien') < B * .94 || falsos > 2 || ok('otro') > 1 || ok('nada') > 1 || (piano && de('otro').filter(g => g.visto === pc(g.mala)).length < de('otro').length * .6)) mal++;
}
console.log(mal ? `FALLOS: ${mal}` : 'Todo bien'); process.exit(mal ? 1 : 0);
