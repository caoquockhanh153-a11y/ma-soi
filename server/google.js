'use strict';
/**
 * Phần nói chuyện với Google/Firebase, KHÔNG cần cài thư viện nào:
 *  - verifyIdToken: kiểm tra "vé" đăng nhập Firebase của người chơi (chữ ký RS256).
 *  - Db: đọc/ghi Realtime Database bằng tài khoản dịch vụ (service account) → có quyền admin, bỏ qua Rules.
 */
const crypto = require('crypto'), https = require('https');

function b64u(b) { return Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function unb64u(s) { return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }

function req(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method, headers, port: u.port || 443 }, (res) => {
      const ch = []; res.on('data', (c) => ch.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(ch).toString('utf8') }));
    });
    r.setTimeout(10000, () => r.destroy(new Error('timeout')));
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

/* ---------- Kiểm tra vé đăng nhập ---------- */
let certCache = { at: 0, certs: {} };
async function fetchCerts(fetcher = req) {
  if (Date.now() - certCache.at < 3600e3 && Object.keys(certCache.certs).length) return certCache.certs;
  const r = await fetcher('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  certCache = { at: Date.now(), certs: JSON.parse(r.text) };
  return certCache.certs;
}
async function verifyIdToken(token, projectId, getCerts = fetchCerts, nowMs = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('vé không hợp lệ');
  const header = JSON.parse(unb64u(parts[0]).toString()), pay = JSON.parse(unb64u(parts[1]).toString());
  if (header.alg !== 'RS256') throw new Error('thuật toán lạ');
  const certs = await getCerts(); const pem = certs[header.kid];
  if (!pem) throw new Error('không rõ khoá');
  const ok = crypto.createVerify('RSA-SHA256').update(parts[0] + '.' + parts[1]).verify(crypto.createPublicKey(pem), unb64u(parts[2]));
  if (!ok) throw new Error('sai chữ ký');
  const t = Math.floor(nowMs / 1000);
  if (pay.aud !== projectId || pay.iss !== 'https://securetoken.google.com/' + projectId) throw new Error('sai dự án');
  if (!pay.sub || pay.sub.length > 128) throw new Error('thiếu uid');
  if (pay.exp < t || pay.iat > t + 300) throw new Error('vé hết hạn');
  return { uid: pay.sub };
}

/* ---------- Realtime Database (REST) ---------- */
class Db {
  constructor({ serviceAccount, databaseURL, fetcher = req }) {
    this.sa = serviceAccount; this.base = databaseURL.replace(/\/$/, ''); this.f = fetcher; this.tok = null; this.tokAt = 0;
  }
  async token() {
    if (this.tok && Date.now() - this.tokAt < 50 * 60e3) return this.tok;
    const now = Math.floor(Date.now() / 1000);
    const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64u(JSON.stringify({ iss: this.sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email', aud: this.sa.token_uri || 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
    const sig = b64u(crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(this.sa.private_key));
    const body = 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + sig;
    const r = await this.f(this.sa.token_uri || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) }, body });
    const j = JSON.parse(r.text);
    if (!j.access_token) throw new Error('không lấy được quyền admin: ' + r.text.slice(0, 120));
    this.tok = j.access_token; this.tokAt = Date.now(); return this.tok;
  }
  async _call(path, method, bodyObj, extra = {}) {
    const t = await this.token();
    const url = `${this.base}/${path}.json?access_token=${encodeURIComponent(t)}`;
    const body = bodyObj === undefined ? undefined : JSON.stringify(bodyObj);
    const headers = { ...extra }; if (body) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(body); }
    return this.f(url, { method, headers, body });
  }
  async get(path) { const r = await this._call(path, 'GET'); if (r.status !== 200) throw new Error('DB get ' + r.status); return JSON.parse(r.text); }
  async set(path, v) { const r = await this._call(path, 'PUT', v); if (r.status !== 200) throw new Error('DB set ' + r.status); }
  /** Đọc-sửa-ghi an toàn (nếu 2 yêu cầu cùng lúc thì thử lại) */
  async txn(path, fn, tries = 6) {
    for (let i = 0; i < tries; i++) {
      const r = await this._call(path, 'GET', undefined, { 'X-Firebase-ETag': 'true' });
      if (r.status !== 200) throw new Error('DB txn get ' + r.status);
      const etag = r.headers.etag, cur = JSON.parse(r.text), nxt = fn(cur);
      if (nxt === undefined) return { committed: false, value: cur };
      const w = await this._call(path, 'PUT', nxt, { 'if-match': etag });
      if (w.status === 200) return { committed: true, value: nxt };
      if (w.status !== 412) throw new Error('DB txn put ' + w.status);
    }
    throw new Error('DB bận, thử lại sau');
  }
}
module.exports = { verifyIdToken, Db, fetchCerts, b64u };
