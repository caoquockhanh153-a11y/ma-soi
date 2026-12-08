'use strict';
/**
 * ÂM THANH – toàn bộ được TỔNG HỢP bằng Web Audio API (không cần file mp3, không dính bản quyền).
 * Sfx.play('kill') / Sfx.ambience('night') / Say.speak('Trời tối rồi')
 */
const Sfx = (() => {
  let ctx = null, master, dry, wet, noiseBuf, amb = null, volume = 1, muted = false, ambVol = 1;
  let LITE = localStorage.getItem('masoi-lite') ? localStorage.getItem('masoi-lite') === '1' : (navigator.hardwareConcurrency || 4) <= 4; // máy yếu: bỏ hồi âm
  const LOUD = 2.0;               // hệ số nhân độ to cho mọi hiệu ứng
  const samples = {};             // file âm thanh thật (nếu bạn bỏ vào /sounds)

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24; comp.knee.value = 10; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.22;
    const makeup = ctx.createGain(); makeup.gain.value = 3.6; // khuếch đại bù => nghe rõ cả khi không đeo tai nghe
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); }
    shaper.curve = curve;
    master.connect(comp); comp.connect(makeup); makeup.connect(shaper); shaper.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    // hồi âm (reverb) cho cảm giác hang động / làng hoang
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.1), imp = ctx.createBuffer(1, len, ctx.sampleRate); // hồi âm ngắn + mono => nhẹ CPU
    const d0 = imp.getChannelData(0);
    for (let i = 0; i < len; i++) d0[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    conv.buffer = imp;
    wet = ctx.createGain(); wet.gain.value = 0.55;
    wet.connect(conv); conv.connect(master);
    // nhiễu trắng dùng chung
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function resume() { init(); if (ctx && ctx.state !== 'running') ctx.resume(); }
  function now() { return ctx.currentTime; }

  /** Một nốt: o = {type,f,f2,t,dur,vol,a,filter,fq,rev,vib,vibd,detune} */
  function tone(o) {
    const t0 = now() + (o.t || 0), dur = o.dur || 0.3, vol = (o.vol ?? 0.25) * LOUD, a = o.a ?? 0.01;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter; f.frequency.value = o.fq || 1000; f.Q.value = o.q || 1;
      node.connect(f); node = f;
    }
    node.connect(g);
    g.connect(o.out || dry);
    if (o.rev && !LITE) { const s = ctx.createGain(); s.gain.value = o.rev; g.connect(s); s.connect(wet); }
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.vibd || 10;
      l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + 0.1);
    }
    osc.start(t0); osc.stop(t0 + dur + 0.1);
    return g;
  }

  /** Nhiễu lọc: o = {t,dur,vol,type,f,f2,q,a,rev} */
  function noise(o) {
    const t0 = now() + (o.t || 0), dur = o.dur || 0.2, vol = (o.vol ?? 0.3) * LOUD, a = o.a ?? 0.005;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1000, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(o.out || dry);
    if (o.rev && !LITE) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(wet); }
    s.start(t0, Math.random()); s.stop(t0 + dur + 0.1);
  }

  const thump = (t = 0, vol = 0.5) => tone({ type: 'sine', f: 95, f2: 32, t, dur: 0.5, vol, a: 0.004, rev: 0.3 });

  /* ---------------- Thư viện âm thanh ---------------- */
  const lib = {
    click() { tone({ type: 'triangle', f: 700, f2: 500, dur: 0.08, vol: 0.2 }); },
    pop() { tone({ type: 'sine', f: 520, f2: 880, dur: 0.1, vol: 0.18 }); },
    tick() { tone({ type: 'square', f: 1200, dur: 0.07, vol: 0.18, filter: 'lowpass', fq: 2500 }); },

    // Sói hú: sawtooth lọc + rung giọng, bay từ thấp lên cao rồi hạ dần
    wolf_howl(t = 0, pitch = 1, vol = 0.22) {
      vol *= LOUD;
      const t0 = now() + t, dur = 3.4;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(700, t0);
      f.frequency.linearRampToValueAtTime(1300, t0 + 1.2); f.frequency.linearRampToValueAtTime(800, t0 + dur);
      o.type = 'sawtooth'; o2.type = 'triangle';
      const fr = (x) => x * pitch;
      for (const n of [o, o2]) {
        n.frequency.setValueAtTime(fr(190), t0);
        n.frequency.exponentialRampToValueAtTime(fr(480), t0 + 1.1);
        n.frequency.setValueAtTime(fr(480), t0 + 1.7);
        n.frequency.exponentialRampToValueAtTime(fr(300), t0 + dur);
      }
      o2.detune.value = 14;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.2; lg.gain.value = 9 * pitch;
      lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.7);
      g.gain.setValueAtTime(vol, t0 + 2.0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(dry);
      if (!LITE) { const r = ctx.createGain(); r.gain.value = 0.9; g.connect(r); r.connect(wet); }
      for (const n of [o, o2, lfo]) { n.start(t0); n.stop(t0 + dur + 0.1); }
    },

    owl(t = 0) {
      for (const d of [0, 0.45]) tone({ type: 'sine', f: 420, f2: 360, t: t + d, dur: 0.32, vol: 0.14, a: 0.05, rev: 0.6 });
    },

    night() {
      tone({ type: 'sawtooth', f: 55, dur: 5, vol: 0.14, a: 2.2, filter: 'lowpass', fq: 220, rev: 0.5 });
      tone({ type: 'sawtooth', f: 82.4, dur: 5, vol: 0.08, a: 2.4, filter: 'lowpass', fq: 260, detune: 9 });
      lib.wolf_howl(0.6, 1, 0.2);
      lib.wolf_howl(2.4, 1.18, 0.12);
      lib.owl(4.2);
    },

    start() {
      tone({ type: 'sawtooth', f: 110, dur: 2.2, vol: 0.18, a: 0.3, filter: 'lowpass', fq: 600, rev: 0.6 });
      tone({ type: 'sawtooth', f: 164.8, dur: 2.2, vol: 0.12, a: 0.5, filter: 'lowpass', fq: 700, rev: 0.6 });
      thump(0.1, 0.5); thump(0.6, 0.45);
      lib.wolf_howl(0.8, 1.05, 0.18);
    },

    wake_cupid() { lib.wake(660); }, wake_guard() { lib.wake(520); }, wake_wolf() { lib.wake(180, 'sawtooth'); lib.wolf_howl(0, 1.25, 0.12); },
    wake_seer() { lib.wake(880); }, wake_elder() { lib.wake(440); }, wake_tanner() { lib.wake(500); }, wake_wolfseer() { lib.wake(300, 'sawtooth'); }, wake_oldhag() { lib.wake(420); }, wake_assassin() { lib.wake(240, 'sawtooth'); }, wake_detective() { lib.wake(740); },
    curse() { tone({ type: 'sawtooth', f: 90, f2: 45, dur: 1.6, vol: 0.2, filter: 'lowpass', fq: 400, rev: 0.7 }); lib.wolf_howl(0.2, 0.9, 0.2); },
    fool() { for (const [i, f] of [392, 330, 262].entries()) tone({ type: 'square', f, t: i * 0.16, dur: 0.25, vol: 0.1, filter: 'lowpass', fq: 1200, rev: 0.3 }); }, wake_witch() { lib.wake(600); },
    wake(f = 600, type = 'sine') {
      tone({ type, f, dur: 1.4, vol: 0.16, a: 0.01, rev: 0.7, filter: type === 'sawtooth' ? 'lowpass' : undefined, fq: 500 });
      tone({ type: 'sine', f: f * 2, dur: 1.0, vol: 0.06, rev: 0.7 });
    },
    sleep() { tone({ type: 'sine', f: 330, f2: 220, dur: 1.0, vol: 0.12, rev: 0.6 }); },

    // Gà gáy + chim hót
    dawn() {
      const notes = [[520, 700, 0.18], [700, 900, 0.16], [900, 1100, 0.14], [0, 0, 0.08], [1000, 780, 0.5]];
      let t = 0.1;
      for (const [a, b, d] of notes) {
        if (a) tone({ type: 'sawtooth', f: a, f2: b, t, dur: d, vol: 0.13, a: 0.02, filter: 'bandpass', fq: 1400, q: 2, rev: 0.4, vib: 28, vibd: 25 });
        t += d + 0.03;
      }
      for (let i = 0; i < 9; i++) {
        const b = 2200 + Math.random() * 1800;
        tone({ type: 'sine', f: b, f2: b * (0.7 + Math.random() * 0.8), t: 1.4 + i * 0.22 + Math.random() * 0.1, dur: 0.09, vol: 0.05, rev: 0.3 });
      }
      tone({ type: 'triangle', f: 261.6, dur: 3, vol: 0.06, a: 1, rev: 0.6 });
      tone({ type: 'triangle', f: 329.6, dur: 3, vol: 0.05, a: 1.2, rev: 0.6 });
    },
    peace() { for (const [i, f] of [523, 659, 784].entries()) tone({ type: 'triangle', f, t: i * 0.18, dur: 1.2, vol: 0.12, rev: 0.6 }); },

    // CÁI CHẾT: nhát chém + tiếng hét + tiếng trầm
    kill() {
      noise({ type: 'highpass', f: 2500, f2: 800, dur: 0.22, vol: 0.45, a: 0.002 });
      thump(0.02, 0.8);
      tone({ type: 'sawtooth', f: 980, f2: 260, dur: 1.0, vol: 0.2, a: 0.02, filter: 'bandpass', fq: 1300, q: 2, vib: 14, vibd: 40, rev: 0.7 });
      tone({ type: 'sawtooth', f: 311, dur: 2.4, vol: 0.14, a: 0.02, filter: 'lowpass', fq: 800, rev: 0.8 });
      tone({ type: 'sawtooth', f: 440, dur: 2.4, vol: 0.12, a: 0.02, filter: 'lowpass', fq: 800, rev: 0.8 }); // tam cung giảm
      tone({ type: 'sawtooth', f: 233, dur: 2.4, vol: 0.12, a: 0.02, filter: 'lowpass', fq: 600, rev: 0.8 });
      setTimeout(() => { try { lib.heartbeat(); } catch (e) { /* */ } }, 1100);
    },
    heartbreak() { for (const [i, f] of [659, 622, 523, 392].entries()) tone({ type: 'triangle', f, t: i * 0.35, dur: 0.9, vol: 0.13, rev: 0.8 }); },
    gun() {
      noise({ type: 'lowpass', f: 6000, f2: 300, dur: 0.5, vol: 0.7, a: 0.001, rev: 0.5 });
      thump(0, 0.8);
    },
    hunter() { thump(0, 0.7); thump(0.45, 0.7); tone({ type: 'sawtooth', f: 98, dur: 1.6, vol: 0.14, a: 0.1, filter: 'lowpass', fq: 400, rev: 0.6 }); },
    hang() {
      tone({ type: 'sawtooth', f: 85, f2: 62, dur: 1.2, vol: 0.12, a: 0.1, vib: 18, vibd: 6, filter: 'lowpass', fq: 400, rev: 0.4 });
      noise({ type: 'bandpass', f: 900, f2: 300, dur: 1.0, vol: 0.12, q: 4 });
      thump(1.15, 0.9);
      noise({ type: 'lowpass', f: 400, dur: 0.4, vol: 0.4, t: 1.15 });
      tone({ type: 'sawtooth', f: 146.8, t: 1.2, dur: 2.4, vol: 0.14, filter: 'lowpass', fq: 500, rev: 0.8 });
      tone({ type: 'sawtooth', f: 207.7, t: 1.2, dur: 2.4, vol: 0.12, filter: 'lowpass', fq: 500, rev: 0.8 });
    },

    heartbeat(n = 2) { for (let i = 0; i < n; i++) { thump(i * 0.85, 0.6); thump(i * 0.85 + 0.23, 0.4); } },

    // THẢO LUẬN
    discuss() {
      for (const [i, f] of [110, 130.8, 155.6].entries()) tone({ type: 'sawtooth', f, dur: 3.2, vol: 0.1, a: 1.2 + i * 0.2, filter: 'lowpass', fq: 500, rev: 0.7 });
      lib.rooster_short();
    },
    rooster_short() { tone({ type: 'sine', f: 1500, f2: 1900, dur: 0.1, vol: 0.05, rev: 0.4 }); },

    // TỐ CÁO – "DUN DUN!"
    accuse() {
      noise({ type: 'highpass', f: 3000, f2: 1000, dur: 0.12, vol: 0.5, a: 0.001 });
      thump(0.02, 1.0);
      tone({ type: 'square', f: 440, dur: 0.9, vol: 0.14, a: 0.002, filter: 'bandpass', fq: 900, q: 6, rev: 0.7 });
      tone({ type: 'square', f: 622, dur: 0.9, vol: 0.12, a: 0.002, filter: 'bandpass', fq: 1100, q: 6, rev: 0.7 }); // tritone
      thump(0.32, 0.9);
      tone({ type: 'sawtooth', f: 110, t: 0.3, dur: 1.4, vol: 0.18, filter: 'lowpass', fq: 500, rev: 0.7 });
    },
    defense() { for (const [i, f] of [196, 185, 174.6].entries()) tone({ type: 'triangle', f, t: i * 0.4, dur: 1.2, vol: 0.14, rev: 0.7 }); thump(0, 0.5); },

    // BỎ PHIẾU
    vote_start() {
      for (const t of [0, 0.35, 0.7]) { noise({ type: 'bandpass', f: 800, dur: 0.12, vol: 0.5, t, q: 3, a: 0.001 }); tone({ type: 'sine', f: 180, f2: 90, t, dur: 0.2, vol: 0.5, a: 0.001 }); }
      tone({ type: 'sawtooth', f: 98, t: 1.0, dur: 2, vol: 0.12, a: 0.5, filter: 'lowpass', fq: 400, rev: 0.7 });
    },
    drumroll() {
      for (let i = 0; i < 44; i++) noise({ type: 'bandpass', f: 220, dur: 0.07, vol: 0.12 + (i / 44) * 0.35, t: i * 0.13, q: 1.5, a: 0.002, rev: 0.2 });
      tone({ type: 'sawtooth', f: 80, f2: 160, dur: 5.7, vol: 0.12, a: 3, filter: 'lowpass', fq: 500 });
      thump(5.8, 0.9);
    },
    noexec() { for (const [i, f] of [392, 349, 293.7].entries()) tone({ type: 'triangle', f, t: i * 0.45, dur: 1.2, vol: 0.14, rev: 0.8 }); },

    // KỸ NĂNG
    shield() { tone({ type: 'triangle', f: 1200, f2: 1800, dur: 0.5, vol: 0.12, filter: 'highpass', fq: 800, rev: 0.6 }); tone({ type: 'sine', f: 2400, dur: 0.6, vol: 0.05, rev: 0.8 }); },
    heart() { thump(0, 0.35); thump(0.22, 0.25); for (const [i, f] of [784, 988, 1175].entries()) tone({ type: 'sine', f, t: 0.5 + i * 0.12, dur: 0.7, vol: 0.08, rev: 0.7 }); },
    magic() { for (let i = 0; i < 12; i++) { const f = 500 + Math.random() * 1500; tone({ type: 'sine', f, f2: f * 1.5, t: i * 0.07, dur: 0.18, vol: 0.07, rev: 0.6 }); } },
    seer_good() { for (const [i, f] of [523, 659, 784, 1046].entries()) tone({ type: 'sine', f, t: i * 0.1, dur: 0.9, vol: 0.1, rev: 0.8 }); },
    seer_wolf() { tone({ type: 'sawtooth', f: 62, dur: 1.5, vol: 0.2, a: 0.02, filter: 'lowpass', fq: 300, rev: 0.7 }); tone({ type: 'square', f: 466, dur: 0.8, vol: 0.1, filter: 'bandpass', fq: 800, q: 5, rev: 0.7 }); lib.wolf_howl(0.2, 1.1, 0.16); },

    // THẮNG
    win_village() {
      for (const [i, f] of [262, 330, 392, 523].entries()) tone({ type: 'sawtooth', f, t: i * 0.22, dur: 0.5, vol: 0.14, filter: 'lowpass', fq: 1800, rev: 0.5 });
      for (const f of [523, 659, 784, 1046]) tone({ type: 'sawtooth', f, t: 1.0, dur: 2.5, vol: 0.1, a: 0.04, filter: 'lowpass', fq: 2200, rev: 0.7 });
      lib.dawn();
    },
    win_wolf() {
      lib.wolf_howl(0, 1, 0.26); lib.wolf_howl(0.9, 1.2, 0.2); lib.wolf_howl(1.7, 0.88, 0.2);
      for (const f of [73.4, 87.3, 110]) tone({ type: 'sawtooth', f, t: 0.3, dur: 4, vol: 0.14, a: 0.8, filter: 'lowpass', fq: 400, rev: 0.8 });
      thump(0.3, 1.0); thump(1.3, 0.8);
    },
    win_tanner() {
      for (const [i, f] of [392, 330, 392, 523, 392, 659].entries()) tone({ type: 'square', f, t: i * 0.14, dur: 0.3, vol: 0.07, filter: 'lowpass', fq: 1800 });
      lib.win_village && lib.win_village();
    },
    win_assassin() { tone({ type: 'sawtooth', f: 98, f2: 49, dur: 2.2, vol: 0.2, filter: 'lowpass', fq: 500, rev: 0.7 }); thump(0.1, 1); thump(0.7, 0.9); },
    win_draw() { for (const [i, f] of [392, 330, 294].entries()) tone({ type: 'triangle', f, t: i * 0.4, dur: 1.4, vol: 0.1, rev: 0.8 }); },
    win_lovers() {
      for (const [i, f] of [784, 988, 1175, 1568, 1175, 988, 1568].entries()) tone({ type: 'sine', f, t: i * 0.2, dur: 1.4, vol: 0.1, rev: 0.9 });
      lib.heart();
    },
  };

  /* ---------------- Âm nền (ambience) – có giai điệu & nhịp ---------------- */
  const bell = (f, t = 0, vol = 0.07) => { tone({ type: 'sine', f, t, dur: 2.4, vol, a: 0.005, rev: 0.9 }); tone({ type: 'triangle', f: f * 2, t, dur: 1.6, vol: vol * 0.4, a: 0.005, rev: 0.9 }); };
  const tom = (f = 80, vol = 0.5, t = 0) => { tone({ type: 'sine', f: f * 1.6, f2: f, t, dur: 0.38, vol, a: 0.002, rev: 0.4 }); noise({ type: 'lowpass', f: 600, dur: 0.1, vol: vol * 0.3, t }); };

  // Nhạc nền bằng FILE (nếu có trong sounds/manifest.json: "bg_lobby", "bg_night", "bg_day", "bg_tense", "bg_vote"). Phát nối tiếp, lặp vô hạn.
  const bgFiles = {}; let wantKind = 'off';
  function bgAmbience(kind) {
    const file = bgFiles[kind];
    if (amb && amb.file && amb.file === file) { amb.kind = kind; return true; } // cùng bài: cứ để chạy tiếp
    if (amb) { const old = amb; old.gain.gain.cancelScheduledValues(now()); old.gain.gain.setTargetAtTime(0.0001, now(), 0.6); setTimeout(() => old.stop(), 2500); amb = null; }
    if (!file) return false;
    const el = new Audio('sounds/' + file); el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(ambVol * 0.7, now(), 1.2);
    try { ctx.createMediaElementSource(el).connect(g); } catch (e) { return false; }
    g.connect(master);
    el.play().catch(() => {});
    amb = { kind, file, gain: g, stop() { try { el.pause(); el.src = ''; } catch (e) { /* */ } try { g.disconnect(); } catch (e) { /* */ } } };
    return true;
  }

  function ambience(kind) {
    if (!ctx) return;
    wantKind = kind;
    if (kind !== 'off' && Object.keys(bgFiles).length && bgAmbience(kind)) return;
    kind = { intro: 'lobby', winwolf: 'tense', winvillage: 'lobby' }[kind] || kind; // nhạc tổng hợp dự phòng
    if (amb && amb.kind === kind) return;
    if (amb) { const old = amb; old.gain.gain.cancelScheduledValues(now()); old.gain.gain.setTargetAtTime(0.0001, now(), 0.5); setTimeout(() => old.stop(), 2200); amb = null; }
    if (kind === 'off') return;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(ambVol, now(), 1.0);
    g.connect(dry);
    const nodes = [], timers = [];
    const mk = (type, f, vol, filt, fq) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f; og.gain.value = vol * LOUD;
      let n = o;
      if (filt) { const bf = ctx.createBiquadFilter(); bf.type = filt; bf.frequency.value = fq; o.connect(bf); n = bf; }
      n.connect(og); og.connect(g); o.start(); nodes.push(o); return { o, og };
    };
    const lfo = (target, rate, depth) => { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rate; lg.gain.value = depth * LOUD; l.connect(lg); lg.connect(target); l.start(); nodes.push(l); };
    const every = (fn, ms) => timers.push(setInterval(() => { try { fn(); } catch (e) { /* */ } }, ms));
    let step = 0;
    // ---- bộ tạo nhạc: nốt gảy kiểu đàn tranh, trống taiko, bè trầm (theo mẫu: Sol thứ ~89 BPM, nền La thứ u tối) ----
    const seq = (bpm, fn, spb = 2) => { let n = 0, next = now() + 0.15; const dt = 60 / bpm / spb; timers.push(setInterval(() => { while (next < now() + 0.2) { try { fn(n++, next - now()); } catch (e) { /* */ } next += dt; } }, 30)); };
    const pluck = (f, t, v = 0.1) => { tone({ type: 'sawtooth', f, t, dur: 1.3, vol: v, a: 0.004, filter: 'lowpass', fq: 2400, q: 2, rev: 0.7, out: g }); tone({ type: 'triangle', f: f * 2, t, dur: 0.7, vol: v * 0.45, a: 0.003, rev: 0.7, out: g }); };
    const bassN = (f, t, v = 0.2) => tone({ type: 'sine', f, t, dur: 0.9, vol: v, a: 0.01, out: g });
    const taiko = (t, v = 0.4) => { tone({ type: 'sine', f: 150, f2: 52, t, dur: 0.55, vol: v, a: 0.002, rev: 0.4, out: g }); noise({ type: 'lowpass', f: 700, dur: 0.12, vol: v * 0.35, t, out: g }); };
    const shaker = (t, v = 0.05) => noise({ type: 'highpass', f: 6000, dur: 0.05, vol: v, t, out: g });
    const G4 = 392, Bb4 = 466.2, C5 = 523.3, D5 = 587.3, F5 = 698.5, G5 = 784, D4 = 293.7, F4 = 349.2, N = 0;
    const THEME = [G4, N, Bb4, N, C5, N, D5, N, C5, N, Bb4, N, G4, N, D4, N, G4, N, Bb4, C5, D5, N, F5, N, D5, N, C5, N, Bb4, N, G4, N];
    const DAYM = [D5, N, C5, Bb4, G4, N, Bb4, C5, D5, N, F5, D5, C5, N, Bb4, N];
    if (kind === 'lobby') {
      mk('triangle', 98, 0.03, 'lowpass', 400); mk('sine', 146.8, 0.02);
      seq(89, (s, t) => {
        const m = THEME[s % 32]; if (m) pluck(m, t, 0.1);
        if (s % 8 === 0) { bassN(98, t, 0.22); taiko(t, 0.38); } else if (s % 8 === 4) { bassN(146.8, t, 0.14); taiko(t, 0.16); }
        if (s % 16 === 12) taiko(t, 0.22);
        if (s % 2 === 1) shaker(t, 0.04);
      });
    } else if (kind === 'night') {
      mk('sine', 55, 0.07); const d = mk('sawtooth', 82.4, 0.025, 'lowpass', 170); lfo(d.og.gain, 0.12, 0.015);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 4800; bp.Q.value = 14;
      const cg = ctx.createGain(); cg.gain.value = 0; const cl = ctx.createOscillator(), cd = ctx.createGain();
      cl.type = 'square'; cl.frequency.value = 11; cd.gain.value = 0.03 * LOUD; cl.connect(cd); cd.connect(cg.gain);
      s.connect(bp); bp.connect(cg); cg.connect(g); s.start(); cl.start(); nodes.push(s, cl);
      const mel = [220, 261.6, 329.6, 392, 329.6, 261.6, 196, 246.9];  // giai điệu chuông thưa, thung lũng bí ẩn
      every(() => { bell(mel[step++ % mel.length], 0, 0.06); }, 3400);
      every(() => { if (Math.random() < 0.3) lib.wolf_howl(0, 0.9 + Math.random() * 0.4, 0.1); else if (Math.random() < 0.35) lib.owl(); }, 15000);
    } else if (kind === 'tense') {
      const a = mk('sawtooth', 73.4, 0.04, 'lowpass', 300), b = mk('sawtooth', 77.8, 0.035, 'lowpass', 300);
      lfo(a.og.gain, 0.3, 0.02); lfo(b.og.gain, 0.23, 0.02);
      every(() => lib.heartbeat(1), 1700);
      every(() => tone({ type: 'square', f: 1800, dur: 0.03, vol: 0.05, filter: 'highpass', fq: 1500 }), 1000); // tích tắc đồng hồ
      const mel = [146.8, 138.6, 146.8, 164.8, 155.6, 146.8];
      every(() => bell(mel[step++ % mel.length], 0, 0.04), 2600);
    } else if (kind === 'day') {
      mk('triangle', 98, 0.03, 'lowpass', 500);
      seq(89, (s, t) => { const m = DAYM[s % 16]; if (m) pluck(m, t, 0.085); if (s % 8 === 0) bassN(98, t, 0.16); if (s % 8 === 4) bassN(130.8, t, 0.1); if (s % 2 === 1) shaker(t, 0.035); if (s % 16 === 0) taiko(t, 0.18); });
      mk('triangle', 130.8, 0.02); mk('triangle', 196, 0.015);
      every(() => { const b = 2400 + Math.random() * 1600; tone({ type: 'sine', f: b, f2: b * 1.3, dur: 0.1, vol: 0.05, rev: 0.4 }); }, 2100);
    } else if (kind === 'vote') {
      const a = mk('sawtooth', 65.4, 0.055, 'lowpass', 250); lfo(a.og.gain, 0.6, 0.03);
      // nhịp trống trận: dum . dum-dum . càng lúc càng gấp
      const pat = [1, 0, 0.6, 0.6, 1, 0, 0.6, 0.9];
      every(() => { const v = pat[step++ % pat.length]; if (v) tom(v === 1 ? 70 : 90, 0.35 * v); }, 420);
      every(() => lib.heartbeat(1), 1200);
      seq(143, (s, t) => { const o = [G4, N, Bb4, N, D5, N, C5, N][s % 8]; if (o) pluck(o, t, 0.07); });
    }
    amb = { kind, gain: g, stop() { nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }); timers.forEach(clearInterval); try { g.disconnect(); } catch (e) { /* */ } } };
  }

  /* ---------------- Nạp file âm thanh thật (tuỳ chọn) ---------------- */
  async function loadSamples() {
    try {
      const list = await (await fetch('sounds/manifest.json', { cache: 'no-store' })).json();
      for (const [name, file] of Object.entries(list)) {
        if (name.startsWith('bg_')) { bgFiles[name.slice(3)] = file; continue; }
        try { const buf = await (await fetch('sounds/' + file)).arrayBuffer(); samples[name] = await ctx.decodeAudioData(buf); } catch (e) { /* bỏ qua file lỗi */ }
      }
    } catch (e) { /* không có manifest => dùng âm tổng hợp */ }
    if (Object.keys(bgFiles).length && wantKind !== 'off') { const k = wantKind; if (amb) { amb.stop(); amb = null; } ambience(k); }
  }
  function playSample(name, gain = 1.6) {
    const b = samples[name]; if (!b) return false;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(dry);
    s.start();
    return true;
  }

  return {
    init() { const c = init(); if (c && !Sfx._loaded) { Sfx._loaded = true; loadSamples(); } return c; }, resume,
    play(name, ...a) { try { if (muted || !ctx) return; resume(); if (playSample(name)) return; if (lib[name]) lib[name](...a); } catch (e) { console.warn('sfx', name, e); } },
    ambience(k) { try { if (muted) k = 'off'; ambience(k); } catch (e) { console.warn('amb', e); } },
    setVolume(v) { volume = v; if (master) master.gain.value = v; },  // 0..2
    setMusicVolume(v) { ambVol = v; if (amb && ctx) amb.gain.gain.setTargetAtTime(amb.file ? v * 0.7 : v, now(), 0.1); },
    setLite(v) { LITE = !!v; localStorage.setItem('masoi-lite', v ? '1' : '0'); },
    get lite() { return LITE; },
    setMuted(m) { muted = m; if (m) ambience('off'); },
    get ready() { return !!ctx; },
  };
})();

/* ---------------- Giọng quản trò (Text-to-Speech tiếng Việt) ---------------- */
const VOICE_LINES = {
  night: 'Trời tối rồi. Cả làng hãy nhắm mắt lại, và im lặng.',
  day: 'Trời đã sáng. Cả làng hãy mở mắt.',
  discuss: 'Cả làng hãy thảo luận. Ai là Ma Sói? Hãy tố cáo kẻ đáng ngờ!',
  vote: 'Đã đến lúc bỏ phiếu. Ai sẽ bị treo cổ hôm nay?',
  result: 'Kết quả bỏ phiếu…',
  peaceful: 'Đêm qua không ai chết. Cả làng bình an.',
  noaccuse: 'Không ai bị tố cáo. Hôm nay làng không treo cổ ai. Màn đêm lại buông xuống…',
  nodeal: 'Làng không đạt được đồng thuận. Không ai bị treo cổ. Màn đêm lại buông xuống…',
  sick: 'Đêm nay bầy Sói đang bị ốm, không thể cắn ai.',
  newwolf: 'Bầy sói có thêm một thành viên mới.',
  alpha: 'Sói đầu đàn đã biến bạn thành Ma Sói!',
  cursed: 'Bạn bị Sói cắn, nhưng lời nguyền đã biến bạn thành Ma Sói!',
  peek: 'Bạn he hé mắt nhưng không nhìn rõ ai.',
};
const Say = (() => {
  let enabled = true, voice = null, queue = [], busy = false, vol = 1;
  // Giọng thu sẵn (tuỳ chọn): đặt file sounds/voice/<tên>.mp3 và ghi tên vào sounds/voice/manifest.json
  const files = {}; let fileAudio = null;
  fetch('sounds/voice/manifest.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then((m) => { Object.assign(files, m || {}); }).catch(() => {});
  const idOf = (t) => Object.keys(VOICE_LINES).find((k) => VOICE_LINES[k] === t);
  const synth = window.speechSynthesis;
  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices();
    voice = vs.find((v) => /^vi/i.test(v.lang)) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  function next() {
    if (busy || !queue.length || !enabled) return;
    const text = queue.shift();
    const id = idOf(text);
    if (id && files[id]) {
      busy = true;
      const a = new Audio('sounds/voice/' + files[id]); fileAudio = a; a.volume = Math.min(1, vol);
      const fin = () => { clearTimeout(g); busy = false; next(); };
      const g = setTimeout(fin, 15000);
      a.onended = fin; a.onerror = () => { clearTimeout(g); busy = false; queue.unshift(text); files[id] = null; next(); };
      a.play().catch(() => { clearTimeout(g); busy = false; files[id] = null; queue.unshift(text); next(); });
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN'; if (voice) u.voice = voice;
    u.rate = 1.0; u.pitch = 0.8; u.volume = 1;
    busy = true;
    const done = () => { busy = false; next(); };
    u.onend = done; u.onerror = done;
    const guard = setTimeout(done, 12000); // phòng khi trình duyệt không bắn onend
    u.onend = () => { clearTimeout(guard); done(); };
    synth.speak(u);
  }
  return {
    speak(text) {
      if (!enabled || !text || (!synth && !files[idOf(text)])) return;
      if (queue.length > 3) queue.shift();
      queue.push(text);
      next();
    },
    cancel() { queue = []; busy = false; if (fileAudio) { try { fileAudio.pause(); } catch (e) { /* */ } fileAudio = null; } if (synth) synth.cancel(); },
    setEnabled(v) { enabled = v; if (!v) this.cancel(); },
    setVolume(v) { vol = v; },
  };
})();
