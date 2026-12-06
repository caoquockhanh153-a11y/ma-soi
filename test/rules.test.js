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
  console.log('✅ LUẬT MỚI ĐÚNG');
  process.exit(0);
})().catch((e) => { console.error('❌', e); process.exit(1); });
