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
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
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
