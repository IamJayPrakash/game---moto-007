/**
 * Rich zero-asset procedural MotoGP superbike Web Audio engine.
 * Features cylinder-layout harmonics (I4 scream / V4 big-bang bark / Triple howl),
 * dual exhaust resonance filters, quickshift crack, throttle-lift burble pops,
 * Doppler traffic/rival pass-by whoosh, wind rush, tire scrub, and an evolving dusk chord pad.
 */
const CHORDS = [
  [110.0, 164.81, 220.0, 261.63], // Am7
  [87.31, 130.81, 174.61, 220.0], // Fmaj7
  [130.81, 164.81, 196.0, 246.94], // Cmaj7
  [82.41, 123.47, 164.81, 196.0]  // Em7
];

export class MotoAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicEnabled = true;
    this.initialized = false;
    this.layout = 'I4';
    this.basePitch = 1.0;
    this.lastPop = 0;
    this.lastThrottle = 0;
    this.chordIndex = 0;
    this.chordTimer = 0;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.48 : 0;
      this.master.connect(ctx.destination);

      // Gentle master limiter/compressor prevents clipping on screamers & impacts
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 4;
      this.comp.connect(this.master);

      // --- Engine Voice (4-layer MotoGP screamer + warm exhaust body resonance) ---
      this.engineBus = ctx.createGain();
      this.engineBus.gain.value = 0.0;

      // Low exhaust punch filter (chest rumble)
      this.bodyFilter = ctx.createBiquadFilter();
      this.bodyFilter.type = 'bandpass';
      this.bodyFilter.frequency.value = 220;
      this.bodyFilter.Q.value = 1.3;

      // High screaming harmonic filter
      this.screamFilter = ctx.createBiquadFilter();
      this.screamFilter.type = 'lowpass';
      this.screamFilter.frequency.value = 1200;
      this.screamFilter.Q.value = 3.2;

      this.shaper = ctx.createWaveShaper();
      this.shaper.curve = this._makeDriveCurve(3.4);

      this.osc1 = ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2 = ctx.createOscillator();
      this.osc2.type = 'sawtooth';
      this.osc3 = ctx.createOscillator();
      this.osc3.type = 'square';
      this.oscSub = ctx.createOscillator();
      this.oscSub.type = 'triangle';

      this.osc2Gain = ctx.createGain();
      this.osc2Gain.gain.value = 0.55;
      this.osc3Gain = ctx.createGain();
      this.osc3Gain.gain.value = 0.16;
      this.subGain = ctx.createGain();
      this.subGain.gain.value = 0.45;

      this.osc1.connect(this.shaper);
      this.osc2.connect(this.osc2Gain);
      this.osc2Gain.connect(this.shaper);
      this.osc3.connect(this.osc3Gain);
      this.osc3Gain.connect(this.shaper);
      this.oscSub.connect(this.subGain);
      this.subGain.connect(this.bodyFilter);

      this.shaper.connect(this.screamFilter);
      this.screamFilter.connect(this.engineBus);
      this.bodyFilter.connect(this.engineBus);
      this.engineBus.connect(this.comp);

      this.osc1.start();
      this.osc2.start();
      this.osc3.start();
      this.oscSub.start();

      // Subtle low-frequency combustion wobble (big-bang texture!)
      this.lfo = ctx.createOscillator();
      this.lfo.frequency.value = 24;
      this.lfoGain = ctx.createGain();
      this.lfoGain.gain.value = 3.5;
      this.lfo.connect(this.lfoGain);
      this.lfoGain.connect(this.osc1.detune);
      this.lfo.start();

      // --- Shared noise buffer ---
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

      // Wind rush
      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = noiseBuf;
      this.windSrc.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 0.65;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.comp);
      this.windSrc.start();

      // Tire scrub / scrape
      this.tireSrc = ctx.createBufferSource();
      this.tireSrc.buffer = noiseBuf;
      this.tireSrc.loop = true;
      this.tireFilter = ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 1750;
      this.tireFilter.Q.value = 2.4;
      this.tireGain = ctx.createGain();
      this.tireGain.gain.value = 0;
      this.tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.comp);
      this.tireSrc.start();

      // Evolving Italian dusk ambient synth pad
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.085 : 0;
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 460;
      this.musicGain.connect(padFilter);
      padFilter.connect(this.comp);

      this.padOscs = CHORDS[0].map((f, idx) => {
        const o = ctx.createOscillator();
        o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        o.frequency.value = f;
        o.detune.value = (idx - 1.5) * 8;
        const g = ctx.createGain();
        g.gain.value = 0.14;
        o.connect(g);
        g.connect(this.musicGain);
        o.start();
        return o;
      });

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  _makeDriveCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  setBikeSpec(spec) {
    this.layout = spec.layout || 'I4';
    this.basePitch = spec.basePitch || 1.0;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? 0.48 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.085 : 0, this.ctx.currentTime, 0.18);
    }
  }

  playPop(strength = 0.75) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPop < 0.08) return;
    this.lastPop = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(520 + Math.random() * 280, now);
    flt.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.comp);
    src.start(now, Math.random(), 0.13);
  }

  /** Crisp Doppler pass-by whoosh for Traffic near-misses & rival overtakes! */
  playWhoosh(intensity = 0.85, oncoming = false) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(oncoming ? 1800 : 1200, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.34);
    flt.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.comp);
    src.start(now, Math.random(), 0.38);
  }

  playImpact() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    o.connect(g);
    g.connect(this.comp);
    o.start(now);
    o.stop(now + 0.26);
    this.playPop(1.0);
  }

  update({ dt = 0.016, active, rpm, throttle, speedMs, slip, boostActive, shiftCut, scrape }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Evolve ambient chord progression every 5.5s
    if (this.musicEnabled && this.padOscs) {
      this.chordTimer += dt;
      if (this.chordTimer >= 5.5) {
        this.chordTimer = 0;
        this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
        const next = CHORDS[this.chordIndex];
        for (let i = 0; i < this.padOscs.length; i++) {
          this.padOscs[i].frequency.setTargetAtTime(next[i], now, 0.85);
        }
      }
    }

    if (!active) {
      this.engineBus.gain.setTargetAtTime(0.0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.12);
      this.tireGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    // Subtle throttle-lift exhaust overrun pop!
    if (this.lastThrottle > 0.65 && throttle < 0.12 && rpm > 8500) {
      this.playPop(0.55);
    }
    this.lastThrottle = throttle;

    const layoutMult = this.layout === 'V4' ? 1.82 : this.layout === 'I3' ? 1.56 : 2.15;
    const f = Math.max(40, (rpm / 60) * layoutMult * this.basePitch);
    const revNorm = Math.min(1, rpm / 16000);

    // Distinct interval voicing per engine layout!
    this.osc1.frequency.setTargetAtTime(f, now, 0.012);
    this.osc2.frequency.setTargetAtTime(this.layout === 'V4' ? f * 0.506 : this.layout === 'I3' ? f * 0.75 : f * 0.5, now, 0.012);
    this.osc3.frequency.setTargetAtTime(this.layout === 'I3' ? f * 1.5 : f * 2.0, now, 0.012);
    this.oscSub.frequency.setTargetAtTime(f * 0.25, now, 0.015);
    this.lfo.frequency.setTargetAtTime(16 + revNorm * 42, now, 0.05);
    this.lfoGain.gain.setTargetAtTime(this.layout === 'V4' ? 12 : 4.5, now, 0.05);

    const cut = shiftCut ? 0.15 : 1.0;
    const engLevel = (0.18 + throttle * 0.24 + revNorm * 0.26 + boostActive * 0.14) * cut;
    this.engineBus.gain.setTargetAtTime(engLevel, now, 0.022);
    this.screamFilter.frequency.setTargetAtTime(600 + revNorm * 3400 + throttle * 950 + boostActive * 1200, now, 0.028);
    this.bodyFilter.frequency.setTargetAtTime(150 + revNorm * 280, now, 0.03);
    this.osc3Gain.gain.setTargetAtTime(0.08 + revNorm * 0.24, now, 0.028);

    const speedNorm = Math.min(1, speedMs / 86);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1750 + boostActive * 600, now, 0.05);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.30 + boostActive * 0.16, now, 0.05);

    const tireVol = Math.min(0.28, slip * 0.22 + scrape * 0.36);
    this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1800 + speedNorm * 420, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
  }
}
