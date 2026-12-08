/* ====================================================================
   NET – toàn bộ phần mạng qua Firebase Realtime Database
   Cấu trúc dữ liệu:
     rooms/{code}/meta            thông tin phòng (ai đọc cũng được)
     rooms/{code}/members/{uid}   người trong phòng + online
     rooms/{code}/pub             trạng thái công khai (host ghi)
     rooms/{code}/priv/{uid}      trạng thái RIÊNG của từng người (vai trò, nghe/nói…)
     rooms/{code}/fx, pfx/{uid}   hiệu ứng âm thanh/thông báo (chung / riêng)
     rooms/{code}/pchat/{uid}     tin nhắn chat gửi riêng tới từng người (đúng luật kênh)
     rooms/{code}/actions         người chơi gửi hành động → host xử lý
     rooms/{code}/signal/{uid}    tín hiệu WebRTC cho voice
     rooms/{code}/hostonly/snap   bản lưu trạng thái ván (chỉ host đọc) → đổi chủ phòng
     lobby/{code}                 danh sách phòng công khai (Chơi nhanh)
     board/{yyyy-mm}/{uid}        bảng xếp hạng tháng
   ==================================================================== */
const F = await import(window.MASOI_MOCK ? '/fb-mock.js' : './fb.js');
const M = window.MaSoi;
const MAX = 18;

export const Net = (() => {
  const st = { uid: null, code: null, offset: 0, name: '', joinT: 0, isHost: false, game: null, members: {}, meta: null, unsubs: [], timers: [], leaving: false, hostUnsubs: [], seen: new Set(), claimTimer: null };
  const h = { pub() {}, priv() {}, fx() {}, chat() {}, members() {}, signal() {}, kicked() {}, hostChange() {}, meta() {} };

  const now = () => Date.now() + st.offset;
  const R = (p) => `rooms/${st.code}/${p}`;
  const clean = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const fail = (msg) => { throw new Error(msg); };
  const every = (fn, ms) => { const t = setInterval(fn, ms); st.timers.push(t); return t; };

  /* ---------------- khởi tạo ---------------- */
  async function init(cfg) {
    st.uid = await F.init(cfg);
    F.serverOffset((o) => { st.offset = o; });
    return st.uid;
  }

  /* ---------------- xem trước / tạo / vào phòng ---------------- */
  async function preview(code) {
    code = String(code || '').toUpperCase().trim();
    const meta = await F.get(`rooms/${code}/meta`);
    if (!meta) return { exists: false };
    const count = meta.count || 0, max = meta.max || MAX;
    const mine = await F.get(`rooms/${code}/members/${st.uid}`).catch(() => null);
    return { exists: true, code, count, max, phase: meta.phase || 'lobby', public: !!meta.public, joinable: !!mine || ((meta.phase || 'lobby') === 'lobby' && count < max), mine: !!mine };
  }

  const genCode = () => { let c = ''; for (let i = 0; i < 4; i++) c += M.CODE_CHARS[Math.floor(Math.random() * M.CODE_CHARS.length)]; return c; };

  async function create(name, isPublic) {
    for (let i = 0; i < 6; i++) {
      const code = genCode();
      if (await F.get(`rooms/${code}/meta`)) continue;
      try {
        await F.set(`rooms/${code}/meta`, { hostUid: st.uid, created: F.TS(), public: !!isPublic, max: MAX, count: 0, phase: 'lobby' });
      } catch (e) { fail('Không tạo được phòng. Kiểm tra lại luật (Rules) của Realtime Database.'); }
      await enter(code, name, true);
      return code;
    }
    return fail('Không tạo được phòng, hãy thử lại.');
  }

  async function join(code, name) {
    code = String(code || '').toUpperCase().trim();
    const p = await preview(code);
    if (!p.exists) fail(`Không tìm thấy phòng ${code}. Kiểm tra lại ID.`);
    if (!p.joinable) fail(p.phase !== 'lobby' ? 'Ván đã bắt đầu, đợi ván sau nhé!' : 'Phòng đã đầy.');
    if (!p.mine) {
      const ms = (await F.get(`rooms/${code}/members`)) || {};
      if (Object.values(ms).some((m) => m && String(m.name).toLowerCase() === String(name).toLowerCase())) fail('Tên này đang có người dùng trong phòng. Hãy đổi tên khác.');
    }
    await enter(code, name, false);
    return code;
  }

  async function quick(name) {
    const list = (await F.queryLast('lobby', 'updated', 25)) || {};
    const cands = Object.entries(list)
      .filter(([, v]) => v && v.public && v.phase === 'lobby' && (v.count || 0) < (v.max || MAX) && now() - (v.updated || 0) < 120000)
      .sort((a, b) => (b[1].count || 0) - (a[1].count || 0));
    for (const [code] of cands) { try { return await join(code, name); } catch (e) { /* thử phòng khác */ } }
    return create(name, true);
  }

  /* ---------------- vào phòng: đăng ký mọi bộ lắng nghe ---------------- */
  async function enter(code, name, asHost) {
    teardown();
    st.code = code; st.name = name; st.leaving = false; st.joinT = now(); st.seen = new Set();
    const mp = `rooms/${code}/members/${st.uid}`;
    const ex = await F.get(mp).catch(() => null);
    if (ex) await F.update(mp, { name, online: true, off: null });
    else await F.set(mp, { name, online: true, joined: F.TS() });
    F.onDisconnectUpdate(mp, { online: false, off: F.TS() });
    await F.remove(R(`signal/${st.uid}`)).catch(() => {});

    const sub = (u) => st.unsubs.push(u);
    sub(F.onValue(R('pub'), (v) => h.pub(v)));
    sub(F.onValue(R(`priv/${st.uid}`), (v) => h.priv(v)));
    sub(F.onValue(R('meta'), onMeta));
    sub(F.onValue(R('members'), onMembers));
    const fresh = (k, v, cb) => { if (st.seen.has(k)) return; st.seen.add(k); if (v && v.t && v.t < st.joinT - 5000) return; cb(v); };
    sub(F.onChildAdded(R('fx'), (k, v) => fresh('f' + k, v, h.fx), { limitLast: 12 }));
    sub(F.onChildAdded(R(`pfx/${st.uid}`), (k, v) => fresh('p' + k, v, h.fx), { limitLast: 12 }));
    sub(F.onChildAdded(R(`pchat/${st.uid}`), (k, v) => fresh('c' + k, v, h.chat), { limitLast: 30 }));
    sub(F.onChildAdded(R(`signal/${st.uid}`), (k, v) => { F.remove(R(`signal/${st.uid}/${k}`)).catch(() => {}); if (v && v.from) h.signal(v.from, v.data); }));

    if (asHost) await startHost(false);
  }

  function onMeta(meta) {
    st.meta = meta;
    h.meta(meta);
    if (!meta) return;
    if (meta.hostUid === st.uid && !st.isHost && !st.leaving) startHost(true);
    if (meta.hostUid !== st.uid && st.isHost) stopHost();
  }

  function onMembers(m) {
    st.members = m || {};
    h.members(st.members);
    if (!st.leaving && st.code && !st.members[st.uid] && st.joinT && now() - st.joinT > 4000) { h.kicked(); return; }
    watchHost();
  }

  /* ---------------- đổi chủ phòng khi chủ phòng mất kết nối ---------------- */
  function watchHost() {
    const meta = st.meta; if (!meta || st.leaving) return;
    const hm = st.members[meta.hostUid];
    const hostGone = !hm || hm.online === false;
    if (!hostGone || meta.hostUid === st.uid) { clearTimeout(st.claimTimer); st.claimTimer = null; return; }
    if (st.claimTimer) return;
    const online = Object.entries(st.members).filter(([, v]) => v && v.online).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0) || (a[0] < b[0] ? -1 : 1)).map(([u]) => u);
    const rank = online.indexOf(st.uid);
    if (rank < 0) return;
    const oldHost = meta.hostUid;
    st.claimTimer = setTimeout(async () => {
      st.claimTimer = null;
      const cur = st.meta, hm2 = st.members[oldHost];
      if (!cur || cur.hostUid !== oldHost || (hm2 && hm2.online !== false)) return;
      try { await F.transaction(R('meta/hostUid'), (c) => (c === null || c === oldHost ? st.uid : undefined)); } catch (e) { console.warn('claim host', e); }
    }, 6000 + rank * 5000);
  }

  /* ---------------- HOST: chạy engine, ghi trạng thái ---------------- */
  async function startHost(restore) {
    if (st.game || st.starting || !st.code) return;
    st.starting = true;
    const code = st.code;
    const meta = st.meta || (await F.get(`rooms/${code}/meta`)) || {};
    const speed = window.MASOI_SPEED || 1;
    const game = new M.Game(code, makeIO(), { speed, maxPlayers: meta.max || MAX, minPlayers: window.MASOI_MIN || 4, public: !!meta.public, autoMin: window.MASOI_AUTOMIN || 6, hostUid: st.uid });
    st.game = game; st.isHost = true;
    if (restore) {
      try { const s = await F.get(R('hostonly/snap')); if (s && s.s) { game.restore(s.s); game.hostUid = st.uid; } } catch (e) { console.warn('restore', e); }
    }
    const hu = (u) => st.hostUnsubs.push(u);
    hu(F.onValue(R('members'), (m) => {
      if (!st.game) return;
      const rej = st.game.syncMembers(m || {});
      for (const uid of rej) { F.remove(R(`members/${uid}`)).catch(() => {}); pushFx({ kick: 'Ván đã bắt đầu hoặc phòng đã đầy.' }, [uid]); }
    }));
    hu(F.onChildAdded(R('actions'), (k, a) => {
      F.remove(R(`actions/${k}`)).catch(() => {});
      if (!st.game || !a || !a.uid) return;
      if (a.t && a.t < st.joinT - 8000) return;
      const err = st.game.handle(a.uid, a);
      if (err) pushFx({ toast: err }, [a.uid]);
    }));
    every(() => { if (st.game && st.game.phase === 'lobby') pruneOffline(); }, 5000);
    every(() => lobbyBeat(true), 45000);
    every(prune, 30000);
    try { if (navigator.wakeLock) st.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* bỏ qua */ }
    document.addEventListener('visibilitychange', rewake);
    game.dirty();
    st.starting = false;
    h.hostChange(true);
  }

  function rewake() { if (!document.hidden && st.isHost && navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { st.wake = w; }).catch(() => {}); }

  function stopHost() {
    if (st.game) st.game.destroy();
    st.game = null; st.isHost = false;
    st.hostUnsubs.forEach((u) => { try { u(); } catch (e) { /* */ } });
    st.hostUnsubs = [];
    try { st.wake && st.wake.release(); } catch (e) { /* */ }
    h.hostChange(false);
  }

  function pruneOffline() {
    const g = st.game; if (!g) return;
    for (const uid of [...g.order]) {
      const m = st.members[uid];
      if (uid === st.uid) continue;
      if (m && m.online === false && now() - (typeof m.off === 'number' ? m.off : now()) > 20000) F.remove(R(`members/${uid}`)).catch(() => {});
    }
  }

  const pushed = [];
  function pushFx(obj, to) {
    obj = clean({ ...obj, t: obj.t || now() });
    if (!to) F.push(R('fx'), obj).then((k) => pushed.push({ p: R(`fx/${k}`), t: Date.now() })).catch(() => {});
    else for (const u of to) F.push(R(`pfx/${u}`), obj).then((k) => pushed.push({ p: R(`pfx/${u}/${k}`), t: Date.now() })).catch(() => {});
  }
  function prune() {
    const cut = Date.now() - 90000;
    while (pushed.length && pushed[0].t < cut) F.remove(pushed.shift().p).catch(() => {});
  }

  let lastLobby = '';
  function lobbyBeat(force) {
    const g = st.game; if (!g) return;
    const info = { count: g.order.length, phase: g.phase, public: g.public, max: g.maxPlayers };
    const j = JSON.stringify(info);
    if (!force && j === lastLobby) return;
    lastLobby = j;
    F.update(R('meta'), { count: info.count, phase: info.phase }).catch(() => {});
    if (g.public) {
      if (g.phase === 'lobby') F.update(`lobby/${st.code}`, { ...info, updated: F.TS() }).catch(() => {});
      else F.remove(`lobby/${st.code}`).catch(() => {});
    }
  }

  let lastW = {};
  function makeIO() {
    let snapT = null, lastSnap = '';
    return {
      now,
      publish({ pub, priv }) {
        const upd = {};
        const w = {};
        const put = (path, val) => { const j = JSON.stringify(val === undefined ? null : val); w[path] = j; if (lastW[path] !== j) upd[path] = clean(val); };
        for (const k of Object.keys(pub)) put(`pub/${k}`, pub[k]);
        for (const uid of Object.keys(priv)) for (const k of Object.keys(priv[uid])) put(`priv/${uid}/${k}`, priv[uid][k]);
        for (const p of Object.keys(lastW)) if (!(p in w)) upd[p] = null;
        lastW = w;
        if (Object.keys(upd).length) F.update(`rooms/${st.code}`, upd).catch((e) => console.warn('publish', e.code || e));
      },
      fx: pushFx,
      chat(to, payload) { payload = clean(payload); for (const u of to) F.push(R(`pchat/${u}`), payload).then((k) => pushed.push({ p: R(`pchat/${u}/${k}`), t: Date.now() })).catch(() => {}); },
      toast(uid, text) { pushFx({ toast: text }, [uid]); },
      lobby() { lobbyBeat(false); },
      snapshot(str) {
        if (str === lastSnap) return;
        clearTimeout(snapT);
        snapT = setTimeout(() => { lastSnap = str; F.set(R('hostonly/snap'), { s: str, t: F.TS() }).catch(() => {}); }, 900);
      },
    };
  }

  /* ---------------- hành động / tín hiệu ---------------- */
  function action(msg) { if (!st.code) return Promise.resolve(); return F.push(R('actions'), clean({ ...msg, uid: st.uid, t: now() })); }
  function signal(to, data) { return F.push(R(`signal/${to}`), clean({ from: st.uid, data, t: now() })).catch(() => {}); }

  /* ---------------- rời phòng ---------------- */
  function teardown() {
    stopHost();
    st.unsubs.forEach((u) => { try { u(); } catch (e) { /* */ } });
    st.unsubs = [];
    st.timers.forEach(clearInterval); st.timers = [];
    clearTimeout(st.claimTimer); st.claimTimer = null;
    document.removeEventListener('visibilitychange', rewake);
    lastW = {}; lastLobby = '';
  }
  async function leave() {
    st.leaving = true;
    const code = st.code;
    if (code) {
      const lobby = st.game ? st.game.phase === 'lobby' : (st.meta && st.meta.phase === 'lobby');
      try { if (lobby) await F.remove(`rooms/${code}/members/${st.uid}`); else await F.update(`rooms/${code}/members/${st.uid}`, { online: false, off: F.TS() }); } catch (e) { /* */ }
    }
    teardown();
    st.code = null;
  }

  /* ---------------- bảng xếp hạng ---------------- */
  const month = () => new Date(now()).toISOString().slice(0, 7);
  async function top() {
    const v = (await F.queryLast(`board/${month()}`, 'p', 20)) || {};
    return { season: month(), top: Object.values(v).sort((a, b) => b.p - a.p || b.w - a.w) };
  }
  async function addScore({ gameId, n, win, alive, name }) {
    if (!gameId || n < (window.MASOI_BOARDMIN || 6)) return;
    const pts = win ? (alive ? 4 : 3) : 1;
    await F.transaction(`board/${month()}/${st.uid}`, (c) => {
      if (c && c.lg === gameId) return undefined;
      c = c || { p: 0, w: 0, g: 0 };
      return { n: name, p: (c.p || 0) + pts, w: (c.w || 0) + (win ? 1 : 0), g: (c.g || 0) + 1, lg: gameId };
    });
  }

  /* ---------------- ví vàng/kim cương: gọi máy chủ (không bao giờ tự ghi) ---------------- */
  async function api(name, body = {}) {
    try {
      const t = await F.idToken();
      const r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify(body) });
      const j = await r.json();
      if (r.status === 503) j.off = true;
      return j;
    } catch (e) { return { ok: false, off: true, error: 'không kết nối được máy chủ' }; }
  }
  const profCache = new Map();
  async function profile(uid) {
    if (profCache.has(uid)) return profCache.get(uid);
    profCache.set(uid, null);
    try { const v = await F.get('profiles/' + uid); profCache.set(uid, v || null); return v; } catch (e) { profCache.delete(uid); return null; }
  }
  const profiles = () => profCache;
  async function hotRooms() {
    const list = (await F.queryLast('lobby', 'updated', 25)) || {};
    return Object.entries(list).filter(([, v]) => v && v.public && v.phase === 'lobby' && (v.count || 0) < (v.max || MAX) && now() - (v.updated || 0) < 120000)
      .map(([code, v]) => ({ code, count: v.count || 0, max: v.max || MAX })).sort((a, b) => b.count - a.count).slice(0, 6);
  }

  return {
    api, profile, profiles, hotRooms, init, preview, create, join, quick, leave, action, signal, top, addScore, handlers: h, now,
    get uid() { return st.uid; }, get game() { return st.game; }, get code() { return st.code; }, get isHost() { return st.isHost; }, get members() { return st.members; },
  };
})();
