'use strict';
/**
 * ENGINE MA SÓI – quản trò tự động.
 * Toàn bộ luật nằm ở file này. server.js chỉ lo HTTP/SSE.
 */
const crypto = require('crypto');

const ROLES = {
  wolf:     { name: 'Ma Sói',   team: 'wolf',    emoji: '🐺' },
  villager: { name: 'Dân làng', team: 'village', emoji: '🧑‍🌾' },
  seer:     { name: 'Tiên tri', team: 'village', emoji: '🔮' },
  guard:    { name: 'Bảo vệ',   team: 'village', emoji: '🛡️' },
  hunter:   { name: 'Thợ săn',  team: 'village', emoji: '🏹' },
  witch:    { name: 'Phù thủy', team: 'village', emoji: '🧪' },
  cupid:    { name: 'Cupid',    team: 'village', emoji: '💘' },
};
const SPECIAL_ORDER = ['seer', 'guard', 'witch', 'hunter', 'cupid'];
const AVATARS = ['🦊', '🐻', '🐼', '🐯', '🦁', '🐸', '🐵', '🦄', '🐙', '🦉', '🐧', '🐨', '🦝', '🐰', '🐷', '🐮', '🦔', '🐲', '🦖', '🐢', '🦅', '🐺', '🦌', '🐹'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const wolfCount = (n) => (n <= 6 ? 1 : n <= 11 ? 2 : n <= 17 ? 3 : 4);
const rid = (b = 4) => crypto.randomBytes(b).toString('hex');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const joinNames = (arr) => (arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' và ' + arr[arr.length - 1]);

function defaultSettings() {
  return {
    discuss: 120,   // giây thảo luận
    defense: 25,    // giây bào chữa mỗi người
    vote: 30,       // giây bỏ phiếu
    nightStep: 25,  // giây mỗi vai ban đêm
    wolfStep: 40,   // giây Sói bàn bạc
    revealRoles: true,
    deadSeeAll: true, // người chết xem được vai của mọi người
    roles: { seer: true, guard: true, witch: true, hunter: true, cupid: true },
  };
}

class Room {
  constructor(code, opts = {}) {
    this.code = code;
    this.players = new Map();
    this.order = [];
    this.hostId = null;
    this.speed = opts.speed || 1;          // test: 0.05 = chạy nhanh
    this.maxPlayers = opts.maxPlayers || 18;
    this.minPlayers = opts.minPlayers || 4;
    this.public = !!opts.public;           // phòng "Chơi nhanh": tự đếm ngược và tự bắt đầu
    this.autoMin = opts.autoMin || 6;
    this.onGameEnd = opts.onGameEnd || null;
    this.autoTimer = null;
    this.autoDeadline = 0;
    this.settings = defaultSettings();
    this.timer = null;
    this.lastActive = Date.now();
    this.resetGame();
  }

  T(ms) { return Math.max(30, Math.round(ms * this.speed)); }

  /* ------------------------------------------------------------------ */
  /* Người chơi                                                          */
  /* ------------------------------------------------------------------ */
  addPlayer(name, tk) {
    const used = new Set([...this.players.values()].map((p) => p.avatar));
    const avatar = AVATARS.find((a) => !used.has(a)) || AVATARS[this.order.length % AVATARS.length];
    const p = {
      id: 'p' + rid(3), token: rid(16), name, avatar, tk: tk ? String(tk).slice(0, 40) : null,
      connected: false, res: null, dropTimer: null,
      role: null, alive: true, lover: null, accuse: null, ready: false, cause: null, seerLog: [],
    };
    this.players.set(p.id, p);
    this.order.push(p.id);
    if (!this.hostId) this.hostId = p.id;
    this.touch();
    // nếu 30 giây không kết nối được thì dọn khỏi phòng chờ
    p.dropTimer = setTimeout(() => { if (!p.connected && this.phase === 'lobby') this.removePlayer(p.id); }, 30000);
    this.checkAuto();
    return p;
  }

  removePlayer(id) {
    this.players.delete(id);
    this.order = this.order.filter((x) => x !== id);
    if (this.hostId === id) this.hostId = this.pickHost();
    this.checkAuto();
    this.broadcast();
  }

  /** Phòng công khai: đủ người thì đếm ngược 30s rồi tự bắt đầu; đầy phòng thì bắt đầu ngay */
  checkAuto() {
    if (!this.public || this.phase !== 'lobby') return;
    const n = this.order.length;
    if (n >= this.maxPlayers) { clearTimeout(this.autoTimer); this.autoTimer = null; this.autoDeadline = 0; this.start(); return; }
    if (n >= this.autoMin) {
      if (!this.autoTimer) {
        const ms = this.T(30000);
        this.autoDeadline = Date.now() + ms;
        this.autoTimer = setTimeout(() => { this.autoTimer = null; this.autoDeadline = 0; if (this.phase === 'lobby') this.start(); }, ms);
      }
    } else { clearTimeout(this.autoTimer); this.autoTimer = null; this.autoDeadline = 0; }
    this.broadcast();
  }

  pickHost() {
    for (const id of this.order) if (this.players.get(id)?.connected) return id;
    return this.order[0] || null;
  }

  touch() { this.lastActive = Date.now(); }

  attach(p, res) {
    if (p.res && p.res !== res) { try { p.res.end(); } catch (e) { /* bỏ qua */ } }
    p.res = res;
    p.connected = true;
    clearTimeout(p.dropTimer);
    this.touch();
    this.send(p.id, 'hello', { id: p.id, peers: [...this.players.values()].filter((q) => q.connected && q.id !== p.id).map((q) => q.id) });
    for (const q of this.players.values()) if (q.id !== p.id && q.connected) this.send(q.id, 'peer_up', { id: p.id });
    this.broadcast();
  }

  detach(p, res) {
    if (p.res !== res) return;
    p.res = null;
    p.connected = false;
    for (const q of this.players.values()) if (q.connected) this.send(q.id, 'peer_down', { id: p.id });
    if (this.hostId === p.id) this.hostId = this.pickHost();
    if (this.phase === 'lobby') {
      p.dropTimer = setTimeout(() => { if (!p.connected && this.phase === 'lobby') this.removePlayer(p.id); }, 20000);
    }
    this.broadcast();
  }

  /* ------------------------------------------------------------------ */
  /* Gửi dữ liệu                                                         */
  /* ------------------------------------------------------------------ */
  send(pid, event, data) {
    const p = this.players.get(pid);
    if (!p || !p.res) return;
    try { p.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { /* socket đã đóng */ }
  }

  /** to = null (tất cả) hoặc mảng id */
  fx(obj, to = null) {
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      if (to && !to.includes(p.id)) continue;
      this.send(p.id, 'fx', obj);
    }
  }

  say(text, extra = {}) { this.fx({ say: text, ...extra }); }

  pushLog(text, kind = 'info', to = null) {
    const e = { t: Date.now(), text, kind };
    if (to) e.to = to;
    this.log.push(e);
    if (this.log.length > 200) this.log.shift();
  }

  broadcast() {
    for (const p of this.players.values()) if (p.connected) this.send(p.id, 'state', this.stateFor(p));
  }

  /* ------------------------------------------------------------------ */
  /* Thời gian                                                           */
  /* ------------------------------------------------------------------ */
  later(ms, fn, visible = false) {
    clearTimeout(this.timer);
    this.deadline = visible ? Date.now() + ms : 0;
    this.timer = setTimeout(() => {
      this.timer = null;
      try { fn(); } catch (e) { console.error('[game] lỗi timer:', e); }
    }, ms);
  }

  /* ------------------------------------------------------------------ */
  /* Khởi tạo / reset                                                    */
  /* ------------------------------------------------------------------ */
  resetGame() {
    clearTimeout(this.timer);
    this.timer = null;
    this.phase = 'lobby';
    this.day = 0;
    this.step = null;
    this.night = null;
    this.deadline = 0;
    this.candidates = [];
    this.defIdx = 0;
    this.speakerId = null;
    this.hunterId = null;
    this.hunterShot = false;
    this.pendingHunter = null;
    this.votes = {};
    this.tally = null;
    this.winner = null;
    this.log = [];
    this.witch = { save: true, poison: true };
    this.lastGuard = null;
    this.roleList = {};
    this.hanged = null;
    this.voteClosing = false;
    this.afterHunterCb = null;
    for (const p of this.players.values()) {
      p.role = null; p.alive = true; p.lover = null; p.accuse = null; p.ready = false; p.cause = null; p.seerLog = [];
    }
  }

  setSettings(s) {
    const c = this.settings;
    c.discuss = clamp(s.discuss, 1, 600, c.discuss);
    c.defense = clamp(s.defense, 1, 120, c.defense);
    c.vote = clamp(s.vote, 1, 120, c.vote);
    c.nightStep = clamp(s.nightStep, 1, 120, c.nightStep);
    c.wolfStep = clamp(s.wolfStep, 1, 180, c.wolfStep);
    if (typeof s.revealRoles === 'boolean') c.revealRoles = s.revealRoles;
    if (typeof s.deadSeeAll === 'boolean') c.deadSeeAll = s.deadSeeAll;
    if (s.roles && typeof s.roles === 'object') {
      for (const r of SPECIAL_ORDER) if (typeof s.roles[r] === 'boolean') c.roles[r] = s.roles[r];
    }
  }

  start() {
    clearTimeout(this.autoTimer); this.autoTimer = null; this.autoDeadline = 0;
    for (const p of [...this.players.values()]) if (!p.connected) this.removePlayer(p.id);
    const n = this.order.length;
    if (n < this.minPlayers) { this.checkAuto(); return `Cần ít nhất ${this.minPlayers} người chơi.`; }
    this.resetGame();
    const wolves = wolfCount(n);
    const maxSpecial = Math.max(0, n - wolves - 1);
    const specials = SPECIAL_ORDER.filter((r) => this.settings.roles[r]).slice(0, maxSpecial);
    const roles = [];
    for (let i = 0; i < wolves; i++) roles.push('wolf');
    roles.push(...specials);
    while (roles.length < n) roles.push('villager');
    shuffle(roles);
    this.order.forEach((id, i) => { this.players.get(id).role = roles[i]; });
    this.roleList = {};
    for (const r of roles) this.roleList[r] = (this.roleList[r] || 0) + 1;

    this.phase = 'intro';
    const list = Object.entries(this.roleList).map(([r, c]) => `${c} ${ROLES[r].name}`).join(', ');
    this.pushLog(`Ván mới bắt đầu với ${n} người: ${list}.`, 'sys');
    this.fx({ sfx: 'start', say: `Chào mừng đến ngôi làng bị nguyền rủa. Ván này có ${list}. Hãy xem vai trò của bạn, và đừng để ai biết.`, banner: { text: 'Hãy xem vai trò của bạn', kind: 'sys' } });
    this.broadcast();
    this.later(this.T(11000), () => this.startNight(), true);
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* ĐÊM                                                                 */
  /* ------------------------------------------------------------------ */
  has(role) { return !!this.roleList[role]; }
  alive() { return [...this.players.values()].filter((p) => p.alive); }
  aliveWith(role) { return this.alive().filter((p) => p.role === role); }

  startNight() {
    this.day += 1;
    const steps = [];
    if (this.day === 1 && this.has('cupid')) steps.push('cupid');
    if (this.has('guard')) steps.push('guard');
    steps.push('wolf');
    if (this.has('seer')) steps.push('seer');
    if (this.has('witch')) steps.push('witch');
    this.night = {
      n: this.day, steps, idx: -1, closing: false, prevGuard: this.lastGuard,
      cupidPick: [], cupidDone: false,
      guardTarget: null, wolfVotes: {}, wolfTarget: null,
      seerDone: false, witchVictim: null, saved: false, poison: null, witchDone: false,
    };
    this.phase = 'night';
    this.step = null;
    this.speakerId = null;
    for (const p of this.players.values()) { p.accuse = null; p.ready = false; }
    this.pushLog(`🌙 Đêm thứ ${this.day} buông xuống.`, 'night');
    this.fx({ sfx: 'night', say: 'Trời tối rồi. Cả làng hãy nhắm mắt lại, và im lặng.', banner: { text: `Đêm ${this.day}`, kind: 'night' } });
    this.broadcast();
    this.later(this.T(8000), () => this.runStep(0));
  }

  runStep(i) {
    const n = this.night;
    if (i >= n.steps.length) return this.resolveNight();
    n.idx = i;
    n.closing = false;
    const name = n.steps[i];
    const actors = this.aliveWith(name);
    if (name === 'witch') {
      const wt = n.wolfTarget;
      n.witchVictim = wt && wt !== n.guardTarget ? wt : null;
    }
    const noPotion = name === 'witch' && !this.witch.save && !this.witch.poison;
    const fake = actors.length === 0 || noPotion; // vẫn gọi để không lộ ai còn sống
    const dur = fake ? this.T(rand(6000, 10000)) : this.T((name === 'wolf' ? this.settings.wolfStep : this.settings.nightStep) * 1000);
    this.step = name;
    const wake = {
      cupid: 'Cupid hãy thức dậy, chọn hai người trở thành đôi tình nhân.',
      guard: 'Bảo vệ hãy thức dậy, chọn một người để che chở đêm nay.',
      wolf: 'Ma Sói hãy thức dậy, thì thầm và chọn nạn nhân của đêm nay.',
      seer: 'Tiên tri hãy thức dậy, chọn một người để soi.',
      witch: 'Phù thủy hãy thức dậy.',
    };
    this.fx({ sfx: 'wake_' + name, say: wake[name], banner: { text: `${ROLES[name].name} thức dậy…`, kind: 'night' } });
    this.broadcast();
    this.later(dur, () => this.endStep(), !fake);
  }

  /** Kết thúc 1 vai trong đêm (hết giờ hoặc đã xong) */
  endStep() {
    const n = this.night;
    if (!n || this.phase !== 'night' || !this.step) return;
    const name = this.step;
    if (name === 'cupid' && !n.cupidDone) {
      const cands = shuffle(this.alive().map((p) => p.id)).slice(0, 2);
      if (this.aliveWith('cupid').length && cands.length === 2) this.setLovers(cands[0], cands[1]);
    }
    if (name === 'wolf') n.wolfTarget = this.computeWolfTarget();
    this.step = null;
    n.closing = false;
    const sleep = {
      cupid: 'Cupid hãy nhắm mắt lại.', guard: 'Bảo vệ hãy nhắm mắt lại.', wolf: 'Ma Sói hãy nhắm mắt lại.',
      seer: 'Tiên tri hãy nhắm mắt lại.', witch: 'Phù thủy hãy nhắm mắt lại.',
    };
    this.fx({ sfx: 'sleep', say: sleep[name] });
    this.broadcast();
    this.later(this.T(3500), () => this.runStep(n.idx + 1));
  }

  finishSoon(ms = 1600) {
    const n = this.night;
    if (!n || n.closing) return;
    n.closing = true;
    this.later(this.T(ms), () => this.endStep());
  }

  computeWolfTarget() {
    const tally = {};
    for (const [wid, t] of Object.entries(this.night.wolfVotes)) {
      const w = this.players.get(wid);
      if (w && w.alive && w.role === 'wolf' && this.players.get(t)?.alive) tally[t] = (tally[t] || 0) + 1;
    }
    const max = Math.max(0, ...Object.values(tally));
    if (!max) return null;
    const top = Object.keys(tally).filter((k) => tally[k] === max);
    return top[Math.floor(Math.random() * top.length)];
  }

  setLovers(a, b) {
    const A = this.players.get(a), B = this.players.get(b);
    if (!A || !B || a === b) return;
    A.lover = b; B.lover = a;
    this.night.cupidDone = true;
    this.fx({ sfx: 'heart', banner: { text: `Bạn yêu ${B.name} 💘`, kind: 'love' }, say: `Bạn đã được Cupid se duyên với ${B.name}.` }, [a]);
    this.fx({ sfx: 'heart', banner: { text: `Bạn yêu ${A.name} 💘`, kind: 'love' }, say: `Bạn đã được Cupid se duyên với ${A.name}.` }, [b]);
  }

  resolveNight() {
    this.lastGuard = this.night.guardTarget || null;
    this.phase = 'announce';
    this.step = null;
    this.fx({ sfx: 'dawn', say: 'Trời đã sáng. Cả làng hãy mở mắt.', banner: { text: `Sáng ngày ${this.day}`, kind: 'day' } });
    this.broadcast();
    this.later(this.T(4500), () => {
      const n = this.night;
      const deaths = [];
      if (n.wolfTarget && n.wolfTarget !== n.guardTarget && !n.saved) deaths.push(n.wolfTarget);
      if (n.poison) deaths.push(n.poison);
      if (!deaths.length) {
        this.pushLog('☀️ Đêm qua yên bình, không ai chết.', 'day');
        this.fx({ sfx: 'peace', say: 'Đêm qua không ai chết. Cả làng bình an.', banner: { text: 'Đêm qua không ai chết', kind: 'day' } });
        this.broadcast();
        this.later(this.T(5000), () => this.startDiscuss());
      } else {
        this.killPlayers(deaths, 'night', () => this.startDiscuss());
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* CÁI CHẾT                                                            */
  /* ------------------------------------------------------------------ */
  markDead(ids, cause) {
    const dead = [];
    const q = ids.map((id) => ({ id, cause }));
    while (q.length) {
      const { id, cause: c } = q.shift();
      const p = this.players.get(id);
      if (!p || !p.alive) continue;
      p.alive = false;
      p.cause = c;
      dead.push(p);
      if (p.role === 'hunter' && !this.hunterShot) { this.hunterShot = true; this.pendingHunter = p.id; }
      if (p.lover) {
        const l = this.players.get(p.lover);
        if (l && l.alive) q.push({ id: l.id, cause: 'love' });
      }
    }
    return dead;
  }

  killPlayers(ids, cause, cb) {
    const dead = this.markDead(ids, cause);
    if (!dead.length) return this.afterDeaths(cb);
    const label = (p) => (this.settings.revealRoles ? `${p.name} (${ROLES[p.role].name})` : p.name);
    const spoken = (p) => (this.settings.revealRoles ? `${p.name}, vai trò là ${ROLES[p.role].name}` : p.name);
    let text;
    let sfx = 'kill';
    if (cause === 'vote') {
      text = `${dead[0].name} đã bị làng treo cổ.` + (this.settings.revealRoles ? ` ${spoken(dead[0])}.` : '');
      sfx = 'hang';
    } else if (cause === 'hunter') {
      text = `${dead[0].name} đã bị mũi tên của Thợ săn bắn trúng.`;
      sfx = 'gun';
    } else {
      text = `Đêm qua, ${dead.length} người đã chết: ${joinNames(dead.map(spoken))}.`;
    }
    const loved = dead.filter((p) => p.cause === 'love');
    if (loved.length && cause !== 'night') text += ` ${joinNames(loved.map((p) => p.name))} chết theo vì quá đau buồn.`;
    if (loved.length && cause === 'night') text += ` Trong đó có người chết vì đau buồn theo người yêu.`;
    this.pushLog(`💀 ${joinNames(dead.map(label))} đã chết.`, 'death');
    this.fx({ sfx, say: text, banner: { text: `💀 ${joinNames(dead.map((p) => p.name))}`, kind: 'death' }, dead: dead.map((p) => p.id) });
    if (loved.length) setTimeout(() => this.fx({ sfx: 'heartbreak' }), this.T(1500));
    this.broadcast();
    this.later(this.T(3500 + dead.length * 2200 + (this.settings.revealRoles ? 2500 : 0)), () => this.afterDeaths(cb));
  }

  afterDeaths(cb) {
    if (this.pendingHunter) {
      const h = this.players.get(this.pendingHunter);
      this.pendingHunter = null;
      this.hunterId = h.id;
      this.afterHunterCb = cb;
      this.phase = 'hunter';
      this.fx({ sfx: 'hunter', say: `Thợ săn ${h.name} đã ngã xuống, nhưng vẫn kịp giương cung. Hãy chọn một người để bắn!`, banner: { text: `🏹 ${h.name} đang ngắm bắn!`, kind: 'death' } });
      this.broadcast();
      this.later(this.T(20000), () => {
        this.pushLog(`🏹 ${h.name} không kịp bắn ai.`, 'info');
        this.hunterId = null;
        this.afterDeaths(cb);
      }, true);
      return;
    }
    this.hunterId = null;
    if (this.checkWin()) return;
    cb();
  }

  checkWin() {
    const alive = this.alive();
    const wolves = alive.filter((p) => p.role === 'wolf').length;
    const others = alive.length - wolves;
    let winner = null;
    if (alive.length === 2 && alive[0].lover === alive[1].id && alive[1].lover === alive[0].id &&
        (alive[0].role === 'wolf') !== (alive[1].role === 'wolf')) winner = 'lovers';
    else if (wolves === 0) winner = 'village';
    else if (wolves >= others) winner = 'wolf';
    if (!winner) return false;
    this.gameOver(winner);
    return true;
  }

  gameOver(winner) {
    clearTimeout(this.timer);
    this.timer = null;
    this.winner = winner;
    this.phase = 'over';
    this.step = null;
    this.deadline = 0;
    const msg = {
      village: 'Dân làng đã chiến thắng! Tất cả Ma Sói đã bị diệt trừ.',
      wolf: 'Ma Sói đã chiến thắng! Ngôi làng chìm trong bóng tối.',
      lovers: 'Đôi tình nhân đã chiến thắng! Tình yêu mạnh hơn mọi lời nguyền.',
    }[winner];
    this.pushLog('🏆 ' + msg, 'win');
    this.fx({ sfx: 'win_' + winner, say: msg, banner: { text: msg, kind: 'win' }, winner });
    this.broadcast();
    if (this.onGameEnd) { try { this.onGameEnd(this.results(winner)); } catch (e) { console.error('[board]', e); } }
    if (this.public) {
      // phòng công khai: tự quay về sảnh sau 25 giây để chơi ván tiếp
      this.later(this.T(25000), () => {
        this.resetGame();
        for (const q of [...this.players.values()]) if (!q.connected) this.removePlayer(q.id);
        this.broadcast();
        this.checkAuto();
      });
    }
  }

  /** Kết quả từng người để tính điểm bảng xếp hạng */
  results(winner) {
    return [...this.players.values()].map((p) => {
      let win;
      if (winner === 'wolf') win = p.role === 'wolf';
      else if (winner === 'village') win = p.role !== 'wolf';
      else win = !!p.lover && p.alive;
      return { tk: p.tk, name: p.name, win, alive: p.alive, n: this.order.length };
    });
  }

  /* ------------------------------------------------------------------ */
  /* NGÀY                                                                */
  /* ------------------------------------------------------------------ */
  startDiscuss() {
    this.phase = 'discuss';
    this.step = null;
    for (const p of this.players.values()) { p.accuse = null; p.ready = false; }
    this.pushLog(`🗣️ Ngày ${this.day}: cả làng thảo luận. Ai là Ma Sói?`, 'day');
    this.fx({ sfx: 'discuss', say: 'Cả làng hãy thảo luận. Ai là Ma Sói? Hãy tố cáo kẻ đáng ngờ!', banner: { text: 'Thảo luận – tố cáo kẻ đáng ngờ!', kind: 'discuss' } });
    this.broadcast();
    this.later(this.T(this.settings.discuss * 1000), () => this.startDefense(), true);
  }

  accuse(p, target) {
    if (this.phase !== 'discuss' || !p.alive) return;
    const t = target ? this.players.get(target) : null;
    if (t && (!t.alive || t.id === p.id)) return;
    if (!t || p.accuse === t.id) {
      p.accuse = null;
      this.broadcast();
      return;
    }
    p.accuse = t.id;
    this.pushLog(`👉 ${p.name} tố cáo ${t.name}!`, 'accuse');
    this.fx({ sfx: 'accuse', say: `${p.name} tố cáo ${t.name}!`, banner: { text: `${p.name} 👉 ${t.name}`, kind: 'accuse' }, accuse: { from: p.id, to: t.id } });
    this.broadcast();
  }

  toggleReady(p) {
    if (this.phase !== 'discuss' || !p.alive) return;
    p.ready = !p.ready;
    const alive = this.alive().filter((x) => x.connected);
    const ready = alive.filter((x) => x.ready).length;
    this.broadcast();
    if (ready * 2 > alive.length) {
      this.fx({ sfx: 'tick', banner: { text: 'Đa số muốn bỏ phiếu ngay!', kind: 'discuss' } });
      this.startDefense();
    }
  }

  startDefense() {
    const counts = {};
    for (const p of this.alive()) if (p.accuse && this.players.get(p.accuse)?.alive) counts[p.accuse] = (counts[p.accuse] || 0) + 1;
    const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    let cand = sorted.slice(0, 3);
    if (sorted.length > 3) {
      const third = counts[sorted[2]];
      cand = sorted.filter((id) => counts[id] >= third).slice(0, 5);
    }
    this.candidates = cand;
    this.defIdx = 0;
    if (!cand.length) {
      this.phase = 'announce';
      this.pushLog('⚖️ Không ai bị tố cáo – hôm nay làng không treo cổ ai.', 'day');
      this.fx({ sfx: 'noexec', say: 'Không ai bị tố cáo. Hôm nay làng không treo cổ ai. Màn đêm lại buông xuống…', banner: { text: 'Không ai bị tố cáo', kind: 'day' } });
      this.broadcast();
      this.later(this.T(6500), () => this.startNight());
      return;
    }
    this.nextDefense();
  }

  nextDefense() {
    if (this.defIdx >= this.candidates.length) return this.startVote();
    const id = this.candidates[this.defIdx];
    const p = this.players.get(id);
    if (!p || !p.alive) { this.defIdx++; return this.nextDefense(); }
    this.phase = 'defense';
    this.speakerId = id;
    this.fx({ sfx: 'defense', say: `${p.name}, mời bạn bào chữa. Cả làng đang lắng nghe.`, banner: { text: `${p.name} bào chữa`, kind: 'accuse' } });
    this.broadcast();
    this.later(this.T(this.settings.defense * 1000), () => { this.defIdx++; this.nextDefense(); }, true);
  }

  startVote() {
    this.phase = 'vote';
    this.speakerId = null;
    this.votes = {};
    this.voteClosing = false;
    this.pushLog('🗳️ Bỏ phiếu treo cổ!', 'day');
    this.fx({ sfx: 'vote_start', say: 'Đã đến lúc bỏ phiếu. Ai sẽ bị treo cổ hôm nay?', banner: { text: 'BỎ PHIẾU!', kind: 'vote' } });
    this.broadcast();
    this.later(this.T(this.settings.vote * 1000), () => this.endVote(), true);
  }

  castVote(p, target) {
    if (this.phase !== 'vote' || !p.alive) return;
    if (target !== 'skip' && !this.candidates.includes(target)) return;
    if (this.voteClosing) return;
    this.votes[p.id] = target;
    this.fx({ sfx: 'click' }, [p.id]);
    this.broadcast();
    const voters = this.alive().filter((x) => x.connected);
    if (voters.every((x) => this.votes[x.id])) {
      this.voteClosing = true;
      this.later(this.T(1800), () => this.endVote());
    }
  }

  endVote() {
    this.voteClosing = false;
    const tally = { skip: 0 };
    for (const id of this.candidates) tally[id] = 0;
    for (const [, t] of Object.entries(this.votes)) tally[t] = (tally[t] || 0) + 1;
    this.tally = tally;
    this.phase = 'reveal';
    let hanged = null;
    const entries = this.candidates.map((id) => [id, tally[id]]).sort((a, b) => b[1] - a[1]);
    if (entries.length && entries[0][1] > 0 && (entries.length === 1 || entries[0][1] > entries[1][1]) && entries[0][1] > tally.skip) hanged = entries[0][0];
    this.hanged = hanged;
    const parts = this.candidates.map((id) => `${this.players.get(id).name} ${tally[id]} phiếu`);
    this.pushLog(`📊 Kết quả: ${parts.join(', ')}, bỏ qua ${tally.skip}.`, 'day');
    this.fx({ sfx: 'drumroll', say: 'Kết quả bỏ phiếu…', banner: { text: 'Kết quả…', kind: 'vote' } });
    this.broadcast();
    this.later(this.T(7000), () => {
      if (!hanged) {
        this.pushLog('⚖️ Làng không đạt đồng thuận – không ai bị treo cổ.', 'day');
        this.fx({ sfx: 'noexec', say: 'Làng không đạt được đồng thuận. Không ai bị treo cổ. Màn đêm lại buông xuống…', banner: { text: 'Không ai bị treo cổ', kind: 'day' } });
        this.broadcast();
        this.later(this.T(6000), () => this.startNight());
      } else {
        this.killPlayers([hanged], 'vote', () => this.startNight());
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* HÀNH ĐỘNG TỪ NGƯỜI CHƠI                                             */
  /* ------------------------------------------------------------------ */
  handle(p, msg) {
    this.touch();
    const n = this.night;
    const target = msg.target ? this.players.get(msg.target) : null;
    switch (msg.type) {
      case 'settings':
        if (p.id === this.hostId && this.phase === 'lobby') { this.setSettings(msg.settings || {}); this.broadcast(); }
        return null;
      case 'start':
        if (p.id !== this.hostId || this.phase !== 'lobby') return 'Chỉ chủ phòng mới bắt đầu được.';
        return this.start();
      case 'reset':
        if (p.id !== this.hostId || this.phase !== 'over') return null;
        this.resetGame();
        for (const q of [...this.players.values()]) if (!q.connected) this.removePlayer(q.id);
        this.broadcast();
        return null;
      case 'skip':
        if (p.id !== this.hostId) return null;
        if (this.phase === 'discuss') this.startDefense();
        else if (this.phase === 'defense') { this.defIdx++; this.nextDefense(); }
        else if (this.phase === 'vote') this.endVote();
        return null;
      case 'accuse': this.accuse(p, msg.target); return null;
      case 'ready': this.toggleReady(p); return null;
      case 'vote': this.castVote(p, msg.target); return null;
      case 'enddefense':
        if (this.phase === 'defense' && this.speakerId === p.id) { this.defIdx++; this.nextDefense(); }
        return null;
      case 'hunter':
        if (this.phase === 'hunter' && this.hunterId === p.id && target && target.alive) {
          const cb = this.afterHunterCb || (() => this.startNight());
          this.hunterId = null;
          this.killPlayers([target.id], 'hunter', cb);
        }
        return null;
      default: break;
    }

    // ----- hành động ban đêm -----
    if (this.phase !== 'night' || !n || !this.step || n.closing || !p.alive) return null;
    switch (msg.type) {
      case 'cupid': {
        if (this.step !== 'cupid' || p.role !== 'cupid' || n.cupidDone) return null;
        const a = this.players.get(msg.a), b = this.players.get(msg.b);
        if (!a || !b || a.id === b.id || !a.alive || !b.alive) return null;
        this.setLovers(a.id, b.id);
        this.finishSoon(2500);
        return null;
      }
      case 'guard':
        if (this.step !== 'guard' || p.role !== 'guard' || !target || !target.alive) return null;
        if (target.id === n.prevGuard) return 'Không được bảo vệ cùng một người 2 đêm liên tiếp.';
        n.guardTarget = target.id;
        this.fx({ sfx: 'shield' }, [p.id]);
        this.finishSoon(1500);
        return null;
      case 'wolfvote': {
        if (this.step !== 'wolf' || p.role !== 'wolf' || !target || !target.alive || target.role === 'wolf') return null;
        n.wolfVotes[p.id] = target.id;
        const wolves = this.aliveWith('wolf');
        this.fx({ sfx: 'click' }, wolves.map((w) => w.id));
        this.broadcast();
        const first = n.wolfVotes[wolves[0].id];
        if (wolves.every((w) => n.wolfVotes[w.id] && n.wolfVotes[w.id] === first)) this.finishSoon(2200);
        return null;
      }
      case 'seer': {
        if (this.step !== 'seer' || p.role !== 'seer' || n.seerDone || !target || !target.alive || target.id === p.id) return null;
        n.seerDone = true;
        const isWolf = target.role === 'wolf';
        p.seerLog.push({ id: target.id, name: target.name, isWolf, day: this.day });
        this.fx({ sfx: isWolf ? 'seer_wolf' : 'seer_good', say: isWolf ? `${target.name} là Ma Sói!` : `${target.name} không phải Ma Sói.`, banner: { text: isWolf ? `${target.name}: MA SÓI 🐺` : `${target.name}: không phải Sói ✅`, kind: isWolf ? 'death' : 'day' } }, [p.id]);
        this.finishSoon(5000);
        return null;
      }
      case 'witch_save':
        if (this.step !== 'witch' || p.role !== 'witch' || !this.witch.save || !n.witchVictim || n.saved) return null;
        n.saved = true;
        this.witch.save = false;
        this.fx({ sfx: 'magic', banner: { text: 'Bạn đã cứu một mạng người 🧪', kind: 'day' } }, [p.id]);
        this.broadcast();
        if (!this.witch.poison) this.finishSoon(2500);
        return null;
      case 'witch_poison':
        if (this.step !== 'witch' || p.role !== 'witch' || !this.witch.poison || n.poison || !target || !target.alive) return null;
        n.poison = target.id;
        this.witch.poison = false;
        this.fx({ sfx: 'magic', banner: { text: `Bạn đã đầu độc ${target.name} ☠️`, kind: 'death' } }, [p.id]);
        this.broadcast();
        if (!this.witch.save || !n.witchVictim) this.finishSoon(2500);
        return null;
      case 'witch_done':
        if (this.step !== 'witch' || p.role !== 'witch') return null;
        this.finishSoon(1200);
        return null;
      default:
        return null;
    }
  }

  /* ------------------------------------------------------------------ */
  /* KÊNH GIỌNG NÓI                                                      */
  /* ------------------------------------------------------------------ */
  /** Người chơi s đang phát ra kênh nào: all | wolves | dead | none */
  speakChannel(s) {
    if (this.phase === 'lobby' || this.phase === 'over') return 'all';
    if (this.phase === 'hunter' && this.hunterId === s.id) return 'all';
    if (!s.alive) return 'dead';
    switch (this.phase) {
      case 'night': return this.step === 'wolf' && s.role === 'wolf' ? 'wolves' : 'none';
      case 'discuss': return 'all';
      case 'vote': return 'all';
      case 'defense': return s.id === this.speakerId ? 'all' : 'none';
      default: return 'none'; // intro, announce, reveal, hunter
    }
  }

  canHear(listener, speaker) {
    if (listener.id === speaker.id) return false;
    const ch = this.speakChannel(speaker);
    if (ch === 'none') return false;
    if (ch === 'all') return true;
    if (ch === 'wolves') return listener.role === 'wolf' || !listener.alive;
    if (ch === 'dead') return !listener.alive;
    return false;
  }

  /** Chat chữ đi theo đúng luật của voice */
  chat(p, text) {
    text = String(text || '').trim().slice(0, 200);
    if (!text) return;
    const ch = this.speakChannel(p);
    if (ch === 'none') return this.send(p.id, 'toast', { text: 'Bây giờ bạn chưa được nói.' });
    const payload = { from: p.id, name: p.name, text, ch, t: Date.now() };
    for (const q of this.players.values()) {
      if (q.connected && (q.id === p.id || this.canHear(q, p))) this.send(q.id, 'chat', payload);
    }
  }

  /* ------------------------------------------------------------------ */
  /* TRẠNG THÁI GỬI CHO TỪNG NGƯỜI                                       */
  /* ------------------------------------------------------------------ */
  seeRole(v, t) {
    const hunterShooting = this.phase === 'hunter' && this.hunterId === v.id;
    return v.id === t.id || this.phase === 'over' || (!t.alive && this.settings.revealRoles) ||
      (this.settings.deadSeeAll && !!t.role && !v.alive && !hunterShooting && this.phase !== 'lobby') ||
      (v.role === 'wolf' && t.role === 'wolf');
  }

  stateFor(me) {
    const n = this.night;
    const counts = {};
    for (const p of this.players.values()) if (p.alive && p.accuse) counts[p.accuse] = (counts[p.accuse] || 0) + 1;
    const players = this.order.map((id) => {
      const p = this.players.get(id);
      const o = {
        id: p.id, name: p.name, avatar: p.avatar, alive: p.alive, connected: p.connected,
        ready: p.ready, accuse: p.accuse, accusedBy: counts[p.id] || 0, host: p.id === this.hostId,
      };
      if (this.seeRole(me, p)) o.role = p.role;
      if (this.phase === 'over' || (!p.alive && this.settings.revealRoles)) o.cause = p.cause;
      return o;
    });
    const speak = this.speakChannel(me);
    const hear = [];
    for (const q of this.players.values()) if (q.connected && this.canHear(me, q)) hear.push(q.id);

    const st = {
      code: this.code, phase: this.phase, day: this.day, step: this.step,
      deadline: this.phase === 'night' ? 0 : this.deadline, now: Date.now(), hostId: this.hostId,
      settings: this.settings, roleList: this.roleList, minPlayers: this.minPlayers, maxPlayers: this.maxPlayers,
      public: this.public, autoDeadline: this.autoDeadline, autoMin: this.autoMin,
      players, hear, speak, speakerId: this.speakerId, hunterId: this.hunterId,
      candidates: this.candidates, winner: this.winner,
      log: this.log.filter((e) => !e.to || e.to.includes(me.id)).slice(-80),
      me: { id: me.id, name: me.name, role: me.role, alive: me.alive, lover: me.lover, seerLog: me.seerLog, act: null },
    };
    if (me.lover) st.me.loverName = this.players.get(me.lover)?.name;
    if (this.phase === 'reveal') { st.tally = this.tally; st.votes = this.votes; st.hanged = this.hanged; }
    if (this.phase === 'vote') st.me.myVote = this.votes[me.id] || null;
    st.me.act = this.actFor(me);
    if (this.phase === 'night' && st.me.act) st.deadline = this.deadline; // chỉ người đang có lượt mới thấy đồng hồ
    return st;
  }

  actFor(p) {
    const n = this.night;
    if (this.phase === 'hunter' && this.hunterId === p.id) return { kind: 'hunter' };
    if (!p.alive) return null;
    if (this.phase === 'discuss') return { kind: 'discuss', accuse: p.accuse, ready: p.ready };
    if (this.phase === 'defense' && this.speakerId === p.id) return { kind: 'defense' };
    if (this.phase === 'vote') return { kind: 'vote', vote: this.votes[p.id] || null };
    if (this.phase !== 'night' || !n || !this.step) return null;
    const s = this.step;
    if (s === 'cupid' && p.role === 'cupid') return { kind: 'cupid', done: n.cupidDone };
    if (s === 'guard' && p.role === 'guard') return { kind: 'guard', selected: n.guardTarget, banned: n.prevGuard };
    if (s === 'wolf' && p.role === 'wolf') return { kind: 'wolf', votes: n.wolfVotes, mine: n.wolfVotes[p.id] || null };
    if (s === 'seer' && p.role === 'seer') return { kind: 'seer', done: n.seerDone };
    if (s === 'witch' && p.role === 'witch') return { kind: 'witch', victim: n.witchVictim, hasSave: this.witch.save, hasPoison: this.witch.poison, saved: n.saved, poisoned: n.poison };
    return null;
  }
}

function newCode(existing) {
  for (let k = 0; k < 50; k++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!existing.has(c)) return c;
  }
  return null;
}

module.exports = { Room, ROLES, newCode, wolfCount };
