/* Bản giả lập của public/fb.js – nói chuyện với test/mock-server.js. Chỉ dùng khi kiểm thử. */
let cid = Math.random().toString(36).slice(2), tree = {}, listeners = [], readyRes, ready = new Promise((r) => (readyRes = r));
let pushN = 0;
const parts = (p) => String(p).split('/').filter(Boolean);
const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
function norm(v, local) {
  if (v === undefined) throw new Error('Firebase: không được ghi giá trị undefined');
  if (v && v['.sv'] === 'timestamp') return Date.now();
  if (Array.isArray(v)) { const o = {}; v.forEach((x, i) => { const y = norm(x, local); if (y !== null) o[i] = y; }); return Object.keys(o).length ? o : null; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { if (/[.$#\[\]\/]/.test(k)) throw new Error('Firebase: khoá không hợp lệ ' + k); const y = norm(x, local); if (y !== null) o[k] = y; } return Object.keys(o).length ? o : null; }
  return v;
}
function getAt(p) { let n = tree; for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
function setAt(p, v) {
  const ks = parts(p);
  if (!ks.length) { tree = v || {}; return; }
  let n = tree; const stack = [];
  for (let i = 0; i < ks.length - 1; i++) { stack.push([n, ks[i]]); if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') { if (v === null) return; n[ks[i]] = {}; } n = n[ks[i]]; }
  if (v === null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = v;
  for (let i = stack.length - 1; i >= 0; i--) { const [par, k] = stack[i]; if (par[k] && Object.keys(par[k]).length === 0) delete par[k]; }
}
const rel = (a, b) => { const x = parts(a), y = parts(b); const n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) if (x[i] !== y[i]) return false; return true; };
function fire(paths) {
  for (const L of [...listeners]) {
    if (!L.on) continue;
    if (paths && !paths.some((p) => rel(p, L.path))) continue;
    if (L.type === 'value') { const v = clone(getAt(L.path)); const j = JSON.stringify(v); if (j !== L.last) { L.last = j; setTimeout(() => L.on && L.cb(v), 0); } }
    else { const ch = getAt(L.path) || {}; const keys = Object.keys(ch).sort(); const fresh = keys.filter((k) => !L.known.has(k)); fresh.forEach((k) => L.known.add(k)); const out = L.first && L.limit ? fresh.slice(-L.limit) : fresh; L.first = false; out.forEach((k) => setTimeout(() => L.on && L.cb(k, clone(ch[k])), 0)); }
  }
}
function post(url, b) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cid, ...b }) }).then((r) => r.json()); }
function applyLocal(ops) { const ps = []; for (const o of ops) { setAt(o.p, o.v); ps.push(o.p); } fire(ps); }

export async function init() {
  const es = new EventSource('/mock/stream?cid=' + cid);
  es.onmessage = (e) => { const m = JSON.parse(e.data); if (m.full) { tree = m.full; fire(null); readyRes(); } else applyLocal(m.ops); };
  await ready;
  let uid = localStorage.getItem('mock-uid');
  if (!uid) { uid = 'U' + Math.random().toString(36).slice(2, 10); localStorage.setItem('mock-uid', uid); }
  return uid;
}
export async function idToken() { return 'mock'; }
export const TS = () => ({ '.sv': 'timestamp' });
export function serverOffset(cb) { setTimeout(() => cb(0), 0); return () => {}; }
export async function get(p) { await ready; return clone(getAt(p)); }
async function write(ops) { const n = ops.map((o) => ({ p: o.p, v: norm(o.v) })); applyLocal(n); await post('/mock/op', { ops: n }); }
export const set = (p, v) => write([{ p, v }]);
export const update = (p, o) => write(Object.entries(o).map(([k, v]) => ({ p: p + '/' + k, v })));
export const remove = (p) => write([{ p, v: null }]);
export async function push(p, v) { const k = Date.now().toString(36).padStart(9, '0') + (++pushN).toString(36).padStart(4, '0') + cid.slice(0, 3); await write([{ p: p + '/' + k, v }]); return k; }
export function onValue(p, cb) { const L = { type: 'value', path: p, cb, on: true, last: undefined }; listeners.push(L); ready.then(() => fire([p])); return () => { L.on = false; listeners = listeners.filter((x) => x !== L); }; }
export function onChildAdded(p, cb, opt = {}) { const L = { type: 'child', path: p, cb, on: true, known: new Set(), first: true, limit: opt.limitLast || 0 }; listeners.push(L); ready.then(() => fire([p])); return () => { L.on = false; listeners = listeners.filter((x) => x !== L); }; }
export async function transaction(p, fn) {
  await ready;
  for (let i = 0; i < 6; i++) {
    const cur = clone(getAt(p));
    const nv = fn(cur);
    if (nv === undefined) return { committed: false, value: cur };
    const r = await post('/mock/txn', { p, expect: JSON.stringify(cur), v: nv });
    if (r.ok) { applyLocal([{ p, v: norm(nv) }]); return { committed: true, value: nv }; }
    setAt(p, r.cur); fire([p]);
  }
  throw new Error('transaction conflict');
}
export const onDisconnectUpdate = (p, o) => post('/mock/od', { ops: Object.entries(o).map(([k, v]) => ({ p: p + '/' + k, v })) });
export const onDisconnectRemove = (p) => post('/mock/od', { ops: [{ p, v: null }] });
export async function queryLast(p, child, n) {
  await ready;
  const ch = getAt(p) || {};
  const arr = Object.entries(ch).sort((a, b) => (a[1][child] || 0) - (b[1][child] || 0)).slice(-n);
  return arr.length ? Object.fromEntries(arr) : null;
}
