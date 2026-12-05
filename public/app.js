'use strict';
/* ====================================================================
   APP CLIENT – giao diện Ma Sói
   ==================================================================== */
const ROLES = {
  wolf:     { name: 'Ma Sói',   emoji: '🐺', team: 'Phe Ma Sói',  desc: 'Mỗi đêm cả bầy thức dậy, thì thầm và chọn một người để cắn. Ban ngày hãy giả làm dân làng vô tội. Sói thắng khi số Sói bằng hoặc nhiều hơn số người còn lại.' },
  villager: { name: 'Dân làng', emoji: '🧑‍🌾', team: 'Phe Dân làng', desc: 'Bạn không có kỹ năng đặc biệt. Hãy dùng lời nói, quan sát và lá phiếu để tìm ra Ma Sói trước khi quá muộn.' },
  seer:     { name: 'Tiên tri', emoji: '🔮', team: 'Phe Dân làng', desc: 'Mỗi đêm soi một người để biết họ có phải Ma Sói không. Hãy dẫn dắt làng, nhưng cẩn thận kẻo bị Sói để ý.' },
  guard:    { name: 'Bảo vệ',   emoji: '🛡️', team: 'Phe Dân làng', desc: 'Mỗi đêm che chở một người khỏi bị Sói cắn (kể cả chính bạn). Không được bảo vệ cùng một người hai đêm liên tiếp.' },
  hunter:   { name: 'Thợ săn',  emoji: '🏹', team: 'Phe Dân làng', desc: 'Khi bạn chết, dù vì lý do gì, bạn được bắn hạ một người đi cùng. Ai cũng phải dè chừng bạn.' },
  witch:    { name: 'Phù thủy', emoji: '🧪', team: 'Phe Dân làng', desc: 'Bạn có 1 bình cứu và 1 bình độc, mỗi bình chỉ dùng một lần cả ván. Mỗi đêm bạn biết ai bị Sói cắn.' },
  cupid:    { name: 'Cupid',    emoji: '💘', team: 'Phe Dân làng', desc: 'Đêm đầu tiên, chọn hai người trở thành đôi tình nhân: một người chết thì người kia chết theo. Nếu đôi tình nhân khác phe sống sót đến cuối, họ cùng thắng.' },
};
const CH = { all: 'cả làng', wolves: 'bầy sói 🐺', dead: 'cõi âm 💀' };

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let creds = null, cfg = null, S = null, es = null, recvAt = 0;
let pick = [], pickKey = '', witchMode = null;
let chatMsgs = [], unread = 0, sheetKind = null;
const justDied = new Set();
let revealShown = false, lastTick = -1, lobbyKey = '', settingsTimer = null;

const prefs = Object.assign({ sfx: 0.85, narrator: true, narratorVol: 1, deafen: false }, JSON.parse(localStorage.getItem('masoi-prefs') || '{}'));
const savePrefs = () => localStorage.setItem('masoi-prefs', JSON.stringify(prefs));
Sfx.setVolume(prefs.sfx); Say.setEnabled(prefs.narrator); Say.setVolume(prefs.narratorVol); Voice.setDeafen(prefs.deafen);

/* ---------------- gọi API ---------------- */
async function api(route, body) {
  try {
    const r = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { error: 'Mất kết nối máy chủ.' }; }
}
const act = async (msg) => {
  const r = await api('/api/action', { ...creds, msg });
  if (r && r.error) toast(r.error);
  return r;
};

function toast(t) {
  const el = $('#toast');
  el.textContent = t; el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}

/* ---------------- vào phòng ---------------- */
let tk = localStorage.getItem('masoi-tk');
if (!tk) { tk = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('masoi-tk', tk); }
const q = new URLSearchParams(location.search);
if (q.get('room')) $('#code').value = q.get('room').toUpperCase();
$('#name').value = localStorage.getItem('masoi-name') || '';

try { creds = JSON.parse(sessionStorage.getItem('masoi-creds') || 'null'); } catch (e) { creds = null; }
if (creds) {
  const b = document.createElement('button');
  b.className = 'btn'; b.textContent = `Quay lại phòng ${creds.code}`;
  b.onclick = () => { unlock(); resume(); };
  $('.home-actions').prepend(b);
}

function unlock() { Sfx.init(); Sfx.resume(); Voice.unlock(); }

async function enter(kind) {
  unlock();
  const name = $('#name').value.trim();
  const code = $('#code').value.trim().toUpperCase();
  $('#homeErr').textContent = '';
  if (!name) { $('#homeErr').textContent = 'Hãy nhập tên của bạn.'; return; }
  if (kind === 'join' && code.length < 4) { $('#homeErr').textContent = 'Hãy nhập ID phòng (4 ký tự) mà bạn bè gửi.'; $('#code').focus(); return; }
  localStorage.setItem('masoi-name', name);
  const btns = ['#btnCreate', '#btnJoin', '#btnQuick'].map((x) => $(x));
  btns.forEach((b) => { b.disabled = true; });
  const route = { create: '/api/create', join: '/api/join', quick: '/api/quick' }[kind];
  const r = await api(route, { name, code, tk });
  btns.forEach((b) => { b.disabled = false; });
  if (r.error) { $('#homeErr').textContent = r.error; return; }
  creds = { code: r.code, pid: r.pid, token: r.token };
  sessionStorage.setItem('masoi-creds', JSON.stringify(creds));
  history.replaceState(null, '', '?room=' + r.code);
  await resume();
}
$('#btnCreate').onclick = () => enter('create');
$('#btnJoin').onclick = () => enter('join');
$('#btnQuick').onclick = () => enter('quick');

// xem trước phòng khi gõ đủ ID
let previewT = null;
async function previewRoom() {
  const code = $('#code').value.trim().toUpperCase();
  const el = $('#roomPreview');
  el.className = 'preview'; el.textContent = '';
  if (code.length < 4) return;
  try {
    const r = await fetch('/api/room?code=' + encodeURIComponent(code));
    const d = await r.json();
    if (!d.exists) { el.className = 'preview no'; el.textContent = '❌ Không tìm thấy phòng ' + code + '. Kiểm tra lại ID.'; }
    else if (!d.joinable) { el.className = 'preview no'; el.textContent = d.phase !== 'lobby' ? '⏳ Phòng ' + code + ' đang chơi dở.' : '🚫 Phòng đã đầy.'; }
    else { el.className = 'preview ok'; el.textContent = `✅ Tìm thấy phòng ${code}: ${d.players}/${d.max} người đang chờ`; }
  } catch (e) { /* bỏ qua */ }
}
$('#code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); clearTimeout(previewT); previewT = setTimeout(previewRoom, 250); });
if ($('#code').value) previewRoom();

// bảng xếp hạng
async function loadTop(into) {
  try {
    const d = await (await fetch('/api/top')).json();
    $('#season').textContent = '(tháng ' + d.season + ')';
    const html = d.top.length ? d.top.map((e, i) => `<li>${['🥇 ', '🥈 ', '🥉 '][i] || ''}<b>${esc(e.n)}</b> – ${e.p} điểm <span class="note">(${e.w} thắng/${e.g} ván)</span></li>`).join('') : '<li class="note">Chưa có dữ liệu</li>';
    $('#top').innerHTML = html;
    if (into) into(d);
  } catch (e) { /* bỏ qua */ }
}
loadTop();
$('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter('join'); });

async function resume() {
  cfg = await (await fetch('/api/config')).json().catch(() => ({ iceServers: [] }));
  $('#home').hidden = true; $('#game').hidden = false;
  $('#phaseName').textContent = 'Đang kết nối…';
  await Voice.start({
    iceServers: cfg.iceServers, myId: creds.pid,
    signal: (to, data) => api('/api/signal', { ...creds, to, data }),
  });
  if (!Voice.hasMic) toast('Không bật được micro – bạn vẫn nghe và chat chữ được.');
  connect();
}

function leave(msg) {
  try { es && es.close(); } catch (e) { /* */ }
  Voice.stop(); Sfx.ambience('off'); Say.cancel();
  sessionStorage.removeItem('masoi-creds');
  history.replaceState(null, '', location.pathname);
  if (msg) alert(msg);
  location.reload();
}

function connect() {
  es = new EventSource(`/api/events?code=${creds.code}&pid=${creds.pid}&token=${creds.token}`);
  const on = (n, f) => es.addEventListener(n, (e) => f(JSON.parse(e.data)));
  on('state', (d) => { S = d; recvAt = Date.now(); onState(); });
  on('fx', onFx);
  on('hello', (d) => d.peers.forEach((id) => Voice.ensurePeer(id)));
  on('peer_up', (d) => Voice.peerUp(d.id));
  on('peer_down', (d) => Voice.peerDown(d.id));
  on('signal', (d) => Voice.onSignal(d.from, d.data));
  on('toast', (d) => toast(d.text));
  on('chat', (m) => { chatMsgs.push(m); if (chatMsgs.length > 150) chatMsgs.shift(); if (sheetKind === 'chat') renderSheet(); else { unread++; $('#chatDot').hidden = false; } });
  es.onerror = () => {
    if (es.readyState === EventSource.CLOSED) leave('Phòng đã đóng hoặc phiên chơi đã hết hạn.');
  };
}

/* ---------------- xử lý trạng thái ---------------- */
function theme() {
  switch (S.phase) {
    case 'night': case 'intro': return 'night';
    case 'announce': case 'discuss': return 'day';
    case 'defense': case 'vote': case 'reveal': case 'hunter': return 'vote';
    case 'over': return S.winner === 'wolf' ? 'lose' : 'win';
    default: return 'night';
  }
}
const AMB = { night: 'night', announce: 'day', discuss: 'tense', defense: 'tense', vote: 'vote', reveal: 'vote', hunter: 'vote' };

function onState() {
  document.body.dataset.theme = theme();
  Sfx.ambience(AMB[S.phase] || 'off');
  Voice.setPolicy(S.speak !== 'none', S.hear);
  const key = [S.phase, S.step, S.day, S.speakerId, S.me.act && S.me.act.kind].join('|');
  if (key !== pickKey) { pickKey = key; pick = []; witchMode = null; }
  if (S.phase === 'lobby') revealShown = false;
  render();
  if (S.phase === 'intro' && !revealShown && S.me.role) { revealShown = true; showRoleCard(true); }
  if (S.phase !== 'intro' && $('#roleReveal').dataset.auto) hideRoleCard();
}

function shake() { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 600); }
function flash() { const f = $('#fx-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function showBanner(b) {
  const el = $('#banner');
  el.hidden = true; void el.offsetWidth;
  el.className = 'banner ' + (b.kind || '');
  el.textContent = b.text; el.hidden = false;
  clearTimeout(showBanner.t);
  showBanner.t = setTimeout(() => { el.hidden = true; }, 2900);
}

function onFx(f) {
  if (f.sfx) Sfx.play(f.sfx);
  if (f.say) Say.speak(f.say);
  if (f.banner) showBanner(f.banner);
  if (['kill', 'hang', 'gun', 'accuse', 'seer_wolf', 'win_wolf'].includes(f.sfx)) shake();
  if (['kill', 'hang', 'gun'].includes(f.sfx)) flash();
  if (f.dead) { f.dead.forEach((id) => justDied.add(id)); setTimeout(() => { f.dead.forEach((id) => justDied.delete(id)); if (S) renderPlayers(); }, 1600); }
}

/* ---------------- render ---------------- */
function render() {
  renderTop(); renderVoiceLine(); renderPrompt(); renderLobby(); renderPlayers(); renderOver(); renderAction(); renderDock();
  if (sheetKind) renderSheet();
}

const me = () => S.me;
const P = (id) => S.players.find((p) => p.id === id);
const nameOf = (id) => (P(id) ? P(id).name : '?');

function renderTop() {
  const names = {
    lobby: ['Phòng chờ', `Mã phòng ${S.code}`], intro: ['Chuẩn bị', 'Xem vai trò của bạn'],
    night: [`Đêm ${S.day}`, S.step ? `${ROLES[S.step].emoji} ${ROLES[S.step].name} đang thức` : 'Cả làng đang ngủ'],
    announce: [`Sáng ngày ${S.day}`, 'Cả làng thức giấc'], discuss: [`Ngày ${S.day}`, 'Thảo luận – ai là Ma Sói?'],
    defense: ['Bào chữa', S.speakerId ? `${nameOf(S.speakerId)} đang bào chữa` : ''], vote: ['Bỏ phiếu', 'Ai sẽ bị treo cổ?'],
    reveal: ['Kết quả', 'Đang kiểm phiếu…'], hunter: ['Thợ săn ngắm bắn', S.hunterId ? nameOf(S.hunterId) : ''], over: ['Kết thúc', 'Ván đã xong'],
  };
  const [a, b] = names[S.phase] || ['', ''];
  $('#phaseName').textContent = a; $('#phaseSub').textContent = b;
  const rc = $('#roomChip');
  rc.hidden = false; rc.textContent = `ID ${S.code}`;
  const chip = $('#roleChip');
  if (me().role) {
    const r = ROLES[me().role];
    chip.hidden = false; chip.textContent = `${r.emoji} ${r.name}`; chip.className = 'chip' + (me().role === 'wolf' ? ' wolf' : '');
  } else chip.hidden = true;
}

function renderVoiceLine() {
  const el = $('#voiceLine');
  const others = S.players.filter((p) => p.id !== me().id && p.connected).length;
  let left;
  if (!Voice.hasMic) left = '<span class="bad">Không có micro – dùng chat chữ 💬</span>';
  else if (Voice.selfMuted) left = '<span class="bad">🔇 Bạn đang tắt mic</span>';
  else if (S.speak === 'none') left = '<span class="bad">🤐 Bạn đang im lặng (chưa đến lượt nói)</span>';
  else left = `🎙️ Bạn đang nói với <b>${CH[S.speak]}</b>`;
  el.innerHTML = `<span>${left}</span><span>🔊 ${Voice.connectedCount()}/${others}</span>`;
}

function actKind() { return me().act ? me().act.kind : null; }

function renderPrompt() {
  const el = $('#prompt');
  const a = me().act, k = a && a.kind;
  let html = '';
  const alive = me().alive;
  if (k === 'cupid') html = `Chọn <b>2 người</b> làm đôi tình nhân 💘 (${pick.length}/2)`;
  else if (k === 'guard') html = 'Chọn người để <b>bảo vệ</b> đêm nay 🛡️' + (a.banned ? ` (không được chọn lại ${esc(nameOf(a.banned))})` : '');
  else if (k === 'wolf') html = 'Chạm vào người bạn muốn <b>cắn</b> 🐺 – thì thầm bàn với bầy sói!';
  else if (k === 'seer') html = a.done ? 'Bạn đã soi xong. Hãy ghi nhớ!' : 'Chọn một người để <b>soi</b> 🔮';
  else if (k === 'witch') html = a.victim ? `Đêm nay <b>${esc(nameOf(a.victim))}</b> bị Sói cắn.` : (a.hasSave || a.hasPoison ? 'Đêm nay không ai bị cắn.' : 'Bạn đã dùng hết thuốc.');
  else if (k === 'hunter') html = 'Bạn đã ngã xuống! Chọn người để <b>bắn theo</b> 🏹';
  else if (k === 'discuss') html = 'Chạm vào người bạn nghi ngờ rồi bấm <b>Tố cáo</b>. Cả làng đang nghe bạn!';
  else if (k === 'defense') html = 'Bạn đang bị tố cáo – <b>bào chữa</b> ngay!';
  else if (k === 'vote') html = a.vote ? `Bạn đã bỏ phiếu: <b>${a.vote === 'skip' ? 'bỏ qua' : esc(nameOf(a.vote))}</b> (chạm người khác để đổi)` : 'Chạm vào người bạn muốn <b>treo cổ</b> ⚖️';
  else if (S.phase === 'night') html = alive ? '😴 Bạn đang ngủ… Im lặng lắng nghe.' : '💀 Bạn đã chết – lặng lẽ theo dõi cõi sống.';
  else if (S.phase === 'defense') html = `${esc(nameOf(S.speakerId))} đang bào chữa… hãy lắng nghe.`;
  else if (S.phase === 'reveal' && S.tally) {
    const by = {};
    for (const [v, t] of Object.entries(S.votes || {})) (by[t] = by[t] || []).push(nameOf(v));
    html = S.candidates.map((c) => `<b>${esc(nameOf(c))}</b>: ${S.tally[c] || 0} phiếu${by[c] ? ' (' + esc(by[c].join(', ')) + ')' : ''}`).join('<br>') + `<br>Bỏ qua: ${S.tally.skip || 0}`;
  } else if (S.phase === 'hunter') html = `🏹 ${esc(nameOf(S.hunterId))} đang ngắm bắn…`;
  else if (S.phase === 'intro') html = 'Ván đấu sắp bắt đầu. Đừng để ai biết vai của bạn!';
  else if (!alive && S.phase !== 'lobby' && S.phase !== 'over') html = '💀 Bạn đã chết. Bạn nói chuyện được với những người đã chết khác.';
  el.hidden = !html;
  el.innerHTML = html;
}

/* ----- phòng chờ ----- */
function setRow(k, label, min, max, step) {
  const v = S.settings[k];
  return `<div class="set-row"><span>${label}</span><output id="o_${k}">${v}s</output>
    <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}" ${S.hostId === me().id ? '' : 'disabled'}></div>`;
}
function renderLobby() {
  const el = $('#lobbyPanel');
  if (S.phase !== 'lobby') { el.hidden = true; lobbyKey = ''; return; }
  const host = S.hostId === me().id;
  const key = JSON.stringify([S.players.length, host, S.settings, S.public]);
  el.hidden = false;
  if (key === lobbyKey && el.dataset.rendered) { $('#lobbyCount').textContent = `${S.players.length}/${S.maxPlayers} người`; return; }
  lobbyKey = key; el.dataset.rendered = '1';
  const rolesHtml = ['seer', 'guard', 'witch', 'hunter', 'cupid'].map((r) =>
    `<button class="tog ${S.settings.roles[r] ? 'on' : ''}" data-role="${r}" ${host ? '' : 'disabled'}>${ROLES[r].emoji} ${ROLES[r].name}</button>`).join('');
  el.innerHTML = `
    <div class="roomcode"><div><div class="note">ID phòng – gửi cho bạn bè, họ nhập ID này là vào đúng phòng</div><div class="code">${esc(S.code)}</div></div>
      <div style="display:grid;gap:8px"><button class="btn small primary" id="btnCopyId">Chép ID</button><button class="btn small" id="btnCopy">Chép link</button></div></div>
    <p class="note"><span id="lobbyCount">${S.players.length}/${S.maxPlayers} người</span> · cần ít nhất ${S.minPlayers} người. Số Sói tự chia theo số người.${S.public ? ' Phòng công khai: đủ ' + S.autoMin + ' người sẽ tự đếm ngược rồi bắt đầu.' : ''}</p>
    ${S.public ? '<div class="countdown" id="autoCd"></div>' : ''}
    <h2>Luật ván</h2>
    <div class="set-grid">
      ${setRow('discuss', 'Thời gian thảo luận', 20, 300, 10)}
      ${setRow('defense', 'Bào chữa mỗi người', 10, 90, 5)}
      ${setRow('vote', 'Thời gian bỏ phiếu', 10, 90, 5)}
      ${setRow('nightStep', 'Mỗi vai ban đêm', 10, 60, 5)}
      ${setRow('wolfStep', 'Sói bàn bạc', 15, 120, 5)}
    </div>
    <div class="note">Vai đặc biệt (Dân làng còn lại là Dân thường)</div>
    <div class="roles">${rolesHtml}</div>
    <div class="roles" style="margin-top:10px">
      <button class="tog ${S.settings.revealRoles ? 'on' : ''}" data-opt="revealRoles" ${host ? '' : 'disabled'}>Lộ vai khi chết</button>
      <button class="tog ${S.settings.deadSeeAll ? 'on' : ''}" data-opt="deadSeeAll" ${host ? '' : 'disabled'}>Người chết xem được mọi vai</button>
    </div>
    <div style="margin-top:16px">${host
      ? `<button class="btn primary" id="btnStart" style="width:100%" ${S.players.length < S.minPlayers ? 'disabled' : ''}>Bắt đầu ván (${S.players.length} người)</button>`
      : '<p class="note" style="text-align:center">Đang chờ chủ phòng bắt đầu…</p>'}</div>`;
}

$('#lobbyPanel').addEventListener('input', (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  $('#o_' + k).textContent = e.target.value + 's';
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => act({ type: 'settings', settings: { [k]: +e.target.value } }), 250);
});
$('#lobbyPanel').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.id === 'btnCopyId') copyText(S.code, 'Đã chép ID phòng ' + S.code);
  else if (t.id === 'btnCopy') copyText(`${location.origin}/?room=${S.code}`, 'Đã chép link phòng!');
  else if (t.id === 'btnStart') { unlock(); act({ type: 'start' }); }
  else if (t.dataset.role) act({ type: 'settings', settings: { roles: { [t.dataset.role]: !S.settings.roles[t.dataset.role] } } });
  else if (t.dataset.opt) act({ type: 'settings', settings: { [t.dataset.opt]: !S.settings[t.dataset.opt] } });
});

/* ----- lưới người chơi ----- */
function pickable(p) {
  const a = me().act;
  if (!a) return false;
  switch (a.kind) {
    case 'cupid': return p.alive && !a.done;
    case 'guard': return p.alive && p.id !== a.banned;
    case 'wolf': return p.alive && p.role !== 'wolf';
    case 'seer': return p.alive && p.id !== me().id && !a.done;
    case 'hunter': return p.alive && p.id !== me().id;
    case 'discuss': return p.alive && p.id !== me().id;
    case 'vote': return S.candidates.includes(p.id);
    case 'witch': return witchMode === 'poison' && p.alive;
    default: return false;
  }
}

function renderPlayers() {
  const a = me().act;
  const wolfVotes = {};
  if (a && a.kind === 'wolf') for (const t of Object.values(a.votes || {})) wolfVotes[t] = (wolfVotes[t] || 0) + 1;
  const inVote = ['defense', 'vote', 'reveal'].includes(S.phase);
  $('#players').innerHTML = S.players.map((p) => {
    const r = p.role ? ROLES[p.role] : null;
    const cls = ['tile'];
    if (p.id === me().id) cls.push('me');
    if (!p.alive) cls.push('dead');
    if (!p.connected) cls.push('off');
    if (pickable(p)) cls.push('pickable');
    if (pick.includes(p.id) || (a && a.kind === 'vote' && a.vote === p.id) || (a && a.kind === 'wolf' && a.mine === p.id) || (a && a.kind === 'guard' && a.selected === p.id)) cls.push('picked');
    if (inVote && S.candidates.includes(p.id)) cls.push('cand');
    if (S.phase === 'defense' && S.speakerId === p.id) cls.push('speaker');
    if (justDied.has(p.id)) cls.push('died');
    if (S.phase === 'reveal' && S.hanged === p.id) cls.push('hanged');
    let rl = '';
    if (r) rl = `${r.emoji} ${r.name}`;
    else if (!p.alive) rl = 'Đã chết';
    else if (!p.connected) rl = 'Mất kết nối';
    let extra = '';
    if (p.host) extra += '<span class="crown" title="Chủ phòng">👑</span>';
    if (me().lover === p.id) extra += '<span class="love">💘</span>';
    if (p.accusedBy > 0) extra += `<span class="wanted">Tố cáo ×${p.accusedBy}</span>`;
    if (wolfVotes[p.id]) extra += `<span class="badge">🐺×${wolfVotes[p.id]}</span>`;
    if (S.phase === 'reveal' && S.tally && S.candidates.includes(p.id)) extra += `<span class="badge votes">${S.tally[p.id] || 0}</span>`;
    return `<div class="${cls.join(' ')}" data-id="${p.id}">${extra}<div class="av">${p.avatar}</div><div class="nm">${esc(p.name)}${p.id === me().id ? ' (bạn)' : ''}</div><div class="rl">${rl}</div></div>`;
  }).join('');
}

$('#players').addEventListener('click', (e) => {
  const el = e.target.closest('.tile');
  if (!el || !el.classList.contains('pickable')) return;
  const id = el.dataset.id, a = me().act;
  Sfx.play('click');
  if (a.kind === 'wolf') { act({ type: 'wolfvote', target: id }); return; }
  if (a.kind === 'vote') { act({ type: 'vote', target: id }); return; }
  if (a.kind === 'cupid') pick = pick.includes(id) ? pick.filter((x) => x !== id) : [...pick, id].slice(-2);
  else pick = [id];
  render();
});

/* ----- kết thúc ván ----- */
function renderOver() {
  const el = $('#overPanel');
  if (S.phase !== 'over') { el.hidden = true; el.dataset.top = ''; return; }
  if (el.dataset.top) return; // đã vẽ xong, tránh vẽ lại làm mất bảng xếp hạng
  const title = { village: '🏆 Dân làng thắng!', wolf: '🐺 Ma Sói thắng!', lovers: '💘 Đôi tình nhân thắng!' }[S.winner];
  const host = S.hostId === me().id;
  el.hidden = false;
  el.innerHTML = `<p class="winner">${title}</p>
    <p class="note">Tất cả vai trò đã được lật. Cảm ơn mọi người đã chơi!</p>
    ${host ? '<button class="btn primary" id="btnAgain" style="width:100%;margin-top:10px">Chơi ván mới</button>' : '<p class="note">Chờ chủ phòng bắt đầu ván mới…</p>'}`;
  const b = $('#btnAgain');
  if (b) b.onclick = () => act({ type: 'reset' });
  if (!el.dataset.top) {
    el.dataset.top = '1';
    setTimeout(() => loadTop((d) => { if (S && S.phase === 'over') el.insertAdjacentHTML('beforeend', `<h2 style="margin-top:14px">🏆 Top tháng ${d.season}</h2><ol class="top">${d.top.slice(0, 5).map((e) => `<li><b>${esc(e.n)}</b> – ${e.p} điểm</li>`).join('')}</ol>`); }), 1500);
  }
}

/* ----- thanh hành động ----- */
function btn(label, id, cls = '', dis = false) { return `<button class="btn ${cls}" data-do="${id}" ${dis ? 'disabled' : ''}>${label}</button>`; }

function renderAction() {
  const bar = $('#actionBar');
  const a = me().act;
  let html = '';
  const sel = pick[0] ? esc(nameOf(pick[0])) : '';
  if (a) {
    switch (a.kind) {
      case 'cupid': html = a.done ? '<div class="info">💘 Đã se duyên xong!</div>' : btn(`Se duyên ${pick.length === 2 ? esc(nameOf(pick[0])) + ' & ' + esc(nameOf(pick[1])) : ''} 💘`, 'cupid', 'primary', pick.length !== 2); break;
      case 'guard': html = a.selected ? `<div class="info">🛡️ Bạn bảo vệ ${esc(nameOf(a.selected))}</div>` : btn(pick[0] ? `Bảo vệ ${sel}` : 'Chọn người cần bảo vệ', 'guard', 'primary', !pick[0]); break;
      case 'wolf': {
        const t = a.mine ? `Bạn chọn cắn <b>${esc(nameOf(a.mine))}</b>` : 'Chưa chọn nạn nhân';
        html = `<div class="info">${t}. Cả bầy đồng ý sẽ chốt sớm.</div>`;
        break;
      }
      case 'seer': {
        const last = me().seerLog[me().seerLog.length - 1];
        html = a.done && last ? `<div class="info">${esc(last.name)}: ${last.isWolf ? '🐺 LÀ MA SÓI!' : '✅ không phải Sói'}</div>` : btn(pick[0] ? `Soi ${sel}` : 'Chọn người cần soi', 'seer', 'primary', !pick[0]);
        break;
      }
      case 'witch': {
        let b = '';
        if (a.victim && a.hasSave && !a.saved) b += btn(`Cứu ${esc(nameOf(a.victim))} 🧪`, 'witch_save', 'primary');
        if (a.hasPoison && !a.poisoned) {
          if (witchMode === 'poison') b += btn(pick[0] ? `Đầu độc ${sel} ☠️` : 'Chạm vào người cần đầu độc', 'witch_poison', 'danger', !pick[0]);
          else b += btn('Đầu độc ☠️', 'witch_mode', '');
        }
        html = `<div class="row">${b}</div>` + btn('Xong, đi ngủ', 'witch_done', 'small');
        break;
      }
      case 'hunter': html = btn(pick[0] ? `Bắn ${sel}! 🏹` : 'Chọn người để bắn', 'hunter', 'danger', !pick[0]); break;
      case 'discuss': {
        const alive = S.players.filter((p) => p.alive && p.connected);
        const ready = alive.filter((p) => p.ready).length;
        const mine = a.accuse ? `<div class="info">Bạn đang tố cáo: <b>${esc(nameOf(a.accuse))}</b></div>` : '';
        html = mine + `<div class="row">${btn(pick[0] ? `👉 Tố cáo ${sel}` : '👉 Chọn người để tố cáo', 'accuse', 'danger', !pick[0])}${btn(`✋ Bỏ phiếu ngay (${ready}/${alive.length})`, 'ready', a.ready ? 'primary' : '')}</div>`;
        break;
      }
      case 'defense': html = btn('Xong bào chữa', 'enddefense', 'primary'); break;
      case 'vote': html = btn('Bỏ qua – không treo ai', 'skipvote', a.vote === 'skip' ? 'primary' : ''); break;
      default: break;
    }
  }
  if (S.hostId === me().id && ['discuss', 'defense', 'vote'].includes(S.phase)) html += btn('⏭ Chủ phòng: chuyển bước', 'hostskip', 'small');
  bar.hidden = !html;
  bar.innerHTML = html;
}

$('#actionBar').addEventListener('click', (e) => {
  const t = e.target.closest('button[data-do]');
  if (!t) return;
  Sfx.play('click');
  const d = t.dataset.do;
  const first = pick[0];
  switch (d) {
    case 'cupid': act({ type: 'cupid', a: pick[0], b: pick[1] }); break;
    case 'guard': act({ type: 'guard', target: first }); break;
    case 'seer': act({ type: 'seer', target: first }); break;
    case 'hunter': act({ type: 'hunter', target: first }); break;
    case 'accuse': act({ type: 'accuse', target: first }); pick = []; render(); break;
    case 'ready': act({ type: 'ready' }); break;
    case 'enddefense': act({ type: 'enddefense' }); break;
    case 'skipvote': act({ type: 'vote', target: 'skip' }); break;
    case 'hostskip': act({ type: 'skip' }); break;
    case 'witch_save': act({ type: 'witch_save' }); break;
    case 'witch_mode': witchMode = 'poison'; pick = []; render(); break;
    case 'witch_poison': act({ type: 'witch_poison', target: first }); witchMode = null; pick = []; break;
    case 'witch_done': act({ type: 'witch_done' }); break;
    default: break;
  }
});

/* ----- dock (mic, chat, log, âm thanh) ----- */
function renderDock() {
  const b = $('#btnMic');
  let ico = '🎙️', lbl = 'Mic', cls = 'dock-btn';
  if (!Voice.hasMic) { ico = '🚫'; lbl = 'Bật mic'; cls += ' bad'; }
  else if (Voice.selfMuted) { ico = '🔇'; lbl = 'Đã tắt'; cls += ' bad'; }
  else if (S.speak === 'none') { ico = '🤐'; lbl = 'Im lặng'; }
  else { lbl = 'Đang bật'; cls += ' live'; }
  b.className = cls;
  b.querySelector('.ico').textContent = ico;
  b.querySelector('.lbl').textContent = lbl;
}
$('#btnMic').onclick = async () => {
  unlock();
  if (!Voice.hasMic) {
    const ok = await Voice.start({ iceServers: cfg.iceServers, myId: creds.pid, signal: (to, data) => api('/api/signal', { ...creds, to, data }) });
    if (ok) { S.players.forEach((p) => p.id !== creds.pid && p.connected && Voice.peerUp(p.id)); Voice.setPolicy(S.speak !== 'none', S.hear); toast('Đã bật micro!'); }
    else toast('Trình duyệt chưa cho dùng micro. Hãy cấp quyền trong cài đặt trang web.');
  } else Voice.setSelfMute(!Voice.selfMuted);
  renderDock(); renderVoiceLine();
};
$('#btnChat').onclick = () => openSheet('chat');
$('#btnLog').onclick = () => openSheet('log');
$('#btnSet').onclick = () => openSheet('sound');
$('#roleChip').onclick = () => showRoleCard(false);
$('#roomChip').onclick = () => copyText(S.code, 'Đã chép ID phòng ' + S.code);
function copyText(text, msg) {
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(msg), () => prompt('Sao chép:', text));
}

/* ----- sheet ----- */
function openSheet(k) { sheetKind = k; unread = 0; $('#chatDot').hidden = true; $('#sheet').hidden = false; renderSheet(true); }
function closeSheet() { sheetKind = null; $('#sheet').hidden = true; }
$('#sheet').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) closeSheet(); });

function renderSheet(first) {
  const c = $('#sheetContent');
  if (sheetKind === 'chat') {
    $('#sheetTitle').textContent = 'Chat chữ (theo luật nói của ván)';
    const keep = c.querySelector('input') ? c.querySelector('input').value : '';
    c.innerHTML = `<div id="msgs" style="display:grid;gap:6px;overflow-y:auto;max-height:46vh">${chatMsgs.map((m) => `<div class="msg ${m.ch}"><b>${esc(m.name)}${m.ch === 'wolves' ? ' 🐺' : m.ch === 'dead' ? ' 💀' : ''}:</b> ${esc(m.text)}</div>`).join('') || '<p class="note">Chưa có tin nhắn. Chat chữ tuân theo cùng luật với voice: ban đêm im lặng, Sói thì thầm riêng, người chết nói với nhau.</p>'}</div>
      <form class="chat-form" id="chatForm"><input id="chatIn" maxlength="200" autocomplete="off" placeholder="Nhập tin nhắn…" value="${esc(keep)}"><button class="btn small primary">Gửi</button></form>`;
    const m = $('#msgs'); m.scrollTop = m.scrollHeight;
    $('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) { api('/api/chat', { ...creds, text: v }); $('#chatIn').value = ''; } };
    if (first) $('#chatIn').focus();
  } else if (sheetKind === 'log') {
    $('#sheetTitle').textContent = 'Nhật ký ván đấu';
    const sr = me().seerLog.length ? `<div class="logline night"><b>🔮 Kết quả soi của bạn:</b><br>${me().seerLog.map((s) => `Đêm ${s.day}: ${esc(s.name)} – ${s.isWolf ? 'LÀ SÓI' : 'không phải Sói'}`).join('<br>')}</div>` : '';
    c.innerHTML = sr + ([...S.log].reverse().map((l) => `<div class="logline ${l.kind}">${esc(l.text)}</div>`).join('') || '<p class="note">Chưa có sự kiện nào.</p>');
  } else if (sheetKind === 'sound') {
    $('#sheetTitle').textContent = 'Âm thanh & tài khoản';
    if (first || !c.querySelector('#sfxVol')) {
      c.innerHTML = `
        <div class="slider-row"><span>Âm lượng hiệu ứng</span><input id="sfxVol" type="range" min="0" max="1" step="0.05" value="${prefs.sfx}"></div>
        <div class="slider-row"><span>Âm lượng giọng quản trò</span><input id="narVol" type="range" min="0" max="1" step="0.05" value="${prefs.narratorVol}"></div>
        <div class="roles">
          <button class="tog ${prefs.narrator ? 'on' : ''}" id="tgNar">🗣️ Giọng quản trò</button>
          <button class="tog ${prefs.deafen ? 'on' : ''}" id="tgDeaf">🔈 Tắt nghe mọi người</button>
        </div>
        <div class="roles"><button class="btn small" id="tgTest">Thử âm thanh</button><button class="btn small" id="tgLeave">Rời phòng</button></div>
        <p class="note">Mẹo: dùng tai nghe để mic không thu lại tiếng loa. Nếu nhiều người ngồi cùng phòng, hãy tắt "Giọng quản trò" trên các máy trừ một máy.</p>`;
      $('#sfxVol').oninput = (e) => { prefs.sfx = +e.target.value; Sfx.setVolume(prefs.sfx); savePrefs(); };
      $('#narVol').oninput = (e) => { prefs.narratorVol = +e.target.value; Say.setVolume(prefs.narratorVol); savePrefs(); };
      $('#tgNar').onclick = (e) => { prefs.narrator = !prefs.narrator; Say.setEnabled(prefs.narrator); e.target.classList.toggle('on', prefs.narrator); savePrefs(); };
      $('#tgDeaf').onclick = (e) => { prefs.deafen = !prefs.deafen; Voice.setDeafen(prefs.deafen); e.target.classList.toggle('on', prefs.deafen); savePrefs(); };
      $('#tgTest').onclick = () => { unlock(); Sfx.play('wolf_howl'); setTimeout(() => Sfx.play('accuse'), 1800); Say.speak('Xin chào, tôi là quản trò của ngôi làng.'); };
      $('#tgLeave').onclick = () => { if (confirm('Rời phòng? Nếu ván đang chạy bạn sẽ không vào lại được bằng thiết bị khác.')) { api('/api/leave', creds).then(() => leave()); } };
    }
  }
}

/* ----- thẻ vai trò ----- */
function showRoleCard(auto) {
  const r = ROLES[me().role];
  if (!r) return;
  const mates = me().role === 'wolf' ? S.players.filter((p) => p.role === 'wolf' && p.id !== me().id).map((p) => p.name) : [];
  const el = $('#roleReveal');
  el.dataset.auto = auto ? '1' : '';
  el.innerHTML = `<div class="rcard ${me().role === 'wolf' ? 'wolf' : ''}"><div class="team">${r.team}</div><div class="big">${r.emoji}</div><h3>${r.name}</h3><p>${r.desc}</p>
    ${mates.length ? `<p><b>Đồng bọn của bạn:</b> ${esc(mates.join(', '))}</p>` : ''}
    <button class="btn primary" id="btnOk" style="width:100%;margin-top:8px">Đã hiểu</button></div>`;
  el.hidden = false;
  $('#btnOk').onclick = hideRoleCard;
  if (auto) Sfx.play('seer_good');
}
function hideRoleCard() { $('#roleReveal').hidden = true; $('#roleReveal').dataset.auto = ''; }

/* ---------------- vòng lặp định kỳ ---------------- */
// đồng hồ đếm ngược + tick 5 giây cuối
setInterval(() => {
  if (!S) return;
  const t = $('#timer');
  if (S.deadline) {
    const end = S.deadline - S.now + recvAt;
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    t.hidden = false; t.textContent = left;
    t.classList.toggle('urgent', left <= 10);
    if (left <= 5 && left > 0 && left !== lastTick && ['discuss', 'defense', 'vote', 'hunter'].includes(S.phase)) { lastTick = left; Sfx.play('tick'); }
  } else t.hidden = true;
  const cd = $('#autoCd');
  if (cd) {
    if (S.autoDeadline) { const l = Math.max(0, Math.ceil((S.autoDeadline - S.now + recvAt - Date.now()) / 1000)); cd.textContent = `⏳ Tự bắt đầu sau ${l}s`; }
    else cd.textContent = `Cần thêm ${Math.max(0, S.autoMin - S.players.length)} người để bắt đầu đếm ngược`;
  }
}, 250);

// vòng sáng quanh người đang nói
setInterval(() => {
  if (!S) return;
  document.querySelectorAll('.tile[data-id]').forEach((el) => {
    const l = Voice.levels[el.dataset.id] || 0;
    el.style.setProperty('--lvl', Math.min(1, l * 1.6).toFixed(2));
  });
}, 90);

setInterval(() => { if (S) renderVoiceLine(); }, 1500);
Voice.onStatus(() => { if (S) { renderVoiceLine(); renderDock(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });
