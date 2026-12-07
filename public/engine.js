/* ====================================================================
   ENGINE MA SÓI – quản trò tự động.
   Chạy trong trình duyệt của CHỦ PHÒNG (host) hoặc trong Node (để test).
   Không đụng tới mạng: mọi thứ ra/vào đều qua đối tượng `io`.
   Toàn bộ trạng thái là JSON thuần => lưu được / khôi phục được khi đổi chủ phòng.
   ==================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MaSoi = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROLES = {
    wolf:     { name: 'Ma Sói',   team: 'wolf',    emoji: '🐺' },
    villager: { name: 'Dân làng', team: 'village', emoji: '🧑‍🌾' },
    seer:     { name: 'Tiên tri', team: 'village', emoji: '🔮' },
    guard:    { name: 'Bảo vệ',   team: 'village', emoji: '🛡️' },
    hunter:   { name: 'Thợ săn',  team: 'village', emoji: '🏹' },
    witch:    { name: 'Phù thủy', team: 'village', emoji: '🧪' },
    cupid:    { name: 'Cupid',    team: 'village', emoji: '💘' },
    elder:    { name: 'Già làng', team: 'village', emoji: '👴' },
    tanner:   { name: 'Kẻ chán đời', team: 'tanner', emoji: '🤡' },
    girl:     { name: 'Cô bé',    team: 'village', emoji: '👧' },
    wolfcub:  { name: 'Sói con',  team: 'wolf',    emoji: '🐺' },
    assassin: { name: 'Sát thủ',  team: 'assassin', emoji: '🗡️' },
    fool:     { name: 'Kẻ ngốc',  team: 'village', emoji: '🤪' },
    cursed:   { name: 'Người nguyền', team: 'village', emoji: '🎭' },
    detective:{ name: 'Thám tử',  team: 'village', emoji: '🕵️' },
    wolfseer: { name: 'Pháp sư Sói', team: 'wolf', emoji: '🔮' },
    lycan:    { name: 'Người Hóa Sói', team: 'village', emoji: '🐾' },
    mayor:    { name: 'Thị trưởng', team: 'village', emoji: '🎖️' },
    oldhag:   { name: 'Phù thủy già', team: 'village', emoji: '🧹' },
  };
  Object.assign(ROLES, {
    wolfboss:  { name: 'Sói Trùm', team: 'wolf', emoji: '👑' },
    alpha:     { name: 'Sói đầu đàn', team: 'wolf', emoji: '🐺' },
    lonewolf:  { name: 'Sói cô đơn', team: 'lonewolf', emoji: '🌑' },
    vegwolf:   { name: 'Sói ăn chay', team: 'wolf', emoji: '🥦' },
    traitor:   { name: 'Kẻ phản bội', team: 'wolf', emoji: '🗝️' },
    tough:     { name: 'Người cứng cỏi', team: 'village', emoji: '💪' },
    sick:      { name: 'Người bệnh', team: 'village', emoji: '🤒' },
    admirer:   { name: 'Kẻ si tình', team: 'village', emoji: '😍' },
    twin:      { name: 'Sinh đôi', team: 'village', emoji: '👯' },
    mystic:    { name: 'Nhà tiên tri bí ẩn', team: 'village', emoji: '🔭' },
    aura:      { name: 'Tiên tri hào quang', team: 'village', emoji: '✨' },
    pacifist:  { name: 'Người yêu hòa bình', team: 'village', emoji: '☮️' },
    prince:    { name: 'Hoàng tử', team: 'village', emoji: '🤴' },
    cultleader:{ name: 'Trưởng giáo phái', team: 'cult', emoji: '🕯️' },
    enchanter: { name: 'Người phù phép', team: 'village', emoji: '🪄' },
    apprentice:{ name: 'Tiên tri tập sự', team: 'village', emoji: '🎓' },
    huntress:  { name: 'Nữ thợ săn', team: 'village', emoji: '🏹' },
    priest:    { name: 'Thầy tu', team: 'village', emoji: '⛪' },
    mother:    { name: 'Mẹ trẻ', team: 'village', emoji: '🤱' },
    clone:     { name: 'Nhân bản', team: 'village', emoji: '🧬' },
    rabble:    { name: 'Kẻ phá rối', team: 'village', emoji: '🎪' },
  });
  const WOLF_ROLES = ['wolf', 'wolfcub', 'wolfseer', 'wolfboss', 'alpha', 'lonewolf', 'vegwolf'];
  const WOLF_VARIANTS = ['wolfcub', 'wolfseer', 'wolfboss', 'alpha', 'lonewolf', 'vegwolf', 'traitor'];
  const isWolf = (p) => !!p && WOLF_ROLES.includes(p.role);
  const isWolfSide = (p) => !!p && (WOLF_ROLES.includes(p.role) || p.role === 'traitor');
  // Vai có hành động ban đêm đơn giản: tên bước = id vai
  const GEN = {
    mother:    { pick: 1, day1: true, wake: 'Mẹ trẻ hãy thức dậy, chọn một người để che chở bằng cả sinh mạng.', prompt: 'Chọn người bạn bảo hộ (bạn chết thì họ chết theo)', label: 'Bảo hộ' },
    clone:     { pick: 1, day1: true, wake: 'Nhân bản hãy thức dậy, chọn một người để sao chép.', prompt: 'Chọn người để sao chép chức năng khi họ chết', label: 'Sao chép' },
    priest:    { pick: 1, once: true, wake: 'Thầy tu hãy thức dậy, chọn một người để được sức mạnh của Chúa che chở.', prompt: 'Chọn người được che chở đêm nay (chỉ dùng 1 lần)', label: 'Che chở' },
    huntress:  { pick: 1, wake: 'Nữ thợ săn hãy thức dậy, chọn người để bắn.', prompt: 'Chọn người để bắn tối nay', label: 'Bắn' },
    mystic:    { pick: 1, wake: 'Nhà tiên tri bí ẩn hãy thức dậy, chọn người để biết vai thật.', prompt: 'Chọn người để biết VAI THẬT', label: 'Xem vai' },
    aura:      { pick: 1, wake: 'Tiên tri hào quang hãy thức dậy, chọn người để dò.', prompt: 'Chọn người để biết có chức năng đặc biệt không', label: 'Dò hào quang' },
    detective: { pick: 1, once: true, wake: 'Thám tử hãy thức dậy, chọn một người để điều tra.', prompt: 'Chọn 1 người: biết họ hoặc 2 người ngồi cạnh có Sói không (1 lần)', label: 'Điều tra' },
    cultleader:{ pick: 1, wake: 'Trưởng giáo phái hãy thức dậy, chọn người gia nhập giáo phái.', prompt: 'Chọn người kéo vào Giáo phái', label: 'Kéo vào Giáo phái' },
    enchanter: { pick: 1, wake: 'Người phù phép hãy thức dậy, chọn người sẽ bị câm vào ngày mai.', prompt: 'Chọn người bị câm ngày mai', label: 'Phù phép' },
    rabble:    { pick: 0, once: true, wake: 'Kẻ phá rối hãy thức dậy. Bạn có muốn gây rối làng hôm nay không?', prompt: 'Bấm để ngày mai làng treo cổ HAI lần (1 lần)', label: 'Gây rối' },
  };
  // Kịch bản theo cuốn hướng dẫn giấy (chỉ dùng các vai đã có trong game)
  const SCENARIOS = {
    tientri:  { name: 'Làng của Tiên Tri', n: 5,  wolves: ['wolf'], specials: ['seer'] },
    cet:      { name: 'Làng của Cái Chết', n: 9,  wolves: ['wolf', 'wolf'], specials: ['seer', 'oldhag'] },
    luonglu:  { name: 'Làng của Sự Lưỡng Lự', n: 10, wolves: ['wolf', 'wolfseer'], specials: ['seer', 'lycan', 'hunter'] },
    dentoi:   { name: 'Làng của Sự Đền Tội', n: 11, wolves: ['wolf', 'wolf', 'wolfseer'], specials: ['seer', 'witch'] },
    bimat:    { name: 'Làng nhỏ – Bí mật lớn', n: 15, wolves: ['wolf', 'wolf'], specials: ['seer', 'aura', 'twin', 'twin', 'cupid', 'enchanter', 'lycan', 'cursed', 'cultleader'] },
    dienhinh: { name: 'Làng Sói điển hình', n: 16, wolves: ['wolf', 'wolf', 'wolfseer'], specials: ['seer', 'witch', 'hunter', 'mayor'] },
    anchoi:   { name: 'Làng Ăn Chơi (đủ thứ phe)', n: 18, wolves: ['wolf', 'wolf', 'wolfseer', 'traitor'], specials: ['seer', 'rabble', 'mayor', 'guard', 'aura', 'oldhag', 'cultleader', 'tanner', 'witch', 'hunter', 'cupid', 'mother', 'clone', 'prince'] },
  };
  const SPECIAL_ORDER = ['seer', 'guard', 'witch', 'hunter', 'cupid', 'girl', 'detective', 'elder', 'mayor', 'lycan', 'cursed', 'fool', 'prince', 'tough', 'sick', 'mother', 'twin', 'admirer', 'mystic', 'aura', 'apprentice', 'pacifist', 'priest', 'enchanter', 'oldhag', 'huntress', 'clone', 'rabble', 'assassin', 'tanner', 'cultleader', 'wolfcub', 'wolfseer', 'wolfboss', 'alpha', 'lonewolf', 'vegwolf', 'traitor'];
  const EV_KINDS = { lie: 'Nói dối / mâu thuẫn', vote: 'Phiếu bầu đáng ngờ', act: 'Hành vi lạ', claim: 'Tự xưng vai giả', info: 'Có thông tin từ vai của tôi' };
  const EMOTES = ['🤣', '🥲', '😏', '🙄', '🙂‍↕️', '😱', '😡', '🤔', '😇', '🤫', '👍', '👎', '❤️', '🔥', '👀', '💀'];
  const AVATARS = ['🦊', '🐻', '🐼', '🐯', '🦁', '🐸', '🐵', '🦄', '🐙', '🦉', '🐧', '🐨', '🦝', '🐰', '🐷', '🐮', '🦔', '🐲', '🦖', '🐢', '🦅', '🐺', '🦌', '🐹'];
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const wolfCount = (n) => (n <= 6 ? 1 : n <= 11 ? 2 : n <= 17 ? 3 : 4);
  const rid = (n = 6) => { let s = ''; for (let i = 0; i < n; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const joinNames = (arr) => (arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' và ' + arr[arr.length - 1]);
  const toArr = (x) => {
    if (Array.isArray(x)) return x.filter((v) => v != null);
    if (!x || typeof x !== 'object') return [];
    const ks = Object.keys(x);
    ks.sort(ks.every((k) => /^\d+$/.test(k)) ? (a, b) => a - b : undefined);
    return ks.map((k) => x[k]);
  };
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function defaultSettings() {
    return {
      discuss: 120, defense: 25, vote: 30, nightStep: 25, wolfStep: 40,
      revealRoles: true, deadSeeAll: true,
      roles: { seer: true, guard: true, witch: true, hunter: true, cupid: true, girl: true, detective: true, elder: true, cursed: true, fool: true, assassin: false, tanner: false, mayor: true, lycan: true, oldhag: false, wolfcub: true, wolfseer: true, prince: false, tough: false, sick: false, mother: false, twin: false, admirer: false, mystic: false, aura: false, apprentice: false, pacifist: false, priest: false, enchanter: false, huntress: false, clone: false, rabble: false, cultleader: false, wolfboss: false, alpha: false, lonewolf: false, vegwolf: false, traitor: false },
      scenario: '',
    };
  }

  class Game {
    constructor(code, io, opts = {}) {
      this.code = code;
      this.io = io || {};
      this.speed = opts.speed || 1;
      this.maxPlayers = opts.maxPlayers || 18;
      this.minPlayers = opts.minPlayers || 4;
      this.public = !!opts.public;
      this.autoMin = opts.autoMin || 6;
      this.hostUid = opts.hostUid || null;
      this.settings = defaultSettings();
      this.players = {};
      this.order = [];
      this.timer = null; this.tinfo = null;
      this.autoTimer = null; this.autoAt = 0;
      this._d = null;
      this.resetGame();
    }

    now() { return this.io.now ? this.io.now() : Date.now(); }
    T(ms) { return Math.max(30, Math.round(ms * this.speed)); }

    /* ---------------- thời gian (hẹn giờ có tên => lưu & khôi phục được) ---------------- */
    sched(ms, name, arg = null, visible = false) {
      clearTimeout(this.timer);
      this.tinfo = { name, arg, at: this.now() + ms, visible };
      this.timer = setTimeout(() => this.fire(), ms);
    }
    fire() {
      this.timer = null;
      const t = this.tinfo; this.tinfo = null;
      if (!t) return;
      try { this.dispatch(t.name, t.arg); } catch (e) { console.error('[engine]', t.name, e); }
    }
    cancel() { clearTimeout(this.timer); this.timer = null; this.tinfo = null; }
    dispatch(name, arg) {
      switch (name) {
        case 'startNight': return this.startNight();
        case 'runStep': return this.runStep(arg);
        case 'endStep': return this.endStep();
        case 'dawnReveal': return this.dawnReveal();
        case 'startDiscuss': return this.startDiscuss();
        case 'startDefense': return this.startDefense();
        case 'defenseNext': this.defIdx++; return this.nextDefense();
        case 'endVote': return this.endVote();
        case 'resolveVote': return this.resolveVote();
        case 'afterDeaths': return this.afterDeaths(arg);
        case 'afterVote': return this.afterVote();
        case 'hunterTimeout': return this.hunterTimeout();
        case 'resetPublic': return this.resetPublic();
        default: return undefined;
      }
    }
    goCont(c) { if (c === 'discuss') this.startDiscuss(); else if (c === 'vote2') this.secondVote(); else this.startNight(); }
    afterVote() { this.goCont(this.ext.doubleLeft > 0 ? 'vote2' : 'night'); }
    secondVote() {
      this.ext.doubleLeft = Math.max(0, this.ext.doubleLeft - 1);
      const al = this.alive();
      const counts = {};
      for (const p of al) if (p.accuse && this.players[p.accuse] && this.players[p.accuse].alive) counts[p.accuse] = (counts[p.accuse] || 0) + 1;
      const cand = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3);
      for (const p of shuffle([...al])) if (cand.length < 3 && !cand.includes(p.uid)) cand.push(p.uid);
      this.candidates = cand;
      this.pushLog('🎪 Lượt treo cổ thứ hai!', 'day');
      this.startVote();
    }

    dirty() {
      if (this._d) return;
      this._d = setTimeout(() => { this._d = null; this.flush(); }, 25);
    }
    flush() {
      if (this.io.publish) this.io.publish(this.build());
      if (this.io.lobby) this.io.lobby({ count: this.order.length, phase: this.phase, public: this.public, max: this.maxPlayers });
      if (this.io.snapshot) this.io.snapshot(this.snapshot());
    }

    /* ---------------- người chơi ---------------- */
    addPlayer(uid, name, avatar, joined) {
      if (this.players[uid]) return this.players[uid];
      const used = new Set(Object.values(this.players).map((p) => p.avatar));
      const av = avatar && !used.has(avatar) ? avatar : (AVATARS.find((a) => !used.has(a)) || AVATARS[this.order.length % AVATARS.length]);
      const p = { uid, name: String(name || 'Người chơi').slice(0, 16), avatar: av, connected: true, joined: joined || this.now(), role: null, alive: true, lover: null, accuse: null, ready: false, cause: null, seerLog: [], peekLog: [], detLog: [], noVote: false, notes: [], cult: false, ward: '', cloneOf: '', hurt: 0, revealed: false };
      this.players[uid] = p;
      this.order.push(uid);
      this.checkAuto();
      this.dirty();
      return p;
    }
    removePlayer(uid) {
      delete this.players[uid];
      this.order = this.order.filter((x) => x !== uid);
      this.checkAuto();
      this.dirty();
    }
    setConnected(uid, v) { const p = this.players[uid]; if (p && p.connected !== v) { p.connected = v; this.dirty(); } }

    /** members = {uid:{name,avatar,online,joined}} từ Firebase. Trả về danh sách uid bị từ chối. */
    syncMembers(m) {
      m = m || {};
      const rejected = [];
      if (this.phase === 'lobby') for (const uid of [...this.order]) if (!m[uid]) this.removePlayer(uid);
      const uids = Object.keys(m).sort((a, b) => (m[a].joined || 0) - (m[b].joined || 0) || (a < b ? -1 : 1));
      for (const uid of uids) {
        if (this.players[uid]) continue;
        if (this.phase === 'lobby' && this.order.length < this.maxPlayers) this.addPlayer(uid, m[uid].name, m[uid].avatar, m[uid].joined);
        else rejected.push(uid);
      }
      for (const uid of this.order) { const p = this.players[uid]; const on = !!(m[uid] && m[uid].online); if (p.connected !== on) { p.connected = on; this.dirty(); } }
      return rejected;
    }

    /* ---------------- phòng công khai: tự đếm ngược ---------------- */
    checkAuto() {
      if (!this.public || this.phase !== 'lobby') return;
      const n = this.order.length;
      if (n >= this.maxPlayers) { clearTimeout(this.autoTimer); this.autoTimer = null; this.autoAt = 0; return this.start(); }
      if (n >= this.autoMin) {
        if (!this.autoTimer) {
          const ms = this.T(30000);
          this.autoAt = this.now() + ms;
          this.autoTimer = setTimeout(() => { this.autoTimer = null; this.autoAt = 0; if (this.phase === 'lobby') this.start(); }, ms);
        }
      } else { clearTimeout(this.autoTimer); this.autoTimer = null; this.autoAt = 0; }
      this.dirty();
    }

    /* ---------------- khởi tạo ---------------- */
    resetGame() {
      this.cancel();
      this.phase = 'lobby'; this.day = 0; this.step = null; this.night = null;
      this.candidates = []; this.defIdx = 0; this.speakerId = null; this.hunterId = null;
      this.hunterShot = false; this.pendingHunter = null; this.afterHunterCont = null; this.elderUsed = false; this.tannerWon = false; this.cubDead = false; this.banished = null;
      this.ext = { used: {}, doubleNext: false, doubleLeft: 0, muted: '', noBiteNext: false, wolfDied: false, alphaUsed: false };
      this.votes = {}; this.voteClosing = false; this.tally = null; this.hanged = null; this.winner = null;
      this.log = []; this.logSeq = 0; this.witch = { save: true, poison: true }; this.lastGuard = null; this.roleList = {};
      this.gameId = null;
      for (const p of Object.values(this.players)) { p.role = null; p.alive = true; p.lover = null; p.accuse = null; p.ready = false; p.cause = null; p.seerLog = []; p.peekLog = []; p.detLog = []; p.wsLog = []; p.noVote = false; p.notes = []; p.cult = false; p.ward = ''; p.cloneOf = ''; p.hurt = 0; p.revealed = false; }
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
      if (s.rolesPreset === 'all') for (const r of SPECIAL_ORDER) c.roles[r] = true;
      else if (s.rolesPreset === 'none') for (const r of SPECIAL_ORDER) c.roles[r] = false;
      else if (s.rolesPreset === 'default') Object.assign(c.roles, defaultSettings().roles);
      if (typeof s.scenario === 'string' && (s.scenario === '' || SCENARIOS[s.scenario])) c.scenario = s.scenario;
      if (s.roles && typeof s.roles === 'object') for (const r of SPECIAL_ORDER) if (typeof s.roles[r] === 'boolean') c.roles[r] = s.roles[r];
    }

    pushLog(text, kind = 'info') {
      this.log.push({ id: ++this.logSeq, t: this.now(), text, kind });
      if (this.log.length > 120) this.log.shift();
    }
    fx(obj, to = null) { if (this.io.fx) this.io.fx({ ...obj, t: this.now() }, to); }

    start() {
      clearTimeout(this.autoTimer); this.autoTimer = null; this.autoAt = 0;
      for (const uid of [...this.order]) if (!this.players[uid].connected) this.removePlayer(uid);
      const n = this.order.length;
      if (n < this.minPlayers) { this.checkAuto(); return `Cần ít nhất ${this.minPlayers} người chơi.`; }
      const players = { ...this.players }, order = [...this.order];
      this.resetGame();
      this.players = players; this.order = order;
      for (const p of Object.values(this.players)) { p.role = null; p.alive = true; p.lover = null; p.accuse = null; p.ready = false; p.cause = null; p.seerLog = []; p.peekLog = []; p.detLog = []; p.wsLog = []; p.noVote = false; p.notes = []; p.cult = false; p.ward = ''; p.cloneOf = ''; p.hurt = 0; p.revealed = false; }
      this.gameId = Date.now().toString(36) + rid(3);
      const sc = this.settings.scenario && SCENARIOS[this.settings.scenario];
      const roles = [];
      if (sc) {
        const wl = sc.wolves.slice(0, Math.max(1, Math.min(sc.wolves.length, Math.floor((n - 1) / 2))));
        roles.push(...wl, ...sc.specials.slice(0, Math.max(0, n - wl.length - 1)));
      } else {
        const wolves = wolfCount(n);
        const enabled = SPECIAL_ORDER.filter((r) => this.settings.roles[r]);
        const vars = shuffle(enabled.filter((r) => WOLF_VARIANTS.includes(r))).slice(0, Math.max(0, wolves - 1));
        let sp = enabled.filter((r) => !WOLF_VARIANTS.includes(r));
        sp = (sp.includes('seer') ? ['seer'] : []).concat(shuffle(sp.filter((r) => r !== 'seer')));
        sp = sp.flatMap((r) => (r === 'twin' ? ['twin', 'twin'] : [r])).slice(0, Math.max(0, n - wolves - 1));
        if (sp.filter((r) => r === 'twin').length === 1) sp.splice(sp.indexOf('twin'), 1);
        for (let i = 0; i < wolves; i++) roles.push(i < vars.length ? vars[i] : 'wolf');
        roles.push(...sp);
      }
      while (roles.length < n) roles.push('villager');
      shuffle(roles);
      this.order.forEach((uid, i) => { this.players[uid].role = roles[i]; });
      this.roleList = {};
      for (const r of roles) this.roleList[r] = (this.roleList[r] || 0) + 1;
      this.phase = 'intro';
      const list = Object.entries(this.roleList).map(([r, c]) => `${c} ${ROLES[r].name}`).join(', ');
      this.pushLog(`Ván mới bắt đầu với ${n} người: ${list}.`, 'sys');
      this.fx({ sfx: 'start', say: `Chào mừng đến ngôi làng bị nguyền rủa. Ván này có ${list}. Hãy xem vai trò của bạn, và đừng để ai biết.`, banner: { text: 'Hãy xem vai trò của bạn', kind: 'sys' } });
      this.dirty();
      this.sched(this.T(11000), 'startNight', null, true);
      return null;
    }

    has(role) { return !!this.roleList[role]; }
    alive() { return this.order.map((u) => this.players[u]).filter((p) => p && p.alive); }
    aliveWith(role) { return this.alive().filter((p) => (role === 'wolf' ? isWolf(p) : p.role === role)); }

    /* ---------------- ĐÊM ---------------- */
    startNight() {
      this.day += 1;
      const steps = [];
      const d1 = this.day === 1, add = (r) => { if (this.has(r)) steps.push(r); }, E = this.ext;
      if (d1) { add('cupid'); add('mother'); add('clone'); }
      add('guard');
      if (this.has('priest') && !E.used.priest) steps.push('priest');
      steps.push('wolf');
      add('assassin'); add('huntress'); add('seer'); add('mystic'); add('aura');
      if (this.has('detective') && !E.used.detective) steps.push('detective');
      add('wolfseer'); add('cultleader'); add('enchanter');
      if (this.has('rabble') && !E.used.rabble) steps.push('rabble');
      add('witch'); add('oldhag');
      const rage = !!this.cubDead || this.alive().some((p) => p.role === 'wolfboss'); this.cubDead = false;
      const noBite = !!E.noBiteNext; E.noBiteNext = false;
      this.night = { rage, noBite, gd: {}, convert: false, huntKill: null, priestProt: null, muteTarget: null, hagTarget: null, wolfTarget2: null, peeked: false, girlCaught: false, assKill: null, detDone: false, assDone: false, n: this.day, steps, idx: -1, closing: false, prevGuard: this.lastGuard, cupidDone: false, guardTarget: null, wolfVotes: {}, wolfTarget: null, seerDone: false, witchVictim: null, saved: false, poison: null };
      this.phase = 'night'; this.step = null; this.speakerId = null;
      for (const p of Object.values(this.players)) { p.accuse = null; p.ready = false; }
      this.pushLog(`🌙 Đêm thứ ${this.day} buông xuống.`, 'night');
      if (d1) this.passiveNotes();
      this.fx({ sfx: 'night', say: 'Trời tối rồi. Cả làng hãy nhắm mắt lại, và im lặng.', banner: { text: `Đêm ${this.day}`, kind: 'night' } });
      this.dirty();
      this.sched(this.T(8000), 'runStep', 0);
    }

    note(p, text, kind = 'night') {
      p.notes = p.notes || []; p.notes.push({ day: this.day, text });
      this.fx({ sfx: 'click', say: text.replace(/[^\p{L}\p{N}\s.,!?:'’-]/gu, ''), banner: { text, kind } }, [p.uid]);
    }
    passiveNotes() {
      const al = this.alive(), tw = al.filter((p) => p.role === 'twin');
      for (const t of tw) { const o = tw.filter((x) => x.uid !== t.uid).map((x) => x.name); if (o.length) this.note(t, `👯 Sinh đôi của bạn là ${o.join(', ')}.`); }
      const seers = al.filter((p) => p.role === 'seer').map((x) => x.name);
      for (const a of al.filter((p) => p.role === 'admirer')) this.note(a, seers.length ? `😍 Tiên tri chính là ${seers.join(', ')}!` : '😍 Làng này không có Tiên tri.');
    }
    genEffect(p, step, t) {
      const n = this.night;
      switch (step) {
        case 'mystic': this.note(p, `🔭 ${t.name} là ${ROLES[t.role].name}`, 'day'); break;
        case 'aura': { const sp = !['villager', 'wolf'].includes(t.role); this.note(p, `✨ ${t.name} ${sp ? 'CÓ chức năng đặc biệt' : 'không có chức năng đặc biệt'}`, sp ? 'death' : 'day'); break; }
        case 'cultleader': t.cult = true; p.cult = true; this.note(p, `🕯️ ${t.name} đã gia nhập Giáo phái`, 'day'); this.note(t, '🕯️ Bạn đã bị Trưởng Giáo phái kéo vào Giáo phái! Bạn giữ vai cũ nhưng giờ thắng cùng Giáo phái.', 'death'); break;
        case 'enchanter': n.muteTarget = t.uid; this.note(p, `🪄 ${t.name} sẽ bị câm vào ngày mai`); break;
        case 'huntress': n.huntKill = t.uid; this.note(p, `🏹 Bạn nhắm bắn ${t.name}`, 'death'); break;
        case 'priest': n.priestProt = t.uid; this.note(p, `⛪ Bạn che chở ${t.name} đêm nay`, 'day'); break;
        case 'mother': p.ward = t.uid; this.note(p, `🤱 Bạn bảo hộ ${t.name}. Nếu bạn chết, người này chết theo!`, 'love'); break;
        case 'clone': p.cloneOf = t.uid; this.note(p, `🧬 Bạn sao chép ${t.name}. Khi người này chết, bạn nhận chức năng của họ.`); break;
        case 'rabble': this.ext.doubleNext = true; this.note(p, '🎪 Ngày mai làng sẽ treo cổ HAI lần!', 'vote'); break;
        case 'detective': {
          const al = this.alive(), i = al.findIndex((x) => x.uid === t.uid);
          const ids = [...new Set([al[(i + al.length - 1) % al.length].uid, t.uid, al[(i + 1) % al.length].uid])];
          const w = ids.some((u) => isWolf(this.players[u]));
          this.note(p, `🕵️ Nhóm ${ids.map((u) => this.players[u].name).join(', ')}: ${w ? 'CÓ Ma Sói' : 'KHÔNG có Ma Sói'}`, w ? 'death' : 'day'); break;
        }
        default: break;
      }
    }

    runStep(i) {
      const n = this.night;
      if (i >= n.steps.length) return this.resolveNight();
      n.idx = i; n.closing = false;
      const name = n.steps[i];
      const actors = this.aliveWith(name);
      if (name === 'witch') { const wt = n.wolfTarget; n.witchVictim = wt && wt !== n.guardTarget ? wt : null; }
      const noPotion = name === 'witch' && !this.witch.save && !this.witch.poison;
      const fake = actors.length === 0 || noPotion;
      const dur = fake ? this.T(rand(6000, 10000)) : this.T((name === 'wolf' ? this.settings.wolfStep : this.settings.nightStep) * 1000);
      this.step = name;
      const wake = {
        cupid: 'Cupid hãy thức dậy, chọn hai người trở thành đôi tình nhân.', guard: 'Bảo vệ hãy thức dậy, chọn một người để che chở đêm nay.',
        wolf: 'Ma Sói hãy thức dậy, thì thầm và chọn nạn nhân của đêm nay.', assassin: 'Sát thủ hãy thức dậy, chọn một người để thủ tiêu.', detective: 'Thám tử hãy thức dậy, chọn hai người để so sánh.', wolfseer: 'Pháp sư Sói hãy thức dậy, tìm xem ai là Tiên tri.', oldhag: 'Phù thủy già hãy thức dậy, chọn người bị đuổi khỏi buổi họp ngày mai.', seer: 'Tiên tri hãy thức dậy, chọn một người để soi.', witch: 'Phù thủy hãy thức dậy.',
      };
      this.fx({ sfx: 'wake_' + name, say: wake[name] || (GEN[name] && GEN[name].wake), banner: { text: `${ROLES[name].name} thức dậy…`, kind: 'night' } });
      if (name === 'wolf' && n.noBite) this.fx({ sfx: 'click', say: 'Đêm nay bầy Sói đang bị ốm, không thể cắn ai.', banner: { text: 'Bầy Sói bị ốm 🤒', kind: 'night' } }, this.aliveWith('wolf').map((w) => w.uid));
      this.dirty();
      this.sched(dur, 'endStep', null, !fake);
    }

    endStep() {
      const n = this.night;
      if (!n || this.phase !== 'night' || !this.step) return;
      const name = this.step;
      if (name === 'cupid' && !n.cupidDone) {
        const c = shuffle(this.alive().map((p) => p.uid)).slice(0, 2);
        if (this.aliveWith('cupid').length && c.length === 2) this.setLovers(c[0], c[1]);
      }
      if (name === 'wolf') {
        n.wolfTarget = n.noBite ? null : this.computeWolfTarget();
        if (n.rage && n.wolfTarget) { const c = this.alive().filter((p) => !isWolf(p) && p.uid !== n.wolfTarget); if (c.length) n.wolfTarget2 = shuffle(c)[0].uid; }
      }
      this.step = null; n.closing = false;
      const sleep = { cupid: 'Cupid', guard: 'Bảo vệ', wolf: 'Ma Sói', seer: 'Tiên tri', witch: 'Phù thủy', assassin: 'Sát thủ', detective: 'Thám tử', wolfseer: 'Pháp sư Sói', oldhag: 'Phù thủy già' };
      this.fx({ sfx: 'sleep', say: `${sleep[name] || ROLES[name].name} hãy nhắm mắt lại.` });
      this.dirty();
      this.sched(this.T(3500), 'runStep', n.idx + 1);
    }

    finishSoon(ms = 1600) {
      const n = this.night;
      if (!n || n.closing) return;
      n.closing = true;
      this.sched(this.T(ms), 'endStep');
    }

    computeWolfTarget() {
      const aw = this.alive().filter(isWolf);
      if (aw.length === 1 && aw[0].role === 'vegwolf') return null;
      const tally = {};
      for (const [wid, t] of Object.entries(this.night.wolfVotes)) {
        const w = this.players[wid];
        if (w && w.alive && isWolf(w) && this.players[t] && this.players[t].alive) tally[t] = (tally[t] || 0) + 1;
      }
      const max = Math.max(0, ...Object.values(tally));
      if (!max) return null;
      const top = Object.keys(tally).filter((k) => tally[k] === max);
      return top[Math.floor(Math.random() * top.length)];
    }

    setLovers(a, b) {
      const A = this.players[a], B = this.players[b];
      if (!A || !B || a === b) return;
      A.lover = b; B.lover = a;
      this.night.cupidDone = true;
      this.fx({ sfx: 'heart', banner: { text: `Bạn yêu ${B.name} 💘`, kind: 'love' }, say: `Bạn đã được Cupid se duyên với ${B.name}.` }, [a]);
      this.fx({ sfx: 'heart', banner: { text: `Bạn yêu ${A.name} 💘`, kind: 'love' }, say: `Bạn đã được Cupid se duyên với ${A.name}.` }, [b]);
    }

    resolveNight() {
      this.lastGuard = this.night.guardTarget || null;
      this.phase = 'announce'; this.step = null;
      this.fx({ sfx: 'dawn', say: 'Trời đã sáng. Cả làng hãy mở mắt.', banner: { text: `Sáng ngày ${this.day}`, kind: 'day' } });
      this.dirty();
      this.sched(this.T(4500), 'dawnReveal');
    }

    dawnReveal() {
      const n = this.night;
      const deaths = [];
      this.banished = null;
      if (n.hagTarget && this.players[n.hagTarget] && this.players[n.hagTarget].alive) {
        this.banished = n.hagTarget;
        this.pushLog(`🧹 ${this.players[n.hagTarget].name} bị Phù thủy già đuổi khỏi buổi họp hôm nay: không được nói và không được bỏ phiếu.`, 'day');
      }
      this.ext.muted = '';
      if (n.muteTarget && this.players[n.muteTarget] && this.players[n.muteTarget].alive) {
        this.ext.muted = n.muteTarget;
        this.pushLog(`🪄 ${this.players[n.muteTarget].name} bị phù phép: hôm nay không được nói.`, 'day');
      }
      if (this.ext.doubleNext) {
        this.ext.doubleNext = false; this.ext.doubleLeft = 1;
        this.pushLog('🎪 Có kẻ gây rối! Hôm nay làng sẽ treo cổ HAI lần.', 'day');
      }
      for (const hp of this.alive()) if (hp.hurt && hp.hurt < this.day) deaths.push(hp.uid);
      const bite = (id) => {
        const wt = this.players[id];
        if (!wt || !wt.alive) return;
        if (id === n.wolfTarget && n.convert && this.ext.wolfDied && !this.ext.alphaUsed && this.alive().some((x) => x.role === 'alpha')) {
          this.ext.alphaUsed = true; wt.role = 'wolf';
          this.fx({ sfx: 'curse', say: 'Sói đầu đàn đã biến bạn thành Ma Sói!', banner: { text: 'Bạn đã hóa thành MA SÓI 🐺', kind: 'death' } }, [wt.uid]);
          this.fx({ sfx: 'click', say: 'Bầy sói có thêm một thành viên mới.' }, this.aliveWith('wolf').filter((w) => w.uid !== wt.uid).map((w) => w.uid));
          this.pushLog('🐺 Có người bị Sói cắn nhưng không chết…', 'info');
          return;
        }
        if (wt.role === 'tough' && !wt.hurt) { wt.hurt = this.day; this.pushLog('💪 Có người bị Sói tấn công và bị thương nặng…', 'info'); return; }
        if (wt.role === 'sick') this.ext.noBiteNext = true;
        if (wt.role === 'elder' && !this.elderUsed) { this.elderUsed = true; this.pushLog('👴 Có người bị Sói tấn công nhưng đã sống sót!', 'info'); return; }
        if (wt.role === 'cursed') {
          wt.role = 'wolf';
          this.fx({ sfx: 'curse', say: 'Bạn bị Sói cắn, nhưng lời nguyền đã biến bạn thành Ma Sói!', banner: { text: 'Bạn đã hóa thành MA SÓI 🐺', kind: 'death' } }, [wt.uid]);
          this.fx({ sfx: 'click', say: 'Bầy sói có thêm một thành viên mới.' }, this.aliveWith('wolf').filter((w) => w.uid !== wt.uid).map((w) => w.uid));
          this.pushLog('🎭 Có người bị Sói cắn nhưng không chết…', 'info');
          return;
        }
        deaths.push(id);
      };
      if (n.wolfTarget && n.wolfTarget !== n.guardTarget && n.wolfTarget !== n.priestProt && !n.saved) bite(n.wolfTarget);
      if (n.wolfTarget2 && n.wolfTarget2 !== n.guardTarget && n.wolfTarget2 !== n.priestProt) bite(n.wolfTarget2);
      if (n.huntKill && n.huntKill !== n.guardTarget && n.huntKill !== n.priestProt) deaths.push(n.huntKill);
      if (n.girlCaught) { const g = this.players[n.girlCaught]; if (g && g.alive) deaths.push(g.uid); }
      if (n.assKill && n.assKill !== n.guardTarget && n.assKill !== n.priestProt) deaths.push(n.assKill);
      if (n.poison) deaths.push(n.poison);
      for (let i = deaths.length - 1; i >= 0; i--) if (deaths.indexOf(deaths[i]) !== i) deaths.splice(i, 1);
      if (!deaths.length) {
        this.pushLog('☀️ Đêm qua yên bình, không ai chết.', 'day');
        this.fx({ sfx: 'peace', say: 'Đêm qua không ai chết. Cả làng bình an.', banner: { text: 'Đêm qua không ai chết', kind: 'day' } });
        this.dirty();
        this.sched(this.T(5000), 'startDiscuss');
      } else this.killPlayers(deaths, 'night', 'discuss');
    }

    /* ---------------- CÁI CHẾT ---------------- */
    markDead(ids, cause) {
      const dead = [];
      const q = ids.map((id) => ({ id, cause }));
      while (q.length) {
        const { id, cause: c } = q.shift();
        const p = this.players[id];
        if (!p || !p.alive) continue;
        p.alive = false; p.cause = c; dead.push(p);
        if (isWolf(p)) this.ext.wolfDied = true;
        if (p.role === 'mother' && p.ward) q.push({ id: p.ward, cause: 'love' });
        for (const c of this.alive().filter((x) => x.role === 'clone' && x.cloneOf === p.uid)) { c.role = p.role; this.note(c, `🧬 ${p.name} đã chết. Bạn nhận vai ${ROLES[p.role].name}!`, 'death'); }
        if (p.role === 'seer') for (const c of this.alive().filter((x) => x.role === 'apprentice')) { c.role = 'seer'; this.note(c, '🎓 Tiên tri đã chết. Bạn trở thành Tiên tri!', 'death'); }
        if (p.role === 'wolfcub') { this.cubDead = true; this.pushLog('🐺 Sói con đã chết! Đêm tới bầy sói sẽ điên cuồng cắn 2 người.', 'info'); }
        if (p.role === 'hunter' && !this.hunterShot) { this.hunterShot = true; this.pendingHunter = p.uid; }
        if (p.lover) { const l = this.players[p.lover]; if (l && l.alive) q.push({ id: l.uid, cause: 'love' }); }
      }
      return dead;
    }

    killPlayers(ids, cause, cont) {
      const dead = this.markDead(ids, cause);
      if (!dead.length) return this.afterDeaths(cont);
      const reveal = this.settings.revealRoles;
      const label = (p) => (reveal ? `${p.name} (${ROLES[p.role].name})` : p.name);
      const spoken = (p) => (reveal ? `${p.name}, vai trò là ${ROLES[p.role].name}` : p.name);
      let text, sfx = 'kill';
      if (cause === 'vote') { text = `${dead[0].name} đã bị làng treo cổ.` + (reveal ? ` ${spoken(dead[0])}.` : ''); sfx = 'hang'; }
      else if (cause === 'hunter') { text = `${dead[0].name} đã bị mũi tên của Thợ săn bắn trúng.`; sfx = 'gun'; }
      else text = `Đêm qua, ${dead.length} người đã chết: ${joinNames(dead.map(spoken))}.`;
      const loved = dead.filter((p) => p.cause === 'love');
      if (loved.length) text += cause === 'night' ? ' Trong đó có người chết vì đau buồn theo người yêu.' : ` ${joinNames(loved.map((p) => p.name))} chết theo vì quá đau buồn.`;
      this.pushLog(`💀 ${joinNames(dead.map(label))} đã chết.`, 'death');
      this.fx({ sfx, say: text, banner: { text: `💀 ${joinNames(dead.map((p) => p.name))}`, kind: 'death' }, dead: dead.map((p) => p.uid) });
      if (loved.length) setTimeout(() => this.fx({ sfx: 'heartbreak' }), this.T(1500));
      this.dirty();
      this.sched(this.T(3500 + dead.length * 2200 + (reveal ? 2500 : 0)), 'afterDeaths', cont);
    }

    afterDeaths(cont) {
      if (this.pendingHunter) {
        const h = this.players[this.pendingHunter];
        this.pendingHunter = null;
        this.hunterId = h.uid; this.afterHunterCont = cont; this.phase = 'hunter';
        this.fx({ sfx: 'hunter', say: `Thợ săn ${h.name} đã ngã xuống, nhưng vẫn kịp giương cung. Hãy chọn một người để bắn!`, banner: { text: `🏹 ${h.name} đang ngắm bắn!`, kind: 'death' } });
        this.dirty();
        this.sched(this.T(20000), 'hunterTimeout', null, true);
        return;
      }
      this.hunterId = null;
      if (this.checkWin()) return;
      this.goCont(cont);
    }
    hunterTimeout() {
      const h = this.players[this.hunterId];
      if (h) this.pushLog(`🏹 ${h.name} không kịp bắn ai.`, 'info');
      this.hunterId = null;
      this.afterDeaths(this.afterHunterCont || 'night');
    }

    checkWin() {
      const alive = this.alive();
      const wolves = alive.filter(isWolfSide).length;
      const ass = alive.filter((p) => p.role === 'assassin').length;
      const lone = alive.filter((p) => p.role === 'lonewolf').length;
      const cult = alive.filter((p) => p.role === 'cultleader').length;
      const others = alive.length - wolves;
      let winner = null;
      if (this.tannerWon) winner = 'tanner';
      else if (alive.length === 0) winner = 'draw';
      else if (alive.length === 2 && alive[0].lover === alive[1].uid && alive[1].lover === alive[0].uid && isWolfSide(alive[0]) !== isWolfSide(alive[1])) winner = 'lovers';
      else if (cult && alive.every((p) => p.cult || p.role === 'cultleader')) winner = 'cult';
      else if (lone && (alive.length === 1 || others === 0)) winner = 'lonewolf';
      else if (ass && (alive.length === 1 || (wolves === 0 && alive.length === 2))) winner = 'assassin';
      else if (wolves === 0 && !ass && !cult) winner = 'village';
      else if (wolves > 0 && !ass && !lone && !cult && wolves >= others) winner = 'wolf';
      if (!winner) return false;
      this.gameOver(winner);
      return true;
    }

    gameOver(winner) {
      this.cancel();
      this.winner = winner; this.phase = 'over'; this.step = null;
      const msg = { village: 'Dân làng đã chiến thắng! Tất cả Ma Sói đã bị diệt trừ.', wolf: 'Ma Sói đã chiến thắng! Ngôi làng chìm trong bóng tối.', lovers: 'Đôi tình nhân đã chiến thắng! Tình yêu mạnh hơn mọi lời nguyền.', tanner: 'Kẻ chán đời đã chiến thắng! Hắn cố tình để làng treo cổ mình.', assassin: 'Sát thủ đã chiến thắng! Hắn là kẻ sống sót cuối cùng.', lonewolf: 'Sói cô đơn đã chiến thắng một mình!', cult: 'Giáo phái đã chiến thắng! Cả làng đã quy phục.', draw: 'Tất cả cùng gục ngã. Ván này hòa!' }[winner];
      this.pushLog('🏆 ' + msg, 'win');
      this.fx({ sfx: 'win_' + winner, say: msg, banner: { text: msg, kind: 'win' }, winner });
      this.dirty();
      if (this.public) this.sched(this.T(25000), 'resetPublic');
    }
    resetPublic() {
      const players = this.players, order = this.order;
      this.resetGame();
      this.players = players; this.order = order;
      for (const p of Object.values(this.players)) { p.role = null; p.alive = true; p.lover = null; p.accuse = null; p.ready = false; p.cause = null; p.seerLog = []; p.peekLog = []; p.detLog = []; p.wsLog = []; p.noVote = false; p.notes = []; p.cult = false; p.ward = ''; p.cloneOf = ''; p.hurt = 0; p.revealed = false; }
      for (const uid of [...this.order]) if (!this.players[uid].connected) this.removePlayer(uid);
      this.dirty(); this.checkAuto();
    }
    backToLobby() {
      const players = this.players, order = this.order;
      this.resetGame();
      this.players = players; this.order = order;
      for (const p of Object.values(this.players)) { p.role = null; p.alive = true; p.lover = null; p.accuse = null; p.ready = false; p.cause = null; p.seerLog = []; p.peekLog = []; p.detLog = []; p.wsLog = []; p.noVote = false; p.notes = []; p.cult = false; p.ward = ''; p.cloneOf = ''; p.hurt = 0; p.revealed = false; }
      for (const uid of [...this.order]) if (!this.players[uid].connected) this.removePlayer(uid);
      this.dirty();
    }

    /* ---------------- NGÀY ---------------- */
    startDiscuss() {
      this.phase = 'discuss'; this.step = null;
      for (const p of Object.values(this.players)) { p.accuse = null; p.ready = false; }
      this.pushLog(`🗣️ Ngày ${this.day}: cả làng thảo luận. Ai là Ma Sói?`, 'day');
      this.fx({ sfx: 'discuss', say: 'Cả làng hãy thảo luận. Ai là Ma Sói? Hãy tố cáo kẻ đáng ngờ!', banner: { text: 'Thảo luận – tố cáo kẻ đáng ngờ!', kind: 'discuss' } });
      this.dirty();
      this.sched(this.T(this.settings.discuss * 1000), 'startDefense', null, true);
    }

    accuse(p, target, kind, reason) {
      if (this.phase !== 'discuss' || !p.alive) return;
      const t = target ? this.players[target] : null;
      if (t && (!t.alive || t.uid === p.uid)) return;
      if (!t || p.accuse === t.uid) { p.accuse = null; p.accWhy = ''; this.dirty(); return; }
      reason = String(reason || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      if (!EV_KINDS[kind] || reason.length < 6) { if (this.io.toast) this.io.toast(p.uid, 'Phải chọn loại bằng chứng và ghi lý do (ít nhất 6 chữ) mới tố cáo được.'); return; }
      p.accuse = t.uid; p.accWhy = reason;
      this.pushLog(`👉 ${p.name} tố cáo ${t.name} – ${EV_KINDS[kind]}: “${reason}”`, 'accuse');
      this.fx({ sfx: 'accuse', say: `${p.name} tố cáo ${t.name}. Lý do: ${reason}`, banner: { text: `${p.name} 👉 ${t.name}`, kind: 'accuse' }, accuse: { from: p.uid, to: t.uid } });
      this.dirty();
    }

    emote(p, e) {
      if (!EMOTES.includes(e)) return;
      const t = this.now(); this._em = this._em || {};
      if (this._em[p.uid] && t - this._em[p.uid] < 900) return;
      this._em[p.uid] = t;
      let to;
      if (this.phase === 'night') { if (!p.alive) to = this.order.filter((u) => !this.players[u].alive); else return; }
      else if (!p.alive && this.phase !== 'lobby' && this.phase !== 'over') to = this.order.filter((u) => !this.players[u].alive);
      else to = this.order.slice();
      this.fx({ emote: { from: p.uid, e } }, to.length === this.order.length ? null : to);
    }

    toggleReady(p) {
      if (this.phase !== 'discuss' || !p.alive) return;
      p.ready = !p.ready;
      const alive = this.alive().filter((x) => x.connected);
      const ready = alive.filter((x) => x.ready).length;
      this.dirty();
      if (ready * 2 > alive.length) { this.fx({ sfx: 'tick', banner: { text: 'Đa số muốn bỏ phiếu ngay!', kind: 'discuss' } }); this.startDefense(); }
    }

    startDefense() {
      const counts = {};
      for (const p of this.alive()) if (p.accuse && this.players[p.accuse] && this.players[p.accuse].alive) counts[p.accuse] = (counts[p.accuse] || 0) + 1;
      const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
      let cand = sorted.slice(0, 3);
      if (sorted.length > 3) { const third = counts[sorted[2]]; cand = sorted.filter((id) => counts[id] >= third).slice(0, 5); }
      this.candidates = cand; this.defIdx = 0;
      if (!cand.length) {
        this.phase = 'announce';
        this.pushLog('⚖️ Không ai bị tố cáo – hôm nay làng không treo cổ ai.', 'day');
        this.fx({ sfx: 'noexec', say: 'Không ai bị tố cáo. Hôm nay làng không treo cổ ai. Màn đêm lại buông xuống…', banner: { text: 'Không ai bị tố cáo', kind: 'day' } });
        this.dirty();
        this.sched(this.T(6500), 'startNight');
        return;
      }
      this.nextDefense();
    }

    nextDefense() {
      if (this.defIdx >= this.candidates.length) return this.startVote();
      const id = this.candidates[this.defIdx];
      const p = this.players[id];
      if (!p || !p.alive) { this.defIdx++; return this.nextDefense(); }
      this.phase = 'defense'; this.speakerId = id;
      this.fx({ sfx: 'defense', say: `${p.name}, mời bạn bào chữa. Cả làng đang lắng nghe.`, banner: { text: `${p.name} bào chữa`, kind: 'accuse' } });
      this.dirty();
      this.sched(this.T(this.settings.defense * 1000), 'defenseNext', null, true);
    }

    startVote() {
      this.phase = 'vote'; this.speakerId = null; this.votes = {}; this.voteClosing = false;
      this.pushLog('🗳️ Bỏ phiếu treo cổ!', 'day');
      this.fx({ sfx: 'vote_start', say: 'Đã đến lúc bỏ phiếu. Ai sẽ bị treo cổ hôm nay?', banner: { text: 'BỎ PHIẾU!', kind: 'vote' } });
      this.dirty();
      this.sched(this.T(this.settings.vote * 1000), 'endVote', null, true);
    }

    castVote(p, target) {
      if (this.phase !== 'vote' || !p.alive || p.noVote || this.banished === p.uid || this.voteClosing) return;
      if (p.role === 'pacifist') target = 'skip';
      if (target !== 'skip' && !this.candidates.includes(target)) return;
      this.votes[p.uid] = target;
      this.fx({ sfx: 'click' }, [p.uid]);
      this.dirty();
      const voters = this.alive().filter((x) => x.connected && !x.noVote && this.banished !== x.uid);
      if (voters.every((x) => this.votes[x.uid])) { this.voteClosing = true; this.sched(this.T(1800), 'endVote'); }
    }

    endVote() {
      this.voteClosing = false;
      const tally = { skip: 0 };
      for (const id of this.candidates) tally[id] = 0;
      for (const [vu, t] of Object.entries(this.votes)) tally[t] = (tally[t] || 0) + (this.players[vu] && this.players[vu].role === 'mayor' ? 2 : 1);
      this.tally = tally; this.phase = 'reveal';
      let hanged = null;
      const entries = this.candidates.map((id) => [id, tally[id]]).sort((a, b) => b[1] - a[1]);
      if (entries.length && entries[0][1] > 0 && (entries.length === 1 || entries[0][1] > entries[1][1]) && entries[0][1] > tally.skip) hanged = entries[0][0];
      this.hanged = hanged;
      const parts = this.candidates.map((id) => `${this.players[id].name} ${tally[id]} phiếu`);
      this.pushLog(`📊 Kết quả: ${parts.join(', ')}, bỏ qua ${tally.skip}.`, 'day');
      const who = this.candidates.map((id) => { const vs = Object.entries(this.votes).filter(([, t]) => t === id).map(([u]) => (this.players[u] ? this.players[u].name : '?')); return vs.length ? `${vs.join(', ')} → ${this.players[id].name}` : ''; }).filter(Boolean);
      const sk = Object.entries(this.votes).filter(([, t]) => t === 'skip').map(([u]) => (this.players[u] ? this.players[u].name : '?'));
      if (sk.length) who.push(`${sk.join(', ')} → bỏ qua`);
      if (who.length) this.pushLog('🗳️ Ai bỏ cho ai: ' + who.join(' · '), 'day');
      this.fx({ sfx: 'drumroll', say: 'Kết quả bỏ phiếu…', banner: { text: 'Kết quả…', kind: 'vote' } });
      this.dirty();
      this.sched(this.T(7000), 'resolveVote');
    }

    resolveVote() {
      const hanged = this.hanged;
      if (!hanged) {
        this.pushLog('⚖️ Làng không đạt đồng thuận – không ai bị treo cổ.', 'day');
        this.fx({ sfx: 'noexec', say: 'Làng không đạt được đồng thuận. Không ai bị treo cổ. Màn đêm lại buông xuống…', banner: { text: 'Không ai bị treo cổ', kind: 'day' } });
        this.dirty();
        this.sched(this.T(6000), 'afterVote');
      } else {
        const hp = this.players[hanged];
        if (hp && hp.role === 'fool' && !hp.noVote) {
          hp.noVote = true;
          this.pushLog(`🤪 ${hp.name} là Kẻ ngốc! Làng tha mạng nhưng tước quyền bỏ phiếu của người này.`, 'day');
          this.fx({ sfx: 'fool', say: `${hp.name} là Kẻ ngốc! Làng tha mạng, nhưng từ nay không còn quyền bỏ phiếu.`, banner: { text: `🤪 ${hp.name} là Kẻ ngốc!`, kind: 'day' } });
          this.dirty();
          this.sched(this.T(6500), 'afterVote');
          return;
        }
        if (hp && hp.role === 'prince') {
          hp.revealed = true;
          this.pushLog(`🤴 ${hp.name} là Hoàng tử! Không thể bị treo cổ.`, 'day');
          this.fx({ sfx: 'fool', say: `${hp.name} là Hoàng tử! Làng không thể treo cổ người này.`, banner: { text: `🤴 ${hp.name} là Hoàng tử!`, kind: 'day' } });
          this.dirty();
          this.sched(this.T(6500), 'afterVote');
          return;
        }
        if (hp && hp.role === 'tanner') this.tannerWon = true;
        this.killPlayers([hanged], 'vote', this.ext.doubleLeft > 0 ? 'vote2' : 'night');
      }
    }

    /* ---------------- HÀNH ĐỘNG TỪ NGƯỜI CHƠI ---------------- */
    handle(uid, msg) {
      const p = this.players[uid];
      if (!p) return 'Bạn không ở trong phòng.';
      const n = this.night;
      const target = msg.target ? this.players[msg.target] : null;
      switch (msg.type) {
        case 'settings': if (uid === this.hostUid && this.phase === 'lobby') { this.setSettings(msg.settings || {}); this.dirty(); } return null;
        case 'start': if (uid !== this.hostUid || this.phase !== 'lobby') return 'Chỉ chủ phòng mới bắt đầu được.'; return this.start();
        case 'reset': if (uid === this.hostUid && this.phase === 'over') this.backToLobby(); return null;
        case 'skip':
          if (uid !== this.hostUid) return null;
          if (this.phase === 'discuss') this.startDefense();
          else if (this.phase === 'defense') { this.defIdx++; this.nextDefense(); }
          else if (this.phase === 'vote') this.endVote();
          return null;
        case 'chat': this.chat(uid, msg.text); return null;
        case 'accuse': this.accuse(p, msg.target, msg.kind, msg.reason); return null;
        case 'emote': this.emote(p, msg.e); return null;
        case 'ready': this.toggleReady(p); return null;
        case 'vote': this.castVote(p, msg.target); return null;
        case 'enddefense': if (this.phase === 'defense' && this.speakerId === uid) { this.defIdx++; this.nextDefense(); } return null;
        case 'hunter':
          if (this.phase === 'hunter' && this.hunterId === uid && target && target.alive && target.uid !== uid) {
            const cont = this.afterHunterCont || 'night';
            this.hunterId = null;
            this.killPlayers([target.uid], 'hunter', cont);
          }
          return null;
        default: break;
      }
      if (this.phase !== 'night' || !n || !this.step || n.closing || !p.alive) return null;
      switch (msg.type) {
        case 'cupid': {
          if (this.step !== 'cupid' || p.role !== 'cupid' || n.cupidDone) return null;
          const a = this.players[msg.a], b = this.players[msg.b];
          if (!a || !b || a.uid === b.uid || !a.alive || !b.alive) return null;
          this.setLovers(a.uid, b.uid); this.finishSoon(2500); this.dirty(); return null;
        }
        case 'guard':
          if (this.step !== 'guard' || p.role !== 'guard' || !target || !target.alive) return null;
          if (target.uid === n.prevGuard) return 'Không được bảo vệ cùng một người 2 đêm liên tiếp.';
          n.guardTarget = target.uid; this.fx({ sfx: 'shield' }, [uid]); this.finishSoon(1500); this.dirty(); return null;
        case 'wolfvote': {
          if (this.step !== 'wolf' || !isWolf(p) || !target || !target.alive || isWolfSide(target)) return null;
          n.wolfVotes[uid] = target.uid;
          const wolves = this.aliveWith('wolf');
          this.fx({ sfx: 'click' }, wolves.map((w) => w.uid));
          this.dirty();
          const first = n.wolfVotes[wolves[0].uid];
          if (wolves.every((w) => n.wolfVotes[w.uid] && n.wolfVotes[w.uid] === first)) this.finishSoon(2200);
          return null;
        }
        case 'seer': {
          if (this.step !== 'seer' || p.role !== 'seer' || n.seerDone || !target || !target.alive || target.uid === uid) return null;
          n.seerDone = true;
          const isW = isWolf(target) || target.role === 'lycan';
          p.seerLog.push({ id: target.uid, name: target.name, isWolf: isW, day: this.day });
          this.fx({ sfx: isW ? 'seer_wolf' : 'seer_good', say: isW ? `${target.name} là Ma Sói!` : `${target.name} không phải Ma Sói.`, banner: { text: isW ? `${target.name}: MA SÓI 🐺` : `${target.name}: không phải Sói ✅`, kind: isW ? 'death' : 'day' } }, [uid]);
          this.finishSoon(5000); this.dirty(); return null;
        }
        case 'wseer': {
          if (this.step !== 'wolfseer' || p.role !== 'wolfseer' || n.wsDone || !target || !target.alive || target.uid === uid) return null;
          n.wsDone = true;
          const isS = target.role === 'seer';
          p.wsLog = p.wsLog || []; p.wsLog.push({ day: this.day, name: target.name, isSeer: isS });
          this.fx({ sfx: isS ? 'seer_wolf' : 'seer_good', say: isS ? `${target.name} chính là Tiên tri!` : `${target.name} không phải Tiên tri.`, banner: { text: isS ? `${target.name}: TIÊN TRI 🔮` : `${target.name}: không phải Tiên tri`, kind: isS ? 'death' : 'day' } }, [uid]);
          this.finishSoon(4000); this.dirty(); return null;
        }
        case 'hag': {
          if (this.step !== 'oldhag' || p.role !== 'oldhag' || n.hagDone || !target || !target.alive || target.uid === uid) return null;
          n.hagTarget = target.uid; n.hagDone = true;
          this.fx({ sfx: 'shield', banner: { text: `Ngày mai ${target.name} bị đuổi khỏi buổi họp 🧹`, kind: 'night' } }, [uid]);
          this.finishSoon(2000); this.dirty(); return null;
        }
        case 'peek': {
          if (this.step !== 'wolf' || p.role !== 'girl' || n.peeked) return null;
          n.peeked = true;
          const caught = Math.random() < 0.25, ws = this.aliveWith('wolf');
          let seen = null;
          if (ws.length && Math.random() < 0.6) seen = shuffle([...ws])[0];
          p.peekLog.push({ day: this.day, name: seen ? seen.name : '' });
          this.fx(seen ? { sfx: 'seer_wolf', say: `Trong bóng tối, bạn nhìn thấy ${seen.name} là Ma Sói!`, banner: { text: `Bạn thấy: ${seen.name} là SÓI 🐺`, kind: 'death' } } : { sfx: 'click', say: 'Bạn he hé mắt nhưng không nhìn rõ ai.', banner: { text: 'Bạn không nhìn rõ ai…', kind: 'night' } }, [uid]);
          if (caught) {
            n.girlCaught = uid;
            this.fx({ sfx: 'heart', say: `Cô bé ${p.name} đã bị bầy sói phát hiện đang nhìn trộm!`, banner: { text: `Bắt được ${p.name} nhìn trộm! 👧`, kind: 'death' } }, ws.map((w) => w.uid));
          }
          this.dirty(); return null;
        }
        case 'assassin': {
          if (this.step !== 'assassin' || p.role !== 'assassin' || n.assDone || !target || !target.alive || target.uid === uid) return null;
          n.assKill = target.uid; n.assDone = true;
          this.fx({ sfx: 'shield', banner: { text: `Bạn nhắm vào ${target.name} 🗡️`, kind: 'death' } }, [uid]);
          this.finishSoon(1800); this.dirty(); return null;
        }
        case 'gact': {
          const g = GEN[this.step];
          if (!g || this.phase !== 'night' || !n || p.role !== this.step || !p.alive) return null;
          n.gd = n.gd || {};
          if (n.gd[uid] || (g.once && this.ext.used[this.step])) return null;
          if (g.pick && (!target || !target.alive || target.uid === uid)) return null;
          n.gd[uid] = true; if (g.once) this.ext.used[this.step] = true;
          this.genEffect(p, this.step, target);
          this.finishSoon(g.pick ? 2500 : 1500); this.dirty(); return null;
        }
        case 'alpha':
          if (this.step === 'wolf' && p.role === 'alpha' && p.alive && this.ext.wolfDied && !this.ext.alphaUsed) { n.convert = !n.convert; this.dirty(); }
          return null;
        case 'witch_save':
          if (this.step !== 'witch' || p.role !== 'witch' || !this.witch.save || !n.witchVictim || n.saved) return null;
          n.saved = true; this.witch.save = false;
          this.fx({ sfx: 'magic', banner: { text: 'Bạn đã cứu một mạng người 🧪', kind: 'day' } }, [uid]);
          this.dirty(); if (!this.witch.poison) this.finishSoon(2500); return null;
        case 'witch_poison':
          if (this.step !== 'witch' || p.role !== 'witch' || !this.witch.poison || n.poison || !target || !target.alive) return null;
          n.poison = target.uid; this.witch.poison = false;
          this.fx({ sfx: 'magic', banner: { text: `Bạn đã đầu độc ${target.name} ☠️`, kind: 'death' } }, [uid]);
          this.dirty(); if (!this.witch.save || !n.witchVictim) this.finishSoon(2500); return null;
        case 'witch_done':
          if (this.step !== 'witch' || p.role !== 'witch') return null;
          this.finishSoon(1200); return null;
        default: return null;
      }
    }

    /* ---------------- KÊNH GIỌNG NÓI ---------------- */
    speakChannel(s) {
      if (this.phase === 'lobby' || this.phase === 'over') return 'all';
      if (this.phase === 'hunter' && this.hunterId === s.uid) return 'all';
      if (!s.alive) return 'dead';
      if ((this.banished === s.uid || this.ext.muted === s.uid) && this.phase !== 'night') return 'none';
      switch (this.phase) {
        case 'night': return this.step === 'wolf' && isWolfSide(s) ? 'wolves' : 'none';
        case 'discuss': case 'vote': return 'all';
        case 'defense': return s.uid === this.speakerId ? 'all' : 'none';
        default: return 'none';
      }
    }
    canHear(l, s) {
      if (l.uid === s.uid) return false;
      const ch = this.speakChannel(s);
      if (ch === 'none') return false;
      if (ch === 'all') return true;
      if (ch === 'wolves') return isWolfSide(l) || !l.alive;
      if (ch === 'dead') return !l.alive;
      return false;
    }
    chat(uid, text) {
      const p = this.players[uid];
      text = String(text || '').trim().slice(0, 200);
      if (!p || !text) return;
      const ch = this.speakChannel(p);
      if (ch === 'none') { if (this.io.toast) this.io.toast(uid, 'Bây giờ bạn chưa được nói.'); return; }
      const to = this.order.filter((u) => u === uid || this.canHear(this.players[u], p));
      if (this.io.chat) this.io.chat(to, { from: uid, name: p.name, avatar: p.avatar, text, ch, t: this.now() });
    }

    /* ---------------- GÓI DỮ LIỆU GỬI XUỐNG NGƯỜI CHƠI ---------------- */
    seeRole(v, t) {
      const hunterShooting = this.phase === 'hunter' && this.hunterId === v.uid;
      return v.uid === t.uid || this.phase === 'over' || (!t.alive && this.settings.revealRoles) ||
        (this.settings.deadSeeAll && !!t.role && !v.alive && !hunterShooting && this.phase !== 'lobby') || (isWolfSide(v) && isWolfSide(t)) || !!t.revealed;
    }

    pubView() {
      const counts = {};
      for (const p of Object.values(this.players)) if (p.alive && p.accuse) counts[p.accuse] = (counts[p.accuse] || 0) + 1;
      const players = {};
      this.order.forEach((uid, i) => {
        const p = this.players[uid];
        const o = { uid, i, name: p.name, avatar: p.avatar, alive: p.alive, connected: p.connected, ready: p.ready, accuse: p.accuse || '', accWhy: p.accuse ? (p.accWhy || '') : '', accusedBy: counts[uid] || 0 };
        if (this.phase === 'over' || p.revealed || (!p.alive && this.settings.revealRoles)) { o.role = p.role; o.cause = p.cause || ''; }
        players[uid] = o;
      });
      const vis = this.tinfo && this.tinfo.visible && this.phase !== 'night';
      const pub = {
        code: this.code, gameId: this.gameId || '', phase: this.phase, day: this.day, step: this.step || '',
        deadline: vis ? this.tinfo.at : 0, hostUid: this.hostUid || '', settings: this.settings, roleList: this.roleList,
        minPlayers: this.minPlayers, maxPlayers: this.maxPlayers, public: this.public, autoAt: this.autoAt, autoMin: this.autoMin,
        players, candidates: this.candidates, speakerId: this.speakerId || '', hunterId: this.hunterId || '', winner: this.winner || '',
        log: this.log.slice(-60),
      };
      if (this.phase === 'reveal') { pub.tally = this.tally; pub.votes = this.votes; pub.hanged = this.hanged || ''; }
      return pub;
    }

    privView(me) {
      const roles = {};
      for (const uid of this.order) { const t = this.players[uid]; if (t.role && this.seeRole(me, t)) roles[uid] = t.role; }
      const hear = [];
      for (const uid of this.order) { const q = this.players[uid]; if (q.connected && this.canHear(me, q)) hear.push(uid); }
      const act = this.actFor(me);
      const v = {
        uid: me.uid, role: me.role || '', alive: me.alive, lover: me.lover || '', loverName: me.lover && this.players[me.lover] ? this.players[me.lover].name : '',
        seerLog: me.seerLog, peekLog: me.peekLog || [], wsLog: me.wsLog || [], detLog: me.detLog || [], noVote: !!me.noVote, notes: toArr(me.notes || []), cult: !!me.cult, roles, hear, speak: this.speakChannel(me), act, myVote: this.phase === 'vote' ? (this.votes[me.uid] || '') : '',
        deadline: this.phase === 'night' && act && this.tinfo && this.tinfo.visible ? this.tinfo.at : 0,
      };
      return v;
    }

    actFor(p) {
      const n = this.night;
      if (this.phase === 'hunter' && this.hunterId === p.uid) return { kind: 'hunter' };
      if (!p.alive) return null;
      if (this.phase === 'discuss') return { kind: 'discuss', accuse: p.accuse || '', ready: p.ready };
      if (this.phase === 'defense' && this.speakerId === p.uid) return { kind: 'defense' };
      if (this.phase === 'vote') return p.noVote ? { kind: 'novote' } : { kind: 'vote', vote: this.votes[p.uid] || '' };
      if (this.phase !== 'night' || !n || !this.step) return null;
      const s = this.step;
      if (s === 'cupid' && p.role === 'cupid') return { kind: 'cupid', done: n.cupidDone };
      if (s === 'guard' && p.role === 'guard') return { kind: 'guard', selected: n.guardTarget || '', banned: n.prevGuard || '' };
      if (s === 'wolf' && isWolf(p)) return { kind: 'wolf', votes: n.wolfVotes, mine: n.wolfVotes[p.uid] || '', rage: !!n.rage, alpha: p.role === 'alpha' ? { can: !!this.ext.wolfDied && !this.ext.alphaUsed, on: !!n.convert } : null };
      if (s === 'wolf' && p.role === 'girl') return { kind: 'girl', done: n.peeked, last: (p.peekLog[p.peekLog.length - 1] || {}).name || '' };
      if (s === 'assassin' && p.role === 'assassin') return { kind: 'assassin', done: n.assDone, selected: n.assKill || '' };
      if (GEN[s] && p.role === s) return { kind: 'gen', step: s, done: !!(n.gd && n.gd[p.uid]), pick: GEN[s].pick, prompt: GEN[s].prompt, label: GEN[s].label };
      if (s === 'wolfseer' && p.role === 'wolfseer') return { kind: 'wolfseer', done: n.wsDone };
      if (s === 'oldhag' && p.role === 'oldhag') return { kind: 'oldhag', done: n.hagDone, selected: n.hagTarget || '' };
      if (s === 'seer' && p.role === 'seer') return { kind: 'seer', done: n.seerDone };
      if (s === 'witch' && p.role === 'witch') return { kind: 'witch', victim: n.witchVictim || '', hasSave: this.witch.save, hasPoison: this.witch.poison, saved: n.saved, poisoned: n.poison || '' };
      return null;
    }

    build() {
      const priv = {};
      for (const uid of this.order) priv[uid] = this.privView(this.players[uid]);
      return { pub: this.pubView(), priv };
    }

    /* ---------------- LƯU / KHÔI PHỤC (đổi chủ phòng, tải lại trang) ---------------- */
    snapshot() {
      return JSON.stringify({
        players: this.players, order: this.order, settings: this.settings, phase: this.phase, day: this.day, step: this.step, night: this.night,
        witch: this.witch, lastGuard: this.lastGuard, candidates: this.candidates, defIdx: this.defIdx, speakerId: this.speakerId, hunterId: this.hunterId,
        hunterShot: this.hunterShot, elderUsed: this.elderUsed, ext: this.ext, cubDead: this.cubDead, banished: this.banished, tannerWon: this.tannerWon, pendingHunter: this.pendingHunter, afterHunterCont: this.afterHunterCont, votes: this.votes, voteClosing: this.voteClosing,
        tally: this.tally, hanged: this.hanged, winner: this.winner, roleList: this.roleList, log: this.log, logSeq: this.logSeq, tinfo: this.tinfo, autoAt: this.autoAt,
        gameId: this.gameId, public: this.public,
      });
    }
    restore(str) {
      const s = typeof str === 'string' ? JSON.parse(str) : str;
      this.cancel();
      Object.assign(this, s);
      this.order = toArr(this.order);
      this.candidates = toArr(this.candidates);
      this.votes = this.votes || {}; this.roleList = this.roleList || {}; this.log = toArr(this.log);
      for (const p of Object.values(this.players)) { p.seerLog = toArr(p.seerLog); p.peekLog = toArr(p.peekLog); p.wsLog = toArr(p.wsLog); p.detLog = toArr(p.detLog); p.notes = toArr(p.notes); }
      this.ext = Object.assign({ used: {}, doubleNext: false, doubleLeft: 0, muted: '', noBiteNext: false, wolfDied: false, alphaUsed: false }, this.ext || {}); this.ext.used = this.ext.used || {};
      if (this.night) { this.night.steps = toArr(this.night.steps); this.night.wolfVotes = this.night.wolfVotes || {}; this.night.gd = this.night.gd || {}; }
      const t = this.tinfo; this.tinfo = null;
      if (t) { const ms = Math.max(0, t.at - this.now()); this.tinfo = t; this.timer = setTimeout(() => this.fire(), ms); }
      if (this.phase === 'lobby' && this.public) { this.autoTimer = null; this.autoAt = 0; this.checkAuto(); }
      this.dirty();
    }
    destroy() { this.cancel(); clearTimeout(this.autoTimer); clearTimeout(this._d); }
  }

  return { Game, isWolf, isWolfSide, GEN, SCENARIOS, ROLES, SPECIAL_ORDER, EV_KINDS, EMOTES, AVATARS, CODE_CHARS, wolfCount, toArr, rid, defaultSettings };
});
