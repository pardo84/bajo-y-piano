// Prueba la lectura de partituras en PDF: node tests/pdf.test.mjs
// 1. tests/pdf: canciones inventadas, cada una en MusicXML (.mxl) y en el PDF que saca de ella un programa. Las dos lecturas han de dar lo mismo.
//    A los PDF se les han quitado las letras incrustadas para que ocupen poco: el lector no las usa.
// 2. Un PDF dibujado aquí mismo con las teclas de las fuentes de Sibelius y Finale. 3. Los que no se pueden leer y los rotos.
import fs from 'node:fs'; import zlib from 'node:zlib';
const t = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), trozo = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('No encuentro: ' + a); return t.slice(i, j); };
const Z = new Function(`const P = {}, Mic = {}; ${trozo('// ===== Datos musicales', '// "E1 E1*2 r*1"')}${trozo('const CH_PC =', 'function chordTones')}${trozo("const ES_N = ['Do'", '// Diagramas de acordes (guitarra')}${trozo('// Notas escritas en español: "Mi1', '// ===== Audio propio')}${trozo('// De notas { m, b, d, s, h } al texto', 'const TDUR =')}
  ${trozo('// ===== Partituras: MIDI', '// ===== Fin de partituras')} return { leePartitura, queEs, pElige, pListo };`)();
let mal = 0; const ok = (n, a, e) => { const A = JSON.stringify(a), E = JSON.stringify(e); if (A !== E) { let i = 0; while (A && A[i] === E[i]) i++; mal++; console.log('MAL', n, '\n   sale     ', String(A).slice(Math.max(0, i - 60), i + 240), '\n   esperado ', E.slice(Math.max(0, i - 60), i + 240)); } };
const r = x => Math.round(x * 100) / 100, notas = (p, cu) => p.notas.map(n => [r(n.b), r(n.d), n.m, ...(cu ? [n.s] : [])]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
const lee = (b, inst = 'bajo') => Z.leePartitura(new Uint8Array(b), inst), falla = b => { try { lee(b); return 'leído'; } catch (e) { return e.message; } };

// ----- 1. De un programa de partituras -----
const D = new URL('./pdf/', import.meta.url), F = fs.readdirSync(D).filter(f => f.endsWith('.pdf')); let total = 0;
for (const f of F) {
  const b = fs.readFileSync(new URL(f, D)), A = lee(fs.readFileSync(new URL(f.replace('.pdf', '.mxl'), D))), B = lee(b), web = f === 'web.pdf'; ok(f + ': qué es', Z.queEs(new Uint8Array(b.subarray(0, 64))), 'part');
  for (const k of ['t', 'bpm', 'total', 'comp', 'anac']) ok(f + ': ' + k, B[k], A[k]); ok(f + ': pistas', B.pistas.length, A.pistas.length); ok(f + ': tempos', B.tempos.map(x => x.map(r)), A.tempos.map(x => x.map(r)));
  A.pistas.forEach((p, i) => { const q = B.pistas[i], cu = !!(q && q.cuerdas && p.notas.some(n => n.s)); if (!q) return; total += p.notas.length; ok(`${f}: pista ${i + 1}`, notas(q, cu), notas(p, cu)); });
  // Un acorde que no cae sobre una nota no tiene un sitio exacto en el papel: vale a menos de un tiempo. La web que imprimió web.pdf no pone el bajo de los acordes
  const suena = new Set(A.pistas.flatMap(p => p.notas.map(n => r(n.b)))), sitio = (b, i) => { const a = A.acordes[i]; return a && !suena.has(r(a[0])) && Math.abs(a[0] - b) < 1 ? a[0] : b; };
  ok(f + ': acordes', B.acordes.map(([b, n], i) => [r(sitio(b, i)), n]), A.acordes.map(([b, n]) => [r(b), web ? n.split('/')[0] : n])); ok(f + ': compases dudosos', B.pdf.dudas, []);
}

// ----- 2. Dibujado aquí, con las teclas de Opus (Sibelius) o de Maestro (Finale) -----
// Cada compás, [figura, altura]…: la altura, desde la raya de abajo del pentagrama en clave de fa (0 = Sol); r, un silencio; «.», con puntillo; +, unida a la siguiente
const BAJO = [['8 0', '8 0', '4 2', '8 r', '8 4', '4 5'], ['4. 6', '8 5', '2 4'], ['4 3#', '4 3', '4 r', '8 1', '8 0'], ['2 0+', '2 0'], ['1 2'], ['1 r'], ['2. 4', '4 2'], ['1 0']], ACOR = ['Em', 'C', '', 'Am7', 'D7/F#', '', 'Bm', 'G'];
const DUR = { 1:4, 2:2, 4:1, 8:.5 }, TEC = { 1:0x77, 2:0xfa, 4:0xcf, 8:0xcf }, SIL = { 1:0xb7, 2:0xee, 4:0xce, 8:0xe4 }, ALT = [31, 33, 35, 36, 38, 40, 42, 43, 45]; // Sol1 La Si Do Re Mi Fa# Sol La, como suena el bajo: una octava por debajo de lo escrito
function dibuja(fuente, comprime, enPaquete) {
  const L = [], g = 6, raya = (x0, y0, x1, y1, w = .6) => L.push(`${w} w ${x0.toFixed(2)} ${y0.toFixed(2)} m ${x1.toFixed(2)} ${y1.toFixed(2)} l S`), esc = c => c === 0x28 || c === 0x29 || c === 0x5c ? '\\' + String.fromCharCode(c) : String.fromCharCode(c), mus = (c, x, y) => L.push(`BT /M 24 Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${esc(c)}) Tj ET`), txt = (s, x, y, z = 10) => L.push(`BT /T ${z} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${[...s].map(c => esc(c.charCodeAt())).join('')}) Tj ET`);
  txt('Paseo por el puerto', 220, 790, 20); mus(0xcf, 60, 742); raya(66.8, 742, 66.8, 763); txt('= 96', 74, 740);
  for (let k = 0; k < 2; k++) {
    const yb = 660 - k * 110, x0 = 50, x1 = 545, Y = e => yb + e * g / 2; for (let i = 0; i < 5; i++) raya(x0, yb + i * g, x1, yb + i * g); mus(0x3f, x0 + 4, Y(6)); mus(0x23, x0 + 26, Y(6)); let x = x0 + 40; if (!k) { mus(0x34, x, Y(6)); mus(0x34, x, Y(2)); x += 16; } const an = (x1 - x) / 4;
    BAJO.slice(k * 4, k * 4 + 4).forEach((C, j) => {
      const a = x + j * an, i0 = a + 12, paso = (an - 14) / 4; let b = 0, liga = null; if (ACOR[k * 4 + j]) txt(ACOR[k * 4 + j], i0, yb + 40, 11);
      C.forEach(q => {
        const [, f, pun, h, sos, u] = /^(\d)(\.?) (r|\d+)(#?)(\+?)$/.exec(q), d = DUR[f] * (pun ? 1.5 : 1), xn = f === '1' && h === 'r' ? a + an / 2 - 4 : i0 + b * paso, y = h === 'r' ? 0 : Y(+h), w = 7.1; b += d;
        if (h === 'r') { mus(SIL[f], xn, Y(f === '1' ? 6 : 4)); return; } if (sos) mus(0x23, xn - 8, y); mus(TEC[f], xn, y); if (pun) mus(0x2e, xn + w + 3, +h % 2 ? y : y + g / 2);
        const arr = +h < 4, xp = arr ? xn + w - .3 : xn + .3, yp = arr ? y + 21 : y - 21; if (f !== '1') raya(xp, y, xp, yp, .8); if (f === '8') mus(arr ? 0x6a : 0x4a, xp, yp);
        if (liga) { const [p, py] = liga; L.push(`${p} ${py - 5} m ${p + 10} ${py - 11} ${xn - 8} ${py - 11} ${xn + 2} ${py - 5} c ${xn - 8} ${py - 9.6} ${p + 10} ${py - 9.6} ${p} ${py - 5} c f`); liga = null; } if (u) liga = [xn + 5, y];
      }); raya(a + an, yb, a + an, yb + 4 * g, k && j === 3 ? 3 : .9); }); }
  // El archivo: suelto, o con los objetos metidos en un paquete comprimido, como hacen los programas de ahora
  let c = Buffer.from(L.join('\n'), 'latin1'); const an = 'FirstChar 0/LastChar 255/Widths[' + Array.from({ length:256 }, (_, i) => i === 0x77 ? 420 : i === 0xcf || i === 0xfa ? 296 : 250).join(' ') + ']', fi = comprime ? '/Filter/FlateDecode' : ''; if (comprime) c = zlib.deflateSync(c);
  const O = { 1:'<</Type/Catalog/Pages 2 0 R>>', 2:'<</Type/Pages/Kids[3 0 R]/Count 1/MediaBox[0 0 595 842]>>', 3:'<</Type/Page/Parent 2 0 R/Contents 6 0 R/Resources<</Font<</M 4 0 R/T 5 0 R>>>>>>', 4:`<</Type/Font/Subtype/TrueType/BaseFont/ABCDEF+${fuente}/Encoding/MacRomanEncoding/${an}>>`, 5:'<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>' }, P = [Buffer.from('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n', 'latin1')], pon = (n, dic, s) => P.push(Buffer.from(`${n} 0 obj\n${dic}\nstream\n`, 'latin1'), s, Buffer.from('\nendstream\nendobj\n'));
  if (enPaquete) { let p = 0; const K = Object.keys(O), cab = K.map(n => { const z = `${n} ${p}`; p += O[n].length + 1; return z; }).join(' ') + '\n', s = zlib.deflateSync(Buffer.from(cab + K.map(n => O[n]).join('\n'), 'latin1')); pon(7, `<</Type/ObjStm/N ${K.length}/First ${cab.length}/Filter/FlateDecode/Length ${s.length}>>`, s); } else Object.entries(O).forEach(([n, o]) => P.push(Buffer.from(`${n} 0 obj\n${o}\nendobj\n`, 'latin1')));
  pon(6, `<<${fi}/Length ${c.length}>>`, c); P.push(Buffer.from('trailer\n<</Root 1 0 R/Size 8>>\nstartxref\n0\n%%EOF')); return Buffer.concat(P);
}
const ES = []; BAJO.forEach((C, i) => { let b = i * 4, u = null; C.forEach(q => { const [, f, pun, h, sos, li] = /^(\d)(\.?) (r|\d+)(#?)(\+?)$/.exec(q), d = DUR[f] * (pun ? 1.5 : 1); if (h !== 'r') { const m = ALT[+h] + (sos || (i === 2 && h === '3') ? 1 : 0); if (u) { u[1] += d; u = null; } else { ES.push([b, d, m]); if (li) u = ES[ES.length - 1]; } } b += d; }); });
for (const [n, ...x] of [['Sibelius', 'Opus', false, false], ['Sibelius comprimido', 'OpusStd', true, true], ['Finale', 'Maestro', true, false]]) {
  let M; try { M = lee(dibuja(...x)); } catch (e) { mal++; console.log('MAL', n, e.stack); continue; }
  ok(n + ': título y tempo', [M.t, M.bpm, M.total, M.comp], ['Paseo por el puerto', 96, 32, [[0, 4, 1]]]); ok(n + ': notas', notas(M.pistas[0]), ES); ok(n + ': acordes', M.acordes, ACOR.flatMap((a, i) => a ? [[i * 4, a]] : [])); ok(n + ': pista', [M.pistas.length, M.pistas[0].prog, Z.pElige(M, 'bajo').seguro, M.pdf.dudas, M.pdf.tempo], [1, 33, true, [], true]); total += ES.length;
}

// ----- 3. Lo que no se puede leer -----
const suelto = (cont, mas = '', tr = '') => Buffer.from(`%PDF-1.4\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1/MediaBox[0 0 595 842]>>\nendobj\n3 0 obj\n<</Type/Page/Parent 2 0 R/Contents 6 0 R/Resources<</Font<</T 5 0 R>>/XObject<</I 8 0 R>>>>>>\nendobj\n5 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj\n${mas}6 0 obj\n<</Length ${cont.length}>>\nstream\n${cont}\nendstream\nendobj\ntrailer\n<</Root 1 0 R${tr}>>\n`, 'latin1');
ok('escaneado', falla(suelto('q 595 0 0 842 0 0 cm /I Do Q', '8 0 obj\n<</Type/XObject/Subtype/Image/Width 9/Height 9/Length 3>>\nstream\nabc\nendstream\nendobj\n')), 'partitura:foto');
ok('un texto cualquiera', falla(suelto(Array.from({ length:30 }, (_, i) => `BT /T 11 Tf 60 ${780 - i * 14} Td (Receta de las galletas, paso ${i}) Tj ET`).join('\n'))), 'partitura:nada');
ok('pentagramas vacíos', falla(suelto([0, 1, 2].flatMap(k => [0, 1, 2, 3, 4].map(i => `.6 w 50 ${700 - k * 80 - i * 6} m 545 ${700 - k * 80 - i * 6} l S`)).join('\n') + Array.from({ length:3 }, (_, i) => ` BT /T 11 Tf 60 ${780 - i * 14} Td (Papel pautado para escribir) Tj ET`).join(''))).startsWith('partitura:'), true);
ok('con contraseña', falla(suelto('BT ET', '', '/Encrypt 9 0 R')), 'partitura:clave'); ok('sin páginas', falla(Buffer.from('%PDF-1.4\nnada de nada')), 'partitura:roto');
ok('una foto', Z.queEs(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])), 'foto');
// PDF rotos: ni se cuelga ni da un error que no sea suyo
const t0 = Date.now(), bases = [dibuja('Opus', false, false), dibuja('OpusStd', true, true), fs.readFileSync(new URL('musescore4-saltos.pdf', D))]; let sem = 5, rotos = 0; const az = n => { sem = (sem * 1103515245 + 12345) % 2147483648; return Math.floor(sem / 2147483648 * n); };
for (let k = 0; k < 150; k++) { let b = Buffer.from(bases[k % 3]); const q = az(4); if (!q) b = b.subarray(0, az(b.length)); else if (q === 1) for (let i = 0; i < 30; i++) b[az(b.length)] = az(256); else if (q === 2) { const a = az(b.length); b = Buffer.concat([b.subarray(0, a), b.subarray(a + az(2000))]); } else { const a = az(b.length); b.fill(0x39, a, Math.min(b.length, a + az(400))); } const e = falla(b); if (e !== 'leído' && !/^partitura:/.test(e)) { mal++; console.log('MAL PDF roto', k, e); } rotos++; }
console.log(mal ? mal + ' fallos' : `PDF correctos: ${F.length + 3} partituras y ${total} notas; ${rotos} rotos en ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(mal ? 1 : 0);
