'use strict';
const assert = require('assert'), crypto = require('crypto'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { makeApi, CATALOG } = require('../server/wallet.js');
const { verifyIdToken, b64u } = require('../server/google.js');

// DB giả trong bộ nhớ
const store = {};
const get = (p) => p.split('/').reduce((o, k) => (o == null ? null : o[k]), store) ?? null;
const put = (p, v) => { const ks = p.split('/'); let o = store; ks.slice(0, -1).forEach((k) => { o[k] = o[k] || {}; o = o[k]; }); o[ks.at(-1)] = JSON.parse(JSON.stringify(v)); };
const db = { get: async (p) => JSON.parse(JSON.stringify(get(p))), set: async (p, v) => put(p, v), txn: async (p, fn) => { const cur = JSON.parse(JSON.stringify(get(p))); const n = fn(cur); if (n === undefined) return { committed: false, value: cur }; put(p, n); return { committed: true, value: n }; } };
let T = Date.UTC(2026, 11, 8, 5, 0, 0);
const api = makeApi(db, { now: () => T });

function room(code, gid, winner, n, extra = {}) {
  const players = {};
  for (let i = 0; i < n; i++) players['u' + i] = { uid: 'u' + i, name: 'P' + i, alive: i < 2, role: i === 0 ? 'wolf' : 'villager' };
  put(`rooms/${code}/pub`, { phase: 'over', gameId: gid, winner, players, ...extra });
}
(async () => {
  let r = await api.me('u1', { name: 'An' });
  assert(r.ok && r.gold === 100 && r.gems === 5 && r.lv === 1, 'ví mới');
  assert.deepStrictEqual(Object.keys(get('profiles/u1')).sort(), ['color', 'fc', 'frame', 'lv', 'n', 'nc', 'title', 'tt']);

  // thưởng: u1 là dân, dân thắng, còn sống
  room('ABCD', 'g1', 'village', 8);
  r = await api.reward('u1', { code: 'ABCD', name: 'An' });
  assert(r.ok && r.reward.win && r.reward.gold === 75 && r.gold === 175, JSON.stringify(r));
  r = await api.reward('u1', { code: 'ABCD', name: 'An' });
  assert(r.dup && r.gold === 175, 'không nhận 2 lần cùng ván');
  assert.strictEqual(get(`board/2026-12/u1`).p, 4);
  // sói (u0) thua khi dân thắng
  r = await api.reward('u0', { code: 'ABCD' }); assert(r.reward.win === false && r.reward.gold === 40, JSON.stringify(r.reward));
  // người ngoài ván
  assert.strictEqual((await api.reward('zz', { code: 'ABCD' })).ok, false);
  // ván chưa xong / <6 người / mã bậy
  put('rooms/WXYZ/pub', { phase: 'day', gameId: 'x', players: { u1: { uid: 'u1' } } });
  assert.strictEqual((await api.reward('u1', { code: 'WXYZ' })).ok, false);
  room('SMAL', 'g2', 'village', 4); r = await api.reward('u1', { code: 'SMAL' }); assert(r.skipped && r.gold === 175);
  assert.strictEqual((await api.reward('u1', { code: '../x' })).ok, false);
  // trần vàng mỗi ngày
  for (let i = 0; i < 12; i++) { room('RM' + i, 'gx' + i, 'village', 8); await api.reward('u1', { code: 'RM' + i }); }
  r = await api.me('u1'); assert(r.gold <= 100 + 600 + 0, 'trần ngày ' + r.gold);
  // sang ngày mới thì reset trần
  T += 24 * 3600e3; room('NEW1', 'gn', 'village', 8); r = await api.reward('u1', { code: 'NEW1' }); assert(r.reward.gold === 75);

  // mua / không đủ tiền / mua lại
  r = await api.buy('u1', { item: 'frame_gold' }); assert.strictEqual(r.ok, false);
  r = await api.buy('u1', { item: 'color_pink' }); assert(r.ok && r.owned.color_pink, JSON.stringify(r).slice(0,200));
  r = await api.buy('u1', { item: 'color_pink' }); assert.strictEqual(r.ok, false);
  assert.strictEqual((await api.buy('u1', { item: 'hack' })).ok, false);
  const before = (await api.me('u1')).gold;
  // trang bị chỉ khi đã có & đúng ô
  assert.strictEqual((await api.equip('u1', { slot: 'frame', item: 'color_pink' })).ok, false);
  assert.strictEqual((await api.equip('u2', { slot: 'color', item: 'color_pink' })).ok, false);
  r = await api.equip('u1', { slot: 'color', item: 'color_pink', name: 'An' }); assert(r.ok && get('profiles/u1').color === 'color_pink');
  // nhiệm vụ
  r = await api.quest('u1', { id: 'win' }); assert(r.ok, JSON.stringify(r));
  assert.strictEqual((await api.quest('u1', { id: 'win' })).ok, false);
  assert.strictEqual((await api.quest('u9', { id: 'win' })).ok, false);
  assert((await api.me('u1')).gold >= before);

  // xác thực vé đăng nhập bằng chứng chỉ tự ký
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'k-'));
  cp.execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${d}/k.pem -out ${d}/c.pem -days 2 -subj /CN=t 2>/dev/null`);
  const pem = fs.readFileSync(d + '/c.pem', 'utf8'), key = fs.readFileSync(d + '/k.pem', 'utf8');
  const mk = (pay, k = key, kid = 'K1') => { const h = b64u(JSON.stringify({ alg: 'RS256', kid })), p = b64u(JSON.stringify(pay)); return h + '.' + p + '.' + b64u(crypto.createSign('RSA-SHA256').update(h + '.' + p).sign(k)); };
  const now = Math.floor(Date.now() / 1000), base = { aud: 'prj', iss: 'https://securetoken.google.com/prj', sub: 'abc', iat: now - 5, exp: now + 3000 };
  const certs = async () => ({ K1: pem });
  assert.strictEqual((await verifyIdToken(mk(base), 'prj', certs)).uid, 'abc');
  for (const [nm, tok] of [['sai dự án', mk({ ...base, aud: 'x' })], ['hết hạn', mk({ ...base, exp: now - 10 })], ['sai chữ ký', mk(base, crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }))], ['khoá lạ', mk(base, key, 'K9')], ['rác', 'a.b.c'], ['rỗng', '']]) {
    await assert.rejects(() => verifyIdToken(tok, 'prj', certs), undefined, nm);
  }
  console.log('VÍ: TẤT CẢ ĐỀU ĐẠT');
})().catch((e) => { console.error('LỖI VÍ:', e); process.exit(1); });
