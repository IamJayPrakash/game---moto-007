/**
 * Studio-grade MotoGP broadcast loading & opening flag choreography.
 * Pure Canvas 2D cloth-wave simulation + subtle Web Audio cues (zero dependencies).
 * Stops its animation loop and unmounts #bootLoader cleanly once the race is ready.
 */

const SEG_COUNT = 24;

function easeOutQuint(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 5);
}

function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeInCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x;
}

/** Build a crisp woven checkered motorsport flag texture on an offscreen canvas */
function buildFlagTexture() {
  const w = 320;
  const h = 208;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Authentic 8x5 checkered racing grid with off-white fabric tone & deep woven black
  const cols = 8;
  const rows = 5;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const white = (r + k) % 2 === 0;
      ctx.fillStyle = white ? '#e9eaec' : '#101216';
      ctx.fillRect(k * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }

  // Subtle woven linen warp/weft grain so squares read like real fabric, not flat pixels
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);

  // Hoist sleeve & thin MotoGP crimson edge stitch
  const hoist = ctx.createLinearGradient(0, 0, 20, 0);
  hoist.addColorStop(0, '#0a0b0e');
  hoist.addColorStop(0.7, '#1d2026');
  hoist.addColorStop(1, 'rgba(29,32,38,0)');
  ctx.fillStyle = hoist;
  ctx.fillRect(0, 0, 20, h);

  ctx.fillStyle = '#c81e24';
  ctx.fillRect(0, 0, 5, h);

  // Subtle stitched dark hem along top, bottom, and trailing edge
  ctx.strokeStyle = 'rgba(12,14,18,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.setLineDash([]);

  return c;
}

/** Optional, restrained Web Audio design (never blocks or throws if autoplay is restricted) */
class IntroSound {
  constructor(enabled) {
    this.enabled = Boolean(enabled);
    this.ctx = null;
    this.swished = false;
    this.readyPlayed = false;
  }

  tryInit() {
    if (!this.enabled || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === 'running') this.ctx = ctx;
      else ctx.close().catch(() => {});
    } catch { /* silent fallback */ }
  }

  unlockFromGesture() {
    if (!this.enabled || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ctx.resume().catch(() => {});
    } catch { /* silent fallback */ }
  }

  _noiseBuffer(duration) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * duration));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  playFlagSwish() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || this.swished) return;
    this.swished = true;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.75);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(240, t);
    bp.frequency.exponentialRampToValueAtTime(1100, t + 0.24);
    bp.frequency.exponentialRampToValueAtTime(320, t + 0.72);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.74);
    src.connect(bp); bp.connect(g); g.connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.75);
  }

  playTick() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(480, t + 0.025);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.028, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.036);
  }

  playRaceReady() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || this.readyPlayed) return;
    this.readyPlayed = true;
    const t = this.ctx.currentTime;
    // Deep restrained engine-ignition pulse + crisp transition whoosh
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(118, t + 0.18);
    sub.frequency.exponentialRampToValueAtTime(76, t + 0.52);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.exponentialRampToValueAtTime(520, t + 0.18);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.52);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.075, t + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
    sub.connect(lp); lp.connect(sg); sg.connect(this.ctx.destination);
    sub.start(t); sub.stop(t + 0.58);

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.45);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(600, t + 0.04);
    hp.frequency.exponentialRampToValueAtTime(2400, t + 0.36);
    hp.Q.value = 1.1;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, t + 0.04);
    wg.gain.linearRampToValueAtTime(0.055, t + 0.16);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    src.connect(hp); hp.connect(wg); wg.connect(this.ctx.destination);
    src.start(t + 0.04); src.stop(t + 0.48);
  }

  dispose() {
    if (this.ctx) {
      try { this.ctx.close(); } catch { /* ignore */ }
      this.ctx = null;
    }
  }
}

export function createBootIntro(soundEnabled = true) {
  const root = document.getElementById('bootLoader');
  const canvas = document.getElementById('bootCanvas');
  const elPct = document.getElementById('bootPct');
  const elStatus = document.getElementById('bootStatus');
  const elFill = document.getElementById('bootBarFill');
  const elRunner = document.getElementById('bootRunner');
  const elSegs = document.getElementById('bootSegs');
  const elCenter = document.getElementById('bootCenter');

  if (!root || !canvas) {
    return {
      setProgress() {},
      markReady() {},
      destroy() {}
    };
  }

  // Build 24 illuminated motorsport instrumentation segments once
  const segEls = [];
  if (elSegs) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < SEG_COUNT; i++) {
      const s = document.createElement('i');
      frag.appendChild(s);
      segEls.push(s);
    }
    elSegs.appendChild(frag);
  }

  const ctx = canvas.getContext('2d');
  const flagTex = buildFlagTexture();
  const sfx = new IntroSound(soundEnabled);
  sfx.tryInit();

  const onFirstGesture = () => {
    sfx.unlockFromGesture();
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });

  // Atmospheric dust / subtle smoke wisps (lightweight, fixed pool!)
  const smoke = Array.from({ length: 7 }, (_, i) => ({
    x: (i / 7) * 1.15 - 0.08,
    y: 0.2 + (i % 3) * 0.28 + Math.sin(i * 2.1) * 0.08,
    r: 0.26 + (i % 4) * 0.09,
    vx: 0.012 + (i % 3) * 0.006,
    alpha: 0.032 + (i % 2) * 0.018,
    red: i === 2 || i === 5
  }));
  const specks = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 37) % 100) / 100,
    y: ((i * 53) % 100) / 100,
    s: 0.8 + (i % 3) * 0.65,
    vx: 0.015 + (i % 5) * 0.008,
    a: 0.08 + (i % 4) * 0.05
  }));

  let W = 0;
  let H = 0;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const startMs = performance.now();
  let targetPct = 8;
  let dispPct = 0;
  const milestoneQueue = [];
  let lastShownStatusAt = -1000;
  let currentStatus = 'INITIALIZING RACE ENGINE';
  let readyAtMs = null;
  let exitingAtMs = null;
  let destroyed = false;
  let rafId = 0;
  let lastFrameMs = startMs;
  let lastLitSeg = -1;

  function showStatusNow(label, isReady = false) {
    if (!elStatus || label === currentStatus) return;
    currentStatus = label;
    elStatus.classList.add('swap');
    setTimeout(() => {
      if (elStatus && !destroyed) {
        elStatus.textContent = label;
        elStatus.classList.remove('swap');
        if (isReady) elStatus.classList.add('ready');
      }
    }, 80);
  }

  /**
   * Draw one realistic multi-strip waving checkered racing flag anchored to a pole.
   * side: -1 (enters from LEFT, pole on left) | +1 (enters from RIGHT, pole on right)
   */
  function drawClothFlag(side, poleX, poleY, flagW, flagH, t, tiltRad, speedTrail, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(poleX, poleY);
    ctx.rotate(tiltRad);

    // Subtle motion-blur ghost passes while rushing inward/outward
    const passes = speedTrail > 0.08 && !reducedMotion ? 3 : 1;
    for (let p = passes - 1; p >= 0; p--) {
      const ghostT = p * 0.022 * speedTrail;
      const ghostShift = -side * p * 18 * speedTrail;
      ctx.save();
      ctx.translate(ghostShift, p * 2.5 * speedTrail);
      ctx.globalAlpha = p === 0 ? alpha : alpha * (0.14 / p);

      const strips = reducedMotion ? 12 : 34;
      const texW = flagTex.width;
      const texH = flagTex.height;
      const dir = -side; // left flag (side=-1) flies RIGHT (+1); right flag (side=+1) flies LEFT (-1)

      for (let i = 0; i < strips; i++) {
        const u0 = i / strips;
        const u1 = (i + 1) / strips;
        const env0 = Math.pow(u0, 1.22);
        const env1 = Math.pow(u1, 1.22);

        const time = t - ghostT;
        const ph0 = u0 * 6.4 - time * 8.4 + (side < 0 ? 0.0 : 1.7);
        const ph1 = u1 * 6.4 - time * 8.4 + (side < 0 ? 0.0 : 1.7);

        // Multi-harmonic wave vertical billow + subtle wind flare
        const wave0 =
          Math.sin(ph0) * 20 * env0 +
          Math.sin(ph0 * 1.9 + 1.1) * 7.5 * env0;
        const wave1 =
          Math.sin(ph1) * 20 * env1 +
          Math.sin(ph1 * 1.9 + 1.1) * 7.5 * env1;

        // Horizontal foreshortening gives authentic 3D cloth fold compression!
        const foldX0 = Math.cos(ph0) * 5.2 * env0;
        const foldX1 = Math.cos(ph1) * 5.2 * env1;
        const taper0 = 1 - env0 * 0.06;
        const taper1 = 1 - env1 * 0.06;

        const x0 = dir * (u0 * flagW) + foldX0;
        const x1 = dir * (u1 * flagW) + foldX1;
        const sx = u0 * texW;
        const sw = Math.max(1, (u1 - u0) * texW);
        const dx = Math.min(x0, x1);
        const dw = Math.max(1.4, Math.abs(x1 - x0) + 0.8);

        // Vertical drop along trailing edge due to gravity + whip
        const droop0 = env0 * env0 * 26;
        const hCurr = flagH * ((taper0 + taper1) * 0.5);
        const yTop = -flagH * 0.5 + (wave0 + wave1) * 0.5 + droop0;

        // Draw deformed woven cloth slice
        ctx.drawImage(flagTex, sx, 0, sw, texH, dx, yTop, dw, hCurr);

        // Directional studio fabric lighting from cloth slope (real crease shadows & specular peaks!)
        const slope = (wave1 - wave0) / Math.max(1, (u1 - u0) * flagW);
        const shade = Math.max(-0.56, Math.min(0.42, slope * 1.15 - Math.cos(ph0) * 0.16 * env0));
        if (shade < -0.02) {
          ctx.fillStyle = `rgba(0,0,0,${(-shade * 0.92).toFixed(3)})`;
          ctx.fillRect(dx, yTop, dw, hCurr);
        } else if (shade > 0.02) {
          ctx.fillStyle = `rgba(255,255,255,${(shade * 0.58).toFixed(3)})`;
          ctx.fillRect(dx, yTop, dw, hCurr);
        }

        // Subtle cool overhead rim & bottom drop-shadow vignette along fabric
        if (p === 0 && i === strips - 1) {
          ctx.fillStyle = 'rgba(0,0,0,0.30)';
          ctx.fillRect(dx + dw - 2, yTop, 2, hCurr);
        }
      }

      // Draw brushed dark-carbon flagpole only on primary pass
      if (p === 0) {
        const poleTop = -flagH * 0.62;
        const poleBot = flagH * 1.18;
        const pg = ctx.createLinearGradient(-5, 0, 5, 0);
        pg.addColorStop(0, '#0c0d10');
        pg.addColorStop(0.45, '#59606c');
        pg.addColorStop(0.65, '#9aa2af');
        pg.addColorStop(1, '#14171c');
        ctx.fillStyle = pg;
        ctx.fillRect(-5, poleTop, 10, poleBot - poleTop);
        // Subtle metallic finial cap
        ctx.beginPath();
        ctx.arc(0, poleTop, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#c8cdd6';
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - lastFrameMs) / 1000);
    lastFrameMs = now;
    const t = (now - startMs) / 1000;

    // 1. Deep obsidian studio backdrop + restrained ambient crimson glow
    ctx.fillStyle = '#06070a';
    ctx.fillRect(0, 0, W, H);

    const amb = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.05, W * 0.5, H * 0.48, Math.max(W, H) * 0.72);
    amb.addColorStop(0, 'rgba(34, 38, 48, 0.42)');
    amb.addColorStop(0.52, 'rgba(18, 20, 26, 0.28)');
    amb.addColorStop(1, 'rgba(5, 6, 8, 0.92)');
    ctx.fillStyle = amb;
    ctx.fillRect(0, 0, W, H);

    // Subtle dim crimson ambient motorsport edge glow
    const redGlow = ctx.createRadialGradient(W * 0.5, H * 0.88, 10, W * 0.5, H * 0.92, Math.max(W, H) * 0.52);
    redGlow.addColorStop(0, `rgba(210, 26, 36, ${(0.16 + Math.sin(t * 1.4) * 0.02).toFixed(3)})`);
    redGlow.addColorStop(1, 'rgba(210, 26, 36, 0)');
    ctx.fillStyle = redGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Drifting subtle smoke wisps & atmospheric light sweep
    if (!reducedMotion) {
      for (const sm of smoke) {
        sm.x += sm.vx * dt;
        if (sm.x > 1.25) sm.x = -0.25;
        const gx = sm.x * W;
        const gy = sm.y * H;
        const gr = sm.r * Math.max(W, H);
        const sg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        sg.addColorStop(0, sm.red ? `rgba(185, 28, 36, ${sm.alpha})` : `rgba(155, 166, 185, ${sm.alpha})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, W, H);
      }

      // Single restrained studio light sweep crossing slowly behind the logo
      const sweepX = ((t * 0.24) % 1.8 - 0.4) * W;
      const lg = ctx.createLinearGradient(sweepX - 180, 0, sweepX + 180, H * 0.35);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.045)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
    }

    // Fine starting-grid lines in perspective along lower floor
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    const horY = H * 0.62;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + i * (W * 0.045), horY);
      ctx.lineTo(W * 0.5 + i * (W * 0.16), H);
      ctx.stroke();
    }
    const gridScroll = (t * 48) % 64;
    for (let y = horY; y < H; y += 34) {
      const yy = y + (gridScroll / 64) * 34 * ((y - horY) / (H - horY) + 0.15);
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(W, yy);
      ctx.stroke();
    }

    // Subtle floating embers/dust specks
    for (const sp of specks) {
      if (!reducedMotion) {
        sp.x += sp.vx * dt;
        if (sp.x > 1.02) sp.x = -0.02;
      }
      ctx.fillStyle = `rgba(240,242,248,${sp.a})`;
      ctx.fillRect(sp.x * W, sp.y * H, sp.s, sp.s);
    }

    // 3. Choreographed Racing Flags (LEFT + RIGHT enter with cloth physics, meet near center, exit outward!)
    const entryStart = 0.12;
    const entryDur = 0.92;
    const entryP = easeOutQuint((t - entryStart) / entryDur);
    if (t > entryStart + 0.04) sfx.playFlagSwish();

    let exitP = 0;
    if (exitingAtMs !== null) {
      exitP = easeInCubic((now - exitingAtMs) / 480);
    }

    const flagW = Math.min(W * 0.46, Math.max(240, H * 0.64));
    const flagH = flagW * 0.63;
    const restGap = Math.max(flagW * 0.54, Math.min(W * 0.42, 390));
    const meetOffset = Math.max(22, W * 0.04);

    // Flags rush from off-screen toward near-center, settle cleanly behind logo edges, then sweep out!
    const leftEntryX = -flagW * 1.15 + (W * 0.5 - restGap - (-flagW * 1.15)) * entryP;
    const rightEntryX = W + flagW * 1.15 - ((W + flagW * 1.15) - (W * 0.5 + restGap)) * entryP;

    // Climax kiss near center during entry (0.55..0.95), then gracefully framing the MOTO logo
    const kissCurve = Math.sin(Math.min(1, Math.max(0, (t - 0.18) / 0.86)) * Math.PI);
    const kissShift = kissCurve * Math.max(0, restGap - meetOffset - flagW * 0.18) * (1 - exitP);

    const leftX = leftEntryX + kissShift - exitP * (flagW * 1.65);
    const rightX = rightEntryX - kissShift + exitP * (flagW * 1.65);
    const poleY = H * 0.50 + Math.sin(t * 2.1) * 5;
    const motionMag =
      exitingAtMs !== null
        ? Math.min(1, exitP * 1.8)
        : Math.max(0, 1 - Math.max(0, (t - entryStart) / entryDur)) * (t >= entryStart ? 1 : 0);

    const flagAlpha = t < entryStart ? 0 : Math.min(0.92, (t - entryStart) * 5.2) * (1 - exitP * 0.88);
    drawClothFlag(-1, leftX, poleY, flagW, flagH, t, 0.24 - entryP * 0.08 + exitP * -0.18, motionMag, flagAlpha);
    drawClothFlag(1, rightX, poleY, flagW, flagH, t, -0.24 + entryP * 0.08 + exitP * 0.18, motionMag, flagAlpha);

    // Subtle dark vignette scrim behind typography so MOTO logo reads crisp against flags
    const scrim = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.min(W, H) * 0.52);
    scrim.addColorStop(0, `rgba(6,7,10,${(0.76 * (1 - exitP)).toFixed(3)})`);
    scrim.addColorStop(0.65, `rgba(6,7,10,${(0.42 * (1 - exitP)).toFixed(3)})`);
    scrim.addColorStop(1, 'rgba(6,7,10,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    // 4. Reveal MOTO logo & instrumentation once flags meet (~0.72s)
    if (t > 0.70 && !root.classList.contains('reveal')) {
      root.classList.add('reveal');
    }

    // Step smoothly through real queued milestone messages during the opening flag sweep
    if (milestoneQueue.length && t > 0.25 && now - lastShownStatusAt >= 230) {
      const next = milestoneQueue.shift();
      lastShownStatusAt = now;
      if (next.pct > targetPct) targetPct = next.pct;
      sfx.playTick();
      showStatusNow(next.label, next.ready);
    }

    // Smoothly interpolate real percentage counter (never stalls at 99%!)
    const easeRate = readyAtMs !== null && !milestoneQueue.length ? 11 : 4.6;
    dispPct += (targetPct - dispPct) * Math.min(1, dt * easeRate);
    if (readyAtMs !== null && !milestoneQueue.length && Math.abs(100 - dispPct) < 0.8) dispPct = 100;

    const shownPct = Math.round(dispPct);
    if (elPct) elPct.textContent = `${String(shownPct).padStart(2, '0')}%`;
    if (elFill) elFill.style.width = `${dispPct.toFixed(1)}%`;
    if (elRunner) elRunner.style.left = `${Math.min(100, Math.max(0, dispPct)).toFixed(1)}%`;

    const litCount = Math.floor((dispPct / 100) * SEG_COUNT + 0.01);
    if (litCount !== lastLitSeg) {
      lastLitSeg = litCount;
      for (let i = 0; i < segEls.length; i++) {
        segEls[i].classList.toggle('on', i < litCount);
        segEls[i].classList.toggle('hot', i === litCount - 1 && litCount > 0 && dispPct < 100);
      }
    }

    // 5. Choreograph final exit transition smoothly once game is genuinely ready
    const minIntroDone = t >= (reducedMotion ? 0.45 : 1.55);
    if (readyAtMs !== null && !milestoneQueue.length && minIntroDone && exitingAtMs === null) {
      if (now - lastShownStatusAt >= 320 && dispPct >= 99) {
        exitingAtMs = now;
        root.classList.add('exiting');
        sfx.playRaceReady();
        if (elCenter) elCenter.style.opacity = '0';
      }
    }
    if (exitingAtMs !== null && now - exitingAtMs >= 540) {
      destroy();
      return;
    }

    rafId = requestAnimationFrame(frame);
  }

  function setProgress(pct, label) {
    if (destroyed) return;
    const clamped = Math.max(0, Math.min(100, pct));
    if (label && label !== currentStatus && !milestoneQueue.some((m) => m.label === label)) {
      milestoneQueue.push({ pct: clamped, label, ready: false });
    } else if (clamped > targetPct) {
      targetPct = clamped;
    }
  }

  function markReady() {
    if (destroyed || readyAtMs !== null) return;
    readyAtMs = performance.now();
    milestoneQueue.push({ pct: 100, label: 'RACE READY', ready: true });
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    sfx.dispose();
    root.remove();
  }

  rafId = requestAnimationFrame(frame);

  return { setProgress, markReady, destroy };
}
