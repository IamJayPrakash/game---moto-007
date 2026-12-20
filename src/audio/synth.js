/**
 * Rich zero-asset procedural MotoGP Web Audio engine:
 *  - 4-layer cylinder-layout superbike synth (I4 scream / V4 bark / I3 howl)
 *  - Quickshifter crack, throttle-lift burble, Doppler pass-by whoosh, impact thud
 *  - Dual-tone Italian sportbike Horn (press H or click Horn icon!)
 *  - 3 original copyright-free procedural music tracks (switchable live!)
 *    plus automatic playback support if user adds public/music.mp3 (e.g. from Gemini/Lyria).
 */
export const MUSIC_TRACKS = [
  {
    id: 'apex-fury',
    name: 'Apex Fury · Rock',
    bpm: 140,
    style: 'rock',
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    // Classic badass E-minor hard rock power-chord progression (E5 -> G5 -> A5 -> C5/B5)
    progression: [
      { pad: [82.41, 123.47, 164.81], arp: [82.41, 82.41, 82.41, 82.41], lead: [329.63, 0, 392, 0, 329.63, 493.88, 0, 392] },
      { pad: [98.0, 146.83, 196.0], arp: [98.0, 98.0, 98.0, 98.0], lead: [392, 0, 440, 0, 493.88, 0, 392, 0] },
      { pad: [110.0, 164.81, 220.0], arp: [110.0, 110.0, 110.0, 110.0], lead: [440, 0, 523.25, 0, 493.88, 440, 392, 0] },
      { pad: [130.81, 196.0, 123.47], arp: [130.81, 130.81, 123.47, 123.47], lead: [523.25, 587.33, 659.25, 0, 493.88, 0, 329.63, 0] }
    ]
  },
  {
    id: 'sera-dusk',
    name: 'Sera Dusk',
    bpm: 108,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    progression: [
      { pad: [220, 261.63, 329.63], arp: [110, 164.81, 220, 196], lead: [440, 0, 523.25, 493.88, 392, 0, 329.63, 0] },
      { pad: [174.61, 220, 261.63], arp: [87.31, 130.81, 174.61, 130.81], lead: [349.23, 0, 440, 523.25, 493.88, 0, 440, 0] },
      { pad: [261.63, 329.63, 392], arp: [130.81, 196, 261.63, 196], lead: [523.25, 0, 587.33, 659.25, 587.33, 0, 523.25, 0] },
      { pad: [196, 246.94, 293.66], arp: [98, 146.83, 196, 146.83], lead: [392, 0, 493.88, 440, 392, 0, 329.63, 293.66] }
    ]
  },
  {
    id: 'highline',
    name: 'Highline',
    bpm: 124,
    leadWave: 'sawtooth',
    bassWave: 'square',
    progression: [
      { pad: [164.81, 196, 246.94], arp: [82.41, 82.41, 123.47, 164.81], lead: [329.63, 392, 0, 493.88, 440, 0, 392, 329.63] },
      { pad: [130.81, 164.81, 196], arp: [65.41, 65.41, 98, 130.81], lead: [523.25, 0, 493.88, 392, 440, 392, 0, 329.63] },
      { pad: [146.83, 185, 220], arp: [73.42, 73.42, 110, 146.83], lead: [293.66, 369.99, 440, 0, 493.88, 440, 369.99, 0] },
      { pad: [123.47, 146.83, 185], arp: [61.74, 61.74, 92.5, 123.47], lead: [493.88, 0, 440, 369.99, 329.63, 0, 293.66, 0] }
    ]
  },
  {
    id: 'afterglow',
    name: 'Afterglow',
    bpm: 92,
    leadWave: 'sine',
    bassWave: 'triangle',
    progression: [
      { pad: [174.61, 220, 261.63, 329.63], arp: [87.31, 130.81, 174.61, 164.81], lead: [659.25, 0, 523.25, 0, 440, 0, 349.23, 0] },
      { pad: [164.81, 196, 246.94, 293.66], arp: [82.41, 123.47, 164.81, 146.83], lead: [587.33, 0, 493.88, 0, 392, 0, 329.63, 0] },
      { pad: [146.83, 174.61, 220, 261.63], arp: [73.42, 110, 146.83, 130.81], lead: [523.25, 0, 440, 0, 349.23, 0, 293.66, 0] },
      { pad: [130.81, 164.81, 196, 246.94], arp: [65.41, 98, 130.81, 123.47], lead: [493.88, 0, 392, 0, 329.63, 0, 261.63, 0] }
    ]
  }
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
    this.stepTimer = 0;
    this.stepIndex = 0;
    this.trackIndex = 0;
    this.hornOn = false;
    this.onTrackChange = null;
  }

  getCurrentTrack() {
    return MUSIC_TRACKS[this.trackIndex];
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % MUSIC_TRACKS.length;
    this.stepIndex = 0;
    this.stepTimer = 0;
    this.unlock();
    this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled);
    return this.getCurrentTrack();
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
      this.master.gain.value = this.enabled ? 0.58 : 0;
      this.master.connect(ctx.destination);

      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -9;
      this.comp.knee.value = 16;
      this.comp.ratio.value = 4;
      this.comp.connect(this.master);

      // --- Engine Voice (balanced so music always breathes clearly underneath!) ---
      this.engineBus = ctx.createGain();
      this.engineBus.gain.value = 0;

      this.bodyFilter = ctx.createBiquadFilter();
      this.bodyFilter.type = 'bandpass';
      this.bodyFilter.frequency.value = 220;
      this.bodyFilter.Q.value = 1.25;

      this.screamFilter = ctx.createBiquadFilter();
      this.screamFilter.type = 'lowpass';
      this.screamFilter.frequency.value = 1200;
      this.screamFilter.Q.value = 3.0;

      this.shaper = ctx.createWaveShaper();
      this.shaper.curve = this._makeDriveCurve(3.4);

      this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth';
      this.osc2 = ctx.createOscillator(); this.osc2.type = 'sawtooth';
      this.osc3 = ctx.createOscillator(); this.osc3.type = 'square';
      this.oscSub = ctx.createOscillator(); this.oscSub.type = 'triangle';

      this.osc2Gain = ctx.createGain(); this.osc2Gain.gain.value = 0.50;
      this.osc3Gain = ctx.createGain(); this.osc3Gain.gain.value = 0.14;
      this.subGain = ctx.createGain(); this.subGain.gain.value = 0.42;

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
      this.hornGain = ctx.createGain(); this.hornGain.gain.value = 0;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'bandpass'; hornFilter.frequency.value = 980; hornFilter.Q.value = 0.85;
      this.hornOscA = ctx.createOscillator(); this.hornOscA.type = 'sawtooth'; this.hornOscA.frequency.value = 440;
      this.hornOscB = ctx.createOscillator(); this.hornOscB.type = 'sawtooth'; this.hornOscB.frequency.value = 554.37;
      this.hornOscA.connect(hornFilter); this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain); this.hornGain.connect(this.comp);
      this.hornOscA.start(); this.hornOscB.start();

      // --- Audible, punchy Music Bus (independent mute!) + Guitar Overdrive Amp Shaper ---
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.46 : 0;
      this.guitarShaper = ctx.createWaveShaper();
      this.guitarShaper.curve = this._makeDriveCurve(7.5);
      this.guitarCab = ctx.createBiquadFilter();
      this.guitarCab.type = 'lowpass';
      this.guitarCab.frequency.value = 2400;
      this.guitarShaper.connect(this.guitarCab);
      this.guitarCab.connect(this.musicGain);

      const padFlt = ctx.createBiquadFilter();
      padFlt.type = 'lowpass'; padFlt.frequency.value = 720;
      this.padBus = ctx.createGain(); this.padBus.gain.value = 0.24;
      this.padBus.connect(padFlt); padFlt.connect(this.musicGain);
      this.musicGain.connect(this.comp);

      this.padOscs = MUSIC_TRACKS[0].progression[0].pad.slice(0, 3).map((f, idx) => {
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
      this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled);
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
      this.master.gain.setTargetAtTime(on ? 0.58 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.44 : 0, this.ctx.currentTime, 0.12);
    }
    this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled);
  }

  setHorn(on) {
    this.hornOn = on;
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    const now = this.ctx.currentTime;
    this.hornGain.gain.cancelScheduledValues(now);
    this.hornGain.gain.setTargetAtTime(on && this.enabled ? 0.46 : 0, now, on ? 0.012 : 0.03);
  }

  playHornTap() {
    this.unlock();
    this.setHorn(true);
    setTimeout(() => this.setHorn(false), 260);
  }

  /** Tick procedural sequencer for currently selected track */
  _tickMusic(dt) {
    if (!this.initialized || !this.musicEnabled || !this.enabled || !this.ctx) return;
    const track = this.getCurrentTrack();
    const eighth = 60 / track.bpm / 2;
    this.stepTimer += dt;
    if (this.stepTimer < eighth) return;
    this.stepTimer -= eighth;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const bar = Math.floor(this.stepIndex / 8) % track.progression.length;
    const step = this.stepIndex % 8;
    const chord = track.progression[bar];
    const barCycle = Math.floor(this.stepIndex / 32);

    if (step === 0) {
      for (let i = 0; i < this.padOscs.length; i++) {
        this.padOscs[i].frequency.setTargetAtTime(chord.pad[i % chord.pad.length], now, 0.22);
      }
    }

    // Kick drum (+ badass heavy rock double-kick hit on Apex Fury!)
    const isRock = track.style === 'rock';
    if (step === 0 || step === 4 || (isRock && step === 6)) {
      const k = ctx.createOscillator();
      const kg = ctx.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(isRock ? 155 : 132, now);
      k.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      kg.gain.setValueAtTime(isRock ? 0.65 : 0.55, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      k.connect(kg); kg.connect(this.musicGain);
      k.start(now); k.stop(now + 0.19);
    }

    // Punchy rock snare on beats 2 & 4 (steps 2 & 6)!
    if (isRock && (step === 2 || step === 6)) {
      const sn = ctx.createBufferSource(); sn.buffer = this.noiseBuf;
      const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1650; sf.Q.value = 0.85;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.38, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      sn.connect(sf); sf.connect(sg); sg.connect(this.musicGain);
      sn.start(now, Math.random(), 0.15);
    }

    // Filtered hi-hat / crash cymbal
    if (step % 2 === 1 || (isRock && step % 2 === 0)) {
      const h = ctx.createBufferSource(); h.buffer = this.noiseBuf;
      const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = isRock ? 4800 : 6000;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(isRock ? 0.13 : 0.11, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + (isRock && step === 0 ? 0.14 : 0.045));
      h.connect(hf); hf.connect(hg); hg.connect(this.musicGain);
      h.start(now, Math.random(), 0.15);
    }

    // Overdriven rock power-chord chug guitar OR driving synth bass arpeggio!
    const bassFreq = chord.arp[step % chord.arp.length];
    if (isRock) {
      // Palm-muted root + fifth power chord through tube overdrive shaper!
      const accent = step === 0 || step === 3 || step === 6;
      const gLen = accent ? 0.22 : 0.12;
      for (const mult of [1, 1.498, 2.0]) {
        const gtr = ctx.createOscillator();
        gtr.type = 'sawtooth';
        gtr.frequency.setValueAtTime(bassFreq * mult, now);
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(accent ? 0.22 : 0.11, now);
        gg.gain.exponentialRampToValueAtTime(0.001, now + gLen);
        gtr.connect(gg); gg.connect(this.guitarShaper);
        gtr.start(now); gtr.stop(now + gLen + 0.01);
      }
    } else {
      const b = ctx.createOscillator(); b.type = track.bassWave;
      b.frequency.setValueAtTime(bassFreq, now);
      const bf = ctx.createBiquadFilter(); bf.type = 'lowpass';
      bf.frequency.setValueAtTime(track.id === 'highline' ? 920 : 620, now);
      bf.frequency.exponentialRampToValueAtTime(190, now + 0.20);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.30, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      b.connect(bf); bf.connect(bg); bg.connect(this.musicGain);
      b.start(now); b.stop(now + 0.24);
    }

    // Screaming overdrive guitar lead / dreamy synth lead!
    const leadNote = chord.lead[step];
    if (leadNote > 0) {
      const l = ctx.createOscillator(); l.type = track.leadWave;
      const octave = barCycle % 3 === 2 && track.id !== 'afterglow' ? 2.0 : 1.0;
      l.frequency.setValueAtTime(leadNote * octave, now);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0.001, now);
      lg.gain.linearRampToValueAtTime(isRock ? 0.20 : 0.24, now + 0.02);
      lg.gain.exponentialRampToValueAtTime(0.001, now + (isRock ? 0.26 : 0.34));
      if (isRock) {
        l.connect(lg); lg.connect(this.guitarShaper);
      } else {
        const lf = ctx.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 2200;
        l.connect(lf); lf.connect(lg); lg.connect(this.musicGain);
      }
      l.start(now); l.stop(now + 0.38);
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
    g.gain.setValueAtTime(0.28 * strength, now);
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
    g.gain.linearRampToValueAtTime(0.26 * intensity, now + 0.08);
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
    g.gain.setValueAtTime(0.42, now);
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
    const engLevel = (0.13 + throttle * 0.17 + revNorm * 0.18 + boostActive * 0.12) * cut;
    this.engineBus.gain.setTargetAtTime(engLevel, now, 0.022);
    this.screamFilter.frequency.setTargetAtTime(600 + revNorm * 3200 + throttle * 850 + boostActive * 1100, now, 0.028);
    this.bodyFilter.frequency.setTargetAtTime(150 + revNorm * 260, now, 0.03);
    this.osc3Gain.gain.setTargetAtTime(0.06 + revNorm * 0.20, now, 0.028);

    const speedNorm = Math.min(1, speedMs / 86);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1650 + boostActive * 550, now, 0.05);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.22 + boostActive * 0.14, now, 0.05);

    const tireVol = Math.min(0.24, slip * 0.18 + scrape * 0.34);
    this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1800 + speedNorm * 420, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
  }
}
