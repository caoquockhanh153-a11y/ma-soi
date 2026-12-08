'use strict';
/*
 * MA SÓI – BẢN HỢP NHẤT (V14 "Legends")
 * ------------------------------------------------------------------
 * - Toàn bộ luật chơi (40 vai, kịch bản, quản trò) chạy NGAY TRÊN MÁY CHỦ bằng engine.js
 *   → không còn phụ thuộc máy của chủ phòng, không ai sửa được kết quả, F12 không lộ vai.
 * - Đồng bộ thời gian thực: Server-Sent Events (/events) + POST (/api/net)
 * - Voice chat WebRTC: mic luôn mở trong mọi pha; chỉ bị tắt khi bị phù phép câm / bị đuổi khỏi buổi họp.
 * - TURN: Metered (METERED_DOMAIN + METERED_API_KEY) hoặc Cloudflare (CF_TURN_KEY_ID + CF_TURN_API_TOKEN)
 * - Ví vàng / kim cương, cửa hàng, nhiệm vụ, bảng xếp hạng: thưởng do máy chủ tự tính từ kết quả ván thật.
 * - Không cần cài thư viện nào (chỉ Node.js >= 18).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const M = require('./public/engine.js');
const { Db } = require('./server/google.js');
const { makeApi } = require('./server/wallet.js');
const { FileDb, RouterDb } = require('./server/store.js');

const VERSION = '14.0.0';
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const SPEED = Number(process.env.MSL_SPEED) > 0 ? Number(process.env.MSL_SPEED) : 1; // <1 = chạy nhanh (chỉ để kiểm thử)
const MAX = Math.max(5, Math.min(24, Number(process.env.MAX_PLAYERS) || 18));
const now = () => Date.now();
const rint = (n) => crypto.randomInt(0, n);
const pick = (a) => a[rint(a.length)];
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const uidOf = (token) => 'u' + crypto.createHash('sha256').update('masoi:' + token).digest('hex').slice(0, 20);
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);

/* =================================================================== KHO DỮ LIỆU + VÍ */
const rooms = new Map();   // code -> room
const sessions = new Map(); // token -> session
const byUid = new Map();    // uid -> session

let baseDb, dbKind;
(function initDb() {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const cfg = fs.readFileSync(path.join(PUBLIC, 'firebase-config.js'), 'utf8');
    const dbu = (cfg.match(/databaseURL:\s*["']([^"']+)["']/) || [])[1];
    if (raw && dbu) { baseDb = new Db({ serviceAccount: JSON.parse(raw), databaseURL: dbu }); dbKind = 'firebase'; }
  } catch (e) { console.warn('Firebase lỗi cấu hình, dùng file tạm:', e.message); }
  if (!baseDb) { baseDb = new FileDb(path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'db.json')); dbKind = 'file'; }
  console.log('Ví lưu tại:', dbKind === 'firebase' ? 'Firebase (vĩnh viễn)' : 'file tạm trên máy chủ');
})();
const db = new RouterDb(baseDb, (code, kind, uid) => {
  const room = rooms.get(String(code || ''));
  if (!room) return null;
  if (kind === 'pub') {
    const pub = room.game.pubView();
    const players = {};
    for (const [u, p] of Object.entries(pub.players)) if (!isBot(u)) players[u] = p; // bot không được tính để nhận thưởng
    return { ...pub, players };
  }
  if (kind === 'priv' && uid && room.game.players[uid]) return room.game.privView(room.game.players[uid]);
  return null;
});
const wallet = makeApi(db);

/* =================================================================== GỬI SỰ KIỆN */
function sse(res, event, data) { if (!res) return; try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { /* bỏ qua */ } }
function sendTo(uid, event, data) { const s = byUid.get(uid); if (s && s.res) sse(s.res, event, data); }
const isBot = (uid) => String(uid).startsWith('bot_');
const humans = (room) => Object.keys(room.members);
const onlineHumans = (room) => humans(room).filter((u) => room.members[u].online);

function metaOf(room) {
  const g = room.game;
  return { code: room.code, hostUid: room.hostUid || '', public: room.public, max: MAX, count: g.order.length, phase: g.phase };
}
function pushMembers(room) {
  const m = {};
  for (const [u, x] of Object.entries(room.members)) m[u] = { name: x.name, online: x.online, joined: x.joined };
  for (const u of humans(room)) sendTo(u, 'members', m);
}
function pushMeta(room) { const meta = metaOf(room); for (const u of humans(room)) sendTo(u, 'meta', meta); }

/* ----- luật nói/nghe (mic luôn mở, chỉ bị câm khi bị vai khác cấm) ----- */
function silenced(g, p) { return (g.banished === p.uid || (g.ext && g.ext.muted === p.uid)) && !['night', 'lobby', 'over', 'intro'].includes(g.phase); }
function audible(room, L, S) {
  const g = room.game;
  if (!L || !S || L.uid === S.uid) return false;
  if (silenced(g, S)) return false;
  if (g.phase === 'lobby' || g.phase === 'over') return true;
  const sG = !S.alive, lG = !L.alive;
  if (room.cfg.ghostVoice && sG && !lG) return false;
  if (room.cfg.nightMute && g.phase === 'night' && !sG) return M.isWolfSide(S) && (lG || M.isWolfSide(L));
  return true;
}
function speakOf(room, p) {
  const g = room.game;
  if (silenced(g, p)) return 'none';
  if (g.phase === 'lobby' || g.phase === 'over') return 'all';
  if (room.cfg.ghostVoice && !p.alive) return 'dead';
  if (room.cfg.nightMute && g.phase === 'night' && p.alive) return M.isWolfSide(p) ? 'wolves' : 'none';
  return 'all';
}

/* =================================================================== PHÒNG + ENGINE */
function newCode() { let c; do { c = M.rid(4); } while (rooms.has(c)); return c; }

function makeIO(room) {
  return {
    now,
    publish({ pub, priv }) {
      pub.settings = { ...pub.settings, nightMute: room.cfg.nightMute, ghostVoice: room.cfg.ghostVoice };
      pub.bots = Object.keys(room.game.players).filter(isBot);
      const g = room.game;
      for (const u of humans(room)) {
        if (!room.members[u].online) continue;
        sendTo(u, 'pub', pub);
        const pv = priv[u];
        if (pv && g.players[u]) {
          const me = g.players[u];
          pv.speak = speakOf(room, me);
          pv.hear = g.order.filter((x) => !isBot(x) && room.members[x] && room.members[x].online && audible(room, me, g.players[x]));
        }
        sendTo(u, 'priv', pv || null);
      }
      if (room.lastPhase !== pub.phase) { room.lastPhase = pub.phase; pushMeta(room); }
      if (pub.phase === 'over' && pub.gameId && room.rewarded !== pub.gameId) {
        room.rewarded = pub.gameId;
        for (const u of g.order) if (!isBot(u)) wallet.reward(u, { code: room.code, name: g.players[u] && g.players[u].name }).catch((e) => console.warn('thưởng:', e.message));
      }
      scheduleBots(room);
    },
    fx(obj, to) {
      const list = (to || humans(room)).filter((u) => !isBot(u));
      for (const u of list) sendTo(u, 'fx', obj);
    },
    chat(to, payload) { for (const u of to) if (!isBot(u)) sendTo(u, 'chat', payload); },
    toast(uid, text) { sendTo(uid, 'fx', { toast: text, t: now() }); },
    lobby() { pushMeta(room); },
    snapshot() { /* máy chủ giữ trạng thái trong bộ nhớ */ },
  };
}

function createRoom(isPublic) {
  const code = newCode();
  const room = { code, public: !!isPublic, members: {}, hostUid: null, cfg: { nightMute: false, ghostVoice: false }, bots: new Map(), rewarded: '', lastPhase: '', emptySince: null, created: now() };
  room.game = new M.Game(code, makeIO(room), { speed: SPEED, maxPlayers: MAX, minPlayers: 4, public: !!isPublic, autoMin: 6, hostUid: null });
  rooms.set(code, room);
  return room;
}

function ensureHost(room) {
  const h = room.members[room.hostUid];
  if (h && (h.online || now() - (h.off || 0) < 20000)) return;
  const next = onlineHumans(room).sort((a, b) => room.members[a].joined - room.members[b].joined)[0];
  if (next && next !== room.hostUid) {
    room.hostUid = next; room.game.hostUid = next;
    room.game.pushLog(`👑 ${room.members[next].name} trở thành chủ phòng.`, 'sys');
    room.game.dirty(); pushMeta(room);
  }
}

function sendRoomState(sess) {
  const room = rooms.get(sess.code);
  if (!room || !sess.res) return;
  sse(sess.res, 'meta', metaOf(room));
  const m = {}; for (const [u, x] of Object.entries(room.members)) m[u] = { name: x.name, online: x.online, joined: x.joined };
  sse(sess.res, 'members', m);
  room.game.dirty();
}

function joinRoom(sess, room, name) {
  const uid = sess.uid, g = room.game;
  if (sess.code && sess.code !== room.code) leaveRoom(sess);
  const mine = !!room.members[uid];
  if (!mine) {
    if (g.phase !== 'lobby') throw new Error('Ván đã bắt đầu, đợi ván sau nhé!');
    if (Object.values(room.members).some((m) => m.name.toLowerCase() === name.toLowerCase()) || Object.values(g.players).some((p) => isBot(p.uid) && p.name.toLowerCase() === name.toLowerCase())) throw new Error('Tên này đang có người dùng trong phòng. Hãy đổi tên khác.');
    if (g.order.length >= MAX) {
      const bot = [...g.order].reverse().find(isBot);
      if (!bot) throw new Error('Phòng đã đầy.');
      removeBot(room, bot);
    }
    room.members[uid] = { name, online: true, joined: now(), off: 0 };
    g.addPlayer(uid, name, null, now());
    g.pushLog(`✨ ${name} đã vào phòng.`, 'sys');
  } else {
    room.members[uid].online = true; room.members[uid].off = 0;
    g.setConnected(uid, true);
  }
  sess.code = room.code;
  if (!room.hostUid || !room.members[room.hostUid]) { room.hostUid = uid; g.hostUid = uid; }
  ensureHost(room);
  room.emptySince = null;
  pushMembers(room); pushMeta(room); g.dirty();
  sendRoomState(sess);
  return room.code;
}

function leaveRoom(sess) {
  const room = rooms.get(sess.code);
  sess.code = null;
  if (!room) return;
  const uid = sess.uid, g = room.game, m = room.members[uid];
  if (!m) return;
  if (g.phase === 'lobby') { delete room.members[uid]; g.removePlayer(uid); g.pushLog(`🚪 ${m.name} đã rời phòng.`, 'sys'); }
  else { m.online = false; m.off = now(); g.setConnected(uid, false); }
  if (room.hostUid === uid) { room.hostUid = null; ensureHost(room); }
  pushMembers(room); pushMeta(room); g.dirty();
  if (!onlineHumans(room).length) room.emptySince = now();
}

/* =================================================================== BOT (chơi thử một mình) */
const BOT_NAMES = ['Minh Trí', 'Quỳnh Anh', 'Thanh An', 'Hà My', 'Duy Quang', 'Gia Hân', 'Bảo Long', 'An Nhiên', 'Tuấn Kiệt', 'Mộc Lan', 'Thiên Vũ', 'Linh Đan', 'Hoàng Nam', 'Khánh Vy', 'Đức Anh', 'Mai Chi', 'Nhật Minh', 'Phương Thảo', 'Gia Bảo', 'Tú Uyên'];
const BOT_CHAT = ['Đêm qua yên ắng quá, đáng ngờ thật 🤔', 'Ai nhận Tiên tri thì lên tiếng đi!', 'Tôi là dân thường, thề luôn 🙏', 'Người im lặng nhất thường là Sói đấy.', 'Bình tĩnh, nghe mọi người nói đã.', 'Hôm qua ai vote lung tung vậy?', 'Sói đang trà trộn trong làng 🐺', 'Tôi theo số đông lần này.'];
const BOT_WHY = ['Nói chuyện rất lấp lửng', 'Bỏ phiếu không nhất quán', 'Im lặng quá lâu, rất đáng ngờ', 'Tự nhận vai nhưng nói sai luật'];

function addBots(room, n) {
  const g = room.game;
  for (let i = 0; i < n && g.order.length < MAX; i++) {
    const used = new Set(Object.values(g.players).map((p) => p.name));
    const name = BOT_NAMES.find((x) => !used.has(x)) || ('Bot ' + M.rid(3));
    const uid = 'bot_' + M.rid(6);
    room.bots.set(uid, { key: '' });
    g.addPlayer(uid, name, null, now());
  }
}
function removeBot(room, uid) { room.bots.delete(uid); room.game.removePlayer(uid); }

function scheduleBots(room) {
  if (room.botBusy) return;
  room.botBusy = true;
  setImmediate(() => { room.botBusy = false; tickBots(room); });
}
function tickBots(room) {
  const g = room.game;
  if (!rooms.has(room.code)) return;
  for (const [uid, b] of room.bots) {
    const p = g.players[uid];
    if (!p) { room.bots.delete(uid); continue; }
    const a = g.actFor(p);
    const key = [g.phase, g.day, g.step, g.speakerId, a && a.kind, a && a.done].join('|');
    if (key === b.key) continue;
    b.key = key;
    if (!a) continue;
    const delay = (ms) => setTimeout(() => { if (rooms.has(room.code) && b.key === key && g.players[uid]) botAct(room, p, a); }, ms * SPEED);
    if (a.kind === 'discuss') {
      const D = g.settings.discuss * 1000;
      setTimeout(() => { if (b.key === key && g.phase === 'discuss' && p.alive && Math.random() < 0.7) g.chat(uid, pick(BOT_CHAT)); }, (2000 + rint(Math.max(1000, D * 0.4))) * SPEED);
      setTimeout(() => { if (b.key === key && g.phase === 'discuss' && p.alive && Math.random() < 0.55) botAccuse(room, p); }, D * (0.25 + Math.random() * 0.3) * SPEED);
      setTimeout(() => { if (b.key === key && g.phase === 'discuss' && p.alive && !p.ready) g.handle(uid, { type: 'ready' }); }, D * (0.7 + Math.random() * 0.2) * SPEED);
    } else if (a.kind === 'defense') delay(3000 + rint(4000));
    else if (a.kind === 'vote') delay(2000 + rint(Math.max(1500, g.settings.vote * 500)));
    else delay(2000 + rint(5000));
  }
}
function botAccuse(room, p) {
  const g = room.game;
  const others = g.alive().filter((x) => x.uid !== p.uid && !(M.isWolfSide(p) && M.isWolfSide(x)));
  if (!others.length) return;
  // hơi theo số đông
  const counts = {}; for (const x of g.alive()) if (x.accuse) counts[x.accuse] = (counts[x.accuse] || 0) + 1;
  const lead = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const t = lead && lead !== p.uid && g.players[lead] && g.players[lead].alive && Math.random() < 0.5 && !(M.isWolfSide(p) && M.isWolfSide(g.players[lead])) ? lead : pick(others).uid;
  g.handle(p.uid, { type: 'accuse', target: t, kind: pick(['lie', 'vote', 'act', 'claim']), reason: pick(BOT_WHY) });
}
function botAct(room, p, a) {
  const g = room.game, uid = p.uid;
  const al = g.alive().filter((x) => x.uid !== uid);
  if (!al.length) return;
  const any = () => pick(al).uid;
  const nonWolf = () => { const c = al.filter((x) => !M.isWolfSide(x)); return c.length ? pick(c).uid : null; };
  switch (a.kind) {
    case 'cupid': { const c = g.alive().map((x) => x.uid).sort(() => Math.random() - 0.5); if (c.length >= 2) g.handle(uid, { type: 'cupid', a: c[0], b: c[1] }); break; }
    case 'guard': { const c = g.alive().filter((x) => x.uid !== a.banned); if (c.length) g.handle(uid, { type: 'guard', target: pick(c).uid }); break; }
    case 'wolf': { const vs = Object.values(a.votes || {}).filter((t) => g.players[t] && g.players[t].alive); const t = vs.length ? vs[0] : nonWolf(); if (t) g.handle(uid, { type: 'wolfvote', target: t }); break; }
    case 'girl': if (!a.done && Math.random() < 0.3) g.handle(uid, { type: 'peek' }); break;
    case 'assassin': if (!a.done) g.handle(uid, { type: 'assassin', target: any() }); break;
    case 'gen': if (!a.done) { if (a.pick) g.handle(uid, { type: 'gact', target: any() }); else if (Math.random() < 0.3) g.handle(uid, { type: 'gact' }); } break;
    case 'wolfseer': if (!a.done) g.handle(uid, { type: 'wseer', target: any() }); break;
    case 'oldhag': if (!a.done) g.handle(uid, { type: 'hag', target: any() }); break;
    case 'seer': if (!a.done) g.handle(uid, { type: 'seer', target: any() }); break;
    case 'witch':
      if (a.victim && a.hasSave && !a.saved && Math.random() < 0.45) g.handle(uid, { type: 'witch_save' });
      else if (a.hasPoison && !a.poisoned && Math.random() < 0.1) g.handle(uid, { type: 'witch_poison', target: any() });
      g.handle(uid, { type: 'witch_done' });
      break;
    case 'hunter': g.handle(uid, { type: 'hunter', target: any() }); break;
    case 'defense': g.handle(uid, { type: 'enddefense' }); break;
    case 'vote': {
      const cand = (g.candidates || []).filter((c) => c !== uid && g.players[c] && g.players[c].alive && !(M.isWolfSide(p) && M.isWolfSide(g.players[c])));
      g.handle(uid, { type: 'vote', target: cand.length && Math.random() > 0.1 ? pick(cand) : 'skip' });
      break;
    }
    default: break;
  }
}

/* =================================================================== API */
function handleNet(sess, b) {
  const op = b.op;
  if (op === 'hello') return { uid: sess.uid, now: now(), v: VERSION };
  if (op === 'preview') {
    const code = String(b.code || '').toUpperCase().trim(), room = rooms.get(code);
    if (!room) return { exists: false };
    const g = room.game, mine = !!room.members[sess.uid];
    return { exists: true, code, count: g.order.length, max: MAX, phase: g.phase, public: room.public, joinable: mine || (g.phase === 'lobby' && g.order.length < MAX), mine };
  }
  if (op === 'create') { const name = cleanName(b.name); if (!name) throw new Error('Hãy nhập tên của bạn.'); const room = createRoom(!!b.public); return { code: joinRoom(sess, room, name) }; }
  if (op === 'join') {
    const name = cleanName(b.name); if (!name) throw new Error('Hãy nhập tên của bạn.');
    const code = String(b.code || '').toUpperCase().trim(), room = rooms.get(code);
    if (!room) throw new Error(`Không tìm thấy phòng ${code}. Kiểm tra lại ID.`);
    return { code: joinRoom(sess, room, name) };
  }
  if (op === 'quick') {
    const name = cleanName(b.name); if (!name) throw new Error('Hãy nhập tên của bạn.');
    const list = [...rooms.values()].filter((r) => r.public && r.game.phase === 'lobby' && r.game.order.length < MAX && onlineHumans(r).length).sort((a, c) => c.game.order.length - a.game.order.length);
    for (const r of list) { try { return { code: joinRoom(sess, r, name) }; } catch (e) { /* thử phòng khác */ } }
    return { code: joinRoom(sess, createRoom(true), name) };
  }
  if (op === 'hot') {
    return { rooms: [...rooms.values()].filter((r) => r.public && r.game.phase === 'lobby' && r.game.order.length < MAX && onlineHumans(r).length).map((r) => ({ code: r.code, count: r.game.order.length, max: MAX })).sort((a, c) => c.count - a.count).slice(0, 6) };
  }
  if (op === 'top') return null; // xử lý bất đồng bộ ở dưới
  const room = rooms.get(sess.code);
  if (op === 'leave') { leaveRoom(sess); return {}; }
  if (!room || !room.members[sess.uid]) throw new Error('Bạn không ở trong phòng.');
  if (op === 'sync') { sendRoomState(sess); return {}; }
  const g = room.game, uid = sess.uid, isHost = room.hostUid === uid;
  if (op === 'signal') {
    const to = String(b.to || '');
    if (room.members[to]) sendTo(to, 'signal', { from: uid, data: b.data });
    return {};
  }
  if (op === 'action') {
    const msg = b.msg && typeof b.msg === 'object' ? b.msg : {};
    if (msg.type === 'chat') { const m = room.members[uid]; if (now() - (m.lastChat || 0) < 500) return {}; m.lastChat = now(); }
    if (msg.type === 'addBot') {
      if (!isHost || g.phase !== 'lobby') throw new Error('Chỉ chủ phòng thêm bot ở phòng chờ.');
      addBots(room, Math.max(1, Math.min(10, Number(msg.count) || 1))); g.dirty(); pushMeta(room); return {};
    }
    if (msg.type === 'removeBots') {
      if (!isHost || g.phase !== 'lobby') throw new Error('Chỉ chủ phòng.');
      for (const u of [...room.bots.keys()]) removeBot(room, u); g.dirty(); pushMeta(room); return {};
    }
    if (msg.type === 'settings' && msg.settings && isHost && g.phase === 'lobby') {
      if (typeof msg.settings.nightMute === 'boolean') room.cfg.nightMute = msg.settings.nightMute;
      if (typeof msg.settings.ghostVoice === 'boolean') room.cfg.ghostVoice = msg.settings.ghostVoice;
      if (typeof msg.settings.public === 'boolean') { room.public = msg.settings.public; g.public = room.public; g.checkAuto(); }
    }
    const err = g.handle(uid, msg);
    if (err) sendTo(uid, 'fx', { toast: err, t: now() });
    return {};
  }
  throw new Error('Thao tác không hợp lệ.');
}

/* ----- TURN / ICE ----- */
let iceCache = null, iceAt = 0;
async function iceServers() {
  if (iceCache && now() - iceAt < 30 * 60 * 1000) return iceCache;
  const out = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  try {
    if (process.env.METERED_DOMAIN && process.env.METERED_API_KEY) {
      const r = await fetch(`https://${process.env.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(process.env.METERED_API_KEY)}`);
      if (r.ok) { const l = await r.json(); if (Array.isArray(l)) out.push(...l); }
    } else if (process.env.CF_TURN_KEY_ID && process.env.CF_TURN_API_TOKEN) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(process.env.CF_TURN_KEY_ID)}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.CF_TURN_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) });
      const j = await r.json(); const l = Array.isArray(j) ? j : j.iceServers;
      if (Array.isArray(l)) out.push(...l.map((x) => ({ ...x, urls: [].concat(x.urls).filter((u) => !/:53(\?|$)/.test(u)) })).filter((x) => x.urls.length));
    } else if (process.env.TURN_URLS) {
      out.push({ urls: process.env.TURN_URLS.split(',').map((s) => s.trim()).filter(Boolean), username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
    }
  } catch (e) { console.warn('TURN lỗi:', e.message); }
  iceCache = out; iceAt = now();
  return out;
}

/* =================================================================== HTTP */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const readBody = (req, max = 100000) => new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', (c) => { n += c.length; if (n > max) { no(new Error('quá lớn')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { const s = Buffer.concat(ch).toString('utf8'); ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } }); req.on('error', no); });
function getSession(token) {
  let s = sessions.get(token);
  if (!s) { s = { token, uid: uidOf(token), res: null, code: null, hits: [], last: now() }; sessions.set(token, s); }
  byUid.set(s.uid, s);
  return s;
}
function limited(sess, max = 300, win = 10000) { const t = now(); sess.hits = sess.hits.filter((x) => t - x < win); sess.hits.push(t); return sess.hits.length > max; }

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/events' && req.method === 'GET') {
      const token = u.searchParams.get('token') || '';
      if (!TOKEN_RE.test(token)) return json(res, 400, { error: 'bad token' });
      const sess = getSession(token);
      if (sess.res && sess.res !== res) { try { sse(sess.res, 'replaced', {}); sess.res.end(); } catch (e) { /* */ } }
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n');
      sess.res = res; sess.last = now();
      sse(res, 'hello', { uid: sess.uid, serverNow: now(), v: VERSION });
      const room = rooms.get(sess.code);
      if (room && room.members[sess.uid]) {
        const m = room.members[sess.uid]; m.online = true; m.off = 0;
        room.game.setConnected(sess.uid, true); room.emptySince = null;
        ensureHost(room); pushMembers(room); sendRoomState(sess);
      }
      req.on('close', () => {
        if (sess.res !== res) return;
        sess.res = null; sess.last = now();
        const r = rooms.get(sess.code);
        if (r && r.members[sess.uid]) {
          r.members[sess.uid].online = false; r.members[sess.uid].off = now();
          r.game.setConnected(sess.uid, false); pushMembers(r);
          if (!onlineHumans(r).length) r.emptySince = now();
        }
      });
      return;
    }
    if (u.pathname === '/api/net' && req.method === 'POST') {
      const b = await readBody(req);
      if (!TOKEN_RE.test(b.token || '')) return json(res, 400, { ok: false, error: 'Phiên không hợp lệ, hãy tải lại trang.' });
      const sess = getSession(b.token);
      if (limited(sess)) return json(res, 429, { ok: false, error: 'Thao tác quá nhanh.' });
      if (b.op === 'top') {
        const season = new Date(now() + 7 * 3600e3).toISOString().slice(0, 7);
        const v = (await db.get(`board/${season}`)) || {};
        return json(res, 200, { ok: true, season, top: Object.values(v).filter(Boolean).sort((a, c) => c.p - a.p || c.w - a.w).slice(0, 20) });
      }
      if (b.op === 'profile') return json(res, 200, { ok: true, profile: (await db.get(`profiles/${String(b.uid || '').replace(/[^A-Za-z0-9_]/g, '')}`)) || null });
      try { return json(res, 200, { ok: true, ...(handleNet(sess, b) || {}) }); } catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }
    if (u.pathname === '/api/ice') return json(res, 200, await iceServers());
    if (u.pathname === '/health' || u.pathname === '/healthz') return json(res, 200, { ok: true, v: VERSION, rooms: rooms.size, wallet: dbKind });
    if (u.pathname.startsWith('/api/')) {
      const fn = { me: 'me', reward: 'reward', buy: 'buy', equip: 'equip', quest: 'quest' }[u.pathname.slice(5)];
      if (!fn) return json(res, 404, { ok: false });
      if (req.method !== 'POST') return json(res, 405, { ok: false });
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!TOKEN_RE.test(token)) return json(res, 401, { ok: false, error: 'chưa đăng nhập' });
      const sess = getSession(token);
      if (limited(sess, 60, 60000)) return json(res, 429, { ok: false, error: 'thao tác quá nhanh' });
      const body = await readBody(req, 4096);
      try { return json(res, 200, await wallet[fn](sess.uid, body || {})); } catch (e) { console.warn('ví:', e.message); return json(res, 500, { ok: false, error: 'lỗi máy chủ' }); }
    }

    // file tĩnh
    let rel = decodeURIComponent(u.pathname); if (rel === '/' || !path.extname(rel)) rel = '/index.html';
    const f = path.normalize(path.join(PUBLIC, rel));
    if (!f.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (e, data) => {
      if (e) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
      const ext = path.extname(f);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ['.html', '.js', '.css', '.json', '.webmanifest'].includes(ext) ? 'no-cache' : 'public, max-age=604800' });
      res.end(data);
    });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { ok: false, error: 'Lỗi máy chủ.' });
  }
});
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

/* ----- nhịp tim + dọn dẹp ----- */
let beat = 0;
setInterval(() => {
  const t = now(); beat++;
  if (beat % 3 === 0) for (const s of sessions.values()) { if (s.res) { try { s.res.write(': ping\n\n'); } catch (e) { /* */ } } else if (!s.code && t - s.last > 30 * 60 * 1000) { sessions.delete(s.token); if (byUid.get(s.uid) === s) byUid.delete(s.uid); } }
  for (const room of rooms.values()) {
    const g = room.game;
    let changed = false;
    if (g.phase === 'lobby') for (const [uid, m] of Object.entries(room.members)) {
      if (!m.online && t - m.off > 20000) { delete room.members[uid]; g.removePlayer(uid); changed = true; const s = byUid.get(uid); if (s && s.code === room.code) s.code = null; }
    }
    const old = room.hostUid; ensureHost(room); if (old !== room.hostUid) changed = true;
    if (changed) { pushMembers(room); pushMeta(room); g.dirty(); }
    if (!onlineHumans(room).length) { if (!room.emptySince) room.emptySince = t; if (t - room.emptySince > 10 * 60 * 1000) { g.destroy(); rooms.delete(room.code); } }
  }
}, 5000);

if (require.main === module) server.listen(PORT, () => console.log(`Ma Sói Legends v${VERSION} đang chạy tại cổng ${PORT}`));
module.exports = { server, rooms, sessions, handleNet, getSession, uidOf };
