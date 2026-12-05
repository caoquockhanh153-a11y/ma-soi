'use strict';
/**
 * Mô phỏng nhiều ván Ma Sói với bot (không cần trình duyệt).
 * Chạy:  node test/sim.js        (hoặc npm test)
 */
process.env.GAME_SPEED = '0.02';
process.env.MIN_PLAYERS = '4';
process.env.BOARD_MIN = '4';
process.env.QUICK_MIN = '6';
process.env.DATA_DIR = require('os').tmpdir() + '/masoi-test-' + Date.now();
const { server } = require('../server');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let base;

async function post(route, body) {
  const r = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

class Bot {
  constructor(name, game) { this.name = name; this.game = game; this.S = null; this.done = new Set(); this.events = 0; }
  async join(code, mode) {
    const tk = 'tk-' + this.name;
    const r = mode === 'quick' ? await post('/api/quick', { name: this.name, tk })
      : code ? await post('/api/join', { code, name: this.name, tk }) : await post('/api/create', { name: this.name, tk });
    Object.assign(this, r);
    this.listen();
    return r;
  }
  async listen() {
    const res = await fetch(`${base}/api/events?code=${this.code}&pid=${this.pid}&token=${this.token}`);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const ev = /event: (\w+)/.exec(chunk);
        const dat = /data: (.*)/.exec(chunk);
        if (ev && dat && ev[1] === 'state') { this.S = JSON.parse(dat[1]); this.events++; this.think(); }
      }
    }
  }
  act(msg) { return post('/api/action', { code: this.code, pid: this.pid, token: this.token, msg }); }
  once(key, fn) { if (this.done.has(key)) return; this.done.add(key); setTimeout(fn, 10 + Math.random() * 60); }
  think() {
    const S = this.S;
    if (!S || !S.me) return;
    this.game.observe(this, S);
    const a = S.me.act;
    if (!a) return;
    const others = S.players.filter((p) => p.alive && p.id !== this.pid);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const k = `${S.day}-${S.phase}-${S.step}-${a.kind}`;
    switch (a.kind) {
      case 'cupid': this.once(k, () => { const two = [...others].sort(() => Math.random() - 0.5).slice(0, 2); this.act({ type: 'cupid', a: two[0].id, b: two[1].id }); }); break;
      case 'guard': this.once(k, () => { const c = S.players.filter((p) => p.alive && p.id !== a.banned); this.act({ type: 'guard', target: pick(c).id }); }); break;
      case 'wolf': this.once(k, () => this.act({ type: 'wolfvote', target: pick(others.filter((p) => p.role !== 'wolf')).id })); break;
      case 'seer': this.once(k, () => this.act({ type: 'seer', target: pick(others).id })); break;
      case 'witch':
        this.once(k, async () => {
          if (a.victim && a.hasSave && Math.random() < 0.7) await this.act({ type: 'witch_save' });
          if (a.hasPoison && Math.random() < 0.4) await this.act({ type: 'witch_poison', target: pick(others).id });
          await this.act({ type: 'witch_done' });
        });
        break;
      case 'hunter': this.once(k, () => this.act({ type: 'hunter', target: pick(others).id })); break;
      case 'discuss':
        this.once(k, () => { this.act({ type: 'accuse', target: pick(others).id }); if (Math.random() < 0.5) this.act({ type: 'ready' }); });
        break;
      case 'defense': this.once(k, () => this.act({ type: 'enddefense' })); break;
      case 'vote': this.once(k, () => this.act({ type: 'vote', target: Math.random() < 0.15 ? 'skip' : pick(S.candidates) })); break;
      default: break;
    }
  }
}

class Game {
  constructor(n) { this.n = n; this.bots = []; this.phases = new Set(); this.problems = []; this.over = null; }
  observe(bot, S) {
    this.phases.add(S.phase);
    // --- kiểm tra kênh giọng nói ---
    const me = S.me;
    if (S.phase === 'night') {
      if (!S.me.alive || S.speak === 'none') { /* ok */ }
      if (S.hear.length && me.alive && me.role !== 'wolf') this.problems.push(`đêm mà dân ${me.name} nghe thấy ${S.hear.length} người`);
      if (S.hear.length && me.alive && me.role === 'wolf' && S.step !== 'wolf') this.problems.push(`sói ${me.name} nghe được ngoài lượt Sói`);
    }
    if (S.phase === 'discuss' && me.alive) {
      const deadHeard = S.hear.filter((id) => !S.players.find((p) => p.id === id).alive);
      if (deadHeard.length) this.problems.push(`người sống nghe thấy người chết`);
    }
    if (S.phase === 'defense' && me.alive && S.hear.length > 1) this.problems.push(`bào chữa mà nghe ${S.hear.length} người`);
    if (S.phase === 'over' && !this.over) this.over = S.winner;
    // --- rò rỉ vai trò ---
    if (me.alive && S.phase !== 'over') {
      for (const p of S.players) {
        if (p.id !== me.id && p.role && p.alive && !(me.role === 'wolf' && p.role === 'wolf')) this.problems.push(`${me.name} thấy vai của người đang sống ${p.name}`);
      }
    }
  }
}

async function runGame(n) {
  const g = new Game(n);
  const host = new Bot('Bot1', g);
  const r = await host.join();
  g.bots.push(host);
  for (let i = 2; i <= n; i++) { const b = new Bot('Bot' + i, g); await b.join(r.code); g.bots.push(b); }
  await sleep(200);
  await host.act({ type: 'settings', settings: { discuss: 120, defense: 25, vote: 30, nightStep: 25, wolfStep: 40 } });
  const res = await host.act({ type: 'start' });
  if (!res.ok) throw new Error('Không start được: ' + res.error);
  const t0 = Date.now();
  while (!g.over && Date.now() - t0 < 120000) await sleep(100);
  return { n, winner: g.over, secs: ((Date.now() - t0) / 1000).toFixed(1), phases: [...g.phases].join(','), problems: [...new Set(g.problems)].slice(0, 5), roles: host.S && host.S.roleList };
}

async function runQuick(n) {
  const g = new Game(n);
  const bots = [];
  let code = null;
  for (let i = 1; i <= n; i++) { const b = new Bot('Q' + i, g); const r = await b.join(null, 'quick'); if (code && r.code !== code) throw new Error('Chơi nhanh phải ghép cùng một phòng'); code = r.code; bots.push(b); }
  const pv = await (await fetch(`${base}/api/room?code=${code}`)).json();
  if (!pv.exists || pv.players !== n || !pv.public) throw new Error('Xem trước phòng sai: ' + JSON.stringify(pv));
  const t0 = Date.now();
  while (!g.over && Date.now() - t0 < 120000) await sleep(100); // phòng tự đếm ngược rồi tự bắt đầu
  return { quick: n, winner: g.over, secs: ((Date.now() - t0) / 1000).toFixed(1), problems: [...new Set(g.problems)].slice(0, 5) };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
  let failed = false;
  const nf = await fetch(`${base}/api/room?code=ZZZZ`);
  if (nf.status !== 404) { console.log('❌ /api/room phải trả 404 khi không có phòng'); failed = true; }
  const qk = await runQuick(8);
  console.log(JSON.stringify(qk));
  if (!qk.winner || qk.problems.length) failed = true;
  for (const n of [4, 7, 12, 18, 18, 9]) {
    const out = await runGame(n);
    console.log(JSON.stringify(out));
    if (!out.winner || out.problems.length) failed = true;
  }
  await sleep(800);
  const top = await (await fetch(`${base}/api/top`)).json();
  console.log('bảng xếp hạng:', top.top.length, 'người, đầu bảng:', JSON.stringify(top.top[0]));
  if (!top.top.length) { console.log('❌ Bảng xếp hạng trống'); failed = true; }
  console.log(failed ? '❌ CÓ LỖI' : '✅ TẤT CẢ VÁN CHẠY ĐÚNG');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
