/* ====================================================================
   APP – giao diện Ma Sói (V14 – máy chủ chạy luật chơi)
   ==================================================================== */
import { Net } from './net.js';

const M = window.MaSoi;
const toArr = M.toArr;
const ROLES = {
  wolf:     { name: 'Ma Sói',   emoji: '🐺', team: 'Phe Ma Sói',  desc: 'Mỗi đêm cả bầy thức dậy, thì thầm và chọn một người để cắn. Ban ngày hãy giả làm dân làng vô tội. Sói thắng khi số Sói bằng hoặc nhiều hơn số người còn lại.' },
  villager: { name: 'Dân làng', emoji: '🧑‍🌾', team: 'Phe Dân làng', desc: 'Bạn không có kỹ năng đặc biệt. Hãy dùng lời nói, quan sát và lá phiếu để tìm ra Ma Sói trước khi quá muộn.' },
  seer:     { name: 'Tiên tri', emoji: '🔮', team: 'Phe Dân làng', desc: 'Mỗi đêm soi một người để biết họ có phải Ma Sói không. Hãy dẫn dắt làng, nhưng cẩn thận kẻo bị Sói để ý.' },
  guard:    { name: 'Bảo vệ',   emoji: '🛡️', team: 'Phe Dân làng', desc: 'Mỗi đêm che chở một người khỏi bị Sói cắn (kể cả chính bạn). Không được bảo vệ cùng một người hai đêm liên tiếp.' },
  hunter:   { name: 'Thợ săn',  emoji: '🏹', team: 'Phe Dân làng', desc: 'Khi bạn chết, dù vì lý do gì, bạn được bắn hạ một người đi cùng. Ai cũng phải dè chừng bạn.' },
  witch:    { name: 'Phù thủy', emoji: '🧪', team: 'Phe Dân làng', desc: 'Bạn có 1 bình cứu và 1 bình độc, mỗi bình chỉ dùng một lần cả ván. Mỗi đêm bạn biết ai bị Sói cắn.' },
  cupid:    { name: 'Cupid',    emoji: '💘', team: 'Phe Dân làng', desc: 'Đêm đầu tiên, chọn hai người trở thành đôi tình nhân: một người chết thì người kia chết theo. Nếu đôi tình nhân khác phe sống sót đến cuối, họ cùng thắng.' },
  elder:    { name: 'Già làng', emoji: '👴', team: 'Phe Dân làng', desc: 'Bạn sống sót qua lần đầu bị Ma Sói cắn (không ai biết). Lần thứ hai thì không may mắn nữa. Hãy dùng sự từng trải để dẫn dắt làng.' },
  wolfboss: { name: 'Sói Trùm', emoji: '👑', team: 'Phe Ma Sói', desc: 'Thức dậy cùng Ma Sói. Chừng nào Sói Trùm còn sống, mỗi đêm bầy sói cắn được HAI người (nạn nhân thứ hai do hệ thống chọn ngẫu nhiên).' },
  alpha: { name: 'Sói đầu đàn', emoji: '🐺', team: 'Phe Ma Sói', desc: 'Một lần trong ván, sau khi một con Sói khác đã chết, đêm sau bạn có thể bấm nút để biến nạn nhân của bầy thành Sói thay vì giết họ.' },
  lonewolf: { name: 'Sói cô đơn', emoji: '🌑', team: 'Chơi một mình', desc: 'Thức dậy cùng bầy Sói nhưng bạn chỉ thắng nếu là người cuối cùng còn sống (hoặc chỉ còn lại bầy Sói với nhau).' },
  vegwolf: { name: 'Sói ăn chay', emoji: '🥦', team: 'Phe Ma Sói', desc: 'Thức dậy cùng bầy. Nếu bạn là con Sói cuối cùng còn sống, bạn không giết ai nữa.' },
  traitor: { name: 'Kẻ phản bội', emoji: '🗝️', team: 'Phe Ma Sói', desc: 'Biết Sói là ai, nghe và nói trong bầy, giúp Sói thắng. Nhưng Tiên tri soi bạn vẫn thấy là Dân làng.' },
  tough: { name: 'Người cứng cỏi', emoji: '💪', team: 'Phe Dân làng', desc: 'Nếu bị Sói cắn, bạn không chết ngay mà sẽ chết vào đêm hôm sau.' },
  sick: { name: 'Người bệnh', emoji: '🤒', team: 'Phe Dân làng', desc: 'Nếu bạn bị Sói cắn, bầy Sói bị ốm và không thể cắn ai vào đêm tiếp theo.' },
  admirer: { name: 'Kẻ si tình', emoji: '😍', team: 'Phe Dân làng', desc: 'Đêm đầu tiên, bạn biết ngay ai là Tiên tri.' },
  twin: { name: 'Sinh đôi', emoji: '👯', team: 'Phe Dân làng', desc: 'Đêm đầu tiên, bạn biết ai là người sinh đôi còn lại. Hai bạn tin tưởng nhau tuyệt đối.' },
  mystic: { name: 'Nhà tiên tri bí ẩn', emoji: '🔭', team: 'Phe Dân làng', desc: 'Mỗi đêm chọn một người và biết vai trò thực sự của họ.' },
  aura: { name: 'Tiên tri hào quang', emoji: '✨', team: 'Phe Dân làng', desc: 'Mỗi đêm dò một người để biết họ có chức năng đặc biệt hay không (không phải Dân thường hay Sói thường).' },
  apprentice: { name: 'Tiên tri tập sự', emoji: '🎓', team: 'Phe Dân làng', desc: 'Nếu Tiên tri chết, bạn lập tức trở thành Tiên tri.' },
  pacifist: { name: 'Người yêu hòa bình', emoji: '☮️', team: 'Phe Dân làng', desc: 'Lá phiếu của bạn luôn là "bỏ qua", để mọi người được sống.' },
  prince: { name: 'Hoàng tử', emoji: '🤴', team: 'Phe Dân làng', desc: 'Bạn không thể bị treo cổ. Khi làng bỏ phiếu treo bạn, vai của bạn được lật ra và bạn thoát chết.' },
  cultleader: { name: 'Trưởng giáo phái', emoji: '🕯️', team: 'Phe thứ ba – Giáo phái', desc: 'Mỗi đêm kéo thêm một người vào Giáo phái. Bạn thắng khi mọi người còn sống đều thuộc Giáo phái.' },
  enchanter: { name: 'Người phù phép', emoji: '🪄', team: 'Phe Dân làng', desc: 'Mỗi đêm chọn một người bị câm: ngày hôm sau họ không được nói.' },
  huntress: { name: 'Nữ thợ săn', emoji: '🏹', team: 'Phe Dân làng', desc: 'Mỗi đêm bạn có thể chọn bắn chết một người. Hãy cẩn thận kẻo bắn nhầm dân!' },
  priest: { name: 'Thầy tu', emoji: '⛪', team: 'Phe Dân làng', desc: 'Một đêm trong ván, chọn một người để được sức mạnh của Chúa che chở: tránh mọi cú tấn công đêm đó.' },
  mother: { name: 'Mẹ trẻ', emoji: '🤱', team: 'Phe Dân làng', desc: 'Đêm đầu tiên chọn một người. Nếu bạn chết, người đó cũng chết theo.' },
  clone: { name: 'Nhân bản', emoji: '🧬', team: 'Phe Dân làng', desc: 'Đêm đầu tiên chọn một người. Khi người đó chết, bạn bí mật nhận chức năng của họ.' },
  rabble: { name: 'Kẻ phá rối', emoji: '🎪', team: 'Phe Dân làng', desc: 'Một đêm bất kỳ, bạn gây rối: ngày hôm sau làng phải bỏ phiếu treo cổ HAI lần.' },
  wolfseer: { name: 'Pháp sư Sói', emoji: '🔮', team: 'Phe Ma Sói', desc: 'Bạn là Sói, và mỗi đêm có thể soi một người để biết người đó có phải TIÊN TRI không. Hãy diệt Tiên tri trước!' },
  lycan:    { name: 'Người Hóa Sói', emoji: '🐾', team: 'Phe Dân làng', desc: 'Bạn là dân thường nhưng nhìn bề ngoài lại giống Sói: Tiên tri soi bạn sẽ thấy "Ma Sói"! Hãy lên tiếng bảo vệ mình.' },
  mayor:    { name: 'Thị trưởng', emoji: '🎖️', team: 'Phe Dân làng', desc: 'Lá phiếu của bạn tính bằng 2 phiếu khi treo cổ. Dùng quyền lực cho khôn ngoan!' },
  oldhag:   { name: 'Phù thủy già', emoji: '🧹', team: 'Phe Dân làng', desc: 'Mỗi đêm chọn 1 người: sáng hôm sau người đó bị đuổi khỏi buổi họp (không được nói, không được bỏ phiếu).' },
  girl:     { name: 'Cô bé',    emoji: '👧', team: 'Phe Dân làng', desc: 'Ban đêm, khi Sói thức, bạn được he hé mắt nhìn trộm: có thể thấy mặt một con Sói. Nhưng nếu bị phát hiện (25%), bạn sẽ bị Sói giết ngay sáng hôm sau.' },
  wolfcub:  { name: 'Sói con',  emoji: '🐺', team: 'Phe Ma Sói',  desc: 'Bạn là Sói như mọi con khác. Nhưng nếu bạn chết, bầy sói nổi điên: đêm kế tiếp chúng cắn thêm 1 người thứ hai!' },
  assassin: { name: 'Sát thủ',  emoji: '🗡️', team: 'Phe thứ ba – chơi một mình', desc: 'Mỗi đêm bạn thủ tiêu một người. Bạn thắng khi là người sống sót cuối cùng (hoặc chỉ còn bạn với 1 người dân, không còn Sói). Cả Sói lẫn Dân đều là kẻ thù.' },
  fool:     { name: 'Kẻ ngốc',  emoji: '🤪', team: 'Phe Dân làng', desc: 'Nếu làng treo cổ bạn, bạn không chết (làng nhận ra bạn ngốc), nhưng từ đó bạn mất quyền bỏ phiếu. Hãy dùng điều này để lấy lòng tin!' },
  cursed:   { name: 'Người nguyền', emoji: '🎭', team: 'Phe Dân làng (có thể đổi phe)', desc: 'Bạn là dân thường. Nhưng nếu Sói cắn bạn, bạn không chết mà biến thành Ma Sói và đổi sang phe Sói!' },
  detective:{ name: 'Thám tử',  emoji: '🕵️', team: 'Phe Dân làng', desc: 'Một đêm trong ván, bạn chọn 1 người và biết người đó hoặc 2 người ngồi cạnh có Ma Sói hay không.' },
  tanner:   { name: 'Kẻ chán đời', emoji: '🤡', team: 'Phe thứ ba – chơi một mình', desc: 'Bạn chán đời và muốn bị làng TREO CỔ. Nếu bạn bị bỏ phiếu treo cổ, bạn thắng ngay và mọi người khác thua! Hãy tỏ ra đáng ngờ… nhưng đừng lộ liễu quá.' },
};
const IW = (r) => ['wolf', 'wolfcub', 'wolfseer', 'wolfboss', 'alpha', 'lonewolf', 'vegwolf'].includes(r);
const IWS = (r) => IW(r) || r === 'traitor';
const EMO = M.EMOTES, EVK = M.EV_KINDS;
const CH = { all: 'cả làng', wolves: 'bầy sói 🐺', dead: 'cõi âm 💀' };

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- cài đặt cá nhân ---------------- */
const prefs = Object.assign({ sfx: 1.3, music: true, musicVol: 1, narrator: true, deafen: false, shake: false, flash: true }, JSON.parse(localStorage.getItem('masoi-prefs3') || '{}'));
const savePrefs = () => localStorage.setItem('masoi-prefs2', JSON.stringify(prefs));
Sfx.setVolume(prefs.sfx); Sfx.setMusicVolume(prefs.musicVol); Say.setEnabled(prefs.narrator); Voice.setDeafen(prefs.deafen);

/* ---------------- bầu trời (canvas, rất nhẹ: chỉ vẽ sao + 1 ảnh trăng dựng sẵn) ---------------- */
const Sky = (() => {
  const c = $('#sky'), x = c.getContext('2d');
  let w = 0, h = 0, stars = [], theme = 'night', last = 0, img = null, imgTheme = '';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = (navigator.hardwareConcurrency || 4) <= 4;
  const CFG = { night: ['#f4f1d0', 0.8, 0.13, 34, 'rgba(210,220,255,.35)'], day: ['#ffd27a', 0.2, 0.17, 46, 'rgba(255,190,90,.45)'], vote: ['#ff5a5a', 0.78, 0.14, 44, 'rgba(255,60,80,.45)'], win: ['#fff3b0', 0.5, 0.15, 48, 'rgba(255,230,120,.5)'], lose: ['#b0182c', 0.5, 0.15, 52, 'rgba(255,40,70,.5)'] };
  function resize() {
    w = c.width = innerWidth; h = c.height = innerHeight; imgTheme = '';
    const n = lite ? 28 : Math.min(70, Math.round(w * h / 12000));
    stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h * 0.78, r: Math.random() * 1.4 + 0.5, p: Math.random() * 6.28, s: 0.5 + Math.random() * 1.2 }));
  }
  function bake() { // vẽ trăng/mặt trời + quầng sáng MỘT LẦN rồi dùng lại
    const cfg = CFG[theme] || CFG.night, r = cfg[3], R = Math.ceil(r * 3.6), o = document.createElement('canvas');
    o.width = o.height = R * 2; const g = o.getContext('2d');
    const rg = g.createRadialGradient(R, R, r * 0.4, R, R, R); rg.addColorStop(0, cfg[4]); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, R * 2, R * 2);
    g.fillStyle = cfg[0]; g.beginPath(); g.arc(R, R, r, 0, 6.283); g.fill();
    if (theme === 'night') { g.fillStyle = 'rgba(20,24,60,.12)'; g.beginPath(); g.arc(R - r * 0.3, R - r * 0.2, r * 0.22, 0, 6.283); g.arc(R + r * 0.25, R + r * 0.3, r * 0.15, 0, 6.283); g.fill(); }
    img = { o, R, fx: cfg[1], fy: cfg[2] }; imgTheme = theme;
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden || ts - last < (lite ? 80 : 50)) return;
    last = ts;
    if (imgTheme !== theme) bake();
    x.clearRect(0, 0, w, h);
    const a = theme === 'day' ? 0.16 : 1, tint = theme === 'vote' || theme === 'lose' ? '255,190,190' : '235,240,255';
    for (const s of stars) {
      const al = (calm ? 0.8 : 0.35 + 0.65 * Math.abs(Math.sin(ts / 1000 * s.s + s.p))) * a;
      x.fillStyle = `rgba(${tint},${al.toFixed(2)})`; x.fillRect(s.x, s.y, s.r, s.r);
    }
    x.drawImage(img.o, w * img.fx - img.R, h * img.fy - img.R);
  }
  addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
  return { set(t) { theme = t; } };
})();

/* ---------------- trạng thái ---------------- */
const S = { pub: null, priv: null, members: {}, pick: [], pickKey: '', witchMode: null, voiceReady: false, sigQ: [], prevOnline: {}, logSeen: new Set(), seerSeen: 0, revealShown: false, scored: '', dlKey: '', dlTotal: 1, inRoom: false, justDied: new Set(), lastTick: -1, dirty: false, lobbyKey: '', overKey: '', topShown: '' };
let name = localStorage.getItem('masoi-name') || '';
$('#name').value = name;
const q = new URLSearchParams(location.search);
if (q.get('room')) $('#code').value = q.get('room').toUpperCase();

function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2800); }
function unlock() { Sfx.init(); Sfx.resume(); Voice.unlock(); }
const send = (msg) => Net.action(msg).catch(() => toast('Mất kết nối, thử lại nhé.'));

/* ====================================================================
   TRANG CHỦ
   ==================================================================== */
const cfgOk = () => true;
let ready = false;
(async function boot() {
  if (!cfgOk()) {
    $('#setupWarn').hidden = false;
    $('#setupWarn').innerHTML = '<b>⚠️ Chưa cấu hình Firebase.</b><br>Mở file <code>public/firebase-config.js</code> và dán <code>firebaseConfig</code> của bạn vào (xem HUONG_DAN.md, bước 5).';
    ['#btnJoin', '#btnCreate', '#btnQuick'].forEach((s) => { $(s).disabled = true; });
    return;
  }
  try {
    await Net.init();
    ready = true;
    loadTop();
    refreshWallet();
    const last = localStorage.getItem('masoi-room');
    if (last) {
      const p = await Net.preview(last).catch(() => null);
      if (p && p.exists && p.mine) {
        const b = document.createElement('button');
        b.className = 'btn primary'; b.style.marginBottom = '10px'; b.textContent = `↩ Quay lại phòng ${last}`;
        b.onclick = () => go('join', last);
        $('.hero .card').prepend(b);
      } else localStorage.removeItem('masoi-room');
    }
    if ($('#code').value) preview();
  } catch (e) {
    console.error(e);
    const code = e && e.code || '';
    $('#homeErr').textContent = 'Không kết nối được máy chủ. Hãy tải lại trang. (' + (code || e.message) + ')';
  }
})();


/* ===== Ví vàng / kim cương (mọi thay đổi do MÁY CHỦ làm; ở đây chỉ hiển thị & xin) ===== */
let W = null, walletOff = false;
const COIN = (n) => `🪙 ${n}`, GEM = (n) => `💎 ${n}`;
const price = (it) => [it.gold ? COIN(it.gold) : '', it.gems ? GEM(it.gems) : ''].filter(Boolean).join(' ');
function paintBar() {
  const bar = $('#meBar'); if (!bar) return;
  bar.hidden = !ready;
  $('#meName').textContent = ($('#name').value || name || 'Khách');
  if (W) {
    $('#meLv').textContent = 'Lv ' + W.lv; $('#meGold').textContent = W.gold; $('#meGems').textContent = W.gems;
    $('#meXp').style.width = Math.max(0, Math.min(100, ((W.xp - W.lvFrom) / Math.max(1, W.lvTo - W.lvFrom)) * 100)) + '%';
    const f = W.equip && W.catalog && W.catalog[W.equip.frame]; bar.querySelector('.me-av').style.setProperty('--fr', f ? f.css : '#ffd25a');
  } else { $('#meGold').textContent = '–'; $('#meGems').textContent = '–'; $('#meLv').textContent = walletOff ? 'Ví chưa bật' : 'Lv 1'; }
}
async function refreshWallet() {
  const r = await Net.api('me', { name: ($('#name').value || name || '').slice(0, 16) });
  if (r.ok) { W = r; walletOff = false; } else if (r.off) walletOff = true;
  S.wv = (S.wv || 0) + 1; paintBar(); if (S.sheet && WSHEETS.includes(S.sheet)) renderSheet(true);
}
$('#name').addEventListener('input', paintBar);
$('#meBar').addEventListener('click', (e) => { const b = e.target.closest('[data-sheet]'); if (b) openSheet(b.dataset.sheet); else if (e.target.closest('#meProf')) openSheet('profile'); });
const WSHEETS = ['shop', 'quests', 'ach', 'board', 'hot', 'events', 'profile'];
const ACH = [
  ['🥉', 'Chiến thắng đầu tiên', (w) => w.wins >= 1], ['🥈', 'Thắng 10 ván', (w) => w.wins >= 10], ['🥇', 'Thắng 50 ván', (w) => w.wins >= 50],
  ['⭐', 'Đạt Lv 5', (w) => w.lv >= 5], ['🌟', 'Đạt Lv 10', (w) => w.lv >= 10], ['🛍️', 'Sở hữu 3 vật phẩm', (w) => Object.keys(w.owned || {}).length >= 3],
];
async function wcall(fn, body) { const r = await Net.api(fn, body); if (r.ok) { W = r; paintBar(); } else toast(r.error || 'Không thực hiện được'); S.wv++; renderSheet(true); return r; }
async function renderWalletSheet(first) {
  const c = $('#sheetContent'), k = S.sheet, ver = k + S.wv;
  if (!first && S.wrKey === ver) return; S.wrKey = ver;
  const off = '<p class="note">Đang tải ví… nếu lâu quá hãy tải lại trang.</p>';
  if (k === 'shop') {
    $('#sheetTitle').textContent = '🛒 Cửa hàng';
    if (!W) { c.innerHTML = off; return; }
    const sec = (t, ty) => `<h3>${t}</h3><div class="shop-grid">${Object.entries(W.catalog).filter(([, it]) => it.type === ty).map(([id, it]) => `<div class="shop-it"><div class="ic" style="${it.css ? 'color:' + it.css : ''}">${it.icon}</div><b>${esc(it.name)}</b><div class="price">${W.owned[id] ? 'Đã có' : price(it)}</div>${W.owned[id] ? `<button class="btn small ${W.equip[ty] === id ? 'primary' : ''}" data-eq="${ty}|${W.equip[ty] === id ? '' : id}">${W.equip[ty] === id ? 'Đang dùng · Gỡ' : 'Dùng'}</button>` : `<button class="btn small primary" data-buy="${id}">Mua</button>`}</div>`).join('')}</div>`;
    c.innerHTML = `<p class="note">Bạn có ${COIN(W.gold)} · ${GEM(W.gems)}. Vàng/kim cương chỉ do máy chủ cấp sau khi bạn chơi xong ván thật.</p>${sec('Khung ảnh', 'frame')}${sec('Màu tên', 'color')}${sec('Danh hiệu', 'title')}`;
  } else if (k === 'quests') {
    $('#sheetTitle').textContent = '📜 Nhiệm vụ hằng ngày';
    if (!W) { c.innerHTML = off; return; }
    c.innerHTML = Object.entries(W.quests).map(([id, q]) => `<div class="q-row"><div><b>${esc(q.name)}</b><div class="bar"><u style="width:${(q.have / q.need) * 100}%"></u></div><small class="note">${q.have}/${q.need} · thưởng ${[q.gold ? COIN(q.gold) : '', q.gems ? GEM(q.gems) : ''].filter(Boolean).join(' ')}</small></div>${q.claimed ? '<span class="note">✔ Đã nhận</span>' : `<button class="btn small primary" data-q="${id}" ${q.have < q.need ? 'disabled' : ''}>Nhận</button>`}</div>`).join('') + '<p class="note">Làm mới mỗi ngày (giờ Việt Nam). Chỉ ván từ 6 người mới được tính.</p>';
  } else if (k === 'ach') {
    $('#sheetTitle').textContent = '🏅 Thành tựu';
    if (!W) { c.innerHTML = off; return; }
    c.innerHTML = ACH.map(([ic, nm, f]) => `<div class="q-row ach-row ${f(W) ? '' : 'lock'}"><span style="font-size:26px">${ic}</span><b style="flex:1">${nm}</b><span class="note">${f(W) ? '✔ Đạt' : '🔒'}</span></div>`).join('') + `<p class="note">Tổng thắng: ${W.wins} ván.</p>`;
  } else if (k === 'board') {
    $('#sheetTitle').textContent = '🏆 Bảng xếp hạng tháng';
    c.innerHTML = '<p class="note">Đang tải…</p>';
    const d = await loadTop();
    if (S.sheet === 'board') c.innerHTML = d && d.top.length ? `<ol class="top">${d.top.map((e, i) => `<li>${['🥇 ', '🥈 ', '🥉 '][i] || ''}<b>${esc(e.n)}</b> – ${e.p} điểm <span class="note">(${e.w} thắng/${e.g} ván)</span></li>`).join('')}</ol>` : '<p class="note">Chưa có dữ liệu.</p>';
  } else if (k === 'hot') {
    $('#sheetTitle').textContent = '🔥 Phòng đang mở';
    c.innerHTML = '<p class="note">Đang tìm phòng…</p>';
    const l = await Net.hotRooms().catch(() => []);
    if (S.sheet === 'hot') c.innerHTML = l.length ? l.map((r) => `<div class="q-row"><div><b>Phòng ${esc(r.code)}</b><div class="note">${r.count}/${r.max} người đang chờ</div></div><button class="btn small primary" data-join="${esc(r.code)}">Vào</button></div>`).join('') : '<p class="note">Chưa có phòng công khai nào. Bấm "Chơi nhanh" để tạo một phòng cho mọi người cùng vào!</p>';
  } else if (k === 'events') {
    $('#sheetTitle').textContent = '🎁 Sự kiện';
    c.innerHTML = '<p>Chưa có sự kiện nào đang diễn ra.</p><p class="note">Mục này để dành cho sự kiện theo mùa (phần thưởng đặc biệt, giải đấu). Hiện chưa có nội dung – bạn có thể nói mình thêm sau.</p>';
  } else if (k === 'profile') {
    $('#sheetTitle').textContent = '👤 Hồ sơ';
    if (!W) { c.innerHTML = off; return; }
    const eq = (ty) => (W.equip[ty] && W.catalog[W.equip[ty]] ? W.catalog[W.equip[ty]].icon + ' ' + W.catalog[W.equip[ty]].name : '—');
    c.innerHTML = `<div class="q-row"><div><b style="font-size:17px">${esc($('#name').value || name || 'Khách')}</b><div class="note">Cấp ${W.lv} · ${W.xp - W.lvFrom}/${W.lvTo - W.lvFrom} XP tới cấp sau</div></div><div class="note">Thắng: <b>${W.wins}</b></div></div><div class="q-row"><span>Khung: ${eq('frame')}</span><span>Màu tên: ${eq('color')}</span><span>Danh hiệu: ${eq('title')}</span></div><p class="note">Vào Cửa hàng để mua và đổi trang phục.</p>`;
  }
}
$('#sheet').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.buy) wcall('buy', { item: b.dataset.buy });
  else if (b.dataset.eq) { const [slot, item] = b.dataset.eq.split('|'); wcall('equip', { slot, item, name: $('#name').value || name }); }
  else if (b.dataset.q) wcall('quest', { id: b.dataset.q });
  else if (b.dataset.join) { S.sheet = null; $('#sheet').hidden = true; go('join', b.dataset.join); }
});

async function loadTop() {
  try {
    const d = await Net.top();
    $('#season').textContent = '(tháng ' + d.season + ')';
    $('#top').innerHTML = d.top.length ? d.top.map((e, i) => `<li>${['🥇 ', '🥈 ', '🥉 '][i] || ''}<b>${esc(e.n)}</b> – ${e.p} điểm <span class="note">(${e.w} thắng/${e.g} ván)</span></li>`).join('') : '<li class="note">Chưa có dữ liệu</li>';
    return d;
  } catch (e) { return null; }
}

let pvT = null;
async function preview() {
  const code = $('#code').value.trim().toUpperCase(), el = $('#roomPreview');
  el.className = 'preview'; el.textContent = '';
  if (code.length < 4 || !ready) return;
  try {
    const d = await Net.preview(code);
    if (!d.exists) { el.className = 'preview no'; el.textContent = `❌ Không tìm thấy phòng ${code}. Kiểm tra lại ID.`; }
    else if (!d.joinable) { el.className = 'preview no'; el.textContent = d.phase !== 'lobby' ? `⏳ Phòng ${code} đang chơi dở.` : '🚫 Phòng đã đầy.'; }
    else { el.className = 'preview ok'; el.textContent = `✅ Tìm thấy phòng ${code}: ${d.count}/${d.max} người đang chờ`; }
  } catch (e) { /* bỏ qua */ }
}
$('#code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); clearTimeout(pvT); pvT = setTimeout(preview, 250); });
$('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') go('join'); });
$('#btnJoin').onclick = () => go('join');
$('#btnCreate').onclick = () => go('create');
$('#btnQuick').onclick = () => go('quick');

async function go(kind, forceCode) {
  unlock();
  name = $('#name').value.trim();
  const err = $('#homeErr'); err.textContent = '';
  if (!ready) { err.textContent = 'Đang kết nối máy chủ… thử lại sau giây lát.'; return; }
  if (!name) { err.textContent = 'Hãy nhập tên của bạn.'; $('#name').focus(); return; }
  const code = forceCode || $('#code').value.trim().toUpperCase();
  if (kind === 'join' && code.length < 4) { err.textContent = 'Hãy nhập ID phòng (4 ký tự) mà bạn bè gửi.'; $('#code').focus(); return; }
  localStorage.setItem('masoi-name', name);
  const btns = ['#btnJoin', '#btnCreate', '#btnQuick'].map($);
  btns.forEach((b) => { b.disabled = true; });
  try {
    wireNet();
    const c = kind === 'create' ? await Net.create(name, false) : kind === 'quick' ? await Net.quick(name) : await Net.join(code, name);
    localStorage.setItem('masoi-room', c);
    history.replaceState(null, '', '?room=' + c);
    $('#home').hidden = true; $('#game').hidden = false; S.inRoom = true;
    invalidate();
    startVoice();
  } catch (e) { err.textContent = e.message || 'Không vào được phòng.'; }
  btns.forEach((b) => { b.disabled = false; });
}

function othersCount() { const m = S.members || Net.members || {}; return Object.keys(m).filter((u) => u !== Net.uid && m[u] && m[u].online).length; }
// khi có người vào/ra, tính lại ai được nghe ai (tránh người mới bị 'câm' tới khi server cập nhật)
function refreshPolicy() { if (S.priv) Voice.setPolicy(S.priv.speak !== 'none', toArr(S.priv.hear), othersCount()); }
async function startVoice() {
  S.voiceReady = false;
  await Voice.start({ iceServers: window.ICE_SERVERS || [], myId: Net.uid, signal: (to, data) => Net.signal(to, data) });
  if (!Voice.hasMic) toast(micErr());
  S.voiceReady = true;
  syncPeers(Net.members);
  S.sigQ.splice(0).forEach(([f, d]) => Voice.onSignal(f, d));
  invalidate();
}

function micErr() {
  const e = Voice.lastError;
  if (e === 'NotAllowedError' || e === 'SecurityError') return 'Bạn đã CHẶN micro. Bấm biểu tượng ổ khoá cạnh địa chỉ web → cho phép Micro → tải lại trang.';
  if (e === 'NotFoundError') return 'Máy không tìm thấy micro. Hãy cắm tai nghe có mic.';
  if (e === 'NotReadableError') return 'Micro đang bị ứng dụng khác dùng (Zalo, Zoom…). Hãy tắt chúng rồi bấm nút Mic.';
  return 'Không bật được micro – bạn vẫn nghe và chat chữ được.';
}
function syncPeers(m) {
  const online = {};
  for (const [u, x] of Object.entries(m || {})) if (x && x.online && u !== Net.uid) online[u] = 1;
  for (const u of Object.keys(online)) { if (!S.prevOnline[u]) Voice.peerUp(u); else Voice.ensurePeer(u); }
  for (const u of Object.keys(S.prevOnline)) if (!online[u]) Voice.peerDown(u);
  S.prevOnline = online;
  refreshPolicy();
}

/* ====================================================================
   NỐI MẠNG
   ==================================================================== */
let wired = false;
function wireNet() {
  if (wired) return; wired = true;
  const h = Net.handlers;
  h.pub = (v) => { S.pub = v; invalidate(); };
  h.priv = (v) => { S.priv = v; if (v) Voice.setPolicy(v.speak !== 'none', toArr(v.hear), othersCount()); invalidate(); };
  h.members = (m) => { S.members = m || {}; if (S.voiceReady) syncPeers(S.members); };
  h.signal = (from, data) => { if (S.voiceReady) Voice.onSignal(from, data); else S.sigQ.push([from, data]); };
  h.fx = onFx;
  h.chat = (m) => { if (m.from === Net.uid) return; addMsg(m); Sfx.play('pop'); };
  h.kicked = () => { alert('Bạn không còn ở trong phòng này.'); leave(true); };
  h.hostChange = (isHost) => { if (isHost) toast('Bạn đang là chủ phòng – hãy giữ màn hình sáng nhé.'); };
  addEventListener('masoi-online', (e) => { if (!e.detail && S.inRoom) toast('⚠️ Mất kết nối – đang tự kết nối lại…'); });
}

async function leave(skip) {
  try { if (!skip) await Net.leave(); } catch (e) { /* */ }
  Voice.stop(); Sfx.ambience('off'); Say.cancel();
  localStorage.removeItem('masoi-room');
  history.replaceState(null, '', location.pathname);
  location.reload();
}

/* ====================================================================
   HIỆU ỨNG
   ==================================================================== */
function onFx(f) {
  if (f.kick) { alert(f.kick); leave(true); return; }
  if (f.emote) { floatEmote(f.emote.from, f.emote.e); return; }
  if (f.toast) toast(f.toast);
  if (f.sfx) Sfx.play(f.sfx);
  if (f.say) Say.speak(f.say);
  if (f.banner) showBanner(f.banner);
  if (['kill', 'hang', 'gun', 'seer_wolf'].includes(f.sfx)) { if (prefs.flash) vignette(); if (prefs.shake) nudge(); }
  if (f.dead) { f.dead.forEach((id) => S.justDied.add(id)); setTimeout(() => { f.dead.forEach((id) => S.justDied.delete(id)); invalidate(); }, 1500); }
}
function floatEmote(uid, e) {
  const t = tiles.get(uid); if (!t) return;
  const r = t.getBoundingClientRect(), n = document.createElement('div');
  n.className = 'emo'; n.textContent = e;
  n.style.left = (r.left + r.width / 2 - 16 + (Math.random() * 24 - 12)) + 'px'; n.style.top = (r.top + 4) + 'px';
  document.body.appendChild(n); setTimeout(() => n.remove(), 2100);
  if (uid !== Net.uid) Sfx.play('pop');
}
function showBanner(b) {
  const el = $('#banner');
  el.hidden = true; void el.offsetWidth;
  el.className = 'banner ' + (b.kind || ''); el.textContent = b.text; el.hidden = false;
  clearTimeout(showBanner.t); showBanner.t = setTimeout(() => { el.hidden = true; }, 2750);
}
function vignette() { const v = $('#vignette'); v.classList.remove('go'); void v.offsetWidth; v.classList.add('go'); }
function nudge() { document.body.classList.add('nudge'); setTimeout(() => document.body.classList.remove('nudge'), 400); }

/* ====================================================================
   KHUNG CHAT + NHẬT KÝ
   ==================================================================== */
const feedEl = $('#msgs');
function appendNode(node, mine) {
  const near = feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight < 90;
  feedEl.appendChild(node);
  while (feedEl.children.length > 90) feedEl.firstChild.remove();
  if (near || mine) feedEl.scrollTop = feedEl.scrollHeight;
}
function addSys(text, kind) { const d = document.createElement('div'); d.className = 'sys ' + (kind || ''); d.textContent = text; appendNode(d); }
function addMsg(m) {
  const mine = m.from === Net.uid;
  const d = document.createElement('div');
  d.className = 'msg ' + (mine ? 'mine ' : '') + (m.ch === 'wolves' ? 'wolves' : m.ch === 'dead' ? 'dead' : '');
  d.innerHTML = `<span class="mav">${esc(m.avatar || '🙂')}</span><div class="bub"><b>${esc(m.name)}${m.ch === 'wolves' ? ' 🐺' : m.ch === 'dead' ? ' 💀' : ''}</b>${esc(m.text)}</div>`;
  appendNode(d, mine);
}
$('#chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = $('#chatIn'), t = i.value.trim();
  if (!t) return;
  i.value = '';
  sendChat(t);
});
// Gửi tin: hiện NGAY trên máy mình (không chờ chủ phòng) rồi mới gửi đi → không cảm giác trễ
function sendChat(t) {
  const v = view(); if (!v) return;
  if (v.speak === 'none') { toast('Bây giờ bạn chưa được nói.'); return; }
  const me = v.byId[Net.uid] || {};
  addMsg({ from: Net.uid, name: me.name || name, avatar: me.avatar, text: t.slice(0, 200), ch: v.speak });
  send({ type: 'chat', text: t });
}
const QUICK = ['Tôi là dân thường 🙏', 'Mình nghi bạn đó', 'Tôi có bằng chứng!', 'Ai là Tiên tri?', 'Bỏ phiếu thôi', 'Đừng treo oan người tốt', 'Đồng ý 👍', 'Không đồng ý 👎', 'Nói rõ hơn đi'];
$('#quick').innerHTML = QUICK.map((q) => `<button type="button">${esc(q)}</button>`).join('');
$('#btnPhrase').onclick = () => { const q = $('#quick'); q.hidden = !q.hidden; };
document.addEventListener('change', (e) => { if (e.target.id === 'scenSel') send({ type: 'settings', settings: { scenario: e.target.value } }); });
$('#quick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Sfx.play('click'); sendChat(b.textContent); $('#quick').hidden = true; });

/* ====================================================================
   VIEW + RENDER (gộp lại, tối đa 1 lần / khung hình => mượt)
   ==================================================================== */
function invalidate() { if (S.dirty) return; S.dirty = true; requestAnimationFrame(() => { S.dirty = false; render(); }); }

function view() {
  const pub = S.pub; if (!pub) return null;
  const pr = S.priv || {}, roles = pr.roles || {};
  const players = Object.values(pub.players || {}).sort((a, b) => a.i - b.i).map((p) => ({ ...p, role: p.role || roles[p.uid] || '' }));
  const me = { uid: Net.uid, role: pr.role || '', alive: pr.alive !== false, lover: pr.lover || '', loverName: pr.loverName || '', seerLog: toArr(pr.seerLog), peekLog: toArr(pr.peekLog), notes: toArr(pr.notes), cult: !!pr.cult, wsLog: toArr(pr.wsLog), detLog: toArr(pr.detLog), noVote: !!pr.noVote, act: pr.act || null };
  return { pub, players, me, speak: pr.speak || 'all', candidates: toArr(pub.candidates), deadline: pub.phase === 'night' ? (pr.deadline || 0) : (pub.deadline || 0), tally: pub.tally || {}, votes: pub.votes || {}, host: pub.hostUid === Net.uid, byId: Object.fromEntries(players.map((p) => [p.uid, p])) };
}

const THEME = { night: 'night', intro: 'night', announce: 'day', discuss: 'day', defense: 'vote', vote: 'vote', reveal: 'vote', hunter: 'vote' };
const AMB = { lobby: 'lobby', intro: 'intro', night: 'night', announce: 'tense', discuss: 'day', defense: 'day', vote: 'vote', reveal: 'tense', hunter: 'tense' };
let curTheme = '';

function render() {
  if (!S.inRoom) return;
  const v = view();
  if (!v) { $('#phaseName').textContent = 'Đang vào phòng…'; return; }
  const pub = v.pub;
  const theme = pub.phase === 'over' ? (pub.winner === 'wolf' || pub.winner === 'draw' ? 'lose' : 'win') : (THEME[pub.phase] || 'night');
  if (theme !== curTheme) { curTheme = theme; document.body.dataset.theme = theme; Sky.set(theme); }
  const mk = pub.phase === 'over' ? (pub.winner === 'wolf' || pub.winner === 'lonewolf' || pub.winner === 'assassin' || pub.winner === 'cult' ? 'winwolf' : 'winvillage') : (AMB[pub.phase] || 'off');
  if (music.last !== mk) { music.last = mk; Sfx.ambience(prefs.music ? mk : 'off'); }
  // tin nhật ký mới
  for (const l of toArr(pub.log)) { const k = pub.gameId + ':' + l.id; if (!S.logSeen.has(k)) { S.logSeen.add(k); addSys(l.text, l.kind); } }
  if (v.me.seerLog.length > S.seerSeen) { for (let i = S.seerSeen; i < v.me.seerLog.length; i++) { const r = v.me.seerLog[i]; addSys(`🔮 Đêm ${r.day}: ${r.name} ${r.isWolf ? 'LÀ MA SÓI!' : 'không phải Sói'}`, 'night'); } S.seerSeen = v.me.seerLog.length; }
  if (v.me.peekLog.length > (S.peekSeen || 0)) { for (let i = S.peekSeen || 0; i < v.me.peekLog.length; i++) { const r = v.me.peekLog[i]; addSys(`👧 Đêm ${r.day}: ${r.name ? r.name + ' LÀ MA SÓI!' : 'bạn không nhìn rõ ai'}`, 'night'); } S.peekSeen = v.me.peekLog.length; }
  if ((v.me.wsLog || []).length > (S.wsSeen || 0)) { for (let i = S.wsSeen || 0; i < v.me.wsLog.length; i++) { const r = v.me.wsLog[i]; addSys(`🔮 Đêm ${r.day}: ${r.name} ${r.isSeer ? 'LÀ TIÊN TRI!' : 'không phải Tiên tri'}`, 'night'); } S.wsSeen = v.me.wsLog.length; }
  if ((v.me.notes || []).length > (S.noteSeen || 0)) { for (let i = S.noteSeen || 0; i < v.me.notes.length; i++) addSys(v.me.notes[i].text, 'night'); S.noteSeen = v.me.notes.length; }
  if (v.me.detLog.length > (S.detSeen || 0)) { for (let i = S.detSeen || 0; i < v.me.detLog.length; i++) { const r = v.me.detLog[i]; addSys(`🕵️ Đêm ${r.day}: ${r.a} & ${r.b} – ${r.same ? 'CÙNG phe' : 'KHÁC phe'}`, 'night'); } S.detSeen = v.me.detLog.length; }
  if (pub.phase === 'lobby') { S.seerSeen = 0; S.peekSeen = 0; S.detSeen = 0; S.wsSeen = 0; S.noteSeen = 0; S.revealShown = false; }
  const pk = [pub.phase, pub.step, pub.day, pub.speakerId, v.me.act && v.me.act.kind].join('|');
  if (pk !== S.pickKey) { S.pickKey = pk; S.pick = []; S.witchMode = null; }
  if (pub.phase === 'intro' && !S.revealShown && v.me.role) { S.revealShown = true; showRoleCard(v, true); }
  if (pub.phase !== 'intro' && $('#reveal').dataset.auto) hideRoleCard();
  renderTop(v); renderVoiceLine(v); renderPrompt(v); renderLobby(v); renderPlayers(v); renderOver(v); renderAction(v); renderDock(v); renderChatInput(v);
  if (S.sheet) renderSheet();
  if (pub.phase === 'over' && S.scored !== pub.gameId) scoreGame(v);
}
const music = { last: '' };

function renderTop(v) {
  const p = v.pub, nm = (id) => (v.byId[id] ? v.byId[id].name : '?');
  const T = {
    lobby: ['Phòng chờ', `${v.players.length}/${p.maxPlayers} người`], intro: ['Chuẩn bị', 'Xem vai trò của bạn'],
    night: [`Đêm ${p.day}`, p.step ? `${ROLES[p.step].emoji} ${ROLES[p.step].name} đang thức` : 'Cả làng đang ngủ'], announce: [`Sáng ngày ${p.day}`, 'Cả làng thức giấc'],
    discuss: [`Ngày ${p.day}`, 'Thảo luận – ai là Ma Sói?'], defense: ['Bào chữa', p.speakerId ? nm(p.speakerId) + ' đang bào chữa' : ''], vote: ['Bỏ phiếu', 'Ai sẽ bị treo cổ?'],
    reveal: ['Kết quả', 'Đang kiểm phiếu…'], hunter: ['Thợ săn ngắm bắn', p.hunterId ? nm(p.hunterId) : ''], over: ['Kết thúc', 'Ván đã xong'],
  }[p.phase] || ['', ''];
  $('#phaseName').textContent = T[0]; $('#phaseSub').textContent = T[1];
  $('#roomChip').textContent = `ID ${p.code}`;
  const rc = $('#roleChip');
  if (v.me.role) { const r = ROLES[v.me.role]; rc.hidden = false; rc.textContent = `${r.emoji} ${r.name}`; rc.className = 'chip role' + (IW(v.me.role) ? ' wolf' : ''); } else rc.hidden = true;
}

function renderVoiceLine(v) {
  const others = v.players.filter((p) => p.uid !== Net.uid && p.connected && !String(p.uid).startsWith('bot_')).length;
  let left;
  if (!Voice.hasMic) left = '<span class="bad">Không có micro – dùng chat chữ 💬</span>';
  else if (Voice.selfMuted) left = '<span class="bad">🔇 Bạn đang tắt mic</span>';
  else if (v.speak === 'none') left = '<span class="bad">🤐 Bạn đang bị cấm nói (bị phù phép câm / bị đuổi khỏi buổi họp)</span>';
  else left = `🎙️ Bạn đang nói với <b>${CH[v.speak]}</b>`;
  if (Voice.blocked) left = '<span class="bad">🔇 Chạm vào màn hình để BẬT TIẾNG nghe mọi người</span>';
  $('#voiceLine').innerHTML = `<span>${left}</span><span>🔊 ${Voice.connectedCount()}/${others}</span>`;
}

function renderPrompt(v) {
  const el = $('#prompt'), a = v.me.act, k = a && a.kind, p = v.pub, nm = (id) => esc(v.byId[id] ? v.byId[id].name : '?');
  let html = '';
  if (k === 'cupid') html = `Chọn <b>2 người</b> làm đôi tình nhân 💘 (${S.pick.length}/2)`;
  else if (k === 'guard') html = 'Chọn người để <b>bảo vệ</b> đêm nay 🛡️' + (a.banned ? ` (không chọn lại ${nm(a.banned)})` : '');
  else if (k === 'wolf') html = 'Chạm vào người bạn muốn <b>cắn</b> 🐺 – thì thầm bàn với bầy sói!';
  else if (k === 'girl') html = a.done ? (a.last ? `Bạn thấy <b>${esc(a.last)}</b> là Sói 🐺` : 'Bạn không nhìn rõ ai…') : 'Sói đang thức. Bạn có dám <b>nhìn trộm</b> không? (25% bị phát hiện) 👧';
  else if (k === 'assassin') html = a.done ? 'Bạn đã chọn mục tiêu 🗡️' : 'Chọn một người để <b>thủ tiêu</b> 🗡️';
  else if (k === 'detective') html = a.done ? 'Bạn đã so sánh xong. Hãy ghi nhớ!' : `Chọn <b>2 người</b> để so sánh phe 🕵️ (${S.pick.length}/2)`;
  else if (k === 'gen') html = a.done ? 'Đã xong lượt của bạn ✅' : esc(a.prompt) + (a.pick ? ' 👆' : '');
  else if (k === 'wolfseer') html = a.done ? 'Bạn đã soi xong 🔮' : 'Chọn một người để soi xem có phải <b>Tiên tri</b> không 🔮';
  else if (k === 'oldhag') html = a.done ? 'Đã chọn người bị đuổi 🧹' : 'Chọn người sẽ bị <b>đuổi khỏi buổi họp</b> ngày mai 🧹';
  else if (k === 'novote') html = 'Bạn là Kẻ ngốc nên đã mất quyền bỏ phiếu 🤪';
  else if (k === 'seer') html = a.done ? 'Bạn đã soi xong. Hãy ghi nhớ!' : 'Chọn một người để <b>soi</b> 🔮';
  else if (k === 'witch') html = a.victim ? `Đêm nay <b>${nm(a.victim)}</b> bị Sói cắn.` : (a.hasSave || a.hasPoison ? 'Đêm nay không ai bị cắn.' : 'Bạn đã dùng hết thuốc.');
  else if (k === 'hunter') html = 'Bạn đã ngã xuống! Chọn người để <b>bắn theo</b> 🏹';
  else if (k === 'discuss') html = 'Muốn tố cáo ai, phải nêu <b>bằng chứng + lý do</b>. Chạm vào người bạn nghi rồi bấm <b>Tố cáo</b>.';
  else if (k === 'defense') html = 'Bạn đang bị tố cáo – <b>bào chữa</b> ngay!';
  else if (k === 'vote') html = a.vote ? `Bạn đã bỏ phiếu: <b>${a.vote === 'skip' ? 'bỏ qua' : nm(a.vote)}</b> (chạm người khác để đổi)` : 'Chạm vào người bạn muốn <b>treo cổ</b> ⚖️';
  else if (p.phase === 'night') html = v.me.alive ? (v.speak === 'none' ? '😴 Bạn đang ngủ… im lặng lắng nghe.' : '😴 Bạn đang ngủ… (mic vẫn mở – đừng lộ vai nhé!)') : '💀 Bạn đã chết – lặng lẽ theo dõi.';
  else if (p.phase === 'defense') html = `${nm(p.speakerId)} đang bào chữa… hãy lắng nghe.`;
  else if (p.phase === 'reveal' && p.tally) {
    const by = {};
    for (const [vt, t] of Object.entries(v.votes)) (by[t] = by[t] || []).push(v.byId[vt] ? v.byId[vt].name : '?');
    html = v.candidates.map((c) => `<b>${nm(c)}</b>: ${v.tally[c] || 0} phiếu${by[c] ? ' (' + esc(by[c].join(', ')) + ')' : ''}`).join('<br>') + `<br>Bỏ qua: ${v.tally.skip || 0}`;
  } else if (p.phase === 'hunter') html = `🏹 ${nm(p.hunterId)} đang ngắm bắn…`;
  else if (p.phase === 'intro') html = 'Ván đấu sắp bắt đầu. Đừng để ai biết vai của bạn!';
  else if (!v.me.alive && p.phase !== 'lobby' && p.phase !== 'over') html = '💀 Bạn đã chết. ' + (v.pub.settings.ghostVoice ? 'Bạn chỉ nói chuyện được với những người chết khác.' : 'Mic vẫn mở – hãy chơi đẹp, đừng lộ vai cho người sống nhé!');
  el.hidden = !html; el.innerHTML = html;
}

/* ----- phòng chờ ----- */
function setRow(v, k, label, min, max, step) {
  return `<div class="set-row"><span>${label}</span><output id="o_${k}">${v.pub.settings[k]}s</output><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v.pub.settings[k]}" ${v.host ? '' : 'disabled'}></div>`;
}
function renderLobby(v) {
  const el = $('#lobby'), p = v.pub;
  if (p.phase !== 'lobby') { el.hidden = true; S.lobbyKey = ''; return; }
  el.hidden = false;
  const key = JSON.stringify([v.players.length, v.host, p.settings, p.public, p.bots]);
  if (key === S.lobbyKey) return;
  S.lobbyKey = key;
  const st = p.settings, tg = (r) => `<button class="tog ${st.roles[r] ? 'on' : ''}" data-role="${r}" ${v.host ? '' : 'disabled'}>${ROLES[r].emoji} ${ROLES[r].name}</button>`,
    grp = (title, f) => `<div class="grp">${title}</div><div class="togs">${M.SPECIAL_ORDER.filter((r) => f(M.ROLES[r].team)).map(tg).join('')}</div>`,
    roleTog = (v.host ? `<div class="togs"><button class="btn small" data-preset="all">✅ Bật tất cả</button><button class="btn small" data-preset="none">⬜ Tắt tất cả</button><button class="btn small" data-preset="default">↺ Mặc định</button></div>` : '') + grp('🏘️ Phe Dân làng', (t) => t === 'village') + grp('🐺 Phe Ma Sói', (t) => t === 'wolf') + grp('🎭 Phe thứ ba', (t) => !['village', 'wolf'].includes(t));
  el.innerHTML = `
    <div class="idrow"><div><div class="idlabel">ID phòng – gửi cho bạn bè</div><div class="bigid">${esc(p.code)}</div></div>
      <div class="btns"><button class="btn small primary" id="btnCopyId">Chép ID</button><button class="btn small" id="btnCopyLink">Chép link</button></div></div>
    <p class="note" style="margin:8px 0 0">${v.players.length}/${p.maxPlayers} người · cần ít nhất ${p.minPlayers} để bắt đầu.${p.public ? ` Phòng công khai: đủ ${p.autoMin} người sẽ tự đếm ngược rồi bắt đầu.` : ''}</p>
    ${p.public ? '<div class="countdown" id="autoCd"></div>' : ''}
    <details class="set"><summary>⚙️ Luật ván${v.host ? '' : ' (chỉ chủ phòng chỉnh được)'}</summary>
      <div class="set-grid">${setRow(v, 'discuss', 'Thảo luận', 20, 300, 10)}${setRow(v, 'defense', 'Bào chữa mỗi người', 10, 90, 5)}${setRow(v, 'vote', 'Bỏ phiếu', 10, 90, 5)}${setRow(v, 'nightStep', 'Mỗi vai ban đêm', 10, 60, 5)}${setRow(v, 'wolfStep', 'Sói bàn bạc', 15, 120, 5)}</div>
      <div class="note">Tốc độ ván</div><div class="pace">${[['normal', '⏱ Thường'], ['fast', '⚡ Nhanh'], ['long', '🐢 Kéo dài']].map(([k, l]) => `<button class="btn small" data-pace="${k}" ${v.host ? '' : 'disabled'}>${l}</button>`).join('')}</div>
      <div class="note">Kịch bản mẫu (theo sách hướng dẫn)</div>
      <select id="scenSel" class="scen" ${v.host ? '' : 'disabled'}><option value="">Tự do – chọn vai bên dưới</option>${Object.entries(M.SCENARIOS).map(([k, x]) => `<option value="${k}" ${st.scenario === k ? 'selected' : ''}>${x.name} (${x.n} người)</option>`).join('')}</select>
      ${st.scenario ? '<div class="note">Đang dùng kịch bản mẫu: các nút vai bên dưới sẽ không có tác dụng.</div>' : ''}
      <div class="note">Vai đặc biệt (còn lại là Dân thường)</div><div class="togs">${roleTog}</div>
      <div class="togs"><button class="tog ${st.revealRoles ? 'on' : ''}" data-opt="revealRoles" ${v.host ? '' : 'disabled'}>Lộ vai khi chết</button><button class="tog ${st.deadSeeAll ? 'on' : ''}" data-opt="deadSeeAll" ${v.host ? '' : 'disabled'}>Người chết xem được mọi vai</button></div>
      <div class="note">🎙️ Micro (mặc định: mic luôn mở cho mọi người, chỉ bị tắt khi bị phù phép câm)</div>
      <div class="togs"><button class="tog ${st.nightMute ? 'on' : ''}" data-opt="nightMute" ${v.host ? '' : 'disabled'}>🌙 Ban đêm chỉ Sói nghe nhau</button><button class="tog ${st.ghostVoice ? 'on' : ''}" data-opt="ghostVoice" ${v.host ? '' : 'disabled'}>👻 Người chết chỉ nói với người chết</button><button class="tog ${p.public ? 'on' : ''}" data-opt="public" ${v.host ? '' : 'disabled'}>🌍 Phòng công khai (Chơi nhanh)</button></div>
    </details>
    ${v.host ? `<div class="togs" style="margin-top:10px"><button class="btn small" data-bot="1">🤖 +1 bot</button><button class="btn small" data-bot="5">🤖 +5 bot</button>${(p.bots || []).length ? `<button class="btn small" data-bot="0">✖ Bỏ bot (${p.bots.length})</button>` : ''}</div><p class="note" style="margin:4px 0 0">Bot giúp bạn chơi thử khi chưa đủ người. Bot không được tính để nhận thưởng.</p>` : ''}
    <div style="margin-top:12px">${v.host ? `<button class="btn primary" id="btnStart" style="width:100%" ${v.players.length < p.minPlayers ? 'disabled' : ''}>Bắt đầu ván (${v.players.length} người)</button>` : '<p class="note" style="text-align:center;margin:4px">Đang chờ chủ phòng bắt đầu…</p>'}</div>`;
}
let setT = null;
$('#lobby').addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  $('#o_' + k).textContent = e.target.value + 's';
  clearTimeout(setT); setT = setTimeout(() => send({ type: 'settings', settings: { [k]: +e.target.value } }), 250);
});
function copyText(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(msg), () => prompt('Sao chép:', t)); }
$('#lobby').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const p = S.pub;
  if (b.id === 'btnCopyId') copyText(p.code, 'Đã chép ID phòng ' + p.code);
  else if (b.id === 'btnCopyLink') copyText(`${location.origin}${location.pathname}?room=${p.code}`, 'Đã chép link phòng!');
  else if (b.id === 'btnStart') { unlock(); send({ type: 'start' }); }
  else if (b.dataset.pace) send({ type: 'settings', settings: { normal: { discuss: 120, defense: 25, vote: 30, nightStep: 25, wolfStep: 40 }, fast: { discuss: 60, defense: 15, vote: 20, nightStep: 15, wolfStep: 25 }, long: { discuss: 240, defense: 40, vote: 45, nightStep: 35, wolfStep: 60 } }[b.dataset.pace] });
  else if (b.dataset.preset) send({ type: 'settings', settings: { rolesPreset: b.dataset.preset } });
  else if (b.dataset.role) send({ type: 'settings', settings: { roles: { [b.dataset.role]: !p.settings.roles[b.dataset.role] } } });
  else if (b.dataset.bot) send(+b.dataset.bot ? { type: 'addBot', count: +b.dataset.bot } : { type: 'removeBots' });
  else if (b.dataset.opt === 'public') send({ type: 'settings', settings: { public: !p.public } });
  else if (b.dataset.opt) send({ type: 'settings', settings: { [b.dataset.opt]: !p.settings[b.dataset.opt] } });
});
$('#roomChip').onclick = () => S.pub && copyText(S.pub.code, 'Đã chép ID phòng ' + S.pub.code);

/* ----- lưới người chơi (cập nhật từng ô, không vẽ lại cả lưới) ----- */
function pickable(v, p) {
  const a = v.me.act; if (!a) return false;
  switch (a.kind) {
    case 'cupid': return p.alive && !a.done;
    case 'guard': return p.alive && p.uid !== a.banned;
    case 'wolf': return p.alive && !IW(p.role);
    case 'assassin': return p.alive && p.uid !== Net.uid && !a.done;
    case 'wolfseer': case 'oldhag': return p.alive && p.uid !== Net.uid && !a.done;
    case 'gen': return !!a.pick && p.alive && p.uid !== Net.uid && !a.done;
    case 'seer': return p.alive && p.uid !== Net.uid && !a.done;
    case 'hunter': case 'discuss': return p.alive && p.uid !== Net.uid;
    case 'vote': return v.candidates.includes(p.uid);
    case 'witch': return S.witchMode === 'poison' && p.alive;
    default: return false;
  }
}
const tiles = new Map();
function renderPlayers(v) {
  const grid = $('#players'), n = v.players.length, wide = innerWidth >= 780;
  const cols = n <= 6 ? 3 : n <= 12 ? 4 : 5;
  grid.style.setProperty('--cols', wide ? Math.min(Math.max(cols + 1, 4), 6) : cols);
  grid.style.setProperty('--av', (n <= 6 ? 54 : n <= 12 ? 46 : 38) + 'px');
  grid.style.setProperty('--nfs', (n <= 12 ? 12.5 : 11) + 'px');
  const a = v.me.act, wolfVotes = {};
  if (a && a.kind === 'wolf') for (const t of Object.values(a.votes || {})) wolfVotes[t] = (wolfVotes[t] || 0) + 1;
  const inVote = ['defense', 'vote', 'reveal'].includes(v.pub.phase);
  const seen = new Set();
  v.players.forEach((p, idx) => {
    seen.add(p.uid);
    let el = tiles.get(p.uid);
    if (!el) { el = document.createElement('div'); el.dataset.id = p.uid; tiles.set(p.uid, el); }
    const cls = ['tile'];
    if (p.uid === Net.uid) cls.push('me');
    if (!p.alive) cls.push('dead');
    if (!p.connected) cls.push('off');
    const pk = pickable(v, p);
    if (pk) cls.push('pickable');
    if (S.pick.includes(p.uid) || (a && ((a.kind === 'vote' && a.vote === p.uid) || (a.kind === 'wolf' && a.mine === p.uid) || (a.kind === 'guard' && a.selected === p.uid)))) cls.push('picked');
    if (inVote && v.candidates.includes(p.uid)) cls.push('cand');
    if (v.pub.phase === 'defense' && v.pub.speakerId === p.uid) cls.push('speaker');
    if (S.justDied.has(p.uid)) cls.push('died');
    if (v.pub.phase === 'reveal' && v.pub.hanged === p.uid) cls.push('hanged');
    if (p.role) cls.push('r-' + p.role);
    const r = p.role ? ROLES[p.role] : null;
    const rl = r ? `${r.emoji} ${r.name}` : !p.alive ? 'Đã chết' : !p.connected ? 'Mất kết nối' : '';
    let extra = '';
    if (p.uid === v.pub.hostUid) extra += '<span class="crown" title="Chủ phòng">👑</span>';
    if (v.me.lover === p.uid) extra += '<span class="love">💘</span>';
    if (p.accusedBy > 0) extra += `<span class="wanted">Tố cáo ×${p.accusedBy}</span>`;
    if (wolfVotes[p.uid]) extra += `<span class="badge">🐺×${wolfVotes[p.uid]}</span>`;
    if (v.pub.phase === 'reveal' && v.candidates.includes(p.uid)) extra += `<span class="badge votes">${v.tally[p.uid] || 0}</span>`;
    let pf = Net.profiles().get(p.uid);
    if (pf === undefined) Net.profile(p.uid).then((x) => { if (x) invalidate(); });
    pf = pf || null;
    const cc = (x) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : '');
    const sig = cls.join(' ') + '|' + p.name + p.avatar + rl + extra + (pf ? pf.lv + pf.fc + pf.nc + pf.tt : '');
    if (el._sig !== sig) {
      el._sig = sig; el.className = cls.join(' ');
      el.innerHTML = `${extra}${pf && pf.lv > 1 ? `<span class="lvb">Lv${pf.lv | 0}</span>` : ''}<div class="av" style="${cc(pf && pf.fc) ? 'box-shadow:0 0 0 3px ' + cc(pf.fc) + ',0 0 14px ' + cc(pf.fc) : ''}">${esc(p.avatar)}</div><div class="nm" style="${cc(pf && pf.nc) ? 'color:' + cc(pf.nc) : ''}">${esc(p.name)}${p.uid === Net.uid ? ' (bạn)' : ''}${String(p.uid).startsWith('bot_') ? ' 🤖' : ''}</div>${pf && pf.tt ? `<div class="ttl">${esc(String(pf.tt).slice(0, 24))}</div>` : ''}<div class="rl">${esc(rl)}</div>`;
    }
    if (grid.children[idx] !== el) grid.insertBefore(el, grid.children[idx] || null);
  });
  for (const [id, el] of tiles) if (!seen.has(id)) { el.remove(); tiles.delete(id); }
}
$('#players').addEventListener('click', (e) => {
  const el = e.target.closest('.tile');
  if (!el || !el.classList.contains('pickable')) return;
  const v = view(), a = v.me.act, id = el.dataset.id;
  Sfx.play('click');
  if (a.kind === 'wolf') { send({ type: 'wolfvote', target: id }); return; }
  if (a.kind === 'vote') { send({ type: 'vote', target: id }); return; }
  if (a.kind === 'cupid' || a.kind === 'detective') S.pick = S.pick.includes(id) ? S.pick.filter((x) => x !== id) : [...S.pick, id].slice(-2);
  else S.pick = [id];
  invalidate();
});

/* ----- kết thúc ván ----- */
function renderOver(v) {
  const el = $('#over'), p = v.pub;
  if (p.phase !== 'over') { el.hidden = true; S.overKey = ''; return; }
  const key = p.gameId + v.host;
  if (key === S.overKey) return;
  S.overKey = key; el.hidden = false;
  const title = { village: '🏆 Dân làng thắng!', wolf: '🐺 Ma Sói thắng!', lovers: '💘 Đôi tình nhân thắng!', tanner: '🤡 Kẻ chán đời thắng!', assassin: '🗡️ Sát thủ thắng!', lonewolf: '🌑 Sói cô đơn thắng!', cult: '🕯️ Giáo phái thắng!', draw: '🤝 Hòa – tất cả gục ngã' }[p.winner] || 'Kết thúc';
  el.innerHTML = `<p class="winner">${title}</p><p class="note">Tất cả vai trò đã được lật. Cảm ơn mọi người đã chơi!</p>
    ${v.host ? '<button class="btn primary" id="btnAgain" style="width:100%;margin-top:8px">Chơi ván mới</button>' : '<p class="note">Chờ chủ phòng bắt đầu ván mới…</p>'}<div id="overTop"></div>`;
  const b = $('#btnAgain'); if (b) b.onclick = () => send({ type: 'reset' });
}
async function scoreGame(v) {
  S.scored = v.pub.gameId;
  const w = v.pub.winner, me = v.me;
  const isW = IWS(me.role);
  const win = w === 'tanner' ? me.role === 'tanner' : w === 'assassin' ? me.role === 'assassin' : w === 'lonewolf' ? me.role === 'lonewolf' : w === 'cult' ? (me.role === 'cultleader' || v.me.cult) : w === 'wolf' ? isW : w === 'village' ? (!isW && !['assassin', 'tanner', 'lonewolf', 'cultleader'].includes(me.role) && !v.me.cult) : w === 'draw' ? false : !!me.lover && me.alive;
  const r = await Net.api('reward', { code: Net.code, name });
  if (r.ok && r.reward) { W = r; paintBar(); const q = $('#over'); if (q) q.insertAdjacentHTML('afterbegin', `<div class="reward-line">${r.reward.win ? '🎉 Thắng!' : 'Ván này chưa thắng.'} +${r.reward.gold} 🪙${r.reward.gems ? ' +' + r.reward.gems + ' 💎' : ''} +${r.reward.xp} XP${r.reward.capped ? ' (đã chạm trần vàng hôm nay)' : ''}</div>`); }
  else if (r.ok && r.skipped) { const q = $('#over'); if (q) q.insertAdjacentHTML('afterbegin', `<div class="reward-line note">${esc(r.skipped)}</div>`); }
  else if (r.off) { try { await Net.addScore({ gameId: v.pub.gameId, n: v.players.length, win, alive: me.alive, name }); } catch (e) { console.warn('score', e); } }
  setTimeout(async () => { const d = await Net.top().catch(() => null); const t = $('#overTop'); if (d && t) t.innerHTML = `<h2 style="margin-top:14px">🏆 Top tháng ${d.season}</h2><ol class="top">${d.top.slice(0, 5).map((e) => `<li><b>${esc(e.n)}</b> – ${e.p} điểm</li>`).join('')}</ol>`; }, 1200);
}

/* ----- thanh hành động ----- */
const btn = (label, id, cls = '', dis = false) => `<button class="btn ${cls}" data-do="${id}" ${dis ? 'disabled' : ''}>${label}</button>`;
function renderAction(v) {
  const bar = $('#actionBar'), a = v.me.act, nm = (id) => esc(v.byId[id] ? v.byId[id].name : '?'), sel = S.pick[0] ? nm(S.pick[0]) : '';
  let html = '';
  if (a) switch (a.kind) {
    case 'cupid': html = a.done ? '<div class="info">💘 Đã se duyên xong!</div>' : btn(S.pick.length === 2 ? `Se duyên ${nm(S.pick[0])} & ${nm(S.pick[1])} 💘` : 'Chọn đủ 2 người', 'cupid', 'primary', S.pick.length !== 2); break;
    case 'guard': html = a.selected ? `<div class="info">🛡️ Bạn bảo vệ ${nm(a.selected)}</div>` : btn(S.pick[0] ? `Bảo vệ ${sel}` : 'Chọn người cần bảo vệ', 'guard', 'primary', !S.pick[0]); break;
    case 'wolf': html = (a.alpha ? `<div style="margin-bottom:6px">${a.alpha.can ? btn(a.alpha.on ? '✅ Sẽ BIẾN nạn nhân thành Sói (bấm để hủy)' : '🐺 Biến nạn nhân thành Sói (1 lần)', 'alpha', a.alpha.on ? 'danger' : '') : '<span class="note">Sói đầu đàn: chỉ dùng được sau khi có Sói khác chết, 1 lần.</span>'}</div>` : '') + `<div class="info">${a.mine ? `Bạn chọn cắn <b>${nm(a.mine)}</b>` : 'Chưa chọn nạn nhân'}. Cả bầy đồng ý sẽ chốt sớm.</div>`; break;
    case 'girl': html = a.done ? `<div class="info">${a.last ? '👧 Bạn thấy ' + esc(a.last) + ' là Sói!' : '👧 Bạn không nhìn rõ ai'}</div>` : btn('👀 Nhìn trộm bầy Sói', 'peek', 'primary'); break;
    case 'gen': { const last = (v.me.notes || [])[(v.me.notes || []).length - 1]; html = a.done ? `<div class="info">${last ? esc(last.text) : '✅ Xong'}</div>` : a.pick ? btn(S.pick[0] ? `${a.label}: ${sel}` : 'Chọn một người', 'gact', 'primary', !S.pick[0]) : btn(a.label, 'gact', 'primary'); break; }
    case 'wolfseer': { const last = (v.me.wsLog || [])[(v.me.wsLog || []).length - 1]; html = a.done && last ? `<div class="info">🔮 ${esc(last.name)}: ${last.isSeer ? 'LÀ TIÊN TRI!' : 'không phải Tiên tri'}</div>` : btn(S.pick[0] ? `Soi ${sel}` : 'Chọn người cần soi', 'wseer', 'primary', !S.pick[0]); break; }
    case 'oldhag': html = a.selected ? `<div class="info">🧹 Đuổi: ${nm(a.selected)}</div>` : btn(S.pick[0] ? `Đuổi ${sel}` : 'Chọn người bị đuổi', 'hag', 'primary', !S.pick[0]); break;
    case 'assassin': html = a.selected ? `<div class="info">🗡️ Mục tiêu: ${nm(a.selected)}</div>` : btn(S.pick[0] ? `Thủ tiêu ${sel}` : 'Chọn người cần thủ tiêu', 'assassin', 'danger', !S.pick[0]); break;
    case 'detective': { const last = v.me.detLog[v.me.detLog.length - 1]; html = a.done && last ? `<div class="info">${esc(last.a)} & ${esc(last.b)}: ${last.same ? '✅ CÙNG phe' : '❌ KHÁC phe'}</div>` : btn(S.pick.length === 2 ? `So sánh ${nm(S.pick[0])} & ${nm(S.pick[1])}` : 'Chọn đủ 2 người', 'detective', 'primary', S.pick.length !== 2); break; }
    case 'seer': { const last = v.me.seerLog[v.me.seerLog.length - 1]; html = a.done && last ? `<div class="info">${esc(last.name)}: ${last.isWolf ? '🐺 LÀ MA SÓI!' : '✅ không phải Sói'}</div>` : btn(S.pick[0] ? `Soi ${sel}` : 'Chọn người cần soi', 'seer', 'primary', !S.pick[0]); break; }
    case 'witch': {
      let b = '';
      if (a.victim && a.hasSave && !a.saved) b += btn(`Cứu ${nm(a.victim)} 🧪`, 'witch_save', 'primary');
      if (a.hasPoison && !a.poisoned) b += S.witchMode === 'poison' ? btn(S.pick[0] ? `Đầu độc ${sel} ☠️` : 'Chạm người cần đầu độc', 'witch_poison', 'danger', !S.pick[0]) : btn('Đầu độc ☠️', 'witch_mode');
      html = `<div class="row">${b}</div>` + btn('Xong, đi ngủ', 'witch_done', 'small'); break;
    }
    case 'hunter': html = btn(S.pick[0] ? `Bắn ${sel}! 🏹` : 'Chọn người để bắn', 'hunter', 'danger', !S.pick[0]); break;
    case 'discuss': {
      const alive = v.players.filter((p) => p.alive && p.connected), ready = alive.filter((p) => p.ready).length;
      html = (a.accuse ? `<div class="info">Bạn đang tố cáo: <b>${nm(a.accuse)}</b> <button class="btn small" data-do="accuse">Rút lại</button></div>` : '') + `<div class="row">${btn(S.pick[0] ? `👉 Tố cáo ${sel}` : '👉 Chọn người để tố cáo', 'accuse', 'danger', !S.pick[0])}${btn(`✋ Bỏ phiếu ngay (${ready}/${alive.length})`, 'ready', a.ready ? 'primary' : '')}</div>`; break;
    }
    case 'defense': html = btn('Xong bào chữa', 'enddefense', 'primary'); break;
    case 'vote': html = btn('Bỏ qua – không treo ai', 'skipvote', a.vote === 'skip' ? 'primary' : ''); break;
    default: break;
  }
  if (v.host && ['discuss', 'defense', 'vote'].includes(v.pub.phase)) html += btn('⏭ Chủ phòng: chuyển bước', 'hostskip', 'small');
  bar.hidden = !html;
  if (bar._h !== html) { bar._h = html; bar.innerHTML = html; }
}
$('#actionBar').addEventListener('click', (e) => {
  const t = e.target.closest('button[data-do]'); if (!t) return;
  Sfx.play('click');
  const d = t.dataset.do, f = S.pick[0];
  switch (d) {
    case 'cupid': send({ type: 'cupid', a: S.pick[0], b: S.pick[1] }); break;
    case 'guard': send({ type: 'guard', target: f }); break;
    case 'seer': send({ type: 'seer', target: f }); break;
    case 'peek': send({ type: 'peek' }); break;
    case 'gact': send({ type: 'gact', target: S.pick[0] }); S.pick = []; break;
    case 'alpha': send({ type: 'alpha' }); break;
    case 'wseer': send({ type: 'wseer', target: f }); break;
    case 'hag': send({ type: 'hag', target: f }); break;
    case 'assassin': send({ type: 'assassin', target: f }); break;
    case 'detective': send({ type: 'detective', a: S.pick[0], b: S.pick[1] }); break;
    case 'hunter': send({ type: 'hunter', target: f }); break;
    case 'accuse': if (a_cancel()) break; openSheet('accuse'); break;
    case 'ready': send({ type: 'ready' }); break;
    case 'enddefense': send({ type: 'enddefense' }); break;
    case 'skipvote': send({ type: 'vote', target: 'skip' }); break;
    case 'hostskip': send({ type: 'skip' }); break;
    case 'witch_save': send({ type: 'witch_save' }); break;
    case 'witch_mode': S.witchMode = 'poison'; S.pick = []; invalidate(); break;
    case 'witch_poison': send({ type: 'witch_poison', target: f }); S.witchMode = null; S.pick = []; break;
    case 'witch_done': send({ type: 'witch_done' }); break;
    default: break;
  }
});

function renderChatInput(v) {
  const i = $('#chatIn'), none = v.speak === 'none';
  i.disabled = none;
  i.placeholder = none ? 'Bây giờ bạn chưa được nói…' : v.speak === 'wolves' ? 'Thì thầm với bầy sói 🐺…' : v.speak === 'dead' ? 'Nói chuyện với cõi âm 💀…' : 'Nhắn cho cả làng…';
}

/* ----- dock ----- */
function renderDock() {
  const b = $('#btnMic'); let ico = '🎙️', lbl = 'Đang bật', cls = 'dock-btn mic live';
  if (!Voice.hasMic) { ico = '🚫'; lbl = 'Bật mic'; cls = 'dock-btn mic bad'; }
  else if (Voice.selfMuted) { ico = '🔇'; lbl = 'Đã tắt'; cls = 'dock-btn mic bad'; }
  else if (S.priv && S.priv.speak === 'none') { ico = '🤐'; lbl = 'Im lặng'; cls = 'dock-btn mic'; }
  if (b._s !== cls + ico + lbl) { b._s = cls + ico + lbl; b.className = cls; b.querySelector('.ico').textContent = ico; b.querySelector('.lbl').textContent = lbl; }
}
$('#btnMic').onclick = async () => {
  unlock();
  if (!Voice.hasMic) {
    const ok = await Voice.start({ iceServers: window.ICE_SERVERS || [], myId: Net.uid, signal: (to, data) => Net.signal(to, data) });
    if (ok) { S.prevOnline = {}; syncPeers(Net.members); if (S.priv) Voice.setPolicy(S.priv.speak !== 'none', toArr(S.priv.hear), othersCount()); toast('Đã bật micro!'); } else toast(micErr());
  } else Voice.setSelfMute(!Voice.selfMuted);
  invalidate();
};
$('#btnRole').onclick = () => { const v = view(); if (v && v.me.role) showRoleCard(v, false); else toast('Chưa có vai trò – chờ ván bắt đầu.'); };
$('#btnEmote').onclick = () => openSheet('emote');
$('#btnSound').onclick = () => openSheet('sound');
$('#btnMenu').onclick = () => openSheet('menu');

function a_cancel() { const v = view(); if (v && v.me.act && v.me.act.accuse && !S.pick[0]) { send({ type: 'accuse', target: '' }); return true; } return false; }

/* ----- sheet ----- */
function openSheet(k) { S.sheet = k; $('#sheet').hidden = false; renderSheet(true); }
$('#sheet').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) { S.sheet = null; $('#sheet').hidden = true; } });
function renderSheet(first) {
  const c = $('#sheetContent');
  if (WSHEETS.includes(S.sheet)) { renderWalletSheet(first); return; }
  if (S.sheet === 'sound') {
    $('#sheetTitle').textContent = 'Âm thanh & hiệu ứng';
    if (!first && c.querySelector('#sfxVol')) return;
    c.innerHTML = `
      <div class="slider-row"><span>Âm lượng hiệu ứng: <b id="sfxPct">${Math.round(prefs.sfx * 100)}%</b> <span class="note">(kéo to hết cỡ nếu không đeo tai nghe)</span></span><input id="sfxVol" type="range" min="0" max="2" step="0.05" value="${prefs.sfx}"></div>
      <div class="slider-row"><span>Âm lượng nhạc nền: <b id="musPct">${Math.round(prefs.musicVol * 100)}%</b></span><input id="musVol" type="range" min="0" max="2" step="0.05" value="${prefs.musicVol}"></div>
      <div class="togs"><button class="tog ${prefs.music ? 'on' : ''}" id="tgMusic">🎵 Nhạc nền</button><button class="tog ${prefs.narrator ? 'on' : ''}" id="tgNar">🗣️ Giọng quản trò</button><button class="tog ${prefs.deafen ? 'on' : ''}" id="tgDeaf">🔈 Tắt nghe mọi người</button></div>
      <div class="togs"><button class="tog ${prefs.flash ? 'on' : ''}" id="tgFlash">🔴 Nháy đỏ khi có người chết</button><button class="tog ${prefs.shake ? 'on' : ''}" id="tgShake">📳 Rung màn hình (nhẹ)</button><button class="tog ${Sfx.lite ? 'on' : ''}" id="tgLite">🪶 Chế độ nhẹ (máy yếu, bỏ hồi âm)</button></div>
      <div class="togs"><button class="btn small" id="tgMax">🔊 Âm lượng tối đa</button><button class="btn small" id="tgTest">▶ Thử âm thanh</button></div>
      <p class="note">Mẹo: nếu ngồi cùng phòng với bạn bè, hãy tắt "Giọng quản trò" trên các máy trừ một máy.</p>`;
    $('#sfxVol').oninput = (e) => { prefs.sfx = +e.target.value; Sfx.setVolume(prefs.sfx); $('#sfxPct').textContent = Math.round(prefs.sfx * 100) + '%'; savePrefs(); };
    $('#musVol').oninput = (e) => { prefs.musicVol = +e.target.value; Sfx.setMusicVolume(prefs.musicVol); $('#musPct').textContent = Math.round(prefs.musicVol * 100) + '%'; savePrefs(); };
    const tg = (id, key, fn) => { $(id).onclick = (e) => { prefs[key] = !prefs[key]; e.target.classList.toggle('on', prefs[key]); savePrefs(); if (fn) fn(); }; };
    tg('#tgMusic', 'music', () => { music.last = ''; invalidate(); }); tg('#tgNar', 'narrator', () => Say.setEnabled(prefs.narrator)); tg('#tgDeaf', 'deafen', () => Voice.setDeafen(prefs.deafen));
    tg('#tgFlash', 'flash'); tg('#tgShake', 'shake');
    $('#tgLite').onclick = (e) => { Sfx.setLite(!Sfx.lite); e.target.classList.toggle('on', Sfx.lite); };
    $('#tgMax').onclick = () => { prefs.sfx = 2; prefs.musicVol = 1.5; Sfx.setVolume(2); Sfx.setMusicVolume(1.5); savePrefs(); $('#sfxVol').value = 2; $('#sfxPct').textContent = '200%'; $('#musVol').value = 1.5; $('#musPct').textContent = '150%'; };
    $('#tgTest').onclick = () => { unlock(); Sfx.play('wolf_howl'); setTimeout(() => Sfx.play('accuse'), 1800); setTimeout(() => Sfx.play('kill'), 3000); Say.speak('Xin chào, tôi là quản trò của ngôi làng.'); };
  } else if (S.sheet === 'accuse') {
    $('#sheetTitle').textContent = 'Tố cáo – nêu bằng chứng';
    if (!first && c.querySelector('#accWhy')) return;
    const v = view(), id = S.pick[0], nmz = v && v.byId[id] ? esc(v.byId[id].name) : '';
    if (!id) { c.innerHTML = '<p>Hãy đóng bảng này, chạm vào người bạn nghi ngờ rồi bấm Tố cáo lại.</p>'; return; }
    S.accKind = S.accKind || 'lie';
    c.innerHTML = `<p>Bạn tố cáo <b>${nmz}</b>. Chọn loại bằng chứng và viết lý do ngắn gọn (tối thiểu 6 chữ). Tố cáo bừa sẽ bị cả làng nghi ngờ lại!</p>
      <div class="togs">${Object.entries(EVK).map(([k, t]) => `<button class="tog ${S.accKind === k ? 'on' : ''}" data-k="${k}">${t}</button>`).join('')}</div>
      <input id="accWhy" maxlength="90" autocomplete="off" placeholder="Ví dụ: Đêm qua nó bênh Sói, phiếu của nó lạ lắm…" style="width:100%;margin:8px 0">
      <button class="btn danger" id="accGo" style="width:100%">👉 Tố cáo ${nmz}</button>`;
    c.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { S.accKind = b.dataset.k; c.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); }; });
    $('#accGo').onclick = () => {
      const why = $('#accWhy').value.trim();
      if (why.length < 6) { toast('Hãy ghi lý do (ít nhất 6 chữ).'); return; }
      send({ type: 'accuse', target: id, kind: S.accKind, reason: why });
      S.pick = []; S.sheet = null; $('#sheet').hidden = true; invalidate();
    };
    setTimeout(() => { const i = $('#accWhy'); if (i) i.focus(); }, 60);
  } else if (S.sheet === 'emote') {
    $('#sheetTitle').textContent = 'Biểu cảm';
    if (!first && c.querySelector('.emo-grid')) return;
    c.innerHTML = `<div class="emo-grid">${EMO.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div><p class="note">Mọi người sẽ thấy biểu cảm bay lên từ ô của bạn.</p>`;
    c.querySelector('.emo-grid').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; Sfx.play('click'); send({ type: 'emote', e: b.dataset.e }); };
  } else if (S.sheet === 'menu') {
    $('#sheetTitle').textContent = 'Menu';
    const p = S.pub;
    c.innerHTML = `<div class="card" style="background:rgba(255,255,255,.06)">ID phòng: <b style="font-family:var(--display);font-size:26px;letter-spacing:.12em">${esc(p ? p.code : '')}</b></div>
      <div class="togs"><button class="btn small primary" id="mCopyId">Chép ID</button><button class="btn small" id="mCopyLink">Chép link mời</button></div>
      ${p && p.roleList ? `<div class="note">Vai trong ván này: ${Object.entries(p.roleList).map(([r, n]) => `${n} ${ROLES[r].name}`).join(', ')}</div>` : ''}
      <div class="note" style="margin:8px 0 4px"><b>Kiểm tra âm thanh:</b> micro của bạn: ${Voice.hasMic ? (Voice.selfMuted ? '🔇 đang tắt' : '✅ đã bật') : '❌ chưa bật'}</div>
      <div class="diag">${(S.pub ? Object.values(S.pub.players) : []).filter((x) => x.uid !== Net.uid).map((x) => { const st = Voice.states()[x.uid]; return `<div>${esc(x.avatar)} ${esc(x.name)}: ${!x.connected ? '⚫ ngoại tuyến' : st === 'ok' ? '🟢 nghe được' : st === 'bad' ? '🔴 lỗi kết nối' : '🟡 đang kết nối…'}</div>`; }).join('') || '<div>Chưa có ai khác.</div>'}</div>
      <p class="note">Nếu 🔴/🟡 mãi: hai bạn đang ở mạng khác nhau (4G ↔ Wi-Fi). Hãy bấm "Thử nối lại" hoặc xem HUONG_DAN phần TURN.</p>
      <div class="togs"><button class="btn small" id="mRetry">🔁 Thử nối lại mic</button></div>
      <div class="togs"><button class="btn small primary" id="mInstall">📲 Cài app về máy</button></div>
      <button class="btn danger" id="mLeave">Rời phòng</button>`;
    $('#mInstall').onclick = installApp;
    $('#mRetry').onclick = () => { S.prevOnline = {}; syncPeers(Net.members); toast('Đang nối lại…'); };
    $('#mCopyId').onclick = () => copyText(p.code, 'Đã chép ID phòng');
    $('#mCopyLink').onclick = () => copyText(`${location.origin}${location.pathname}?room=${p.code}`, 'Đã chép link mời');
    $('#mLeave').onclick = () => { if (confirm('Rời phòng?')) leave(); };
  }
}

/* ----- thẻ vai trò ----- */
function showRoleCard(v, auto) {
  const r = ROLES[v.me.role]; if (!r) return;
  const isWf = IWS(v.me.role);
  const mates = isWf ? v.players.filter((p) => IWS(p.role) && p.uid !== Net.uid).map((p) => p.name) : [];
  const el = $('#reveal'); el.dataset.auto = auto ? '1' : '';
  el.innerHTML = `<div class="rcard ${isWf ? 'wolf' : ''}"><div class="team">${r.team}</div><div class="big">${r.emoji}</div><h3>${r.name}</h3><p>${r.desc}</p>${mates.length ? `<p><b>Đồng bọn:</b> ${esc(mates.join(', '))}</p>` : ''}${v.me.loverName ? `<p>💘 Người yêu: <b>${esc(v.me.loverName)}</b></p>` : ''}<button class="btn primary" id="btnOk" style="width:100%;margin-top:8px">Đã hiểu</button></div>`;
  el.hidden = false; $('#btnOk').onclick = hideRoleCard;
  if (auto) Sfx.play('seer_good');
}
function hideRoleCard() { $('#reveal').hidden = true; $('#reveal').dataset.auto = ''; }

/* ====================================================================
   VÒNG LẶP NHẸ: đồng hồ, vòng sáng nói, mic
   ==================================================================== */
setInterval(() => {
  const v = S.pub && S.inRoom ? view() : null;
  const t = $('#timer');
  if (v && v.deadline) {
    const left = Math.max(0, (v.deadline - Net.now()) / 1000);
    const key = v.pub.phase + v.pub.step + v.deadline;
    if (key !== S.dlKey) { S.dlKey = key; S.dlTotal = Math.max(1, left); }
    t.hidden = false;
    $('#timerNum').textContent = Math.ceil(left);
    $('#ring').style.strokeDashoffset = (119.4 * (1 - Math.min(1, left / S.dlTotal))).toFixed(1);
    t.classList.toggle('urgent', left <= 10);
    const sec = Math.ceil(left);
    if (sec <= 5 && sec > 0 && sec !== S.lastTick && ['discuss', 'defense', 'vote', 'hunter'].includes(v.pub.phase)) { S.lastTick = sec; Sfx.play('tick'); }
  } else t.hidden = true;
  const cd = $('#autoCd');
  if (cd && v) cd.textContent = v.pub.autoAt ? `⏳ Tự bắt đầu sau ${Math.max(0, Math.ceil((v.pub.autoAt - Net.now()) / 1000))}s` : `Cần thêm ${Math.max(0, v.pub.autoMin - v.players.length)} người để bắt đầu đếm ngược`;
}, 250);

setInterval(() => {
  if (!S.inRoom) return;
  for (const [id, el] of tiles) el.style.setProperty('--lvl', Math.min(1, (Voice.levels[id] || 0) * 1.6).toFixed(2));
  $('#btnMic').style.setProperty('--mic', Math.min(1, (Voice.levels[Net.uid] || 0) * 1.6).toFixed(2));
}, 90);
setInterval(() => { const v = S.inRoom && S.pub ? view() : null; if (v) renderVoiceLine(v); }, 1500);
Voice.onStatus(() => { if (S.inRoom && S.pub) invalidate(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });


addEventListener('pointerdown', () => { if (S.inRoom) { Sfx.resume(); Voice.unlock(); } }, { passive: true });

/* ----- danh sách vai trò ở trang chủ ----- */
(() => { const g = $('#rolesGrid'); if (!g) return; const order = ['wolf', 'wolfcub', 'wolfseer', 'villager', ...M.SPECIAL_ORDER.filter((r) => r !== 'wolfcub' && r !== 'wolfseer')];
  g.innerHTML = order.map((r) => { const x = ROLES[r]; return `<div class="rg ${IW(r) ? 'wolf' : ''}"><b>${x.emoji} ${x.name}</b><span>${x.desc}</span></div>`; }).join(''); })();


/* ----- Cài app (PWA) ----- */
let deferredInstall = null;
{ const b = document.getElementById('btnInstall'); if (b) b.onclick = () => installApp(); }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
window.addEventListener('appinstalled', () => { deferredInstall = null; toast('Đã cài app 🎉'); });
async function installApp() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return toast('Bạn đang dùng app rồi 👍');
  if (deferredInstall) { deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; return; }
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) alert('iPhone/iPad: mở bằng Safari → bấm nút Chia sẻ (ô vuông có mũi tên lên) → kéo xuống chọn "Thêm vào MH chính" → Thêm.');
  else if (/Android/.test(ua)) alert('Android: bấm dấu ⋮ của trình duyệt → "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".');
  else alert('Máy tính: trên Chrome/Edge bấm biểu tượng cài đặt ở bên phải thanh địa chỉ (hoặc ⋮ → Truyền, lưu và chia sẻ → Cài đặt Ma Sói). Safari Mac: Tệp → Thêm vào Dock.');
}
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.MASOI_MOCK) navigator.serviceWorker.register('sw.js').catch(() => {});


/* ----- Toàn màn hình + khoá ngang (Android/PC); iPhone dùng thông báo "Xoay ngang" ----- */
async function goFull() {
  try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* */ }
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* không hỗ trợ */ }
}
{ const b = document.getElementById('btnFull'); if (b) b.onclick = goFull; }
let fsTried = false;
addEventListener('pointerdown', () => { if (!fsTried && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && S.inRoom) { fsTried = true; goFull(); } }, { passive: true });
