'use strict';
/**
 * BẢNG XẾP HẠNG THEO THÁNG – lưu vào file JSON (data/board.json).
 * Điểm: thắng +3 (còn sống cuối ván +4), thua +1. Chỉ tính ván từ BOARD_MIN người trở lên.
 * Lưu ý: trên máy chủ miễn phí (Render free...) ổ đĩa có thể bị xoá khi khởi động lại.
 * Muốn bền vững: gắn Persistent Disk và đặt biến môi trường DATA_DIR trỏ vào đó.
 */
const fs = require('fs');
const path = require('path');

const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DIR, 'board.json');
const BOARD_MIN = parseInt(process.env.BOARD_MIN || '6', 10);
let data = {};
try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { data = {}; }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(data)); fs.renameSync(FILE + '.tmp', FILE); }
    catch (e) { console.error('Không lưu được bảng xếp hạng:', e.message); }
  }, 500);
}

const season = () => new Date().toISOString().slice(0, 7);

function add(results) {
  if (!results.length || results[0].n < BOARD_MIN) return;
  const k = season();
  const month = (data[k] = data[k] || {});
  for (const r of results) {
    if (!r.tk) continue;
    const e = (month[r.tk] = month[r.tk] || { n: '', p: 0, w: 0, g: 0 });
    e.n = r.name; e.g += 1;
    if (r.win) { e.w += 1; e.p += r.alive ? 4 : 3; } else e.p += 1;
  }
  save();
}

function top(limit = 20) {
  const k = season();
  const list = Object.values(data[k] || {}).sort((a, b) => b.p - a.p || b.w - a.w).slice(0, limit);
  return { season: k, top: list };
}

module.exports = { add, top, BOARD_MIN };
