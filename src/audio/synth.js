/**
 * Rich zero-asset procedural MotoGP Web Audio engine:
 *  - 4-layer cylinder-layout superbike synth (I4 scream / V4 bark / I3 howl)
 *  - Quickshifter crack, throttle-lift burble, Doppler pass-by whoosh, impact thud
 *  - Authentic dual-tone Italian sportbike Horn (press H or click Horn icon!)
 *  - 100% original copyright-free procedural 108 BPM Synthwave Dusk Music Generator
 */
const PROGRESSION = [
  { root: 110.0, pad: [220, 261.63, 329.63], arp: [110, 164.81, 220, 196], lead: [440, 0, 523.25, 493.88, 392, 0, 329.63, 0] },   // Am
  { root: 87.31, pad: [174.61, 220, 261.63], arp: [87.31, 130.81, 174.61, 130.81], lead: [349.23, 0, 440, 523.25, 493.88, 0, 440, 0] }, // F
  { root: 130.81, pad: [261.63, 329.63, 392], arp: [130.81, 196, 261.63, 196], lead: [523.25, 0, 587.33, 659.25, 587.33, 0, 523.25, 0] }, // C
  { root: 98.0, pad: [196, 246.94, 293.66], arp: [98, 146.83, 196, 146.83], lead: [392, 0, 493.88, 440, 392, 0, 329.63, 293.66] }  // G
];

const EIGHTH_SEC = 60 / 108 / 2; // 108 BPM eighth-note pulse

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
    this.stepTimer = 0;
    this.stepIndex = 0;
    this.hornOn = false;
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
      this.master.gain.value = this.enabled ? 0.50 : 0;
      this.master.connect(ctx.destination);

      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 4;
      this.comp.connect(this.master);

      // --- Engine Voice (4-layer MotoGP synth) ---
      this.engineBus = ctx.createGain();
      this.engineBus.gain.value = 0;

      this.bodyFilter = ctx.createBiquadFilter();
      this.bodyFilter.type = 'bandpass';
      this.bodyFilter.frequency.value = 220;
      this.bodyFilter.Q.value = 1.3;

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

      this.osc2Gain = ctx.createGain(); this.osc2Gain.gain.value = 0.55;
      this.osc3Gain = ctx.createGain(); this.osc3Gain.gain.value = 0.16;
      this.subGain = ctx.createGain(); this.subGain.gain.value = 0.45;

      this.osc1.connect(this.shaper);
      this.osc2.connect(this.osc2Gain); this.osc2Gain.connect(this.shaper);
      this.osc3.connect(this.osc3Gain); this.osc3Gain.connect(this.shaper);
      this.oscSub.connect(this.subGain); this.subGain.connect(this.bodyFilter);
      this.shaper.connect(this.screamFilter);
      this.screamFilter.connect(this.engineBus);
      this.bodyFilter.connect(this.engineBus);
      this.engineBus.connect(this.comp);

      this.osc1.start(); this.osc2.start(); this.osc3.start(); this.oscSub.start();

      this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 24;
      this.lfoGain = ctx.createGain(); this.lfoGain.gain.value = 3.5;
      this.lfo.connect(this.lfoGain); this.lfoGain.connect(this.osc1.detune);
      this.lfo.start();

      // --- Shared Noise Buffer ---
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

      // Wind rush
      this.windSrc = ctx.createBufferSource(); this.windSrc.buffer = noiseBuf; this.windSrc.loop = true;
      this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 420; this.windFilter.Q.value = 0.65;
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.comp);
      this.windSrc.start();

      // Tire scrub / scrape
      this.tireSrc = ctx.createBufferSource(); this.tireSrc.buffer = noiseBuf; this.tireSrc.loop = true;
      this.tireFilter = ctx.createBiquadFilter(); this.tireFilter.type = 'bandpass'; this.tireFilter.frequency.value = 1750; this.tireFilter.Q.value = 2.4;
      this.tireGain = ctx.createGain(); this.tireGain.gain.value = 0;
      this.tireSrc.connect(this.tireFilter); this.tireFilter.connect(this.tireGain); this.tireGain.connect(this.comp);
      this.tireSrc.start();

      // --- Dual-Tone Italian Sportbike Horn (440 Hz + 554.37 Hz) ---
      this.hornGain = ctx.createGain();
      this.hornGain.gain.value = 0;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.value = 980;
      hornFilter.Q.value = 0.85;
      this.hornOscA = ctx.createOscillator(); this.hornOscA.type = 'sawtooth'; this.hornOscA.frequency.value = 440;
      this.hornOscB = ctx.createOscillator(); this.hornOscB.type = 'sawtooth'; this.hornOscB.frequency.value = 554.37;
      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.comp);
      this.hornOscA.start();
      this.hornOscB.start();

      // --- Copyright-Free Procedural Synthwave Dusk Music Bus ---
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;
      const padFlt = ctx.createBiquadFilter();
      padFlt.type = 'lowpass';
      padFlt.frequency.value = 680;
      this.padBus = ctx.createGain();
      this.padBus.gain.value = 0.22;
      this.padBus.connect(padFlt);
      padFlt.connect(this.musicGain);
      this.musicGain.connect(this.comp);

      this.padOscs = PROGRESSION[0].pad.map((f, idx) => {
        const o = ctx.createOscillator();
        o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        o.frequency.value = f;
        o.detune.value = (idx - 1) * 9;
        const g = ctx.createGain(); g.gain.value = 0.24;
        o.connect(g); g.connect(this.padBus);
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
      this.master.gain.setTargetAtTime(on ? 0.50 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.24 : 0, this.ctx.currentTime, 0.14);
    }
  }

  setHorn(on) {
    this.hornOn = on;
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    const now = this.ctx.currentTime;
    this.hornGain.gain.cancelScheduledValues(now);
    this.hornGain.gain.setTargetAtTime(on && this.enabled ? 0.42 : 0, now, on ? 0.012 : 0.03);
  }

  playHornTap() {
    this.unlock();
    this.setHorn(true);
    setTimeout(() => this.setHorn(false), 260);
  }

  /** Step procedural 108 BPM Synthwave Dusk music sequencer */
  _tickMusic(dt) {
    if (!this.initialized || !this.musicEnabled || !this.enabled || !this.ctx) return;
    this.stepTimer += dt;
    if (this.stepTimer < EIGHTH_SEC) return;
    this.stepTimer -= EIGHTH_SEC;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const bar = Math.floor(this.stepIndex / 8) % PROGRESSION.length;
    const step = this.stepIndex % 8;
    const chord = PROGRESSION[bar];
    const barCycle = Math.floor(this.stepIndex / 32);

    // Update warm twilight pad on bar downbeat
    if (step === 0) {
      for (let i = 0; i < this.padOscs.length; i++) {
        this.padOscs[i].frequency.setTargetAtTime(chord.pad[i], now, 0.22);
      }
    }

    // Punchy soft kick on beats 0 & 4
    if (step === 0 || step === 4) {
      const k = ctx.createOscillator();
      const kg = ctx.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(125, now);
      k.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kg.gain.setValueAtTime(0.45, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      k.connect(kg); kg.connect(this.musicGain);
      k.start(now); k.stop(now + 0.19);
    }

    // Crisp filtered hi-hat on off-beats
    if (step % 2 === 1) {
      const h = ctx.createBufferSource(); h.buffer = this.noiseBuf;
      const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 6200;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.08, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      h.connect(hf); hf.connect(hg); hg.connect(this.musicGain);
      h.start(now, Math.random(), 0.05);
    }

    // Driving analog Outrun bassline arpeggio (8th notes!)
    const bassFreq = chord.arp[step % chord.arp.length];
    const b = ctx.createOscillator(); b.type = 'sawtooth';
    b.frequency.setValueAtTime(bassFreq, now);
    const bf = ctx.createBiquadFilter(); bf.type = 'lowpass';
    bf.frequency.setValueAtTime(620, now);
    bf.frequency.exponentialRampToValueAtTime(190, now + 0.20);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.24, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    b.connect(bf); bf.connect(bg); bg.connect(this.musicGain);
    b.start(now); b.stop(now + 0.24);

    // Dreamy twilight synth lead melody (gentle octave lift on alternate bars!)
    const leadNote = chord.lead[step];
    if (leadNote > 0 && (barCycle % 2 === 0 || step % 2 === 0)) {
      const l = ctx.createOscillator(); l.type = 'triangle';
      const octave = barCycle % 3 === 2 ? 2.0 : 1.0;
      l.frequency.setValueAtTime(leadNote * octave, now);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0.001, now);
      lg.gain.linearRampToValueAtTime(0.16, now + 0.025);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      l.connect(lg); lg.connect(this.musicGain);
      l.start(now); l.stop(now + 0.36);
    }

    this.stepIndex++;
  }

  playPop(strength = 0.75) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPop < 0.08) return;
    this.lastPop = now;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(520 + Math.random() * 280, now); flt.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(flt); flt.connect(g); g.connect(this.comp);
    src.start(now, Math.random(), 0.13);
  }

  playWhoosh(intensity = 0.85, oncoming = false) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(oncoming ? 1800 : 1200, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.34);
    flt.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(flt); flt.connect(g); g.connect(this.comp);
    src.start(now, Math.random(), 0.38);
  }

  playImpact() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    o.connect(g); g.connect(this.comp);
    o.start(now); o.stop(now + 0.26);
    this.playPop(1.0);
  }

  update({ dt = 0.016, active, rpm, throttle, speedMs, slip, boostActive, shiftCut, scrape }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    this._tickMusic(dt);

    if (!active) {
      this.engineBus.gain.setTargetAtTime(0.0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.12);
      this.tireGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    if (this.lastThrottle > 0.65 && throttle < 0.12 && rpm > 8500) {
      this.playPop(0.55);
    }
    this.lastThrottle = throttle;

    const layoutMult = this.layout === 'V4' ? 1.82 : this.layout === 'I3' ? 1.56 : 2.15;
    const f = Math.max(40, (rpm / 60) * layoutMult * this.basePitch);
    const revNorm = Math.min(1, rpm / 16000);

    this.osc1.frequency.setTargetAtTime(f, now, 0.012);
    this.osc2.frequency.setTargetAtTime(this.layout === 'V4' ? f * 0.506 : this.layout === 'I3' ? f * 0.75 : f * 0.5, now, 0.012);
    this.osc3.frequency.setTargetAtTime(this.layout === 'I3' ? f * 1.5 : f * 2.0, now, 0.012);
    this.oscSub.frequency.setTargetAtTime(f * 0.25, now, 0.015);
    this.lfo.frequency.setTargetAtTime(16 + revNorm * 42, now, 0.05);
    this.lfoGain.gain.setTargetAtTime(this.layout === 'V4' ? 12 : 4.5, now, 0.05);

    const cut = shiftCut ? 0.15 : 1.0;
    const engLevel = (0.17 + throttle * 0.22 + revNorm * 0.24 + boostActive * 0.14) * cut;
    this.engineBus.gain.setTargetAtTime(engLevel, now, 0.022);
    this.screamFilter.frequency.setTargetAtTime(600 + revNorm * 3400 + throttle * 950 + boostActive * 1200, now, 0.028);
    this.bodyFilter.frequency.setTargetAtTime(150 + revNorm * 280, now, 0.03);
    this.osc3Gain.gain.setTargetAtTime(0.08 + revNorm * 0.24, now, 0.028);

    const speedNorm = Math.min(1, speedMs / 86);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1750 + boostActive * 600, now, 0.05);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.28 + boostActive * 0.15, now, 0.05);

    const tireVol = Math.min(0.28, slip * 0.22 + scrape * 0.36);
    this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1800 + speedNorm * 420, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
  }
}
