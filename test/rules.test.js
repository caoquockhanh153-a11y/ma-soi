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
  g.handle('u1', { type: 'detective', a: 'u3', b: 'u4' });
  assert.strictEqual(g.players.u1.detLog.length, 1);
  assert.strictEqual(g.players.u1.detLog[0].same, false, 'Sói khác phe Dân');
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
console.log('✅ LUẬT MỚI ĐÚNG');
  process.exit(0);
})().catch((e) => { console.error('❌', e); process.exit(1); });
