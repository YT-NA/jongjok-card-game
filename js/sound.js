'use strict';
// =====================================================================
//  엉뚱 한마당 - 소리 (효과음·배경음악을 파일 없이 그 자리에서 만들어 냄)
//  Snd.play('hit') / Snd.bgm('menu' | 'battle' | null) / Snd.set('sfx' | 'bgm', 0~1)
// =====================================================================
const Snd = (() => {
  const KEY = 'jj_snd';
  const vol = { sfx: 0.7, bgm: 0.45 };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) { if (v.sfx >= 0) vol.sfx = v.sfx; if (v.bgm >= 0) vol.bgm = v.bgm; } } catch (_) {}
  let ctx = null, sfxG = null, bgmG = null, noiseBuf = null, comp = null;
  let bgmMode = null, bgmTimer = null, bgmNext = 0, bgmBar = 0, wantBgm = null;
  const lastAt = {};

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (_) { return false; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    comp.connect(ctx.destination);
    sfxG = ctx.createGain(); sfxG.gain.value = vol.sfx; sfxG.connect(comp);
    bgmG = ctx.createGain(); bgmG.gain.value = vol.bgm * 0.7; bgmG.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function unlock() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (wantBgm && bgmMode !== wantBgm) startBgm(wantBgm);
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(t => window.addEventListener(t, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });

  // ── 소리 재료 ──
  function env(g, t, a, d, v) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(out, o) {
    const t = ctx.currentTime + (o.at || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || o.d));
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.f * (o.vibDepth || 0.012);
      l.connect(lg); lg.connect(osc.frequency); l.start(t + (o.vibAt || 0)); l.stop(t + o.d + 0.1);
    }
    env(g, t, o.a || 0.005, o.d, o.v || 0.3);
    osc.connect(g); g.connect(out);
    osc.start(t); osc.stop(t + (o.a || 0.005) + o.d + 0.05);
  }
  function noise(out, o) {
    const t = ctx.currentTime + (o.at || 0);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
    env(g, t, o.a || 0.004, o.d, o.v || 0.3);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 0.5); src.stop(t + (o.a || 0.004) + o.d + 0.05);
  }
  // 가야금 같은 뜯는 소리: 세모파 + 배음, 빠르게 줄어들고 끝을 살짝 떤다
  function pluck(out, f, at, d, v) {
    tone(out, { f, at, d, v, type: 'triangle', a: 0.004, vib: 5.5, vibAt: 0.12, vibDepth: 0.01 });
    tone(out, { f: f * 2, at, d: d * 0.35, v: v * 0.35, type: 'sine', a: 0.003 });
    tone(out, { f: f * 3.01, at, d: d * 0.15, v: v * 0.18, type: 'sine', a: 0.002 });
    noise(out, { at, d: 0.03, v: v * 0.25, f: f * 4, q: 2 });
  }
  // 장구: 덩(양손) · 쿵(북편) · 덕(채편)
  function kung(out, at, v) { tone(out, { f: 150, to: 62, slide: 0.12, at, d: 0.32, v, a: 0.003 }); noise(out, { at, d: 0.05, v: v * 0.3, f: 220, type: 'lowpass' }); }
  function deok(out, at, v) { noise(out, { at, d: 0.07, v, f: 2400, q: 3 }); tone(out, { f: 620, to: 420, at, d: 0.05, v: v * 0.4, type: 'triangle' }); }
  function deong(out, at, v) { kung(out, at, v); deok(out, at, v * 0.8); }
  function gong(out, at, v) { [1, 2.02, 2.71, 3.56].forEach((m, i) => tone(out, { f: 196 * m, at, d: 1.6 - i * 0.3, v: v / (i + 1.2), a: 0.01, vib: 3, vibDepth: 0.004 })); }
  function kkwaeng(out, at, v) { [1, 1.48, 2.63, 3.41].forEach((m, i) => tone(out, { f: 880 * m, at, d: 0.28, v: v / (i + 1.5), type: 'square', a: 0.002 })); noise(out, { at, d: 0.12, v: v * 0.3, f: 6000, q: 1 }); }

  // ── 효과음 ──
  const S = {
    click: o => { tone(o, { f: 520, to: 700, d: 0.06, v: 0.16, type: 'triangle' }); },
    pick: o => { noise(o, { d: 0.09, v: 0.45, f: 1800, to: 4200, q: 0.8 }); },
    card: o => { noise(o, { d: 0.16, v: 0.55, f: 900, to: 3600, q: 0.7 }); tone(o, { f: 300, to: 180, at: 0.1, d: 0.1, v: 0.18 }); },
    draw: o => { noise(o, { d: 0.12, v: 0.35, f: 2600, to: 1200, q: 0.8 }); },
    summon: o => { kung(o, 0, 0.5); noise(o, { at: 0.02, d: 0.22, v: 0.16, f: 500, to: 150, type: 'lowpass' }); },
    attack: o => { noise(o, { d: 0.22, v: 1.0, f: 500, to: 3200, q: 1.2 }); },
    hit: o => { noise(o, { d: 0.11, v: 0.5, f: 1400, to: 300, q: 0.8 }); tone(o, { f: 190, to: 70, d: 0.16, v: 0.45 }); },
    slash: o => { noise(o, { d: 0.13, v: 0.4, f: 5000, to: 1200, q: 1.5 }); },
    boom: o => { noise(o, { d: 0.5, v: 0.6, f: 900, to: 60, type: 'lowpass' }); tone(o, { f: 110, to: 36, d: 0.5, v: 0.6 }); },
    death: o => { noise(o, { d: 0.35, v: 0.28, f: 1200, to: 200, q: 0.6 }); tone(o, { f: 330, to: 90, d: 0.3, v: 0.2, type: 'triangle' }); },
    heal: o => { [523, 659, 784].forEach((f, i) => tone(o, { f, at: i * 0.07, d: 0.3, v: 0.16 })); },
    buff: o => { tone(o, { f: 392, to: 784, d: 0.22, v: 0.2, type: 'triangle' }); tone(o, { f: 1175, at: 0.16, d: 0.22, v: 0.1 }); },
    debuff: o => { tone(o, { f: 440, to: 165, d: 0.3, v: 0.2, type: 'sawtooth' }); },
    shield: o => { tone(o, { f: 1320, d: 0.35, v: 0.14 }); tone(o, { f: 1980, at: 0.03, d: 0.3, v: 0.08 }); noise(o, { d: 0.05, v: 0.15, f: 5000, q: 3 }); },
    poison: o => { [0, 0.09, 0.2].forEach((at, i) => tone(o, { f: 180 + i * 70, to: 420 + i * 120, at, d: 0.09, v: 0.2 })); noise(o, { d: 0.3, v: 0.08, f: 700, q: 4 }); },
    freeze: o => { [2093, 2637, 3136, 3951].forEach((f, i) => tone(o, { f, at: i * 0.04, d: 0.25, v: 0.14 })); noise(o, { d: 0.25, v: 0.1, f: 7000, q: 2 }); },
    magic: o => { tone(o, { f: 294, to: 1175, d: 0.4, v: 0.24, type: 'triangle', vib: 9, vibDepth: 0.03 }); noise(o, { d: 0.4, v: 0.08, f: 2000, to: 7000, q: 2 }); },
    fire: o => { tone(o, { f: 120, to: 50, d: 0.4, v: 0.35 }); noise(o, { d: 0.45, v: 1.1, f: 400, to: 2400, q: 0.6 }); noise(o, { at: 0.1, d: 0.4, v: 0.6, f: 3000, to: 600, q: 0.8 }); },
    bolt: o => { noise(o, { d: 0.08, v: 0.6, f: 6000, to: 800, q: 0.5 }); tone(o, { f: 1800, to: 90, d: 0.22, v: 0.3, type: 'sawtooth' }); noise(o, { at: 0.1, d: 0.5, v: 0.3, f: 300, to: 80, type: 'lowpass' }); },
    shoot: o => { tone(o, { f: 880, to: 220, d: 0.14, v: 0.22, type: 'square' }); noise(o, { d: 0.06, v: 0.25, f: 3000, q: 1 }); },
    hammer: o => { tone(o, { f: 1500, d: 0.12, v: 0.25, type: 'triangle' }); tone(o, { f: 2250, d: 0.08, v: 0.12 }); noise(o, { d: 0.04, v: 0.3, f: 4000, q: 2 }); },
    eat: o => { [0, 0.13, 0.26].forEach(at => { noise(o, { at, d: 0.07, v: 0.3, f: 900, q: 2 }); tone(o, { f: 160, to: 110, at, d: 0.07, v: 0.2 }); }); },
    roar: o => { tone(o, { f: 150, to: 80, d: 0.6, v: 0.35, type: 'sawtooth', vib: 28, vibDepth: 0.08 }); noise(o, { d: 0.6, v: 0.25, f: 500, to: 250, q: 1 }); },
    moon: o => { gong(o, 0, 0.35); tone(o, { f: 587, to: 1175, at: 0.15, d: 0.8, v: 0.1, vib: 5 }); },
    coin: o => { tone(o, { f: 1568, d: 0.08, v: 0.18, type: 'square' }); tone(o, { f: 2093, at: 0.07, d: 0.3, v: 0.16, type: 'square' }); },
    herb: o => { noise(o, { d: 0.1, v: 0.3, f: 3000, q: 1 }); tone(o, { f: 660, at: 0.05, d: 0.12, v: 0.2, type: 'triangle' }); },
    turn: o => { kkwaeng(o, 0, 0.22); kkwaeng(o, 0.16, 0.26); },
    oppturn: o => { kung(o, 0, 0.35); },
    end: o => { deok(o, 0, 0.3); kung(o, 0.1, 0.4); },
    error: o => { tone(o, { f: 180, d: 0.12, v: 0.2, type: 'square' }); tone(o, { f: 140, at: 0.11, d: 0.16, v: 0.2, type: 'square' }); },
    wedding: o => { [392, 494, 587, 784, 587, 784].forEach((f, i) => pluck(o, f, i * 0.13, 0.5, 0.22)); gong(o, 0.75, 0.2); },
    abduct: o => { S.roar(o); noise(o, { at: 0.5, d: 0.8, v: 0.2, f: 300, to: 1800, q: 1 }); },
    weather: o => { noise(o, { d: 1.4, v: 0.14, f: 5000, q: 0.5, a: 0.3 }); [784, 880, 1047].forEach((f, i) => pluck(o, f, 0.2 + i * 0.16, 0.5, 0.14)); },
    win: o => {
      [392, 440, 523, 587, 659, 784].forEach((f, i) => pluck(o, f, i * 0.11, 0.6, 0.26));
      [0, 0.22, 0.44].forEach(at => deong(o, at, 0.4));
      kkwaeng(o, 0.66, 0.25); kkwaeng(o, 0.8, 0.25); gong(o, 0.95, 0.4);
      [784, 988, 1175].forEach(f => tone(o, { f, at: 0.95, d: 1.2, v: 0.1, vib: 5 }));
    },
    lose: o => {
      [440, 392, 330, 294, 220].forEach((f, i) => pluck(o, f, i * 0.24, 0.9, 0.24));
      gong(o, 1.2, 0.3); kung(o, 1.2, 0.4);
    },
    champion: o => { S.win(o); [1.5, 1.66, 1.82, 1.98].forEach(at => kkwaeng(o, at, 0.22)); gong(o, 2.2, 0.45); [523, 659, 784, 1047].forEach((f, i) => pluck(o, f, 1.5 + i * 0.16, 0.8, 0.22)); },
  };
  const GAP = { hit: 50, death: 70, poison: 120, buff: 90, heal: 90, summon: 70, click: 30, shield: 80, debuff: 90, freeze: 100, shoot: 60, draw: 80 };

  function play(name, at) {
    if (!ctx || ctx.state !== 'running' || vol.sfx <= 0 || !S[name]) return;
    if (at) { setTimeout(() => play(name), at); return; }
    const now = performance.now();
    if (now - (lastAt[name] || 0) < (GAP[name] || 40)) return;
    lastAt[name] = now;
    try { S[name](sfxG); } catch (_) {}
  }

  // ── 배경음악: 오음 음계 가락을 그때그때 지어 장단에 얹는다 ──
  // 메뉴 = 느긋한 굿거리, 대전 = 빠른 자진모리. 한 마디 = 12박(3박 × 4)
  const SCALE = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 784]; // 솔 라 도 레 미 (평조)
  const MODES = {
    menu: { beat: 0.27, drum: [['D', 0], ['d', 2], ['k', 3], ['d', 4], ['d', 5, 0.5], ['k', 6], ['d', 8], ['k', 9], ['d', 10], ['d', 11, 0.5]], density: 0.55, drumV: 0.2, melV: 0.2, center: 5 },
    battle: { beat: 0.17, drum: [['D', 0], ['k', 3], ['k', 5], ['d', 6], ['k', 8], ['d', 9], ['d', 10, 0.6], ['d', 11, 0.5]], density: 0.72, drumV: 0.3, melV: 0.22, center: 4 },
  };
  let mel = 5, motif = null;
  function makeMotif(m) {
    // 12박짜리 가락: 3박 묶음마다 (길게 1음 | 길고 짧게 | 세 음) 중 하나
    const out = [];
    let n = mel;
    for (let g = 0; g < 4; g++) {
      const r = Math.random();
      const step = () => { n += [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]; if (n < 1) n = 2; if (n > 9) n = 8; if (Math.abs(n - m.center) > 4) n += n > m.center ? -2 : 2; return n; };
      if (r > m.density + 0.2) { if (g % 2 === 0) out.push([g * 3, step(), 3]); }
      else if (r > m.density * 0.55) out.push([g * 3, step(), 2], [g * 3 + 2, step(), 1]);
      else out.push([g * 3, step(), 1], [g * 3 + 1, step(), 1], [g * 3 + 2, step(), 1]);
    }
    mel = n;
    return out;
  }
  function scheduleBar() {
    const m = MODES[bgmMode];
    if (!m || !ctx) return;
    const t0 = bgmNext - ctx.currentTime, b = m.beat;
    const fill = bgmBar % 8 === 7;
    for (const [k, at, v = 1] of m.drum) {
      const t = t0 + at * b, vv = m.drumV * v * (fill && at >= 6 ? 1.2 : 1);
      if (k === 'D') deong(bgmG, t, vv); else if (k === 'k') kung(bgmG, t, vv * 0.9); else deok(bgmG, t, vv * 0.7);
    }
    if (fill) [9.5, 10.5, 11.5].forEach(at => deok(bgmG, t0 + at * b, m.drumV * 0.45));
    // 가락: 두 마디는 같은 가락, 다음 두 마디는 새 가락 (A A B B'), 8마디마다 쉬는 마디
    const ph = bgmBar % 8;
    if (ph === 0 || ph === 2 || ph === 4 || !motif) motif = makeMotif(m);
    if (ph !== 7 || bgmMode === 'battle') {
      for (const [at, n, len] of motif) pluck(bgmG, SCALE[n], t0 + at * b, Math.max(0.5, len * b * 1.6), m.melV * (at % 3 === 0 ? 1 : 0.75));
    }
    // 밑에 까는 낮은 소리(아쟁 흉내): 네 마디마다 으뜸음·5음
    if (ph % 2 === 0) tone(bgmG, { f: ph % 4 === 0 ? 98 : 146.83, at: t0, d: b * 22, a: b * 2, v: 0.07, type: 'sawtooth', vib: 4.5, vibDepth: 0.006 });
    if (ph === 0 && bgmBar % 16 === 0) gong(bgmG, t0, 0.12);
    bgmNext += b * 12;
    bgmBar++;
  }
  function tick() {
    if (!ctx || !bgmMode) return;
    if (ctx.state === 'running') {
      if (bgmNext < ctx.currentTime) bgmNext = ctx.currentTime + 0.1;
      while (bgmNext < ctx.currentTime + 1.2) scheduleBar();
    }
  }
  function startBgm(mode) {
    stopBgm();
    if (!ctx || vol.bgm <= 0 || !MODES[mode]) return;
    bgmMode = mode; bgmBar = 0; motif = null; mel = MODES[mode].center;
    bgmG.gain.cancelScheduledValues(ctx.currentTime);
    bgmG.gain.setValueAtTime(0.0001, ctx.currentTime);
    bgmG.gain.exponentialRampToValueAtTime(Math.max(0.001, vol.bgm * 0.7), ctx.currentTime + 0.8);
    bgmNext = ctx.currentTime + 0.25;
    tick();
    bgmTimer = setInterval(tick, 400);
  }
  function stopBgm() {
    clearInterval(bgmTimer); bgmTimer = null;
    if (ctx && bgmMode) {
      // 이미 예약된 소리가 뚝 끊기지 않게 줄인 뒤, 새 출력 통로로 갈아탄다
      const old = bgmG;
      old.gain.cancelScheduledValues(ctx.currentTime);
      old.gain.setValueAtTime(old.gain.value, ctx.currentTime);
      old.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35);
      setTimeout(() => { try { old.disconnect(); } catch (_) {} }, 3500);
      bgmG = ctx.createGain(); bgmG.gain.value = vol.bgm * 0.7;
      bgmG.connect(comp);
    }
    bgmMode = null;
  }
  function bgm(mode) {
    wantBgm = mode;
    if (!ctx) return;
    if (mode === bgmMode) return;
    if (mode) startBgm(mode); else stopBgm();
  }
  function set(kind, v) {
    vol[kind] = Math.max(0, Math.min(1, v));
    try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch (_) {}
    if (!ctx) return;
    if (kind === 'sfx') sfxG.gain.value = vol.sfx;
    else if (vol.bgm <= 0) stopBgm();
    else if (!bgmMode && wantBgm) startBgm(wantBgm);
    else bgmG.gain.setTargetAtTime(vol.bgm * 0.7, ctx.currentTime, 0.1);
  }
  // 검사용: 소리를 화면 밖에서 그려 보고 크기(최대·평균)를 잰다. 조용하거나 찢어지는 소리를 찾는 데 씀
  async function selftest() {
    const keep = { ctx, sfxG, bgmG, noiseBuf, bgmMode, bgmNext, bgmBar };
    const out = {};
    const render = async (sec, fill) => {
      const oc = new OfflineAudioContext(1, 44100 * sec, 44100);
      ctx = oc;
      noiseBuf = oc.createBuffer(1, 44100, 44100);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const g = oc.createGain(); g.connect(oc.destination);
      fill(g);
      const buf = (await oc.startRendering()).getChannelData(0);
      let peak = 0, sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > peak) peak = v; sum += v * v; }
      return [+(peak).toFixed(2), +Math.sqrt(sum / buf.length).toFixed(3)];
    };
    try {
      for (const k of Object.keys(S)) out[k] = await render(3, g => S[k](g));
      for (const m of Object.keys(MODES)) out['bgm_' + m] = await render(20, g => { bgmG = g; bgmMode = m; bgmNext = 0.05; bgmBar = 0; motif = null; for (let i = 0; i < 8; i++) scheduleBar(); });
    } finally { ({ ctx, sfxG, bgmG, noiseBuf, bgmMode, bgmNext, bgmBar } = keep); }
    return out;
  }
  return { play, bgm, set, vol, unlock, selftest };
})();
