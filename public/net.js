/* ====================================================================
   NET – nối với máy chủ Ma Sói (V14).
   Máy chủ chạy toàn bộ luật chơi; trình duyệt chỉ nhận trạng thái và gửi hành động.
   Giữ nguyên giao diện cũ (Net.create/join/action/…) nên app.js gần như không phải sửa.
   ==================================================================== */
export const Net = (() => {
  const st = { uid: null, code: null, offset: 0, meta: null, members: {}, es: null, ready: null, wasHost: false };
  const h = { pub() {}, priv() {}, fx() {}, chat() {}, members() {}, signal() {}, kicked() {}, hostChange() {}, meta() {} };
  const now = () => Date.now() + st.offset;

  // mã phiên bí mật của trình duyệt này (không gửi cho người khác; máy chủ chỉ công khai uid băm từ nó)
  const TOKEN = (() => {
    let t = ''; try { t = localStorage.getItem('masoi-token') || ''; } catch (e) { /* */ }
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
      const a = new Uint8Array(24); crypto.getRandomValues(a);
      t = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      try { localStorage.setItem('masoi-token', t); } catch (e) { /* */ }
    }
    return t;
  })();

  async function call(op, body = {}) {
    let r;
    try {
      r = await fetch('/api/net', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: TOKEN, op, ...body }) });
    } catch (e) { throw new Error('Mất kết nối máy chủ, thử lại nhé.'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'Máy chủ trả lời lạ.' }));
    if (!j.ok) throw new Error(j.error || 'Không thực hiện được.');
    return j;
  }

  function connect() {
    if (st.es) st.es.close();
    const es = new EventSource('/events?token=' + encodeURIComponent(TOKEN));
    st.es = es;
    const on = (ev, fn) => es.addEventListener(ev, (e) => { try { fn(JSON.parse(e.data)); } catch (err) { console.warn(ev, err); } });
    let resolve; st.ready = st.ready || new Promise((r) => { resolve = r; });
    on('hello', (d) => { st.uid = d.uid; st.offset = d.serverNow - Date.now(); if (resolve) { resolve(d.uid); resolve = null; } window.dispatchEvent(new CustomEvent('masoi-online', { detail: true })); });
    on('pub', (v) => { if (st.code) h.pub(v); });
    on('priv', (v) => { if (st.code) h.priv(v); });
    on('fx', (v) => { if (st.code) h.fx(v); });
    on('chat', (v) => { if (st.code) h.chat(v); });
    on('signal', (v) => { if (st.code && v && v.from) h.signal(v.from, v.data); });
    on('members', (m) => {
      st.members = m || {};
      if (!st.code) return;
      h.members(st.members);
      if (!st.members[st.uid] && !st.leaving) { st.code = null; h.kicked(); }
    });
    on('meta', (m) => {
      if (!st.code || (m && m.code !== st.code)) return;
      st.meta = m; h.meta(m);
      const host = !!m && m.hostUid === st.uid;
      if (host !== st.wasHost) { st.wasHost = host; h.hostChange(host); }
    });
    on('replaced', () => { es.close(); setTimeout(connect, 5000); });
    es.onerror = () => { window.dispatchEvent(new CustomEvent('masoi-online', { detail: false })); if (es.readyState === 2) setTimeout(connect, 2000); };
  }

  async function init() {
    connect();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && (!st.es || st.es.readyState === 2)) connect(); });
    return st.ready;
  }

  async function preview(code) { return call('preview', { code: String(code || '').toUpperCase().trim() }); }
  async function enter(op, body) {
    st.leaving = false;
    const r = await call(op, body);
    st.code = r.code; st.wasHost = false;
    call('sync').catch(() => {}); // nhận lại toàn bộ trạng thái phòng
    return r.code;
  }
  const create = (name, isPublic) => enter('create', { name, public: !!isPublic });
  const join = (code, name) => enter('join', { code: String(code || '').toUpperCase().trim(), name });
  const quick = (name) => enter('quick', { name });
  async function leave() { st.leaving = true; const c = st.code; st.code = null; if (c) await call('leave').catch(() => {}); }

  const action = (msg) => call('action', { msg });
  const signal = (to, data) => call('signal', { to, data }).catch(() => {});

  async function top() { const j = await call('top'); return { season: j.season, top: j.top || [] }; }
  async function addScore() { /* máy chủ tự cộng điểm khi ván kết thúc */ }
  async function hotRooms() { const j = await call('hot'); return j.rooms || []; }

  const profCache = new Map();
  async function profile(uid) {
    if (profCache.has(uid)) return profCache.get(uid);
    profCache.set(uid, null);
    if (String(uid).startsWith('bot_')) return null;
    try { const j = await call('profile', { uid }); profCache.set(uid, j.profile || null); return j.profile; } catch (e) { profCache.delete(uid); return null; }
  }
  const profiles = () => profCache;

  async function api(name, body = {}) {
    try {
      const r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(body) });
      const j = await r.json();
      if (r.status === 503) j.off = true;
      return j;
    } catch (e) { return { ok: false, off: true, error: 'không kết nối được máy chủ' }; }
  }

  return {
    api, profile, profiles, hotRooms, init, preview, create, join, quick, leave, action, signal, top, addScore, handlers: h, now,
    get uid() { return st.uid; }, get game() { return null; }, get code() { return st.code; },
    get isHost() { return !!st.meta && st.meta.hostUid === st.uid; }, get members() { return st.members; },
  };
})();
