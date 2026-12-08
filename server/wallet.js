'use strict';
/**
 * VÍ VÀNG / KIM CƯƠNG – logic chạy TRÊN MÁY CHỦ (Render). Trình duyệt chỉ được "xin", không bao giờ được tự ghi số dư.
 * db: { get(path), set(path,v), txn(path,fn) }
 */
const { isWolfSide } = require('../public/engine.js');

const CATALOG = {
  frame_ice:    { type: 'frame', name: 'Khung Băng', icon: '❄️', css: '#7fd8ff', gold: 900 },
  frame_blood:  { type: 'frame', name: 'Khung Máu', icon: '🩸', css: '#ff3b4f', gold: 1200 },
  frame_gold:   { type: 'frame', name: 'Khung Vàng', icon: '👑', css: '#ffd25a', gems: 40 },
  frame_galaxy: { type: 'frame', name: 'Khung Thiên Hà', icon: '🌌', css: '#b58cff', gems: 80 },
  color_pink:   { type: 'color', name: 'Tên Hồng', icon: '🌸', css: '#ff8fc7', gold: 500 },
  color_cyan:   { type: 'color', name: 'Tên Xanh Ngọc', icon: '💎', css: '#6ff3e0', gold: 500 },
  color_gold:   { type: 'color', name: 'Tên Vàng Kim', icon: '✨', css: '#ffd25a', gold: 1000 },
  color_red:    { type: 'color', name: 'Tên Đỏ Máu', icon: '🔥', css: '#ff5568', gems: 25 },
  title_hunter: { type: 'title', name: 'Thợ Săn Sói', icon: '🏹', css: '', gold: 700 },
  title_oracle: { type: 'title', name: 'Nhà Tiên Tri', icon: '🔮', css: '', gold: 700 },
  title_legend: { type: 'title', name: 'Huyền Thoại', icon: '🏆', css: '', gems: 60 },
};
const QUESTS = {
  play:  { name: 'Chơi 3 ván', need: 3, gold: 60 },
  win:   { name: 'Thắng 1 ván', need: 1, gems: 3 },
  alive: { name: 'Sống sót đến cuối 1 ván', need: 1, gold: 40 },
};
const LIMITS = { minPlayers: 6, dailyGold: 600 };

const today = (t = Date.now()) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10); // theo giờ Việt Nam
const month = (t = Date.now()) => new Date(t + 7 * 3600e3).toISOString().slice(0, 7);
const levelOf = (xp) => Math.floor(Math.sqrt((xp || 0) / 40)) + 1;
const xpFor = (lv) => (lv - 1) * (lv - 1) * 40;
const isStr = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n;
const codeOk = (c) => typeof c === 'string' && /^[A-Z0-9]{3,8}$/.test(c);

function blank(now) { return { gold: 100, gems: 5, xp: 0, wins: 0, owned: {}, equip: {}, day: today(now), dGold: 0, q: { play: 0, win: 0, alive: 0, claimed: {} }, games: {}, created: now }; }
function rollDay(w, now) { if (w.day !== today(now)) { w.day = today(now); w.dGold = 0; w.q = { play: 0, win: 0, alive: 0, claimed: {} }; } return w; }
function norm(w) { w = w || {}; w.owned = w.owned || {}; w.equip = w.equip || {}; w.q = w.q || { play: 0, win: 0, alive: 0, claimed: {} }; w.q.claimed = w.q.claimed || {}; w.games = w.games || {}; return w; }

function publicWallet(w) {
  const lv = levelOf(w.xp);
  return { gold: w.gold | 0, gems: w.gems | 0, xp: w.xp | 0, lv, lvFrom: xpFor(lv), lvTo: xpFor(lv + 1), wins: w.wins | 0, owned: w.owned, equip: w.equip,
    quests: Object.fromEntries(Object.entries(QUESTS).map(([id, q]) => [id, { name: q.name, need: q.need, have: Math.min(q.need, (w.q[id] | 0)), gold: q.gold || 0, gems: q.gems || 0, claimed: !!w.q.claimed[id] }])),
    catalog: CATALOG };
}
function profileOf(w, name) {
  const eq = w.equip || {}, g = (id) => (id && CATALOG[id] ? id : '');
  const c = (id) => (id && CATALOG[id] ? CATALOG[id] : null), f = c(eq.frame), n = c(eq.color), t = c(eq.title);
  return { n: String(name || '').slice(0, 16), lv: levelOf(w.xp), frame: g(eq.frame), color: g(eq.color), title: g(eq.title), fc: f ? f.css : '', nc: n ? n.css : '', tt: t ? t.icon + ' ' + t.name : '' };
}

function makeApi(db, { now = () => Date.now() } = {}) {
  const wpath = (uid) => `wallets/${uid}`;

  async function load(uid, mutate) {
    const r = await db.txn(wpath(uid), (cur) => {
      let w = cur ? norm(cur) : blank(now());
      w = rollDay(w, now());
      return mutate ? mutate(w) : w;
    });
    return r.committed ? r.value : rollDay(r.value ? norm(r.value) : blank(now()), now());
  }
  const syncProfile = (uid, w, name) => db.set(`profiles/${uid}`, profileOf(w, name));

  return {
    async me(uid, { name } = {}) {
      const w = await load(uid);
      if (isStr(name, 16)) await syncProfile(uid, w, name);
      return { ok: true, ...publicWallet(w) };
    },

    /** Nhận thưởng sau ván: server tự đọc kết quả thật từ phòng, tự tính thắng/thua */
    async reward(uid, { code, name }) {
      if (!codeOk(code)) return { ok: false, error: 'mã phòng sai' };
      const pub = await db.get(`rooms/${code}/pub`);
      if (!pub || pub.phase !== 'over' || !pub.gameId || !pub.winner) return { ok: false, error: 'ván chưa kết thúc' };
      const players = Object.values(pub.players || {});
      const me = players.find((p) => p.uid === uid);
      if (!me) return { ok: false, error: 'bạn không có trong ván này' };
      if (players.length < LIMITS.minPlayers) return { ok: true, skipped: 'Ván dưới 6 người không có thưởng.', ...(await this.me(uid, { name })) };
      const priv = (await db.get(`rooms/${code}/priv/${uid}`)) || {};
      const role = me.role || priv.role;
      if (!role) return { ok: false, error: 'chưa có vai' };
      const w = pub.winner, isW = isWolfSide({ role });
      const win = w === 'tanner' ? role === 'tanner' : w === 'assassin' ? role === 'assassin' : w === 'lonewolf' ? role === 'lonewolf'
        : w === 'cult' ? (role === 'cultleader' || !!priv.cult) : w === 'wolf' ? isW
        : w === 'village' ? (!isW && !['assassin', 'tanner', 'lonewolf', 'cultleader'].includes(role) && !priv.cult)
        : w === 'draw' ? false : !!priv.lover && !!me.alive;
      const alive = !!me.alive, gid = String(pub.gameId).slice(0, 24), t = now();
      let result = null;
      const wal = await load(uid, (cur) => {
        if (cur.games[gid]) { result = { dup: true }; return undefined; }
        const wantGold = (win ? 60 : 25) + (alive ? 15 : 0);
        const room = Math.max(0, LIMITS.dailyGold - cur.dGold), gold = Math.min(wantGold, room);
        const wins = cur.wins + (win ? 1 : 0), gems = win && wins % 5 === 0 ? 3 : 0, xp = win ? 30 : 15;
        cur.gold += gold; cur.gems += gems; cur.xp += xp; cur.wins = wins; cur.dGold += gold;
        cur.q.play++; if (win) cur.q.win++; if (alive) cur.q.alive++;
        const keys = Object.keys(cur.games).sort(); while (keys.length >= 30) delete cur.games[keys.shift()];
        cur.games[gid] = t;
        result = { win, alive, gold, gems, xp, capped: gold < wantGold };
        return cur;
      });
      if (result && result.dup) return { ok: true, dup: true, ...publicWallet(wal) };
      // bảng xếp hạng tháng cũng do máy chủ ghi
      const pts = win ? (alive ? 4 : 3) : 1;
      await db.txn(`board/${month(t)}/${uid}`, (c) => { c = c || { p: 0, w: 0, g: 0 }; if (c.lg === gid) return undefined; return { n: String(name || me.name || '').slice(0, 16), p: (c.p || 0) + pts, w: (c.w || 0) + (win ? 1 : 0), g: (c.g || 0) + 1, lg: gid }; });
      await syncProfile(uid, wal, name || me.name);
      return { ok: true, reward: result, ...publicWallet(wal) };
    },

    async buy(uid, { item }) {
      const it = CATALOG[item]; if (!it) return { ok: false, error: 'không có món này' };
      let err = null;
      const wal = await load(uid, (cur) => {
        if (cur.owned[item]) { err = 'bạn đã có món này'; return undefined; }
        if (it.gold && cur.gold < it.gold) { err = 'không đủ vàng'; return undefined; }
        if (it.gems && cur.gems < it.gems) { err = 'không đủ kim cương'; return undefined; }
        cur.gold -= it.gold || 0; cur.gems -= it.gems || 0; cur.owned[item] = now();
        return cur;
      });
      if (err) return { ok: false, error: err, ...publicWallet(wal) };
      return { ok: true, ...publicWallet(wal) };
    },

    async equip(uid, { slot, item, name }) {
      if (!['frame', 'color', 'title'].includes(slot)) return { ok: false, error: 'ô không hợp lệ' };
      let err = null;
      const wal = await load(uid, (cur) => {
        if (item) { if (!CATALOG[item] || CATALOG[item].type !== slot || !cur.owned[item]) { err = 'bạn chưa có món này'; return undefined; } cur.equip[slot] = item; } else delete cur.equip[slot];
        return cur;
      });
      if (err) return { ok: false, error: err };
      await syncProfile(uid, wal, name);
      return { ok: true, ...publicWallet(wal) };
    },

    async quest(uid, { id }) {
      const q = QUESTS[id]; if (!q) return { ok: false, error: 'không có nhiệm vụ' };
      let err = null;
      const wal = await load(uid, (cur) => {
        if (cur.q.claimed[id]) { err = 'đã nhận rồi'; return undefined; }
        if ((cur.q[id] | 0) < q.need) { err = 'chưa hoàn thành'; return undefined; }
        cur.q.claimed[id] = 1; cur.gold += q.gold || 0; cur.gems += q.gems || 0;
        return cur;
      });
      if (err) return { ok: false, error: err, ...publicWallet(wal) };
      return { ok: true, ...publicWallet(wal) };
    },
  };
}
module.exports = { makeApi, CATALOG, QUESTS, LIMITS, levelOf, today };
