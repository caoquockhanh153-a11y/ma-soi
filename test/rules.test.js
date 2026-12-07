'use strict';
/** Kiểm thử luật mới: tố cáo cần lý do, cảm xúc, Già làng, Kẻ chán đời. Chạy: node test/rules.test.js */
const assert = require('assert');
const { Game } = require('../public/engine.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function mk(n) {
  const fx = [], toasts = [];
  const io = { now: () => Date.now(), publish() {}, fx: (f, to) => fx.push([f, to]), chat() {}, toast: (u, m) => toasts.push(m), lobby() {}, snapshot() {} };
  const g = new Game('T', io, { speed: 0.02, minPlayers: 4, hostUid: 'u1' });
  for (let i = 0; i < n; i++) g.addPlayer('u' + (i + 1), 'B' + (i + 1), null, i);
  return { g, fx, toasts };
}
(async () => {
  // 1. tố cáo cần lý do
  let { g, toasts } = mk(6);
  g.start(); g.phase = 'discuss';
  g.handle('u1', { type: 'accuse', target: 'u2' });
  assert.strictEqual(g.players.u1.accuse, null, 'không lý do thì không tố cáo được');
  g.handle('u1', { type: 'accuse', target: 'u2', kind: 'lie', reason: 'abc' });
  assert.strictEqual(g.players.u1.accuse, null, 'lý do quá ngắn');
  g.handle('u1', { type: 'accuse', target: 'u2', kind: 'xyz', reason: 'lý do dài đủ rồi' });
  assert.strictEqual(g.players.u1.accuse, null, 'loại bằng chứng sai');
  g.handle('u1', { type: 'accuse', target: 'u2', kind: 'lie', reason: 'Nó nói dối về đêm qua' });
  assert.strictEqual(g.players.u1.accuse, 'u2');
  assert.ok(g.log.some((l) => /Nói dối/.test(l.text) && /Nó nói dối/.test(l.text)), 'log có lý do');
  assert.ok(toasts.length >= 3);
  g.handle('u1', { type: 'accuse', target: '' });
  assert.strictEqual(g.players.u1.accuse, null, 'rút lại tố cáo');
  // 2. cảm xúc
  let r = mk(6); g = r.g; g.start(); g.phase = 'discuss';
  g.handle('u1', { type: 'emote', e: '🤣' });
  assert.strictEqual(r.fx.filter(([f]) => f.emote).length, 1);
  g.handle('u1', { type: 'emote', e: '🤣' });
  assert.strictEqual(r.fx.filter(([f]) => f.emote).length, 1, 'chống spam');
  g.handle('u2', { type: 'emote', e: '<script>' });
  assert.strictEqual(r.fx.filter(([f]) => f.emote).length, 1, 'emoji lạ bị chặn');
  g.phase = 'night'; g.handle('u3', { type: 'emote', e: '😱' });
  assert.strictEqual(r.fx.filter(([f]) => f.emote).length, 1, 'ban đêm người sống không gửi được');
  // 3. Già làng sống sót lần cắn đầu
  r = mk(7); g = r.g; g.start();
  g.players.u2.role = 'elder'; g.players.u2.alive = true;
  g.night = { wolfTarget: 'u2', guardTarget: null, saved: false, poison: null, steps: [], wolfVotes: {} };
  g.dawnReveal();
  assert.ok(g.players.u2.alive && g.elderUsed, 'già làng sống lần 1');
  await sleep(300);
  g.night = { wolfTarget: 'u2', guardTarget: null, saved: false, poison: null, steps: [], wolfVotes: {} };
  g.phase = 'night'; g.dawnReveal();
  assert.ok(!g.players.u2.alive, 'già làng chết lần 2');
  // 4. Kẻ chán đời thắng khi bị treo cổ
  r = mk(7); g = r.g; g.start();
  for (const p of Object.values(g.players)) p.role = 'villager';
  g.players.u1.role = 'wolf'; g.players.u3.role = 'tanner';
  g.phase = 'reveal'; g.hanged = 'u3';
  g.resolveVote();
  await sleep(1500);
  assert.strictEqual(g.winner, 'tanner');
  assert.strictEqual(g.phase, 'over');
  // 5. snapshot giữ trạng thái mới
  const s = JSON.parse(g.snapshot()); assert.ok('elderUsed' in s && 'tannerWon' in s);
  g.destroy();
    // 4. vai mới
  r = mk(9); g = r.g; g.start();
  const setRole = (u, role) => { g.players[u].role = role; };
  g.roleList = {}; for (const u of g.order) g.roleList[g.players[u].role] = 1;
  // Người nguyền bị cắn -> thành Sói
  g.order.forEach((u, k) => { g.players[u].alive = true; setRole(u, k === 0 ? 'cursed' : k === 1 ? 'wolf' : 'villager'); });
  g.roleList = { cursed: 1, wolf: 1, villager: 7 };
  g.night = { n: 1, steps: [], idx: 0, wolfTarget: 'u1', guardTarget: null, saved: false, poison: null };
  g.phase = 'announce'; g.dawnReveal();
  assert.strictEqual(g.players.u1.role, 'wolf', 'Người nguyền hóa Sói');
  assert.ok(g.players.u1.alive);
  g.cancel();
  // Kẻ ngốc không chết khi bị treo, mất quyền vote
  r = mk(7); g = r.g; g.start(); g.cancel();
  g.order.forEach((u, k) => { setRole(u, k === 0 ? 'fool' : k === 1 ? 'wolf' : 'villager'); });
  g.roleList = { fool: 1, wolf: 1, villager: 5 };
  g.hanged = 'u1'; g.resolveVote();
  assert.ok(g.players.u1.alive && g.players.u1.noVote, 'Kẻ ngốc sống, mất phiếu');
  g.phase = 'vote'; g.candidates = ['u2']; g.votes = {}; g.handle('u1', { type: 'vote', target: 'u2' });
  assert.ok(!g.votes.u1, 'Kẻ ngốc không vote được');
  g.cancel();
  // Sói con chết -> đêm sau cắn 2 người
  r = mk(9); g = r.g; g.start(); g.cancel();
  g.order.forEach((u, k) => { setRole(u, k === 0 ? 'wolfcub' : k === 1 ? 'wolf' : 'villager'); });
  g.roleList = { wolfcub: 1, wolf: 1, villager: 7 };
  g.markDead(['u1'], 'vote');
  assert.ok(g.cubDead);
  g.startNight(); g.cancel();
  assert.ok(g.night.rage, 'đêm sau Sói điên cuồng');
  // Sát thủ thắng một mình
  r = mk(5); g = r.g; g.start(); g.cancel();
  g.order.forEach((u, k) => { setRole(u, k === 0 ? 'assassin' : 'villager'); });
  g.roleList = { assassin: 1, villager: 4 };
  for (const u of ['u3', 'u4', 'u5']) g.players[u].alive = false;
  assert.ok(g.checkWin() && g.winner === 'assassin', 'Sát thủ + 1 dân, không Sói => Sát thủ thắng');
  g.cancel();
  // Thám tử & Cô bé
  r = mk(9); g = r.g; g.start(); g.cancel();
  g.order.forEach((u, k) => { setRole(u, k === 0 ? 'detective' : k === 1 ? 'girl' : k === 2 ? 'wolf' : 'villager'); });
  g.roleList = { detective: 1, girl: 1, wolf: 1, villager: 6 };
  g.phase = 'night'; g.night = { n: 1, steps: ['wolf', 'detective'], idx: 0, closing: false, wolfVotes: {} }; g.step = 'detective';
  g.night.gd = {}; g.handle('u1', { type: 'gact', target: 'u3' });
  assert.strictEqual(g.players.u1.notes.length, 1);
  assert.ok(/CÓ Ma Sói/.test(g.players.u1.notes[0].text), 'Thám tử thấy Sói trong nhóm 3 người');
  g.cancel(); g.night.closing = false; g.step = 'wolf';
  g.handle('u2', { type: 'peek' });
  assert.strictEqual(g.players.u2.peekLog.length, 1);
  g.handle('u2', { type: 'peek' });
  assert.strictEqual(g.players.u2.peekLog.length, 1, 'mỗi đêm nhìn trộm 1 lần');
  g.cancel();
  // 5. Kịch bản, Thị trưởng, Phù thủy già, Pháp sư Sói
  r = mk(16); g = r.g; g.handle(g.hostUid, { type: 'settings', settings: { scenario: 'dienhinh' } });
  g.start(); g.cancel();
  assert.strictEqual(g.order.length, 16);
  assert.strictEqual(Object.values(g.roleList).reduce((a, b) => a + b, 0), 16);
  assert.strictEqual(g.roleList.wolfseer, 1, 'kịch bản Sói điển hình có Pháp sư Sói');
  assert.strictEqual(g.roleList.mayor, 1);
  g.order.forEach((u, k) => { g.players[u].role = k === 0 ? 'mayor' : 'villager'; g.players[u].alive = true; });
  g.phase = 'vote'; g.candidates = ['u2']; g.votes = { u1: 'u2', u3: 'skip' }; g.voteClosing = false;
  g.endVote();
  assert.strictEqual(g.tally.u2, 2, 'Thị trưởng 2 phiếu');
  g.cancel();
  r = mk(9); g = r.g; g.start(); g.cancel();
  g.order.forEach((u, k) => { g.players[u].role = k === 0 ? 'oldhag' : k === 1 ? 'wolfseer' : k === 2 ? 'seer' : 'villager'; g.players[u].alive = true; });
  g.roleList = { oldhag: 1, wolfseer: 1, seer: 1, villager: 6 };
  g.phase = 'night'; g.night = { n: 1, steps: [], idx: 0, wolfVotes: {} }; g.step = 'wolfseer';
  g.handle('u2', { type: 'wseer', target: 'u3' });
  assert.ok(g.players.u2.wsLog[0].isSeer, 'Pháp sư Sói nhận ra Tiên tri');
  g.night.closing = false; g.step = 'oldhag'; g.handle('u1', { type: 'hag', target: 'u5' });
  g.night.wolfTarget = null; g.dawnReveal();
  assert.strictEqual(g.banished, 'u5');
  g.phase = 'discuss';
  assert.strictEqual(g.speakChannel(g.players.u5), 'none', 'bị đuổi thì im lặng');
  g.cancel();
  // 6. vai từ cuốn sách
  const setup = (n, roles) => { r = mk(n); g = r.g; g.start(); g.cancel(); g.order.forEach((u, k) => { g.players[u].role = roles[k] || 'villager'; g.players[u].alive = true; }); g.roleList = {}; for (const u of g.order) g.roleList[g.players[u].role] = (g.roleList[g.players[u].role] || 0) + 1; };
  // Sói trùm -> rage
  setup(9, ['wolfboss', 'wolf']); g.startNight(); g.cancel();
  assert.ok(g.night.rage, 'Sói trùm sống => cắn 2 người');
  // Người cứng cỏi: bị cắn, chết đêm sau
  setup(9, ['wolf', 'tough']); g.startNight(); g.cancel(); g.night.wolfTarget = 'u2'; g.night.gd = {}; g.dawnReveal(); g.cancel();
  assert.ok(g.players.u2.alive && g.players.u2.hurt === 1, 'cứng cỏi còn sống đêm đầu');
  g.day = 2; g.night = { wolfTarget: null, steps: [], gd: {} }; g.dawnReveal(); g.cancel();
  assert.ok(!g.players.u2.alive, 'cứng cỏi chết vào đêm sau');
  // Người bệnh
  setup(9, ['wolf', 'sick']); g.startNight(); g.cancel(); g.night.wolfTarget = 'u2'; g.dawnReveal(); g.cancel();
  assert.ok(g.ext.noBiteNext, 'Sói bị ốm đêm sau');
  g.startNight(); g.cancel(); assert.ok(g.night.noBite);
  // Mẹ trẻ: chết thì người được bảo hộ chết theo
  setup(9, ['mother', 'villager', 'wolf']); g.players.u1.ward = 'u2'; g.markDead(['u1'], 'night');
  assert.ok(!g.players.u2.alive, 'người được bảo hộ chết theo');
  // Nhân bản & Tiên tri tập sự
  setup(9, ['clone', 'hunter', 'seer', 'apprentice', 'wolf']); g.players.u1.cloneOf = 'u2'; g.markDead(['u2'], 'vote');
  assert.strictEqual(g.players.u1.role, 'hunter', 'nhân bản lấy vai');
  g.markDead(['u3'], 'vote'); assert.strictEqual(g.players.u4.role, 'seer', 'tập sự thành tiên tri');
  // Sói cô đơn thắng khi chỉ còn sói
  setup(5, ['lonewolf', 'wolf', 'villager']); for (const u of ['u3', 'u4', 'u5']) g.players[u].alive = false;
  assert.ok(g.checkWin() && g.winner === 'lonewolf');
  // Giáo phái
  setup(5, ['cultleader', 'villager', 'villager']); g.players.u2.cult = true; g.players.u3.cult = true; for (const u of ['u4', 'u5']) g.players[u].alive = false;
  assert.ok(g.checkWin() && g.winner === 'cult');
  // Kẻ phản bội: không bị Tiên tri soi ra Sói, nhưng tính vào phe Sói
  setup(4, ['wolf', 'traitor', 'villager', 'villager']); g.players.u4.alive = false;
  assert.ok(g.checkWin() && g.winner === 'wolf', 'sói + phản bội >= dân');
  // Hoàng tử không bị treo
  setup(9, ['prince']); g.hanged = 'u1'; g.resolveVote(); g.cancel();
  assert.ok(g.players.u1.alive && g.players.u1.revealed);
  // Sói đầu đàn biến người bị cắn thành Sói
  setup(9, ['alpha', 'wolf', 'villager']); g.ext.wolfDied = true; g.startNight(); g.cancel(); g.night.convert = true; g.night.wolfTarget = 'u3'; g.dawnReveal(); g.cancel();
  assert.strictEqual(g.players.u3.role, 'wolf'); assert.ok(g.players.u3.alive);
  // Kẻ phá rối: ngày mai bỏ phiếu 2 lần
  setup(9, ['rabble', 'wolf']); g.startNight(); g.cancel(); g.ext.doubleNext = true; g.night.wolfTarget = null; g.dawnReveal(); g.cancel();
  assert.strictEqual(g.ext.doubleLeft, 1);
console.log('✅ LUẬT MỚI ĐÚNG');
  process.exit(0);
})().catch((e) => { console.error('❌', e); process.exit(1); });
