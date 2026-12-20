/**
 * Zero-asset procedural MotoGP superbike Web Audio synthesizer.
 * Generates Inline-4 / V4 / Triple exhaust harmonics, quickshifter pops,
 * wind rush, tire scrub, boost whoosh, and a subtle twilight ambient pad.
 */
export class MotoAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicEnabled = true;
    this.initialized = false;
    this.layout = 'I4';
    this.basePitch = 1.0;
    this.lastPop = 0;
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
      this.master.gain.value = this.enabled ? 0.42 : 0;
      this.master.connect(ctx.destination);

      // --- Engine Voice (dual harmonic oscillators + soft exhaust waveshaper + resonant filter) ---
      this.engineBus = ctx.createGain();
      this.engineBus.gain.value = 0.0;

      this.engFilter = ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 950;
      this.engFilter.Q.value = 2.6;

      this.shaper = ctx.createWaveShaper();
      this.shaper.curve = this._makeDriveCurve(2.2);

      this.osc1 = ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2 = ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc3 = ctx.createOscillator(); // screaming upper harmonic
      this.osc3.type = 'square';

      this.osc3Gain = ctx.createGain();
      this.osc3Gain.gain.value = 0.14;

      this.osc1.connect(this.shaper);
      this.osc2.connect(this.shaper);
      this.osc3.connect(this.osc3Gain);
      this.osc3Gain.connect(this.shaper);
      this.shaper.connect(this.engFilter);
      this.engFilter.connect(this.engineBus);
      this.engineBus.connect(this.master);

      this.osc1.start();
      this.osc2.start();
      this.osc3.start();

      // --- Shared white noise buffer for wind, tires, boost & exhaust pop ---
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
      this.windFilter.Q.value = 0.7;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      this.windSrc.start();

      // Tire scrub / slide hiss
      this.tireSrc = ctx.createBufferSource();
      this.tireSrc.buffer = noiseBuf;
      this.tireSrc.loop = true;
      this.tireFilter = ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 1800;
      this.tireFilter.Q.value = 2.8;
      this.tireGain = ctx.createGain();
      this.tireGain.gain.value = 0;
      this.tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.master);
      this.tireSrc.start();

      // Subtle dusk synth ambient pad (purely procedural, toggleable via Music pill)
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.08 : 0;
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 420;
      this.musicGain.connect(padFilter);
      padFilter.connect(this.master);

      const chord = [110, 164.81, 220, 261.63]; // warm Am7 dusk chord
      this.padOscs = chord.map((f, idx) => {
        const o = ctx.createOscillator();
        o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        o.frequency.value = f;
        o.detune.value = (idx - 1.5) * 7;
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
      this.master.gain.setTargetAtTime(on ? 0.42 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.08 : 0, this.ctx.currentTime, 0.18);
    }
  }

  playPop(strength = 0.7) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPop < 0.09) return;
    this.lastPop = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(620 + Math.random() * 260, now);
    flt.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(now, Math.random(), 0.12);
  }

  update({ active, rpm, throttle, speedMs, slip, boostActive, shiftCut, scrape }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineBus.gain.setTargetAtTime(0.0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.12);
      this.tireGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    // Firing frequency multiplier gives each engine layout its distinct scream!
    const layoutMult = this.layout === 'V4' ? 1.85 : this.layout === 'I3' ? 1.6 : 2.1;
    const f = Math.max(42, (rpm / 60) * layoutMult * this.basePitch);
    const revNorm = Math.min(1, rpm / 16000);

    this.osc1.frequency.setTargetAtTime(f, now, 0.015);
    this.osc2.frequency.setTargetAtTime(this.layout === 'V4' ? f * 0.505 : f * 0.5, now, 0.015);
    this.osc3.frequency.setTargetAtTime(f * (this.layout === 'I3' ? 1.5 : 2.0), now, 0.015);

    const cut = shiftCut ? 0.18 : 1.0;
    const engLevel = (0.16 + throttle * 0.24 + revNorm * 0.22 + boostActive * 0.14) * cut;
    this.engineBus.gain.setTargetAtTime(engLevel, now, 0.025);
    this.engFilter.frequency.setTargetAtTime(520 + revNorm * 2800 + throttle * 900 + boostActive * 1100, now, 0.03);
    this.osc3Gain.gain.setTargetAtTime(0.08 + revNorm * 0.18, now, 0.03);

    // Wind rush above 50 km/h
    const speedNorm = Math.min(1, speedMs / 86);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1650 + boostActive * 550, now, 0.06);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.28 + boostActive * 0.15, now, 0.06);

    // Tire scrub / gravel scrape
    const tireVol = Math.min(0.28, slip * 0.22 + scrape * 0.34);
    this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 950 : 1850 + speedNorm * 400, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
  }
}
