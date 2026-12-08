'use strict';
/**
 * Kho dữ liệu cho ví / hồ sơ / bảng xếp hạng.
 * - Nếu có FIREBASE_SERVICE_ACCOUNT  → lưu vĩnh viễn trên Firebase Realtime Database (google.js).
 * - Nếu không → lưu vào file JSON trên máy chủ (mất khi Render khởi động lại – chỉ để chơi thử).
 * Cả hai đều có cùng giao diện: get(path), set(path, v), txn(path, fn).
 */
const fs = require('fs');
const path = require('path');

const parts = (p) => String(p).split('/').filter(Boolean);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

class FileDb {
  constructor(file) {
    this.file = file;
    this.data = {};
    try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { this.data = {}; }
    this.t = null;
  }
  _get(p) { let o = this.data; for (const k of parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; }
  _set(p, v) {
    const ks = parts(p); let o = this.data;
    for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(v);
    this._save();
  }
  _save() {
    clearTimeout(this.t);
    this.t = setTimeout(() => {
      try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data)); fs.renameSync(this.file + '.tmp', this.file); } catch (e) { console.warn('Không lưu được dữ liệu:', e.message); }
    }, 500);
  }
  async get(p) { return clone(this._get(p)); }
  async set(p, v) { this._set(p, v); }
  async txn(p, fn) {
    const cur = clone(this._get(p));
    const nxt = fn(cur);
    if (nxt === undefined) return { committed: false, value: cur };
    this._set(p, nxt);
    return { committed: true, value: clone(nxt) };
  }
}

/** Đọc rooms/{code}/pub và rooms/{code}/priv/{uid} từ ván đang chạy trên máy chủ (không phải từ DB). */
class RouterDb {
  constructor(base, roomView) { this.base = base; this.roomView = roomView; }
  async get(p) {
    const ks = parts(p);
    if (ks[0] === 'rooms') return this.roomView(ks[1], ks[2], ks[3]);
    return this.base.get(p);
  }
  set(p, v) { return this.base.set(p, v); }
  txn(p, fn) { return this.base.txn(p, fn); }
}

module.exports = { FileDb, RouterDb };
