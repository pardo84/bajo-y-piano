// Las fotos reales de minerales y rocas: que cada una esté, pese poco, tenga sus créditos y su catalán, y que las preguntas con foto sean justas: node tests/fotos.test.mjs
import fs from 'node:fs';
const R = new URL('..', import.meta.url), t = fs.readFileSync(new URL('index.html', R), 'utf8'), trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const mal = [], ve = (ok, ...x) => { if (!ok) mal.push(x.join(' ')); }, pares = [];
// Los textos van como «castellano§català»; aquí se guarda cada pareja y se deja el castellano
const scD = o => { const f = x => typeof x === 'string' ? (pares.push(x), x.split('§')[0]) : Array.isArray(x) ? x.map(f) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, f(v)])) : x; return f(o); };
const nada = () => [], { MIK, ROK, FOT, FOG, fotOps, fotYa, fotS, P } = new Function('scD', 'document', 'P', 'drusa', 'cl3', `${trozo('const MIN = scD({', 'function minG(')}; return { MIK, ROK, FOT, FOG, fotOps, fotYa, fotS, P };`)(scD, { addEventListener() {} }, { scm:{} }, nada, nada);
const con = Object.keys(FOT), cred = fs.readFileSync(new URL('fotos/creditos.txt', R), 'utf8'), hay = fs.readdirSync(new URL('fotos/', R)).filter(x => x !== 'creditos.txt');
ve([...MIK, ...ROK].filter(k => !con.includes(k)).join() === 'citrino', 'sin foto:', [...MIK, ...ROK].filter(k => !con.includes(k))); ve(hay.slice().sort().join() === con.map(k => k + '.webp').sort().join(), 'sobran o faltan archivos en fotos/');
let peso = 0;
for (const k of con) {
  const b = fs.readFileSync(new URL(`fotos/${k}.webp`, R)); peso += b.length; ve(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', k, 'no es webp'); ve(b.length < 90000, k, 'pesa', b.length);
  ve(new RegExp(`^${k}\\.webp +«.+\\n +https://n2t\\.net/ark:/65665/`, 'm').test(cred), k, 'sin créditos'); ve(fotS(k).includes(`src="fotos/${k}.webp"`), k, 'ruta');
}
ve(FOG.flat().every(k => con.includes(k) || k === 'citrino'), 'un grupo nombra algo que no existe');
// Una pregunta con foto: la buena y al menos otras tres, que no se le parezcan
for (const k of con.filter(x => x !== 'granate')) for (const L of [MIK.includes(k) ? MIK : ROK, [k]]) { const o = fotOps(k, L); ve(o[0] === k && new Set(o).size === o.length && o.length > 3, k, 'pocas respuestas', o.length); ve(o.slice(1).every(x => FOT[x] != null && x !== 'granate' && !FOG.some(g => g.includes(k) && g.includes(x))), k, 'sale con una que se le parece'); }
ve(!Array.from({ length:50 }, () => fotYa('cuarzo')).some(Boolean), 'sale la foto antes de aprender el dibujo'); P.scm.cuarzo = P.scm.granate = P.scm.citrino = 1; ve(Array.from({ length:80 }, () => fotYa('cuarzo')).some(Boolean), 'la foto no sale nunca'); ve(!Array.from({ length:80 }, () => fotYa('granate') || fotYa('citrino')).some(Boolean), 'granate o citrino con foto en una pregunta');
['Foto', 'Ver la foto en grande', 'Esta piedra viene de:', 'Foto: Museo Nacional de Historia Natural, Smithsonian'].forEach(x => ve(t.includes(`'${x}':`), 'sin catalán:', x));
ve(/cp -r \.\.\/fotos assets\/fotos/.test(fs.readFileSync(new URL('android/build.sh', R), 'utf8')), 'las fotos no van en la app de Android');
if (mal.length) { console.error(mal.join('\n')); process.exit(1); }
console.log(`Fotos: ${con.length} bien (${(peso / 1e6).toFixed(2)} MB)`);
