// Un dispositivo de mentira: la app de verdad en un navegador, con Firebase desviado a los simuladores oficiales.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { PR, AUTH, FS } from './base.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), RAIZ = new URL('../../', import.meta.url).pathname;
const TIPO = { '.html':'text/html', '.bin':'application/octet-stream', '.txt':'text/plain' };
let B = null, S = null;
export async function empieza() {
  // La app se sirve como la dejaría android/build.sh con un proyecto de Firebase, con la cuenta obligatoria (index.html) y opcional (opcional.html)
  const tal = fs.readFileSync(RAIZ + 'index.html', 'utf8').replace(/<meta name="app-nube"[^>]*>/, `<meta name="app-nube" content="${PR}" data-k="clave" data-w="web.apps.googleusercontent.com">`), con = c => tal.replace(/<meta name="app-cuenta"[^>]*>/, `<meta name="app-cuenta" content="${c}">`);
  const html = { 'index.html':con('obligatoria'), 'opcional.html':con('opcional') };
  S = http.createServer((q, r) => {
    const f = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
    if (html[f]) { r.writeHead(200, { 'Content-Type':'text/html' }); return r.end(html[f]); }
    if (f.includes('..') || !fs.existsSync(RAIZ + f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type':TIPO[path.extname(f)] || 'text/plain' }); fs.createReadStream(RAIZ + f).pipe(r);
  });
  await new Promise(o => S.listen(0, o)); B = await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] });
}
export async function acaba() { await B.close(); S.close(); }
const HOSTS = { 'identitytoolkit.googleapis.com':`${AUTH}/identitytoolkit.googleapis.com`, 'securetoken.googleapis.com':`${AUTH}/securetoken.googleapis.com`, 'firestore.googleapis.com':FS };
// libre: con la cuenta opcional; D.libre se puede cambiar antes de volver a abrir. movil: { id, nombre, google (correo con el que entra; o «cancela», «nunca» o «falla …»), dias (licencia antigua; -1, caducada), prueba (días de prueba del móvil) }, o null para un navegador sin Android. ls: lo que ya había guardado
export async function dispositivo({ w = 360, h = 720, lang = 'es-ES', movil = {}, ls = null, escala = 1, libre = false } = {}) {
  const x = await B.newContext({ viewport:{ width:w, height:h }, deviceScaleFactor:escala, hasTouch:true, isMobile:true, locale:lang, reducedMotion:'reduce' });
  const D = { x, er:[], red:true, pierde:null, antes:null, falsa:null, pide:0, vuelo:0, ult:0, log:[], docs:0, libre };
  await x.route(/fonts\.(googleapis|gstatic)\.com|api\.github\.com|raw\.githubusercontent/, r => r.abort());
  await x.route(/https:\/\/(identitytoolkit|securetoken|firestore)\.googleapis\.com\//, async r => {
    const q = r.request(), u = new URL(q.url()), que = u.pathname.split(':').pop(); D.pide++; D.vuelo++; D.log.push(que);
    try {
      if (!D.red) return await r.abort('internetdisconnected');
      if (D.antes) await D.antes(que, q);
      // falsa: contesta esto en lugar de la nube (un error 500, la cuota agotada…)
      const m = D.falsa && D.falsa(que, u.host); if (m) return await r.fulfill({ status:m.s, headers:{ 'content-type':'application/json', 'access-control-allow-origin':'*' }, body:JSON.stringify(m.d || { error:{ code:m.s, status:m.e || '', message:m.m || '' } }) });
      const h = { ...q.headers() }; delete h.host; delete h['content-length'];
      const res = await fetch(HOSTS[u.host] + u.pathname + u.search, { method:q.method(), headers:h, body:q.postDataBuffer() || undefined }), cuerpo = Buffer.from(await res.arrayBuffer());
      // La respuesta se pierde: la nube lo ha guardado, pero el dispositivo no lo sabe
      if (D.pierde && D.pierde(que)) return await r.abort('connectionreset');
      await r.fulfill({ status:res.status, headers:{ 'content-type':res.headers.get('content-type') || 'application/json', date:res.headers.get('date') || new Date().toUTCString(), 'access-control-allow-origin':'*', 'access-control-expose-headers':'date' }, body:cuerpo });
    } catch (e) { await r.abort().catch(() => {}); } finally { D.vuelo--; D.ult = Date.now(); }
  });
  if (movil) await x.addInitScript(M => {
    window.AndroidApp = {
      licState:() => JSON.stringify({ id:M.id, free:M.prueba || 0, had:!!M.dias, left:Math.max(0, M.dias || 0), until:0 }), devName:() => M.nombre || 'OPPO A80', googleOk:() => !!M.google, shareMsg:t => { window.__mensaje = t; },
      googleIn:() => { if (M.google === 'nunca') return; const no = /^(cancela$|falla )/.test(M.google); setTimeout(() => window.__google(no ? null : JSON.stringify({ sub:'g-' + M.google, email:M.google, email_verified:true, name:M.gn || 'Persona de Google' }), no ? M.google : null), 30); }
    };
  }, { id:'M' + Math.random().toString(36).slice(2, 9).toUpperCase(), ...movil });
  const url = `http://localhost:${S.address().port}/`;
  if (ls) { const p = await x.newPage(); await p.goto(url + 'nada'); await p.evaluate(L => Object.entries(L).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))), ls); await p.close(); }
  D.abre = async () => {
    if (D.p) await D.p.close(); D.p = await x.newPage(); D.p.on('pageerror', e => D.er.push(e.message));
    D.p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|404|Failed to load|400 \(|403 \(/.test(m.text())) D.er.push('consola: ' + m.text()); });
    await D.p.goto(`${url}${D.libre ? 'opcional' : 'index'}.html`); await D.p.waitForSelector('#app h1, #app .hud, #app .nb', { timeout:15000 }); return D;
  };
  D.txt = () => D.p.evaluate(() => document.getElementById('app').innerText);
  D.h1 = () => D.p.evaluate(() => { const h = document.querySelector('#app h1'); return h ? h.innerText : ''; });
  D.es = async (t, ms = 9000) => { await D.p.waitForFunction(t => { const h = document.querySelector('#app h1'); return h && h.innerText.trim() === t; }, t, { timeout:ms }).catch(async () => { throw new Error(`Esperaba «${t}» y hay «${await D.h1()}»: ${(await D.txt()).slice(0, 300)}`); }); };
  D.pon = (c, v) => D.p.fill('#cu_' + c, v);
  D.toca = async (t, sel = 'button, summary, a') => { await D.p.locator(sel, { hasText:t }).filter({ visible:true }).first().click({ timeout:6000 }); };
  // Lo guardado en el dispositivo
  D.ls = k => D.p.evaluate(k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return localStorage.getItem(k); } }, k);
  D.us = () => D.p.evaluate(() => { const o = JSON.parse(localStorage.getItem('bp-perfiles')); return Object.fromEntries(o.list.map(u => [u.name, { ...u, ...JSON.parse(localStorage.getItem(u.id === 'p1' ? 'bajo-piano-v1' : 'bajo-piano-v1-' + u.id) || '{}') }])); });
  // Gana puntos como al acabar una lección
  D.juega = (n, lec) => D.p.evaluate(([n, lec]) => { const A = window.__app, P = A.P, d = A.rew().todayS(); P.xp += n; P.coins += n; const x = P.days[d] || (P.days[d] = { xp:0, les:0 }); x.xp += n; x.les++; if (lec) P.done[lec] = 3; A.setInst(P.inst); }, [n, lec]);
  D.quieto = async (ms = 500) => { const t0 = Date.now(); while (D.vuelo || Date.now() - D.ult < ms) { if (Date.now() - t0 > 25000) throw new Error('No acaba de sincronizar'); await new Promise(o => setTimeout(o, 50)); } };
  D.sube = async () => { const n = D.pide; await D.p.evaluate(() => dispatchEvent(new Event('online'))); const t0 = Date.now(); while (D.pide === n && Date.now() - t0 < 5000) await new Promise(o => setTimeout(o, 40)); await D.quieto(); };
  D.foto = f => D.p.screenshot({ path:f });
  await D.abre(); return D;
}
