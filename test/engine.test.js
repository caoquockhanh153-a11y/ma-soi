'use strict';
/** Kiểm thử engine bằng bot (không cần Firebase). Chạy: node test/engine.test.js */
const { Game, ROLES, isWolfSide } = require('../public/engine.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(n, opts = {}) {
  const problems = [], phases = new Set(), fxSeen = new Set();
  let last = null, over = null;
  const done = new Set();
  const io = {
    now: () => Date.now(),
    publish: (b) => { last = b; setImmediate(think); },
    fx: (f) => { if (f.sfx) fxSeen.add(f.sfx); },
    chat: () => {}, toast: () => {}, lobby: () => {}, snapshot: () => {},
  };
  const g = new Game('TEST', io, { speed: 0.02, minPlayers: 4, hostUid: 'u1', public: !!opts.pub, autoMin: 6 });
  if (opts.allRoles) Object.assign(g.settings.roles, { elder: true, tanner: true, assassin: true, girl: true, detective: true, cursed: true, fool: true, wolfcub: true, wolfseer: true, oldhag: true, mayor: true, lycan: true, prince: true, tough: true, sick: true, mother: true, twin: true, admirer: true, mystic: true, aura: true, apprentice: true, pacifist: true, priest: true, enchanter: true, huntress: true, clone: true, rabble: true, cultleader: true, wolfboss: true, alpha: true, lonewolf: true, vegwolf: true, traitor: true });
  const uids = Array.from({ length: n }, (_, i) => 'u' + (i + 1));
  uids.forEach((u, i) => g.addPlayer(u, 'Bot' + (i + 1), null, i));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function once(key, fn) { if (done.has(key)) return; done.add(key); setTimeout(fn, 5 + Math.random() * 40); }
  function think() {
    if (!last) return;
    const { pub, priv } = last;
    phases.add(pub.phase);
    if (pub.phase === 'over') over = pub.winner;
    const P = Object.values(pub.players);
    for (const uid of uids) {
      const me = priv[uid];
      if (!me) continue;
      // ---- kiểm tra rò rỉ ----
      if (pub.phase === 'night' && me.alive) {
        if (!isWolfSide(me) && me.hear.length) problems.push(`đêm mà dân nghe được ${me.hear.length}`);
        if (isWolfSide(me) && pub.step !== 'wolf' && me.hear.length) problems.push('sói nghe ngoài lượt');
      }
      if (pub.phase === 'discuss' && me.alive && me.hear.some((h) => !pub.players[h].alive)) problems.push('sống nghe chết');
      if (pub.phase === 'defense' && me.alive && me.hear.length > 1) problems.push('bào chữa nghe >1');
      if (me.alive && pub.phase !== 'over') for (const [u, r] of Object.entries(me.roles)) if (u !== uid && pub.players[u].alive && !(isWolfSide(me) && isWolfSide({ role: r }))) problems.push('lộ vai người sống');
      if (pub.phase === 'night' && me.role !== 'wolf') for (const p of P) if (p.alive && p.role) problems.push('pub lộ vai người sống');
      if (pub.phase === 'night' && pub.deadline && !me.act) { /* deadline công khai ban đêm là rò rỉ */ problems.push('deadline đêm lộ'); }
      // ---- hành động bot ----
      const a = me.act;
      if (!a) continue;
      const others = P.filter((p) => p.alive && p.uid !== uid);
      const k = `${pub.day}-${pub.phase}-${pub.step}-${pub.speakerId}-${uid}-${a.kind}`;
      const act = (m) => g.handle(uid, m);
      switch (a.kind) {
        case 'cupid': once(k, () => { const t = others.sort(() => Math.random() - 0.5).slice(0, 2); act({ type: 'cupid', a: t[0].uid, b: t[1].uid }); }); break;
        case 'guard': once(k, () => act({ type: 'guard', target: pick(P.filter((p) => p.alive && p.uid !== a.banned)).uid })); break;
        case 'wolf': once(k, () => act({ type: 'wolfvote', target: pick(others.filter((p) => !priv[uid].roles[p.uid])).uid })); break;
        case 'seer': once(k, () => act({ type: 'seer', target: pick(others).uid })); break;
        case 'witch': once(k, () => { if (a.victim && a.hasSave && Math.random() < 0.7) act({ type: 'witch_save' }); if (a.hasPoison && Math.random() < 0.4) act({ type: 'witch_poison', target: pick(others).uid }); act({ type: 'witch_done' }); }); break;
        case 'wolfseer': once(k, () => act({ type: 'wseer', target: pick(others).uid })); break;
        case 'oldhag': once(k, () => act({ type: 'hag', target: pick(others).uid })); break;
        case 'girl': once(k, () => act({ type: 'peek' })); break;
        case 'assassin': once(k, () => act({ type: 'assassin', target: pick(others).uid })); break;
        case 'gen': once(k + me.act.step, () => act(me.act.pick ? { type: 'gact', target: pick(others).uid } : { type: 'gact' })); break;
        case 'hunter': once(k, () => act({ type: 'hunter', target: pick(others).uid })); break;
        case 'discuss': once(k, () => { act({ type: 'accuse', target: pick(others).uid, kind: 'lie', reason: 'noi doi mau thuan' }); if (Math.random() < 0.4) act({ type: 'ready' }); }); break;
        case 'defense': once(k, () => act({ type: 'enddefense' })); break;
        case 'vote': once(k, () => act({ type: 'vote', target: Math.random() < 0.15 ? 'skip' : pick(pub.candidates) })); break;
        default: break;
      }
    }
  }
  if (opts.pub) {
    for (let i = 0; i < 80 && !over; i++) await sleep(250);
  } else {
    const r = g.start();
    if (r) throw new Error('không start được: ' + r);
    // kiểm thử lưu / khôi phục giữa chừng (đổi chủ phòng)
    setTimeout(() => {
      if (g.phase === 'over') return;
      const snap = g.snapshot();
      const g2 = new Game('TEST', io, { speed: 0.02, minPlayers: 4, hostUid: 'u1' });
      g.destroy();
      g2.restore(JSON.parse(JSON.stringify(JSON.parse(snap)))); // qua JSON như RTDB
      g2.hostUid = 'u1';
      Object.assign(g, { handle: g2.handle.bind(g2) });
      g2.io = io; last = null; g2.dirty();
      g._g2 = g2;
    }, 400);
    for (let i = 0; i < 400 && !over; i++) await sleep(100);
  }
  return { n, winner: over, phases: [...phases].join(','), fx: fxSeen.size, problems: [...new Set(problems)].slice(0, 5) };
}

(async () => {
  let failed = false;
  for (const n of (process.env.QUICK ? [] : [4, 7, 12, 18, 18, 9])) {
    const o = await run(n);
    console.log(JSON.stringify(o));
    if (!o.winner || o.problems.length) failed = true;
  }
  for (const n of (process.env.N ? process.env.N.split(',').map(Number) : [9, 14, 18])) { const o = await run(n, { allRoles: true }); console.log('đủ vai', JSON.stringify(o)); if (!o.winner || o.problems.length) failed = true; }
  const q = await run(8, { pub: true });
  console.log('phòng công khai tự bắt đầu:', JSON.stringify(q));
  if (!q.winner || q.problems.length) failed = true;
  console.log(failed ? '❌ CÓ LỖI' : '✅ ENGINE ĐÚNG');
  process.exit(failed ? 1 : 0);
})();
