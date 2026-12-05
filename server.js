'use strict';
/**
 * SERVER MA SÓI – không cần npm install (chỉ dùng module có sẵn của Node).
 *  - Phục vụ file tĩnh trong /public
 *  - SSE (/api/events) đẩy trạng thái + tín hiệu WebRTC xuống trình duyệt
 *  - POST (/api/*) nhận hành động của người chơi
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Room, newCode } = require('./game');
const board = require('./board');

const PORT = process.env.PORT || 3000;
const SPEED = parseFloat(process.env.GAME_SPEED || '1');
const MAX_PLAYERS = parseInt(process.env.MAX_PLAYERS || '18', 10);
const MIN_PLAYERS = parseInt(process.env.MIN_PLAYERS || '4', 10);
const MAX_ROOMS = 200;
const QUICK_MIN = parseInt(process.env.QUICK_MIN || '6', 10); // số người tối thiểu để phòng Chơi nhanh đếm ngược

const mkRoom = (code, pub) => new Room(code, { speed: SPEED, maxPlayers: MAX_PLAYERS, minPlayers: MIN_PLAYERS, public: pub, autoMin: QUICK_MIN, onGameEnd: (r) => board.add(r) });

let ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
if (process.env.ICE_SERVERS) {
  try { ICE_SERVERS = JSON.parse(process.env.ICE_SERVERS); } catch (e) { console.error('ICE_SERVERS không phải JSON hợp lệ, dùng STUN mặc định.'); }
}

const rooms = new Map();
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 30000) { reject(new Error('too big')); req.destroy(); }
    });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const cleanName = (s) => String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);

function auth(body) {
  const room = rooms.get(String(body.code || '').toUpperCase());
  const p = room && room.players.get(body.pid);
  if (!room || !p || p.token !== body.token) return {};
  return { room, p };
}

async function api(req, res, url) {
  const route = url.pathname;

  if (route === '/api/config') return json(res, 200, { iceServers: ICE_SERVERS, maxPlayers: MAX_PLAYERS });
  if (route === '/api/top') return json(res, 200, board.top());
  if (route === '/api/room') {
    const code = String(url.searchParams.get('code') || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) return json(res, 404, { exists: false });
    return json(res, 200, { exists: true, code, players: room.order.length, max: room.maxPlayers, phase: room.phase, joinable: room.phase === 'lobby' && room.order.length < room.maxPlayers, public: room.public });
  }

  if (route === '/api/events' && req.method === 'GET') {
    const q = Object.fromEntries(url.searchParams);
    const { room, p } = auth({ code: q.code, pid: q.pid, token: q.token });
    if (!room) { res.writeHead(404); return res.end('room not found'); }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 1500\n\n');
    room.attach(p, res);
    const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { /* đóng */ } }, 15000);
    req.on('close', () => { clearInterval(ka); room.detach(p, res); });
    return undefined;
  }

  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  let body;
  try { body = await readBody(req); } catch (e) { return json(res, 400, { error: 'Dữ liệu không hợp lệ' }); }

  if (route === '/api/create') {
    const name = cleanName(body.name);
    if (!name) return json(res, 400, { error: 'Hãy nhập tên của bạn.' });
    if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'Máy chủ đang đầy phòng, thử lại sau.' });
    const code = newCode(rooms);
    const room = mkRoom(code, false);
    rooms.set(code, room);
    const p = room.addPlayer(name, body.tk);
    return json(res, 200, { code, pid: p.id, token: p.token });
  }

  // CHƠI NHANH: vào phòng công khai còn chỗ, không có thì mở phòng mới
  if (route === '/api/quick') {
    const name = cleanName(body.name);
    if (!name) return json(res, 400, { error: 'Hãy nhập tên của bạn.' });
    const taken = (r) => [...r.players.values()].some((x) => x.name.toLowerCase() === name.toLowerCase() || (body.tk && x.tk === body.tk));
    let room = [...rooms.values()]
      .filter((r) => r.public && r.phase === 'lobby' && r.order.length < r.maxPlayers && !taken(r))
      .sort((a, b) => b.order.length - a.order.length)[0];
    if (!room) {
      if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'Máy chủ đang đầy phòng, thử lại sau.' });
      const code = newCode(rooms);
      room = mkRoom(code, true);
      rooms.set(code, room);
    }
    const p = room.addPlayer(name, body.tk);
    return json(res, 200, { code: room.code, pid: p.id, token: p.token });
  }

  if (route === '/api/join') {
    const room = rooms.get(String(body.code || '').toUpperCase().trim());
    const name = cleanName(body.name);
    if (!room) return json(res, 404, { error: 'Không tìm thấy phòng. Kiểm tra lại mã phòng.' });
    if (!name) return json(res, 400, { error: 'Hãy nhập tên của bạn.' });
    const mine = body.tk && [...room.players.values()].find((x) => x.tk === body.tk);
    if (mine) return json(res, 200, { code: room.code, pid: mine.id, token: mine.token, rejoin: true });
    const same = [...room.players.values()].find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same) {
      if (!same.connected) return json(res, 200, { code: room.code, pid: same.id, token: same.token, rejoin: true });
      return json(res, 409, { error: 'Tên này đang có người dùng. Hãy đổi tên khác.' });
    }
    if (room.phase !== 'lobby') return json(res, 409, { error: 'Ván đã bắt đầu. Đợi ván sau nhé!' });
    if (room.order.length >= room.maxPlayers) return json(res, 409, { error: `Phòng đã đủ ${room.maxPlayers} người.` });
    const p = room.addPlayer(name, body.tk);
    return json(res, 200, { code: room.code, pid: p.id, token: p.token });
  }

  const { room, p } = auth(body);
  if (!room) return json(res, 401, { error: 'Phiên đã hết hạn, hãy vào lại phòng.' });

  if (route === '/api/action') {
    const err = room.handle(p, body.msg || {});
    return json(res, 200, { ok: !err, error: err || undefined });
  }
  if (route === '/api/chat') {
    room.chat(p, body.text);
    return json(res, 200, { ok: true });
  }
  if (route === '/api/signal') {
    const to = room.players.get(body.to);
    if (to && to.connected) room.send(to.id, 'signal', { from: p.id, data: body.data });
    return json(res, 200, { ok: true });
  }
  if (route === '/api/leave') {
    if (room.phase === 'lobby') room.removePlayer(p.id);
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'not found' });
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') return json(res, 200, { ok: true, rooms: rooms.size });
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => { console.error(e); if (!res.headersSent) json(res, 500, { error: 'Lỗi máy chủ' }); });
    return;
  }
  serveStatic(req, res, url);
});

// Dọn phòng bỏ hoang (không hoạt động > 45 phút hoặc không còn ai online > 10 phút)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const online = [...room.players.values()].some((p) => p.connected);
    if (now - room.lastActive > 45 * 60000 || (!online && now - room.lastActive > 10 * 60000)) {
      clearTimeout(room.timer);
      rooms.delete(code);
    }
  }
}, 60000).unref();

if (require.main === module) {
  server.listen(PORT, () => console.log(`🐺 Ma Sói đang chạy tại http://localhost:${PORT}  (tối đa ${MAX_PLAYERS} người/phòng)`));
}
module.exports = { server, rooms };
