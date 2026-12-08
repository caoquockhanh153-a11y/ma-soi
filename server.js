'use strict';
// Server tĩnh siêu nhẹ (chỉ để Render/Docker phục vụ thư mục public). Toàn bộ game chạy trên Firebase.
const http = require('http'), fs = require('fs'), path = require('path');
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
// Cloudflare TURN (tuỳ chọn): đặt 2 biến môi trường CF_TURN_KEY_ID và CF_TURN_API_TOKEN trên Render.
let iceCache = null, iceAt = 0;
async function cfIce() {
  const id = process.env.CF_TURN_KEY_ID, tok = process.env.CF_TURN_API_TOKEN;
  if (!id || !tok) return [];
  if (iceCache && Date.now() - iceAt < 6 * 3600e3) return iceCache;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
    });
    const j = await r.json();
    let list = Array.isArray(j) ? j : j.iceServers;
    if (!Array.isArray(list)) throw new Error('phản hồi lạ: ' + JSON.stringify(j).slice(0, 120));
    // cổng 53 bị trình duyệt chặn → bỏ đi
    list = list.map((x) => ({ ...x, urls: [].concat(x.urls).filter((u) => !/:53(\?|$)/.test(u)) })).filter((x) => x.urls.length);
    iceCache = list; iceAt = Date.now();
    return list;
  } catch (e) { console.warn('Cloudflare TURN lỗi:', e.message); return iceCache || []; }
}
/* ===== Ví vàng / kim cương (bảo mật: chỉ máy chủ được ghi) ===== */
const { verifyIdToken, Db, fetchCerts } = require('./server/google.js');
const { makeApi } = require('./server/wallet.js');
let walletApi = null, walletInfo = { projectId: '' };
(function initWallet() {
  try {
    const cfg = fs.readFileSync(path.join(PUBLIC, 'firebase-config.js'), 'utf8');
    const pid = (cfg.match(/projectId:\s*"([^"]+)"/) || [])[1], dbu = (cfg.match(/databaseURL:\s*"([^"]+)"/) || [])[1];
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!pid || !dbu || !raw) return console.log('Ví: CHƯA bật (thiếu FIREBASE_SERVICE_ACCOUNT) – game vẫn chạy bình thường.');
    const sa = JSON.parse(raw);
    walletInfo = { projectId: pid };
    walletApi = makeApi(new Db({ serviceAccount: sa, databaseURL: dbu }));
    console.log('Ví: ĐÃ bật cho', pid);
  } catch (e) { console.warn('Ví lỗi cấu hình:', e.message); }
})();
const hits = new Map();
const limited = (k, max = 40, win = 60e3) => { const n = Date.now(), a = (hits.get(k) || []).filter((t) => n - t < win); a.push(n); hits.set(k, a); if (hits.size > 5000) hits.clear(); return a.length > max; };
const readBody = (req) => new Promise((ok, no) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 4096) { no(new Error('quá lớn')); req.destroy(); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no(e); } }); req.on('error', no); });
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
async function walletRoute(req, res, name) {
  if (!walletApi) return json(res, 503, { ok: false, error: 'chưa bật ví', off: true });
  if (req.method !== 'POST') return json(res, 405, { ok: false });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (limited('ip:' + ip, 120)) return json(res, 429, { ok: false, error: 'thao tác quá nhanh' });
  try {
    const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const claims = await verifyIdToken(tok, walletInfo.projectId, fetchCerts);
    const uid = claims.uid;
    if (limited('u:' + uid, 30)) return json(res, 429, { ok: false, error: 'thao tác quá nhanh' });
    const body = await readBody(req);
    const fn = { me: 'me', reward: 'reward', buy: 'buy', equip: 'equip', quest: 'quest' }[name];
    if (!fn) return json(res, 404, { ok: false });
    json(res, 200, await walletApi[fn](uid, body || {}));
  } catch (e) {
    const auth = /token|auth|sig|exp|aud|iss/i.test(e.message);
    if (!auth) console.warn('ví:', e.message);
    json(res, auth ? 401 : 500, { ok: false, error: auth ? 'chưa đăng nhập' : 'lỗi máy chủ' });
  }
}
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/') && u.pathname !== '/api/ice') return walletRoute(req, res, u.pathname.slice(5));
  if (u.pathname === '/health') { res.writeHead(200); return res.end('ok'); }
  if (u.pathname === '/api/ice') { const l = await cfIce(); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(l)); }
  let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
  const f = path.normalize(path.join(PUBLIC, rel));
  if (!f.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(b);
  });
}).listen(process.env.PORT || 3000, () => console.log('Ma Sói (Firebase) – web tĩnh đang chạy'));
