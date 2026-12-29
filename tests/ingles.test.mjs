// Inglés para quien aún no lee: las respuestas son dibujos, todo se oye y nada obliga a leer hasta el nivel de las letras
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), corta = (x, y) => { const a = h.indexOf(x), b = h.indexOf(y, a); if (a < 0 || b < 0) throw new Error('no encuentro ' + x); return h.slice(a, b); };
const pick = L => L[Math.random() * L.length | 0], ri = (a, b) => a + (Math.random() * (b - a + 1) | 0), shuffle = L => { for (let i = L.length; i--;) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
const pick4 = (L, a) => shuffle([a, ...shuffle(L.filter(x => x !== a)).slice(0, 3)]), LESSONS = { ingles:[{ id:'e1', lvl:1 }] }, ELEVELS = Array(16).fill('x'), EGEN = {}, I18N = { ca:{} };
const { ENN, EN0P, VOC } = new Function('pick', 'ri', 'shuffle', 'pick4', 'LESSONS', 'ELEVELS', 'EGEN', 'I18N', 'QKIND', 'EN', 'Q', corta('const SW = ', '// Frases con hueco') + corta('// ===== Inglés sin leer', '// ===== Aprender a leer') + '\nreturn { ENN, EN0P, VOC };')(pick, ri, shuffle, pick4, LESSONS, ELEVELS, EGEN, I18N, {}, x => x, x => x);
const mal = [], no = x => mal.push(x), L = LESSONS.ingles, nu = L.filter(l => /^ep/.test(l.id)), solo = o => /<(span|svg)/.test(o.h) && !/[a-z]/i.test(o.h.replace(/<[^>]*>/g, ''));
if (L.at(-1).lvl !== ENN + 1 || ELEVELS.length !== 16 + ENN || EN0P.length !== ENN) no('niveles');
if (nu.some((l, i) => l.lvl > ENN || (i && l.lvl < nu[i - 1].lvl))) no('orden');
nu.forEach(l => { for (const x of [l.t, l.text]) if (!(x in I18N.ca) && !['Animales', 'Colores', 'Repaso del nivel', 'Un poco de todo'].includes(x)) no('sin traducir: ' + x); if (l.eco && !VOC[l.eco]) no('sin palabras: ' + l.eco); });
const mira = (g, v) => { for (let i = 0; i < 200; i++) { const [k, x] = g.split(':'), q = EGEN[k](x), o = q.opts.map(y => y.v); if (!q.oral || !q.say || !o.includes(q.a) || new Set(o).size !== o.length || o.length < 2) return no(g + ' ' + q.a + ' ' + o); if (v < ENN && !q.opts.every(solo)) return no(g + ' obliga a leer'); } };
nu.forEach(l => l.gen.forEach(g => mira(g, l.lvl))); EN0P.forEach((G, i) => G.forEach(g => mira(g, i + 1)));
if (mal.length) { console.error(mal.join('\n')); process.exit(1); } console.log('inglés sin leer: bien, ' + nu.length + ' lecciones');
