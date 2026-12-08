/* Lớp bọc mỏng quanh Firebase SDK (Auth ẩn danh + Realtime Database).
   Mọi file khác chỉ dùng các hàm xuất ra ở đây => dễ thay bằng bản giả lập để kiểm thử. */
const V = '10.12.2';
const B = `https://www.gstatic.com/firebasejs/${V}/`;
const [A, Au, D] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-database.js')]);
let db = null, auth = null;
const r = (p) => D.ref(db, p);

export async function init(cfg) {
  const app = A.initializeApp(cfg);
  auth = Au.getAuth(app);
  db = D.getDatabase(app);
  const cred = await Au.signInAnonymously(auth);
  return cred.user.uid;
}
export async function idToken() { return auth.currentUser.getIdToken(); }
export const TS = () => D.serverTimestamp();
export function serverOffset(cb) { return D.onValue(r('.info/serverTimeOffset'), (s) => cb(s.val() || 0)); }
export async function get(p) { return (await D.get(r(p))).val(); }
export const set = (p, v) => D.set(r(p), v);
export const update = (p, o) => D.update(r(p), o);
export const remove = (p) => D.remove(r(p));
export async function push(p, v) { const n = D.push(r(p)); await D.set(n, v); return n.key; }
export function onValue(p, cb) { return D.onValue(r(p), (s) => cb(s.val()), (e) => { console.warn('onValue', p, e.code); window.dispatchEvent(new CustomEvent('masoi-error', { detail: e.code })); }); }
export function onChildAdded(p, cb, opt = {}) {
  const q = opt.limitLast ? D.query(r(p), D.limitToLast(opt.limitLast)) : r(p);
  return D.onChildAdded(q, (s) => cb(s.key, s.val()), (e) => console.warn('childAdded', p, e.code));
}
export async function transaction(p, fn) { const res = await D.runTransaction(r(p), fn); return { committed: res.committed, value: res.snapshot.val() }; }
export const onDisconnectUpdate = (p, o) => D.onDisconnect(r(p)).update(o);
export const onDisconnectRemove = (p) => D.onDisconnect(r(p)).remove();
export async function queryLast(p, child, n) { return (await D.get(D.query(r(p), D.orderByChild(child), D.limitToLast(n)))).val(); }
