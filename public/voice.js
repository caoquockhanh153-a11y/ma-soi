'use strict';
/**
 * VOICE CHAT – WebRTC mesh (mỗi người nối trực tiếp với mọi người, chỉ gửi âm thanh).
 * Server (game.js) quyết định:
 *   - speak  : mic của mình có được phát không
 *   - hear[] : những ai mình được nghe
 * File này chỉ việc BẬT/TẮT theo lệnh đó.
 */
const Voice = (() => {
  let iceServers = [], myId = null, sendSignal = null;
  let stream = null, micTrack = null;
  let canSpeak = true, selfMuted = false, hearSet = new Set(), hearAll = true, deafened = false, blocked = false, lastErr = '';
  const peers = new Map();
  const known = new Set();
  const levels = {};
  let actx = null, localAn = null;
  let hasMic = false;
  const listeners = { status: () => {} };

  function ac() {
    if (!actx) { const A = window.AudioContext || window.webkitAudioContext; if (A) actx = new A(); }
    if (actx && actx.state !== 'running') actx.resume().catch(() => {});
    return actx;
  }

  function rms(an, buf) {
    an.getByteTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / buf.length) * 4);
  }

  function analyser(mediaStream) {
    const c = ac();
    if (!c) return null;
    try {
      const src = c.createMediaStreamSource(mediaStream);
      const an = c.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      return { an, buf: new Uint8Array(an.fftSize) };
    } catch (e) { return null; }
  }

  // Nếu có khoá TURN (Metered) trong ice-config.js thì lấy máy chủ chuyển tiếp riêng – ổn định hơn hẳn máy chủ miễn phí công cộng.
  let turnLoaded = false;
  async function loadTurn() {
    if (turnLoaded) return; turnLoaded = true;
    try { // TURN của Cloudflare qua máy chủ của mình (nếu đã cài trên Render)
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch('/api/ice', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(tm);
      const cf = r.ok ? await r.json() : [];
      if (Array.isArray(cf) && cf.length) iceServers = cf.concat(iceServers.filter((x) => !/openrelay/.test(JSON.stringify(x))));
    } catch (e) { /* không có Cloudflare thì dùng cái khác */ }
    const t = window.TURN;   // cách mới: dán tên đăng nhập + mật khẩu từ Metered
    if (t && t.username && t.credential) {
      iceServers = iceServers.filter((x) => !/openrelay/.test(JSON.stringify(x))).concat([
        { urls: 'stun:stun.relay.metered.ca:80' },
        { urls: ['turn:global.relay.metered.ca:80', 'turn:global.relay.metered.ca:80?transport=tcp', 'turn:global.relay.metered.ca:443', 'turns:global.relay.metered.ca:443?transport=tcp'], username: t.username, credential: t.credential },
      ]);
      return;
    }
    const m = window.METERED;
    if (!m || !m.app || !m.key) return;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://${m.app}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(m.key)}`, { signal: ctl.signal });
      clearTimeout(t);
      const list = await r.json();
      if (Array.isArray(list) && list.length) iceServers = list.concat(iceServers.filter((x) => !/openrelay/.test(JSON.stringify(x))));
    } catch (e) { console.warn('Không lấy được TURN riêng:', e); }
  }

  async function start(cfg) {
    iceServers = cfg.iceServers && cfg.iceServers.length ? cfg.iceServers : [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302', 'stun:stun3.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
      // máy chủ chuyển tiếp miễn phí dự phòng (giúp nói chuyện qua 4G / mạng công ty). Nếu vẫn lỗi, hãy dùng TURN riêng (xem HUONG_DAN).
      { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turns:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
    ];
    myId = cfg.myId;
    sendSignal = cfg.signal;
    await loadTurn();
    if (stream) return true;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Trình duyệt không hỗ trợ micro (cần https).');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      } catch (e1) {
        if (e1 && (e1.name === 'NotAllowedError' || e1.name === 'SecurityError')) throw e1;
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); // thử lại cách đơn giản nhất
      }
      micTrack = stream.getAudioTracks()[0];
      hasMic = true;
      localAn = analyser(stream);
      applyMic();
      watchTrack();
      rebuildAll(); // người vào phòng trước khi bật mic: dựng lại kết nối để mic gửi đi được
      listeners.status();
      return true;
    } catch (e) {
      console.warn('Không mở được micro:', e);
      lastErr = (e && e.name) || String(e);
      hasMic = false;
      listeners.status(e);
      return false;
    }
  }

  function tryPlay(a) {
    const r = a.play();
    if (r && r.catch) r.then(() => { if (blocked) { blocked = false; listeners.status(); } }).catch(() => { if (!blocked) { blocked = true; listeners.status(); } });
  }

  function applyMic() { if (micTrack) micTrack.enabled = canSpeak && !selfMuted; }

  function applyHear() {
    for (const [id, p] of peers) if (p.audio) p.audio.muted = deafened || !(hearAll || hearSet.has(id));
  }

  /* ---------- Kết nối ---------- */
  function makePeer(id) {
    const prevTries = peers.has(id) ? peers.get(id).tries : 0;
    close(id);
    const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4, bundlePolicy: 'max-bundle' });
    const entry = { pc, pending: [], audio: null, an: null, failTimer: null, t0: Date.now(), tries: prevTries || 0 };
    peers.set(id, entry);
    if (stream) stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    else pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = (e) => { if (e.candidate) sendSignal(id, { candidate: e.candidate }); };
    pc.ontrack = (e) => {
      const ms = e.streams[0] || new MediaStream([e.track]);
      if (!entry.audio) {
        const a = document.createElement('audio');
        a.autoplay = true; a.playsInline = true; a.style.display = 'none';
        document.body.appendChild(a);
        entry.audio = a;
      }
      entry.audio.srcObject = ms;
      entry.audio.muted = deafened || !(hearAll || hearSet.has(id));
      entry.audio.volume = 1;
      tryPlay(entry.audio);
      entry.an = analyser(ms);
      e.track.onunmute = () => tryPlay(entry.audio);
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      clearTimeout(entry.failTimer);
      if (s === 'failed' || s === 'disconnected') {
        entry.failTimer = setTimeout(() => {
          if (!peers.has(id) || peers.get(id) !== entry) return;
          if (pc.connectionState === 'connected') return;
          if (myId < id) { makePeer(id); offer(id); } else { makePeer(id); sendSignal(id, { reset: true }); }
        }, s === 'failed' ? 500 : 5000);
      }
      listeners.status();
    };
    return entry;
  }

  async function offer(id) {
    const e = peers.get(id) || makePeer(id);
    try {
      const o = await e.pc.createOffer();
      o.sdp = dtx(o.sdp);
      await e.pc.setLocalDescription(o);
      sendSignal(id, { sdp: e.pc.localDescription });
      limitBitrate(e.pc);
    } catch (err) { console.warn('offer', err); }
  }

  function dtx(sdp) { return sdp.replace(/a=fmtp:(\d+) (.*minptime=10[^\r\n]*)/g, (m, pt, rest) => (/usedtx/.test(rest) ? m : `a=fmtp:${pt} ${rest};usedtx=1;cbr=0`)); }

  function limitBitrate(pc) {
    try {
      pc.getSenders().forEach((s) => {
        if (!s.track) return;
        const p = s.getParameters();
        if (!p.encodings || !p.encodings.length) p.encodings = [{}];
        p.encodings[0].maxBitrate = 24000;
        s.setParameters(p).catch(() => {});
      });
    } catch (e) { /* trình duyệt không hỗ trợ */ }
  }

  function peerUp(id) {
    if (id === myId || !window.RTCPeerConnection) return;
    known.add(id);
    if (myId < id) { makePeer(id); offer(id); return; }       // id nhỏ hơn là bên gọi → tránh va chạm
    const ex = peers.get(id);                                   // bên nghe: giữ kết nối nếu đã có (offer có thể đến trước)
    if (!ex || ex.pc.signalingState === 'closed' || ex.pc.connectionState === 'failed') makePeer(id);
  }

  function ensurePeer(id) {
    const p = peers.get(id);
    if (p && ['connected', 'connecting', 'new'].includes(p.pc.connectionState)) return;
    peerUp(id);
  }

  function close(id) {
    const p = peers.get(id);
    if (!p) return;
    clearTimeout(p.failTimer);
    try { p.pc.close(); } catch (e) { /* */ }
    if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
    peers.delete(id);
    levels[id] = 0;
  }

  async function onSignal(from, data) {
    if (from === myId || !window.RTCPeerConnection) return;
    try {
      if (data.reset) { if (myId < from) { makePeer(from); offer(from); } return; }
      let e = peers.get(from);
      if (data.sdp) {
        if (data.sdp.type === 'offer') {
          if (!e || e.pc.remoteDescription) e = makePeer(from);
          await e.pc.setRemoteDescription(data.sdp);
          for (const c of e.pending) await e.pc.addIceCandidate(c).catch(() => {});
          e.pending = [];
          const ans = await e.pc.createAnswer();
          ans.sdp = dtx(ans.sdp);
          await e.pc.setLocalDescription(ans);
          sendSignal(from, { sdp: e.pc.localDescription });
          limitBitrate(e.pc);
        } else if (data.sdp.type === 'answer' && e && e.pc.signalingState === 'have-local-offer') {
          await e.pc.setRemoteDescription(data.sdp);
          for (const c of e.pending) await e.pc.addIceCandidate(c).catch(() => {});
          e.pending = [];
        }
      } else if (data.candidate) {
        if (!e) e = makePeer(from);
        if (e.pc.remoteDescription) await e.pc.addIceCandidate(data.candidate).catch(() => {});
        else e.pending.push(data.candidate);
      }
    } catch (err) { console.warn('signal', err); }
  }

  /* ---------- Tự phục hồi ---------- */
  function rebuildOne(id) {
    if (!window.RTCPeerConnection || id === myId) return;
    const e = peers.get(id); const tries = e ? e.tries + 1 : 1;
    if (myId < id) { makePeer(id); offer(id); } else { makePeer(id); sendSignal(id, { reset: true }); }
    const n = peers.get(id); if (n) n.tries = tries;
  }
  function rebuildAll() { for (const id of [...known]) rebuildOne(id); }

  // Mic bị hệ điều hành ngắt (khoá màn hình, cuộc gọi đến…) → xin lại và gắn vào mọi kết nối
  let reacq = false;
  async function reacquire() {
    if (reacq || !hasMic || (micTrack && micTrack.readyState === 'live')) return;
    reacq = true;
    try {
      const ns = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      const nt = ns.getAudioTracks()[0];
      stream = ns; micTrack = nt; localAn = analyser(ns); applyMic();
      for (const p of peers.values()) for (const sd of p.pc.getSenders()) if (sd.track && sd.track.kind === 'audio') sd.replaceTrack(nt).catch(() => {});
      watchTrack();
    } catch (e) { console.warn('xin lại mic lỗi', e); }
    reacq = false;
  }
  function watchTrack() { if (micTrack) micTrack.onended = () => setTimeout(reacquire, 300); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { reacquire(); for (const p of peers.values()) if (p.audio) tryPlay(p.audio); } });

  // Canh gác 3 giây/lần: kết nối nào kẹt thì dựng lại; tiếng nào bị trình duyệt chặn thì phát lại
  setInterval(() => {
    if (!myId || !sendSignal) return;
    for (const id of known) {
      const e = peers.get(id);
      if (!e) { rebuildOne(id); continue; }
      const st = e.pc.connectionState;
      if (st === 'connected') { e.tries = 0; if (e.audio && e.audio.paused && !blocked) tryPlay(e.audio); continue; }
      const wait = Math.min(8000 + e.tries * 4000, 24000);
      if (Date.now() - e.t0 > wait) rebuildOne(id);
    }
  }, 3000);

  /* ---------- Vòng lặp đo mức âm (hiện ai đang nói) ---------- */
  setInterval(() => {
    if (localAn) levels[myId] = micTrack && micTrack.enabled ? rms(localAn.an, localAn.buf) : 0;
    for (const [id, p] of peers) levels[id] = p.an && (hearAll || hearSet.has(id)) && !deafened ? rms(p.an.an, p.an.buf) : 0;
  }, 90);

  return {
    start, peerUp, ensurePeer, peerDown: (id) => { known.delete(id); close(id); }, onSignal, levels,
    setPolicy(speak, hear, totalOthers) { canSpeak = !!speak; hearSet = new Set(hear); hearAll = totalOthers > 0 && hearSet.size >= totalOthers; applyMic(); applyHear(); },
    setSelfMute(m) { selfMuted = m; applyMic(); },
    setDeafen(d) { deafened = d; applyHear(); },
    get hasMic() { return hasMic; },
    get selfMuted() { return selfMuted; },
    onStatus(fn) { listeners.status = fn; },
    unlock() { ac(); for (const p of peers.values()) if (p.audio) tryPlay(p.audio); },
    get blocked() { return blocked; },
    get lastError() { return lastErr; },
    states() { const o = {}; for (const [id, p] of peers) o[id] = p.pc.connectionState === 'connected' ? 'ok' : p.pc.connectionState === 'failed' ? 'bad' : 'wait'; return o; },
    connectedCount() { let n = 0; for (const p of peers.values()) if (p.pc.connectionState === 'connected') n++; return n; },
    peerCount() { return peers.size; },
    stop() { for (const id of [...peers.keys()]) close(id); if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; hasMic = false; hearAll = true; },
  };
})();
