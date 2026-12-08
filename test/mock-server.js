'use strict';
/* Máy chủ GIẢ LẬP Firebase Realtime Database – chỉ dùng để kiểm thử cục bộ (không có luật bảo mật).
   node test/mock-server.js [port]   rồi mở  http://localhost:PORT/?mock=1  */
const http = require('http'), fs = require('fs'), path = require('path');
const PUBLIC = path.join(__dirname, '..', 'public');
let T = {};
const clients = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };

const parts = (p) => String(p).split('/').filter(Boolean);
function getAt(p) { let n = T; for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
function norm(v) {
  if (v && v['.sv'] === 'timestamp') return Date.now();
  if (Array.isArray(v)) { const o = {}; v.forEach((x, i) => { const y = norm(x); if (y !== null) o[i] = y; }); return Object.keys(o).length ? o : null; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { const y = norm(x); if (y !== null) o[k] = y; } return Object.keys(o).length ? o : null; }
  return v === undefined ? null : v;
}
function setAt(p, v) {
  const ks = parts(p); v = norm(v);
  if (!ks.length) { T = v || {}; return; }
  let n = T; const stack = [];
  for (let i = 0; i < ks.length - 1; i++) { stack.push([n, ks[i]]); if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') { if (v === null) return; n[ks[i]] = {}; } n = n[ks[i]]; }
  if (v === null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = v;
  for (let i = stack.length - 1; i >= 0; i--) { const [par, k] = stack[i]; if (par[k] && Object.keys(par[k]).length === 0) delete par[k]; }
}
function broadcast(ops, except) { const msg = `data: ${JSON.stringify({ ops })}\n\n`; for (const [id, c] of clients) if (id !== except) { try { c.res.write(msg); } catch (e) { clients.delete(id); } } }
process.on('uncaughtException', (e) => console.error('MOCK ERR', e && e.stack || e));
const body = (req) => new Promise((r) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => r(d ? JSON.parse(d) : {})); });

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/mock/stream') {
    const cid = u.searchParams.get('cid');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    clients.set(cid, { res, od: [] });
    res.write(`data: ${JSON.stringify({ full: T })}\n\n`);
    req.on('close', () => { const c = clients.get(cid); clients.delete(cid); if (c) { const ops = c.od.map((o) => ({ p: o.p, v: norm(o.v) })); ops.forEach((o) => setAt(o.p, o.v)); if (ops.length) broadcast(ops); } });
    return;
  }
  if (u.pathname === '/mock/op') { const b = await body(req); const ops = b.ops.map((o) => ({ p: o.p, v: norm(o.v) })); ops.forEach((o) => setAt(o.p, o.v)); broadcast(ops, b.cid); res.end('{}'); return; }
  if (u.pathname === '/mock/txn') {
    const b = await body(req); const cur = getAt(b.p);
    if (JSON.stringify(cur) === b.expect) { const v = norm(b.v); setAt(b.p, v); broadcast([{ p: b.p, v }], b.cid); res.end(JSON.stringify({ ok: true })); } else res.end(JSON.stringify({ ok: false, cur }));
    return;
  }
  if (u.pathname === '/mock/od') { const b = await body(req); const c = clients.get(b.cid); if (c) c.od.push(...b.ops); res.end('{}'); return; }
  if (u.pathname === '/mock/reset') { T = {}; res.end('{}'); return; }
  let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
  const f = rel === '/fb-mock.js' ? path.join(__dirname, 'fb-mock.js') : path.normalize(path.join(PUBLIC, rel));
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(b); });
});
if (require.main === module) server.listen(+process.argv[2] || 3300, () => console.log('mock firebase on', server.address().port));
module.exports = server;
