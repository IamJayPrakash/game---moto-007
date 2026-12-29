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
    id: 'punjabi-dhol',
    name: 'Punjabi Dhol · Bhangra',
    bpm: 106,
    style: 'punjabi_dhol',
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    // Classic high-energy Punjabi D-major/Mixolydian tumbi & dhol progression!
    progression: [
      { root: 73.42, tumbi: [587.33, 0, 587.33, 659.25, 739.99, 0, 659.25, 587.33] }, // D5-E5-F#5
      { root: 65.41, tumbi: [523.25, 0, 587.33, 659.25, 587.33, 0, 523.25, 0] },      // C5-D5-E5 (Mixolydian Bhangra!)
      { root: 73.42, tumbi: [587.33, 659.25, 739.99, 0, 783.99, 739.99, 659.25, 0] }, // D-E-F#-G
      { root: 82.41, tumbi: [659.25, 0, 587.33, 523.25, 587.33, 0, 587.33, 0] }       // E-D-C-D turnaround
    ]
  },
  {
    id: 'desi-highway',
    name: 'Desi Highway · Tabla & Flute',
    bpm: 96,
    style: 'desi_flute',
    leadWave: 'sine',
    bassWave: 'triangle',
    // Evocative twilight Raga Yaman / Pahadi bansuri flute over gentle Keherwa tabla!
    progression: [
      { root: 73.42, flute: [587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 0] },
      { root: 65.41, flute: [783.99, 0, 739.99, 659.25, 587.33, 0, 0, 0] },
      { root: 73.42, flute: [659.25, 739.99, 880.0, 0, 987.77, 0, 880.0, 0] },
      { root: 65.41, flute: [739.99, 0, 659.25, 0, 587.33, 0, 587.33, 0] }
    ]
  },
  {
    id: 'highway-anthem',
    name: 'Highway Anthem · Rock',
    bpm: 112,
    style: 'arena_rock',
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    // Classic strutting A-major highway rock anthem (A5 -> G5 -> D5 -> E5, ~112 BPM!)
    progression: [
      {
        root: 55.0, // A1 bass
        gtrRoot: 110.0, // A2 guitar power chord
        pad: [110.0, 164.81, 220.0],
        lead: [440.0, 0, 554.37, 0, 659.25, 0, 554.37, 440.0],
        bend: [false, false, true, false, true, false, false, false]
      },
      {
        root: 49.0, // G1 bass
        gtrRoot: 98.0, // G2 guitar power chord
        pad: [98.0, 146.83, 196.0],
        lead: [392.0, 0, 493.88, 0, 587.33, 0, 493.88, 0],
        bend: [false, false, false, false, true, false, false, false]
      },
      {
        root: 73.42, // D2 bass
        gtrRoot: 146.83, // D3 guitar power chord
        pad: [146.83, 220.0, 293.66],
        lead: [587.33, 0, 659.25, 0, 739.99, 0, 659.25, 587.33],
        bend: [false, false, false, false, true, false, false, false]
      },
      {
        root: 82.41, // E2 bass
        gtrRoot: 164.81, // E3 guitar power chord
        pad: [164.81, 246.94, 329.63],
        lead: [659.25, 0, 587.33, 0, 493.88, 554.37, 659.25, 0],
        bend: [true, false, false, false, false, false, true, false]
      }
    ]
  },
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
    name: 'Sunset Drive',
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

/** Distinct real-world motorcycle acoustic firing profiles (crank angle, harmonics, pulse, cam whine!) */
const ENGINE_VOICES = {
  screamer_i4: {
    // Even 180° flat-plane crank -> silky turbine siren shriek!
    mult: 2.25, h2: 0.5, h3: 2.0, sub: 0.25,
    w1: 'sawtooth', w2: 'sawtooth', w3: 'sawtooth',
    g2: 0.42, g3: 0.30, gSub: 0.22,
    drive: 2.4, screamMin: 950, screamSpan: 4200, bodyMin: 260, bodySpan: 420,
    lfoRate: 12, lfoDepth: 2.0, whine: 0.0
  },
  crossplane_cp4: {
    // Yamaha YZF-R1/M1 uneven 270-180-90-180° crank -> unmistakable mini-V8 burbling growl!
    mult: 1.52, h2: 0.504, h3: 1.252, sub: 0.25,
    w1: 'sawtooth', w2: 'square', w3: 'triangle',
    g2: 0.64, g3: 0.28, gSub: 0.62,
    drive: 4.5, screamMin: 460, screamSpan: 2550, bodyMin: 110, bodySpan: 240,
    lfoRate: 28, lfoDepth: 42.0, pulseDepth: 0.40, noiseAmt: 0.12, whine: 0.05
  },
  ducati_v4: {
    // Ducati Panigale/Desmosedici Twin-Pulse V4 -> deep syncopated heartbeat bark turning into fierce Desmo howl!
    mult: 1.40, h2: 0.70, h3: 1.495, sub: 0.35,
    w1: 'sawtooth', w2: 'sawtooth', w3: 'square',
    g2: 0.60, g3: 0.24, gSub: 0.68,
    drive: 5.2, screamMin: 500, screamSpan: 2850, bodyMin: 120, bodySpan: 260,
    lfoRate: 22, lfoDepth: 52.0, pulseDepth: 0.36, noiseAmt: 0.16, whine: 0.07
  },
  aprilia_v4: {
    // Aprilia 65° RSV4/RS-GP -> razor-edged angry mid-range bark & biting rasp!
    mult: 1.68, h2: 0.66, h3: 1.98, sub: 0.33,
    w1: 'sawtooth', w2: 'sawtooth', w3: 'square',
    g2: 0.58, g3: 0.30, gSub: 0.54,
    drive: 5.0, screamMin: 720, screamSpan: 3400, bodyMin: 165, bodySpan: 320,
    lfoRate: 32, lfoDepth: 34.0, pulseDepth: 0.26, noiseAmt: 0.18, whine: 0.06
  },
  triple_i3: {
    // Triumph/MV 120° Inline-3 -> signature howling 1.5x turbine whistle + smooth hollow growl!
    mult: 1.54, h2: 0.75, h3: 1.50, sub: 0.50,
    w1: 'sawtooth', w2: 'triangle', w3: 'sine',
    g2: 0.58, g3: 0.38, gSub: 0.44,
    drive: 3.1, screamMin: 680, screamSpan: 3400, bodyMin: 190, bodySpan: 330,
    lfoRate: 16, lfoDepth: 8.5, pulseDepth: 0.10, noiseAmt: 0.08, whine: 0.19
  },
  factory_v4: {
    // Factory GP25 V4 + savage straight-cut gear-cam whine + raspy open exhaust!
    mult: 1.78, h2: 0.502, h3: 2.01, sub: 0.25,
    w1: 'sawtooth', w2: 'sawtooth', w3: 'square',
    g2: 0.56, g3: 0.32, gSub: 0.60,
    drive: 5.4, screamMin: 760, screamSpan: 3800, bodyMin: 145, bodySpan: 300,
    lfoRate: 26, lfoDepth: 36.0, pulseDepth: 0.28, noiseAmt: 0.20, whine: 0.28
  },
  enfield_thump: {
    // Classic Royal Enfield 349cc long-stroke single -> crisp open-pipe "phut-phut-phut / phat-phat-phat"!
    thumper: true,
    mult: 0.5, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sine', w2: 'triangle', w3: 'sine',
    g2: 0.18, g3: 0.05, gSub: 0.35,
    drive: 1.8, screamMin: 180, screamSpan: 340, bodyMin: 75, bodySpan: 110,
    lfoRate: 8, lfoDepth: 4.0, whine: 0.0
  },
  splendor_commuter: {
    // Hero Splendor+ 97.2cc horizontal air-cooled single -> light crisp "tuk-tuk-tuk" commuter putt!
    commuter: true,
    mult: 0.5, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sine', w2: 'triangle', w3: 'sine',
    g2: 0.14, g3: 0.04, gSub: 0.18,
    drive: 1.5, screamMin: 260, screamSpan: 480, bodyMin: 140, bodySpan: 210,
    lfoRate: 10, lfoDepth: 2.0, whine: 0.02
  },
  buggy_boxer: {
    // Air-cooled Baja 1600cc Flat-4 Dune Buggy -> punchy uneven rally boxer rumble & open exhaust rasp!
    mult: 1.25, h2: 0.502, h3: 1.33, sub: 0.5,
    w1: 'sawtooth', w2: 'square', w3: 'sawtooth',
    g2: 0.58, g3: 0.22, gSub: 0.72,
    drive: 4.9, screamMin: 360, screamSpan: 1450, bodyMin: 95, bodySpan: 195,
    lfoRate: 19, lfoDepth: 48.0, pulseDepth: 0.44, noiseAmt: 0.22, whine: 0.0
  },
  auto_tuk_tuk: {
    // Indian Bajaj RE 198cc 3-wheeler auto-rickshaw -> brisk buzzy "putt-bzzz-putt"!
    autoTuk: true,
    mult: 0.65, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sawtooth', w2: 'triangle', w3: 'sine',
    g2: 0.16, g3: 0.05, gSub: 0.20,
    drive: 2.2, screamMin: 260, screamSpan: 480, bodyMin: 130, bodySpan: 190,
    lfoRate: 14, lfoDepth: 4.0, whine: 0.0
  },
  horse_gallop: {
    // Royal horse-drawn carriage -> rhythmic wooden-road horseshoe "clip-clop-clip-clop"!
    horse: true,
    mult: 0.5, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sine', w2: 'sine', w3: 'sine',
    g2: 0, g3: 0, gSub: 0,
    drive: 1.0, screamMin: 100, screamSpan: 100, bodyMin: 100, bodySpan: 100,
    lfoRate: 1, lfoDepth: 0, whine: 0.0
  },
  tractor_diesel: {
    // Classic Indian farm tractor 3-cyl diesel -> heavy slow "dhak-dhak-dhak" bass chug!
    tractor: true,
    mult: 0.55, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sawtooth', w2: 'triangle', w3: 'sine',
    g2: 0.24, g3: 0.06, gSub: 0.45,
    drive: 2.6, screamMin: 160, screamSpan: 280, bodyMin: 70, bodySpan: 110,
    lfoRate: 8, lfoDepth: 6.0, whine: 0.0
  },
  cycle_bell: {
    // Desi steel bicycle -> quiet authentic freewheel chain tick "tik-tik-tik"!
    cycle: true,
    mult: 0.5, h2: 1.0, h3: 1.5, sub: 0.5,
    w1: 'sine', w2: 'sine', w3: 'sine',
    g2: 0, g3: 0, gSub: 0,
    drive: 1.0, screamMin: 100, screamSpan: 100, bodyMin: 100, bodySpan: 100,
    lfoRate: 1, lfoDepth: 0, whine: 0.0
  },
  scooter_cvt: {
    // Honda Activa-style 110cc gearless scooter -> smooth zippy CVT hum!
    mult: 1.15, h2: 0.75, h3: 1.5, sub: 0.5,
    w1: 'triangle', w2: 'sine', w3: 'triangle',
    g2: 0.34, g3: 0.14, gSub: 0.28,
    drive: 1.8, screamMin: 340, screamSpan: 950, bodyMin: 145, bodySpan: 240,
    lfoRate: 12, lfoDepth: 4.5, pulseDepth: 0.08, noiseAmt: 0.06, whine: 0.09
  }
};

export class MotoAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicEnabled = true;
    this.initialized = false;
    this.layout = 'V4';
    this.voiceKey = 'ducati_v4';
    this.basePitch = 1.0;
    this.lastPop = 0;
    this.lastThrottle = 0;
    this.thumpTimer = 0;
    this.stepTimer = 0;
    this.stepIndex = 0;
    this.trackIndex = 0;
    this.hornOn = false;
    this.onTrackChange = null;
    this.customAudio = null;
    this.customUrl = null;
    this.customName = 'Featured Track';
    this.defaultTrackAvailable = true;
    this.usingCustom = true;
    this.fmMode = false;
    this.fmStations = [];
    this.fmIndex = 0;
    this.fmAudio = null;
    this.fmLoading = false;
    this.sfxVolume = 0.78;
    this.musicVolume = 0.50;
    this.faaahAudio = null;
    this.lastFaaahAt = 0;
    this.garageAudio = null;
    this.inGarage = true;
  }

  _targetMusicGain() {
    return this.musicEnabled && !this.inGarage && !this.usingCustom && !this.fmMode ? this.musicVolume * 0.68 : 0;
  }

  _ensureGarageAudio() {
    if (!this.garageAudio && typeof Audio !== 'undefined') {
      const el = new Audio('./sports-car-royalty-free-music-and-sounds-storyblocks-audio-1-1.mp3');
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.musicVolume;
      this.garageAudio = el;
    }
    return this.garageAudio;
  }

  setInGarage(flag) {
    this.inGarage = Boolean(flag);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.14);
    }
    this._syncCustomPlayback();
  }

  tryStartGarageMusic() {
    if (!this.inGarage || !this.musicEnabled || !this.enabled) return;
    const el = this._ensureGarageAudio();
    if (!el) return;
    el.volume = this.musicVolume;
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => { /* waits for first gesture */ });
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.enabled ? this.sfxVolume : 0, this.ctx.currentTime, 0.04);
    }
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.06);
    }
    if (this.customAudio) this.customAudio.volume = this.musicVolume;
    if (this.garageAudio) this.garageAudio.volume = this.musicVolume;
    if (this.fmAudio) this.fmAudio.volume = this.musicVolume * 0.85;
  }

  getCurrentTrack() {
    if (this.fmMode) {
      if (this.fmLoading) return { id: 'fm', name: 'FM · Tuning…' };
      const st = this.fmStations[this.fmIndex];
      return { id: 'fm', name: st ? `FM · ${st.name}` : 'FM · Offline' };
    }
    if (this.usingCustom && this.customName) {
      return { id: 'custom', name: this.customName };
    }
    return MUSIC_TRACKS[this.trackIndex];
  }

  /** Fetch curated live Indian FM stations (98.3 Mirchi, Red FM, Vividh Bharati, FM Gold, Punjabi, etc.) */
  async ensureFMStations() {
    if (this.fmStations.length) return this.fmStations;
    this.fmLoading = true;
    try {
      const urls = [
        'https://de1.api.radio-browser.info/json/stations/search?countrycode=IN&name=mirchi&hidebroken=true&order=clickcount&reverse=true&limit=8',
        'https://de1.api.radio-browser.info/json/stations/search?countrycode=IN&name=vividh&hidebroken=true&order=clickcount&reverse=true&limit=4',
        'https://de1.api.radio-browser.info/json/stations/search?countrycode=IN&name=fm%20gold&hidebroken=true&order=clickcount&reverse=true&limit=4',
        'https://de1.api.radio-browser.info/json/stations/search?countrycode=IN&order=clickcount&reverse=true&limit=28&hidebroken=true'
      ];
      const results = await Promise.all(
        urls.map((u) => fetch(u, { signal: AbortSignal.timeout(7000) }).then((r) => r.json()).catch(() => []))
      );
      const seen = new Set();
      const guessFreq = (n) => {
        const s = n.toLowerCase();
        if (s.includes('mirchi')) return '98.3 FM';
        if (s.includes('red fm') || s.includes('redfm')) return '93.5 FM';
        if (s.includes('big fm') || s.includes('bigfm')) return '92.7 FM';
        if (s.includes('fever')) return '104 FM';
        if (s.includes('radio city')) return '91.1 FM';
        if (s.includes('radio one')) return '94.3 FM';
        if (s.includes('fm gold')) return '100.1 FM';
        if (s.includes('fm rainbow')) return '102.6 FM';
        if (s.includes('vividh')) return 'AIR';
        if (s.includes('punjabi')) return 'PUN';
        return 'LIVE';
      };
      const out = [];
      for (const batch of results) {
        if (!Array.isArray(batch)) continue;
        for (const s of batch) {
          const u = s?.url_resolved;
          if (typeof u !== 'string' || !u.startsWith('https://')) continue;
          if (!(/mp3|aac/i.test(s.codec || '') || /\.(mp3|aac)/i.test(u))) continue;
          const cleanName = String(s.name || 'India FM').replace(/\s+/g, ' ').trim().slice(0, 24);
          const key = cleanName.toLowerCase();
          if (seen.has(key) || seen.has(u)) continue;
          seen.add(key); seen.add(u);
          out.push({ name: cleanName, freq: guessFreq(cleanName), url: u });
          if (out.length >= 16) break;
        }
        if (out.length >= 16) break;
      }
      this.fmStations = out;
    } catch {
      this.fmStations = [];
    }
    this.fmLoading = false;
    return this.fmStations;
  }

  selectFMStation(idx) {
    if (!this.fmStations.length) return { ok: false, name: this.getCurrentTrack().name };
    this.fmMode = true;
    this.usingCustom = false;
    this._syncCustomPlayback();
    this.musicEnabled = true;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    this.fmIndex = Math.max(0, Math.min(this.fmStations.length - 1, idx));
    this._playCurrentFM();
    return { ok: true, mode: 'fm', name: this.getCurrentTrack().name };
  }

  stopFM() {
    this.fmMode = false;
    this.fmLoading = false;
    if (this.fmAudio) {
      this.fmAudio.pause();
      this.fmAudio.src = '';
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.12);
    }
    this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, false);
  }

  /** Lazy-fetch free public HTTPS Indian FM stations via open-source Radio Browser API (0 kB until clicked!) */
  async toggleFM() {
    if (this.fmMode) {
      this.stopFM();
      return { ok: true, mode: 'music', name: this.getCurrentTrack().name };
    }
    this.fmMode = true;
    this.usingCustom = false;
    this._syncCustomPlayback();
    this.musicEnabled = true;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    this.onTrackChange?.('FM · Tuning…', true, true);
    await this.ensureFMStations();
    if (!this.fmMode) return { ok: true, mode: 'music', name: this.getCurrentTrack().name };
    if (!this.fmStations.length) {
      this.fmMode = false;
      if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.12);
      this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, false);
      return { ok: false, mode: 'music', name: this.getCurrentTrack().name };
    }
    this.fmIndex = this.fmIndex % this.fmStations.length;
    this._playCurrentFM();
    return { ok: true, mode: 'fm', name: this.getCurrentTrack().name };
  }

  _playCurrentFM() {
    const st = this.fmStations[this.fmIndex];
    if (!st) return;
    if (!this.fmAudio) {
      this.fmAudio = new Audio();
      this.fmAudio.preload = 'none';
      this.fmAudio.volume = 0.58;
      this.fmAudio.addEventListener('error', () => {
        if (!this.fmMode) return;
        this.onTrackChange?.('FM · Stream unavailable', this.musicEnabled, true);
      });
    }
    this.fmAudio.src = st.url;
    if (this.enabled && this.musicEnabled) {
      this.fmAudio.play().catch(() => {});
    }
    this.onTrackChange?.(`FM · ${st.name}`, this.musicEnabled, true);
  }

  loadCustomFile(file) {
    if (!file) return null;
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
      this.customUrl = null;
    }
    if (this.fmMode && this.fmAudio) {
      this.fmMode = false;
      this.fmAudio.pause();
      this.fmAudio.src = '';
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
    this.customUrl = URL.createObjectURL(file);
    this.customName = file.name.replace(/\.[^.]+$/, '').slice(0, 26);
    const el = new Audio(this.customUrl);
    el.loop = true;
    el.volume = this.musicVolume;
    this.customAudio = el;
    this.usingCustom = true;
    this.musicEnabled = true;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    if (this.enabled) {
      el.play().catch(() => {});
    }
    this.onTrackChange?.(this.customName, this.musicEnabled);
    return this.getCurrentTrack();
  }

  _syncCustomPlayback() {
    if (this.inGarage) {
      if (this.customAudio) this.customAudio.pause();
      if (this.fmAudio) this.fmAudio.pause();
      if (this.musicEnabled && this.enabled) {
        const gEl = this._ensureGarageAudio();
        if (gEl) {
          gEl.volume = this.musicVolume;
          gEl.play().catch(() => {});
        }
      } else if (this.garageAudio) {
        this.garageAudio.pause();
      }
      return;
    }

    if (this.garageAudio) {
      this.garageAudio.pause();
      this.garageAudio.currentTime = 0;
    }
    if (this.fmAudio) {
      this.fmAudio.volume = this.musicVolume * 0.85;
      if (this.fmMode && this.musicEnabled && this.enabled) {
        this.fmAudio.play().catch(() => {});
      } else {
        this.fmAudio.pause();
      }
    }
    if (!this.customAudio) return;
    this.customAudio.volume = this.musicVolume;
    if (!this.fmMode && this.usingCustom && this.musicEnabled && this.enabled) {
      this.customAudio.play().catch(() => {});
    } else {
      this.customAudio.pause();
    }
  }

  nextTrack() {
    if (this.fmMode && this.fmStations.length) {
      this.fmIndex = (this.fmIndex + 1) % this.fmStations.length;
      this._playCurrentFM();
      return this.getCurrentTrack();
    }
    if (this.usingCustom) {
      this.usingCustom = false;
      this.trackIndex = 0;
      this._syncCustomPlayback();
      if (this.musicGain && this.ctx && this.musicEnabled) {
        this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.12);
      }
    } else if (this.trackIndex === MUSIC_TRACKS.length - 1 && this.customAudio && this.defaultTrackAvailable) {
      this.usingCustom = true;
      this._syncCustomPlayback();
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
    } else {
      this.trackIndex = (this.trackIndex + 1) % MUSIC_TRACKS.length;
    }
    this.stepIndex = 0;
    this.stepTimer = 0;
    this.unlock();
    this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, false);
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
      this.master.gain.value = this.enabled ? 0.68 : 0;
      this.master.connect(ctx.destination);

      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -9;
      this.comp.knee.value = 16;
      this.comp.ratio.value = 4;
      this.comp.connect(this.master);

      // Independent SFX / Bike volume bus so Music & Bike adjust separately!
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.enabled ? this.sfxVolume : 0;
      this.sfxGain.connect(this.comp);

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
      // Straight-cut gear cam whine (signature of Factory V4 & Inline-3 Triple!)
      this.oscWhine = ctx.createOscillator(); this.oscWhine.type = 'sine';
      this.whineGain = ctx.createGain(); this.whineGain.gain.value = 0;

      this.osc2Gain = ctx.createGain(); this.osc2Gain.gain.value = 0.50;
      this.osc3Gain = ctx.createGain(); this.osc3Gain.gain.value = 0.14;
      this.subGain = ctx.createGain(); this.subGain.gain.value = 0.42;

      this.osc1.connect(this.shaper);
      this.osc2.connect(this.osc2Gain); this.osc2Gain.connect(this.shaper);
      this.osc3.connect(this.osc3Gain); this.osc3Gain.connect(this.shaper);
      this.oscSub.connect(this.subGain); this.subGain.connect(this.bodyFilter);
      this.oscWhine.connect(this.whineGain); this.whineGain.connect(this.engineBus);
      this.shaper.connect(this.screamFilter);
      this.screamFilter.connect(this.engineBus);
      this.bodyFilter.connect(this.engineBus);
      this.engineBus.connect(this.sfxGain);

      this.osc1.start(); this.osc2.start(); this.osc3.start(); this.oscSub.start(); this.oscWhine.start();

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
      this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.sfxGain);
      this.windSrc.start();

      // Exhaust intake/rasp noise layer (gives each V4/I3/CP4 genuine mechanical bark!)
      this.exhNoiseSrc = ctx.createBufferSource(); this.exhNoiseSrc.buffer = noiseBuf; this.exhNoiseSrc.loop = true;
      this.exhNoiseFlt = ctx.createBiquadFilter(); this.exhNoiseFlt.type = 'bandpass'; this.exhNoiseFlt.frequency.value = 800; this.exhNoiseFlt.Q.value = 1.4;
      this.exhNoiseGain = ctx.createGain(); this.exhNoiseGain.gain.value = 0;
      this.exhNoiseSrc.connect(this.exhNoiseFlt); this.exhNoiseFlt.connect(this.exhNoiseGain); this.exhNoiseGain.connect(this.engineBus);
      this.exhNoiseSrc.start();

      // Amplitude firing-pulse modulator for realistic uneven V4 / CP4 / Twin-Pulse heartbeat!
      this.pulseLfo = ctx.createOscillator(); this.pulseLfo.type = 'sine'; this.pulseLfo.frequency.value = 24;
      this.pulseLfoGain = ctx.createGain(); this.pulseLfoGain.gain.value = 0;
      this.pulseLfo.connect(this.pulseLfoGain);
      this.pulseLfoGain.connect(this.engineBus.gain);
      this.pulseLfo.start();

      // Tire scrub / scrape with real 3D stereo panning (left rail -> left ear, right rail -> right ear!)
      this.tireSrc = ctx.createBufferSource(); this.tireSrc.buffer = noiseBuf; this.tireSrc.loop = true;
      this.tireFilter = ctx.createBiquadFilter(); this.tireFilter.type = 'bandpass'; this.tireFilter.frequency.value = 1750; this.tireFilter.Q.value = 2.4;
      this.tireGain = ctx.createGain(); this.tireGain.gain.value = 0;
      this.tirePanner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      this.tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      if (this.tirePanner) {
        this.tireGain.connect(this.tirePanner);
        this.tirePanner.connect(this.sfxGain);
      } else {
        this.tireGain.connect(this.sfxGain);
      }
      this.tireSrc.start();

      // --- Dual-Tone Italian Sportbike Horn (440 Hz + 554.37 Hz) ---
      this.hornGain = ctx.createGain(); this.hornGain.gain.value = 0;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'bandpass'; hornFilter.frequency.value = 980; hornFilter.Q.value = 0.85;
      this.hornOscA = ctx.createOscillator(); this.hornOscA.type = 'sawtooth'; this.hornOscA.frequency.value = 440;
      this.hornOscB = ctx.createOscillator(); this.hornOscB.type = 'sawtooth'; this.hornOscB.frequency.value = 554.37;
      this.hornOscA.connect(hornFilter); this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain); this.hornGain.connect(this.sfxGain);
      this.hornOscA.start(); this.hornOscB.start();

      // --- Audible, punchy Music Bus (independent mute!) + Guitar Overdrive Amp Shaper ---
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this._targetMusicGain();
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

      const firstChord = MUSIC_TRACKS[0].progression[0];
      const initPad = firstChord.pad || [firstChord.root * 2, firstChord.root * 3, firstChord.root * 4];
      this.padOscs = initPad.slice(0, 3).map((f, idx) => {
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
      // Load bundled default music track (./music.mp3) at 50% volume, falling back cleanly to built-in synth if absent.
      if (!this.customAudio && typeof Audio !== 'undefined') {
        const defEl = new Audio('./music.mp3');
        defEl.loop = true;
        defEl.preload = 'auto';
        defEl.volume = this.musicVolume;
        defEl.addEventListener('error', () => {
          if (this.customAudio !== defEl) return;
          this.defaultTrackAvailable = false;
          this.usingCustom = false;
          if (this.musicGain && this.ctx) {
            this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.12);
          }
          this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, this.fmMode);
        });
        this.customAudio = defEl;
        this.usingCustom = !this.fmMode;
      }
      this._syncCustomPlayback();
      this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, this.fmMode);
    } catch (err) {
      this.initialized = false;
      console.error('Audio init failed:', err);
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
    this.layout = spec.layout || 'V4';
    this.voiceKey = spec.voice || 'ducati_v4';
    this.basePitch = spec.basePitch || 1.0;
    const v = ENGINE_VOICES[this.voiceKey] || ENGINE_VOICES.ducati_v4;
    if (this.initialized && this.osc1) {
      this.osc1.type = v.w1;
      this.osc2.type = v.w2;
      this.osc3.type = v.w3;
      this.shaper.curve = this._makeDriveCurve(v.drive);
      this.osc2Gain.gain.value = v.g2;
      this.subGain.gain.value = v.gSub;
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? 0.68 : 0, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(on ? this.sfxVolume : 0, this.ctx.currentTime, 0.05);
    }
    this._syncCustomPlayback();
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), this.ctx.currentTime, 0.12);
    }
    this._syncCustomPlayback();
    this.onTrackChange?.(this.getCurrentTrack().name, this.musicEnabled, this.fmMode);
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
    if (this.usingCustom || this.fmMode) return;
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
      const targetPad = track.style === 'punjabi_dhol' ? 0.08 : track.style === 'desi_flute' ? 0.14 : 0.24;
      if (this.padBus) this.padBus.gain.setTargetAtTime(targetPad, now, 0.25);
      for (let i = 0; i < this.padOscs.length; i++) {
        const pArr = chord.pad || [chord.root * 2, chord.root * 3, chord.root * 4];
        this.padOscs[i].frequency.setTargetAtTime(pArr[i % pArr.length], now, 0.22);
      }
    }

    // ==================== PUNJABI DHOL & TUMBI (BOOMING CHAAL BHANGRA GROOVE!) ====================
    if (track.style === 'punjabi_dhol') {
      // 1. Dagga (deep booming left-hand bass head of Dhol!) — classic bouncy Bhangra Chaal!
      const isDagga = step === 0 || step === 3 || step === 4 || step === 6;
      if (isDagga) {
        const d = ctx.createOscillator();
        const dg = ctx.createGain();
        d.type = 'sine';
        const big = step === 0 || step === 4;
        d.frequency.setValueAtTime(big ? 138 : 118, now);
        d.frequency.exponentialRampToValueAtTime(big ? 52 : 62, now + 0.16);
        dg.gain.setValueAtTime(0.001, now);
        dg.gain.linearRampToValueAtTime(big ? 0.78 : 0.46, now + 0.006);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        d.connect(dg); dg.connect(this.musicGain);
        d.start(now); d.stop(now + 0.26);
        // Warm drumhead body thump
        const body = ctx.createOscillator(); const bg = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(210, now); body.frequency.exponentialRampToValueAtTime(92, now + 0.09);
        bg.gain.setValueAtTime(big ? 0.28 : 0.14, now); bg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        body.connect(bg); bg.connect(this.musicGain); body.start(now); body.stop(now + 0.12);
      }

      // 2. Tilli (cracking sharp bamboo-stick treble head of Dhol!)
      if (step === 1 || step === 2 || step === 5 || step === 6 || step === 7) {
        const tk = ctx.createOscillator(); const tkg = ctx.createGain();
        tk.type = 'triangle';
        const accent = step === 2 || step === 6;
        tk.frequency.setValueAtTime(accent ? 540 : 460, now);
        tk.frequency.exponentialRampToValueAtTime(240, now + 0.05);
        tkg.gain.setValueAtTime(accent ? 0.34 : 0.18, now);
        tkg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        tk.connect(tkg); tkg.connect(this.musicGain); tk.start(now); tk.stop(now + 0.085);

        const sl = ctx.createBufferSource(); sl.buffer = this.noiseBuf;
        const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = accent ? 1750 : 2100; sf.Q.value = 1.8;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(accent ? 0.34 : 0.16, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        sl.connect(sf); sf.connect(sg); sg.connect(this.musicGain);
        sl.start(now, Math.random() * 1.1, 0.08);
      }

      // 3. Chimta / Tongs metallic jingle shake on off-beats!
      if (step % 2 === 1) {
        const ch = ctx.createBufferSource(); ch.buffer = this.noiseBuf;
        const cf = ctx.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 6200;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.14, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        ch.connect(cf); cf.connect(cg); cg.connect(this.musicGain);
        ch.start(now, Math.random() * 1.2, 0.07);
      }

      // 4. Twangy high-energy Punjabi TUMBI plucked riff!
      const tNote = chord.tumbi[step];
      if (tNote > 0) {
        const tb = ctx.createOscillator(); tb.type = 'sawtooth';
        tb.frequency.setValueAtTime(tNote, now);
        const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1900; tf.Q.value = 2.9;
        const tgg = ctx.createGain();
        tgg.gain.setValueAtTime(0.001, now);
        tgg.gain.linearRampToValueAtTime(0.32, now + 0.004);
        tgg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        tb.connect(tf); tf.connect(tgg); tgg.connect(this.musicGain);
        tb.start(now); tb.stop(now + 0.24);
      }

      this.stepIndex++;
      return;
    }

    // ==================== DESI HIGHWAY: TABLA & BANSURI FLUTE (TWILIGHT KEHERWA!) ====================
    if (track.style === 'desi_flute') {
      // Tabla Baya (deep gliding bass stroke on 0 & 4)
      if (step === 0 || step === 4) {
        const by = ctx.createOscillator(); const byg = ctx.createGain();
        by.type = 'sine';
        by.frequency.setValueAtTime(step === 0 ? 115 : 132, now);
        by.frequency.exponentialRampToValueAtTime(step === 0 ? 78 : 96, now + 0.20);
        byg.gain.setValueAtTime(0.55, now); byg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        by.connect(byg); byg.connect(this.musicGain); by.start(now); by.stop(now + 0.28);
      }
      // Tabla Daya (tuned melodic wood ring on 2, 3, 6, 7)
      if (step === 2 || step === 3 || step === 6 || step === 7) {
        const dy = ctx.createOscillator(); const dyg = ctx.createGain();
        dy.type = 'triangle';
        const fD = step === 2 || step === 6 ? 293.66 : 369.99; // D4 / F#4
        dy.frequency.setValueAtTime(fD * 1.08, now);
        dy.frequency.exponentialRampToValueAtTime(fD, now + 0.045);
        dyg.gain.setValueAtTime(step % 2 === 0 ? 0.28 : 0.16, now);
        dyg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        dy.connect(dyg); dyg.connect(this.musicGain); dy.start(now); dy.stop(now + 0.15);
      }
      // Warm airy Bansuri Flute melody (sine + soft breath puff!)
      const fNote = chord.flute[step];
      if (fNote > 0) {
        const fl = ctx.createOscillator(); fl.type = 'sine';
        fl.frequency.setValueAtTime(fNote * 0.985, now);
        fl.frequency.exponentialRampToValueAtTime(fNote, now + 0.06);
        const fg = ctx.createGain();
        fg.gain.setValueAtTime(0.001, now);
        fg.gain.linearRampToValueAtTime(0.24, now + 0.05);
        fg.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
        fl.connect(fg); fg.connect(this.musicGain); fl.start(now); fl.stop(now + 0.58);

        const br = ctx.createBufferSource(); br.buffer = this.noiseBuf;
        const brf = ctx.createBiquadFilter(); brf.type = 'bandpass'; brf.frequency.value = fNote * 2.0; brf.Q.value = 3.5;
        const brg = ctx.createGain();
        brg.gain.setValueAtTime(0.04, now); brg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        br.connect(brf); brf.connect(brg); brg.connect(this.musicGain);
        br.start(now, Math.random(), 0.26);
      }
      this.stepIndex++;
      return;
    }

    // ==================== CLASSIC ARENA / HIGHWAY ROCK BAND (Drums + Guitars + Bass!) ====================
    if (track.style === 'arena_rock') {
      const barNum = Math.floor(this.stepIndex / 8);
      const isIntro = barNum < 2; // Crisp guitar-forward intro before full kit slams in!
      const isPhraseStart = bar === 0 && step === 0;

      // 1. Acoustic-style punchy Rock Kick (1 & 3 + syncopated upbeat push on 7!)
      if (!isIntro && (step === 0 || step === 4 || (bar % 2 === 1 && step === 7))) {
        const k = ctx.createOscillator();
        const kg = ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(172, now);
        k.frequency.exponentialRampToValueAtTime(42, now + 0.13);
        kg.gain.setValueAtTime(0.001, now);
        kg.gain.linearRampToValueAtTime(0.76, now + 0.004);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        k.connect(kg); kg.connect(this.musicGain);
        k.start(now); k.stop(now + 0.20);
        // Subtle drum-beater attack click
        const clk = ctx.createBufferSource(); clk.buffer = this.noiseBuf;
        const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 1850; cf.Q.value = 1.6;
        const cg = ctx.createGain(); cg.gain.setValueAtTime(0.16, now); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        clk.connect(cf); cf.connect(cg); cg.connect(this.musicGain);
        clk.start(now, Math.random() * 1.2, 0.03);
      } else if (isIntro && step === 0) {
        // Gentle intro pulse kick
        const k = ctx.createOscillator(); const kg = ctx.createGain();
        k.type = 'sine'; k.frequency.setValueAtTime(140, now); k.frequency.exponentialRampToValueAtTime(46, now + 0.14);
        kg.gain.setValueAtTime(0.45, now); kg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        k.connect(kg); kg.connect(this.musicGain); k.start(now); k.stop(now + 0.19);
      }

      // 2. Big Gated Arena Rock Snare (beats 2 & 4 = steps 2 & 6!)
      if (!isIntro && (step === 2 || step === 6)) {
        // Snare drum body shell tone
        const sb = ctx.createOscillator(); const sbg = ctx.createGain();
        sb.type = 'triangle';
        sb.frequency.setValueAtTime(205, now); sb.frequency.exponentialRampToValueAtTime(118, now + 0.09);
        sbg.gain.setValueAtTime(0.32, now); sbg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        sb.connect(sbg); sbg.connect(this.musicGain); sb.start(now); sb.stop(now + 0.12);
        // Snappy snare-wires crack
        const sn = ctx.createBufferSource(); sn.buffer = this.noiseBuf;
        const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1750; sf.Q.value = 0.72;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.52, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        sn.connect(sf); sf.connect(sg); sg.connect(this.musicGain);
        sn.start(now, Math.random() * 1.1, 0.21);
      }

      // 3. Sparkling Crash Cymbal (on chord phrase starts & big drop!) + driving Ride/Hi-hat!
      if ((isPhraseStart && !isIntro) || (barNum === 2 && step === 0)) {
        const cr = ctx.createBufferSource(); cr.buffer = this.noiseBuf;
        const crf = ctx.createBiquadFilter(); crf.type = 'highpass'; crf.frequency.value = 3400;
        const crg = ctx.createGain();
        crg.gain.setValueAtTime(0.24, now);
        crg.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        cr.connect(crf); crf.connect(crg); crg.connect(this.musicGain);
        cr.start(now, Math.random() * 0.5, 0.96);
      }
      if (!isIntro) {
        const hh = ctx.createBufferSource(); hh.buffer = this.noiseBuf;
        const hhf = ctx.createBiquadFilter(); hhf.type = 'highpass'; hhf.frequency.value = step % 2 === 0 ? 5200 : 6600;
        const hhg = ctx.createGain();
        hhg.gain.setValueAtTime(step % 2 === 0 ? 0.13 : 0.08, now);
        hhg.gain.exponentialRampToValueAtTime(0.001, now + (step % 2 === 0 ? 0.08 : 0.042));
        hh.connect(hhf); hhf.connect(hhg); hhg.connect(this.musicGain);
        hh.start(now, Math.random() * 1.2, 0.09);
      }

      // 4. Driving Eighth-Note Electric Bass Guitar locked to the drum groove!
      const b = ctx.createOscillator(); b.type = 'triangle';
      const bFreq = step === 7 && bar === 3 ? chord.root * 1.122 : chord.root;
      b.frequency.setValueAtTime(bFreq, now);
      const b2 = ctx.createOscillator(); b2.type = 'sawtooth';
      b2.frequency.setValueAtTime(bFreq, now);
      const bf = ctx.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 320;
      const bg = ctx.createGain();
      const bAccent = step === 0 || step === 4;
      bg.gain.setValueAtTime(isIntro ? (bAccent ? 0.24 : 0.10) : (bAccent ? 0.34 : 0.21), now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + eighth * 0.95);
      b.connect(bf); b2.connect(bf); bf.connect(bg); bg.connect(this.musicGain);
      b.start(now); b2.start(now); b.stop(now + eighth); b2.stop(now + eighth);

      // 5. Strummed Crunchy Rhythm Electric Guitar Power Chords (4ms real pick-strum offset!)
      const isBigStrum = step === 0 || step === 4;
      const isMuteChug = step === 2 || step === 3 || step === 6;
      if (isBigStrum || (!isIntro && isMuteChug)) {
        const len = isBigStrum ? eighth * 3.2 : 0.13;
        const vol = isBigStrum ? 0.22 : 0.10;
        const ratios = [1.0, 1.498, 2.0]; // root + 5th + octave power chord!
        ratios.forEach((mult, sIdx) => {
          const t0 = now + sIdx * 0.0045;
          const gtr = ctx.createOscillator();
          gtr.type = 'sawtooth';
          gtr.detune.value = (sIdx - 1) * 5; // subtle double-tracked rock guitar width!
          gtr.frequency.setValueAtTime(chord.gtrRoot * mult, t0);
          const gg = ctx.createGain();
          gg.gain.setValueAtTime(0.001, t0);
          gg.gain.linearRampToValueAtTime(vol, t0 + 0.007);
          gg.gain.exponentialRampToValueAtTime(0.001, t0 + len);
          gtr.connect(gg); gg.connect(this.guitarShaper);
          gtr.start(t0); gtr.stop(t0 + len + 0.02);
        });
      }

      // 6. Soaring Bluesy Pentatonic Lead Guitar with smooth string bends!
      const leadNote = chord.lead[step];
      if (leadNote > 0 && (barNum >= 1 || step % 2 === 0)) {
        const shouldBend = chord.bend?.[step];
        const oct = barCycle % 2 === 1 && !isIntro ? 1.0 : 1.0;
        const l1 = ctx.createOscillator(); l1.type = 'sawtooth';
        const l2 = ctx.createOscillator(); l2.type = 'triangle';
        const startF = shouldBend ? leadNote * oct * 0.944 : leadNote * oct; // half-step guitar bend up!
        l1.frequency.setValueAtTime(startF, now);
        l2.frequency.setValueAtTime(startF, now);
        if (shouldBend) {
          l1.frequency.exponentialRampToValueAtTime(leadNote * oct, now + 0.09);
          l2.frequency.exponentialRampToValueAtTime(leadNote * oct, now + 0.09);
        }
        l1.detune.value = 4;
        const lDur = step === 0 || step === 4 ? eighth * 1.9 : eighth * 1.1;
        const lg = ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(isIntro ? 0.14 : 0.19, now + 0.015);
        lg.gain.exponentialRampToValueAtTime(0.001, now + lDur);
        l1.connect(lg); l2.connect(lg); lg.connect(this.guitarShaper);
        l1.start(now); l2.start(now); l1.stop(now + lDur + 0.02); l2.stop(now + lDur + 0.02);
      }

      this.stepIndex++;
      return;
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
    src.connect(flt); flt.connect(g); g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.13);
  }

  playWhoosh(intensity = 0.85, oncoming = false, pan = 0) {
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
    src.connect(flt); flt.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, pan * 0.4)), now + 0.34);
      g.connect(p); p.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    src.start(now, Math.random(), 0.38);
  }

  playImpact(pan = 0) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    o.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      g.connect(p); p.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    o.start(now); o.stop(now + 0.26);
    this.playPop(1.0);
  }

  /** Subtle, very quiet funny voice cue on road-boundary or traffic collisions */
  playFaaah() {
    if (!this.enabled || this.sfxVolume <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFaaahAt < 1100) return; // debounce so scraping doesn't spam
    this.lastFaaahAt = nowMs;
    try {
      if (!this.faaahAudio) {
        this.faaahAudio = new Audio('./faaah.mp3');
        this.faaahAudio.preload = 'auto';
      }
      // Deliberately kept very soft so it sits subtly beneath engine, music & impact SFX
      this.faaahAudio.volume = Math.min(0.20, Math.max(0.04, this.sfxVolume * 0.20));
      this.faaahAudio.currentTime = 0;
      const p = this.faaahAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* ignore autoplay block */ });
    } catch { /* ignore */ }
  }

  /** Celebratory chord chime when crossing the checkered finish arch */
  playFinish() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === notes.length - 1 ? 'triangle' : 'sine';
      const t0 = now + i * 0.095;
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.24 : 0.16, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t0);
      o.stop(t0 + 0.9);
    });
  }

  /** Authentic Royal Enfield single-cylinder exhaust puff ("phut-phut-phut" / "phat-phat-phat"!) */
  _triggerThump(rpm, throttle, boostActive) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const load = 0.62 + throttle * 0.42 + boostActive * 0.24;
    const revNorm = Math.min(1, Math.max(0, (rpm - 780) / 5400));
    // Keep pulse duration strictly shorter than firing period so EVERY "phut!" stays crisp & separated!
    const period = Math.max(0.021, 120 / Math.max(660, rpm));
    const maxDur = period * 0.56;

    // 1. Snappy "PH-" / "F-" exhaust air-puff consonant burst (the real Royal Enfield signature!)
    if (this.noiseBuf) {
      const puff = ctx.createBufferSource();
      puff.buffer = this.noiseBuf;
      const puffFlt = ctx.createBiquadFilter();
      puffFlt.type = 'bandpass';
      puffFlt.frequency.setValueAtTime(520 + revNorm * 280 + throttle * 160, now);
      puffFlt.frequency.exponentialRampToValueAtTime(210 + revNorm * 100, now + Math.min(0.045, maxDur));
      puffFlt.Q.value = 1.9;
      const pg = ctx.createGain();
      const pDur = Math.min(maxDur, 0.046 - revNorm * 0.018);
      pg.gain.setValueAtTime(0.001, now);
      pg.gain.linearRampToValueAtTime(0.46 * load, now + 0.003);
      pg.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.016, pDur));
      puff.connect(puffFlt);
      puffFlt.connect(pg);
      pg.connect(this.sfxGain);
      puff.start(now, Math.random() * 1.4, pDur + 0.015);

      // Sharp upper valve/pipe "T!" slap (makes it unmistakably "PHUT / PHAT"!)
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuf;
      const snapFlt = ctx.createBiquadFilter();
      snapFlt.type = 'bandpass';
      snapFlt.frequency.setValueAtTime(1180 + revNorm * 420, now);
      snapFlt.Q.value = 1.6;
      const sg = ctx.createGain();
      const sDur = Math.min(0.016, maxDur * 0.42);
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.24 * load, now + 0.002);
      sg.gain.exponentialRampToValueAtTime(0.001, now + sDur);
      snap.connect(snapFlt);
      snapFlt.connect(sg);
      sg.connect(this.sfxGain);
      snap.start(now, Math.random() * 1.4, sDur + 0.01);
    }

    // 2. Dry woody single-cylinder exhaust bark ("-UT" / "-AT" — sawtooth dropped fast, NOT a soft bass drum!)
    const bark = ctx.createOscillator();
    const barkFlt = ctx.createBiquadFilter();
    const barkGain = ctx.createGain();
    bark.type = 'sawtooth';
    const bStart = 148 + revNorm * 68 + throttle * 18;
    const bEnd = 68 + revNorm * 26;
    const bDur = Math.min(maxDur, 0.052 - revNorm * 0.022);
    bark.frequency.setValueAtTime(bStart, now);
    bark.frequency.exponentialRampToValueAtTime(bEnd, now + Math.max(0.016, bDur));
    barkFlt.type = 'lowpass';
    barkFlt.frequency.setValueAtTime(420 + revNorm * 240 + throttle * 180, now);
    barkFlt.frequency.exponentialRampToValueAtTime(125, now + Math.max(0.018, bDur));
    barkFlt.Q.value = 2.8; // hollow peashooter steel pipe resonance!
    barkGain.gain.setValueAtTime(0.001, now);
    barkGain.gain.linearRampToValueAtTime(0.38 * load, now + 0.003);
    barkGain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.018, bDur + 0.006));
    bark.connect(barkFlt);
    barkFlt.connect(barkGain);
    barkGain.connect(this.sfxGain);
    bark.start(now);
    bark.stop(now + Math.max(0.022, bDur + 0.015));

    // 3. Light chesty sub-punch so it still feels heavy through headphones/speakers
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    const sSubDur = Math.min(maxDur, 0.048 - revNorm * 0.02);
    sub.frequency.setValueAtTime(98 + revNorm * 34, now);
    sub.frequency.exponentialRampToValueAtTime(44 + revNorm * 14, now + Math.max(0.015, sSubDur));
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.22 * load, now + 0.003);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.017, sSubDur));
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + Math.max(0.022, sSubDur + 0.01));
  }

  /** Hero Splendor+ 97.2cc light air-cooled single ("tuk-tuk-tuk" sewing-machine commuter putt!) */
  _triggerCommuterPutt(rpm, throttle, boostActive) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const load = 0.42 + throttle * 0.45 + boostActive * 0.18;
    const revNorm = Math.min(1, Math.max(0, (rpm - 1200) / 14500));
    const period = Math.max(0.018, 120 / Math.max(1150, Math.min(9200, rpm * 0.56)));
    const maxDur = period * 0.48;

    // 1. Light snappy 100cc "tuk" pop (much higher & smoother than Enfield's deep "phut"!)
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'triangle';
    const f0 = 235 + revNorm * 165 + throttle * 28;
    const dur = Math.min(0.032, maxDur);
    pop.frequency.setValueAtTime(f0, now);
    pop.frequency.exponentialRampToValueAtTime(f0 * 0.48, now + dur);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.24 * load, now + 0.003);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    pop.connect(popGain);
    popGain.connect(this.sfxGain);
    pop.start(now);
    pop.stop(now + dur + 0.01);

    // 2. Crisp little air-cooled tappet/exhaust tick ("-tk!")
    if (this.noiseBuf) {
      const tk = ctx.createBufferSource();
      tk.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1450 + revNorm * 900, now);
      flt.Q.value = 2.6;
      const ng = ctx.createGain();
      const nDur = Math.min(0.014, maxDur * 0.5);
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.14 * load, now + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.001, now + nDur);
      tk.connect(flt);
      flt.connect(ng);
      ng.connect(this.sfxGain);
      tk.start(now, Math.random() * 1.4, nDur + 0.01);
    }
  }

  /** Rhythmic horseshoe "clip-clop" hoofbeats for the Royal Horse Buggy! */
  _triggerHoofbeat(step, speedMs) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = Math.min(0.45, 0.14 + (speedMs / 35) * 0.30);
    // Alternating hollow "clip" (higher freq) and "clop" (lower woody freq)!
    const pitch = [920, 740, 1020, 680][step % 4];
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.48, now + 0.028);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(pitch * 1.15, now);
    flt.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(flt); flt.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + 0.048);

    if (this.noiseBuf) {
      const click = ctx.createBufferSource(); click.buffer = this.noiseBuf;
      const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = pitch * 1.8; cf.Q.value = 2.4;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.42, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      click.connect(cf); cf.connect(cg); cg.connect(this.sfxGain);
      click.start(now, Math.random() * 1.2, 0.022);
    }
  }

  update({ dt = 0.016, active, rpm, throttle, speedMs, slip, boostActive, shiftCut, scrape, pan = 0 }) {
    if (!this.initialized || !this.ctx) return;
    if (this.tirePanner) {
      this.tirePanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime, 0.04);
    }
    const now = this.ctx.currentTime;

    this._tickMusic(dt);

    if (!active) {
      this.engineBus.gain.setTargetAtTime(0.0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.12);
      this.tireGain.gain.setTargetAtTime(0.0, now, 0.08);
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const v = ENGINE_VOICES[this.voiceKey] || ENGINE_VOICES.ducati_v4;

    // Distinct Desi Bicycle freewheel chain tick synced to wheel speed!
    if (v.cycle) {
      this.engineBus.gain.setTargetAtTime(0, now, 0.04);
      this.whineGain.gain.setTargetAtTime(0, now, 0.04);
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0, now, 0.03);
      if (speedMs > 0.8 && this.noiseBuf) {
        this.thumpTimer -= dt;
        const p = Math.max(0.055, 0.16 - (speedMs / 28) * 0.10);
        if (this.thumpTimer <= 0) {
          const tk = this.ctx.createBufferSource(); tk.buffer = this.noiseBuf;
          const tf = this.ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 3400; tf.Q.value = 3.2;
          const tg = this.ctx.createGain();
          tg.gain.setValueAtTime(0.08, now); tg.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
          tk.connect(tf); tf.connect(tg); tg.connect(this.sfxGain);
          tk.start(now, Math.random() * 1.1, 0.02);
          this.thumpTimer += p;
        }
      }
      const speedNorm = Math.min(1, speedMs / 60);
      this.windFilter.frequency.setTargetAtTime(240 + speedNorm * 950, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.14, now, 0.05);
      this.tireGain.gain.setTargetAtTime(Math.min(0.1, speedNorm * 0.04), now, 0.05);
      return;
    }

    // Distinct Indian Tractor heavy diesel "dhak-dhak-dhak" chug!
    if (v.tractor) {
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0.02, now, 0.04);
      this.whineGain.gain.setTargetAtTime(0, now, 0.04);
      const hum = Math.max(24, (rpm / 60) * 0.55);
      this.osc1.frequency.setTargetAtTime(hum, now, 0.03);
      this.oscSub.frequency.setTargetAtTime(hum * 0.5, now, 0.03);
      this.screamFilter.frequency.setTargetAtTime(140 + throttle * 110, now, 0.04);
      this.engineBus.gain.setTargetAtTime((0.035 + throttle * 0.04) * (shiftCut ? 0.2 : 1), now, 0.04);
      if (!shiftCut) {
        const period = Math.max(0.036, 90 / Math.max(580, rpm));
        this.thumpTimer -= dt;
        if (this.thumpTimer <= 0) {
          this._triggerThump(Math.min(2400, rpm * 0.72), throttle * 1.15, boostActive);
          this.thumpTimer += period * (0.95 + Math.random() * 0.1);
        }
      }
      const speedNorm = Math.min(1, speedMs / 60);
      this.windFilter.frequency.setTargetAtTime(260 + speedNorm * 1000, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.16, now, 0.05);
      this.tireGain.gain.setTargetAtTime(Math.min(0.22, slip * 0.14 + scrape * 0.3), now, 0.04);
      return;
    }

    // Distinct Royal Horse Buggy "clip-clop" hoofbeats synced to carriage speed!
    if (v.horse) {
      this.engineBus.gain.setTargetAtTime(0, now, 0.05);
      this.whineGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0, now, 0.03);
      if (speedMs > 0.6) {
        const pace = Math.max(0.075, Math.min(0.28, 0.28 - (speedMs / 38) * 0.19));
        this.thumpTimer -= dt;
        if (this.thumpTimer <= 0) {
          this.hoofStep = (this.hoofStep || 0) + 1;
          this._triggerHoofbeat(this.hoofStep, speedMs);
          this.thumpTimer += pace * (this.hoofStep % 2 === 0 ? 1.18 : 0.82);
        }
      }
      const speedNorm = Math.min(1, speedMs / 86);
      this.windFilter.frequency.setTargetAtTime(260 + speedNorm * 1100, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.16, now, 0.05);
      this.tireGain.gain.setTargetAtTime(Math.min(0.14, speedNorm * 0.08 + scrape * 0.24), now, 0.05);
      return;
    }

    // Distinct Indian Auto-Rickshaw 3-wheeler brisk putt-buzz!
    if (v.autoTuk) {
      const humFreq = Math.max(38, (rpm / 60) * 0.82);
      this.osc1.frequency.setTargetAtTime(humFreq, now, 0.02);
      this.oscSub.frequency.setTargetAtTime(humFreq * 0.5, now, 0.02);
      this.whineGain.gain.setTargetAtTime(0, now, 0.04);
      this.screamFilter.frequency.setTargetAtTime(340 + (rpm / 5800) * 420, now, 0.04);
      this.bodyFilter.frequency.setTargetAtTime(160 + (rpm / 5800) * 180, now, 0.04);
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0.015, now, 0.04);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0.03 + throttle * 0.05, now, 0.04);
      this.engineBus.gain.setTargetAtTime((0.045 + throttle * 0.075) * (shiftCut ? 0.25 : 1), now, 0.03);
      if (!shiftCut) {
        const period = Math.max(0.020, 96 / Math.max(850, rpm));
        this.thumpTimer -= dt;
        let guard = 0;
        while (this.thumpTimer <= 0 && guard < 3) {
          this._triggerCommuterPutt(rpm * 1.15, throttle * 1.1, boostActive);
          this.thumpTimer += period * (0.94 + Math.random() * 0.12);
          guard++;
        }
      }
      const speedNorm = Math.min(1, speedMs / 86);
      this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1300, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.18, now, 0.05);
      this.tireGain.gain.setTargetAtTime(Math.min(0.22, slip * 0.16 + scrape * 0.34), now, 0.04);
      return;
    }

    // Distinct Hero Splendor+ 97.2cc commuter "tuk-tuk-tuk" small-single mode!
    if (v.commuter) {
      this.lastThrottle = throttle;
      const humFreq = Math.max(42, (rpm / 60) * 0.72);
      this.osc1.frequency.setTargetAtTime(humFreq, now, 0.02);
      this.oscSub.frequency.setTargetAtTime(humFreq * 0.5, now, 0.02);
      this.whineGain.gain.setTargetAtTime(0.012 + Math.min(1, rpm / 16000) * 0.025, now, 0.04);
      this.screamFilter.frequency.setTargetAtTime(280 + (rpm / 16000) * 480, now, 0.04);
      this.bodyFilter.frequency.setTargetAtTime(160 + (rpm / 16000) * 200, now, 0.04);
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0.02 + throttle * 0.04, now, 0.04);
      this.engineBus.gain.setTargetAtTime((0.035 + throttle * 0.065) * (shiftCut ? 0.2 : 1), now, 0.03);

      if (!shiftCut) {
        const effRpm = Math.min(9200, Math.max(1150, rpm * 0.56));
        const period = Math.max(0.018, 120 / effRpm);
        this.thumpTimer -= dt;
        let guard = 0;
        while (this.thumpTimer <= 0 && guard < 3) {
          this._triggerCommuterPutt(rpm, throttle, boostActive);
          this.thumpTimer += period * (0.97 + Math.random() * 0.06);
          guard++;
        }
      }

      const speedNorm = Math.min(1, speedMs / 86);
      this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1550 + boostActive * 450, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.20 + boostActive * 0.12, now, 0.05);
      const tireVol = Math.min(0.22, slip * 0.16 + scrape * 0.34);
      this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1750, now, 0.04);
      this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
      return;
    }

    // Distinct Royal Enfield single-cylinder long-stroke DRUM thumper mode!
    if (v.thumper) {
      if (this.pulseLfoGain) this.pulseLfoGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.exhNoiseGain) this.exhNoiseGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.lastThrottle > 0.65 && throttle < 0.12 && rpm > 3200) {
        this.playPop(0.45);
      }
      this.lastThrottle = throttle;

      // Virtually silent baseline so EVERY individual "phut... phut... phut..." pops out with clear gap!
      const humFreq = Math.max(26, (rpm / 60) * 0.5);
      this.osc1.frequency.setTargetAtTime(humFreq, now, 0.03);
      this.oscSub.frequency.setTargetAtTime(humFreq, now, 0.03);
      this.whineGain.gain.setTargetAtTime(0, now, 0.03);
      this.screamFilter.frequency.setTargetAtTime(140 + throttle * 90, now, 0.05);
      this.bodyFilter.frequency.setTargetAtTime(85 + (rpm / 6200) * 75, now, 0.05);
      const cut = shiftCut ? 0.18 : 1.0;
      this.engineBus.gain.setTargetAtTime((0.010 + throttle * 0.012) * cut, now, 0.04);

      // Fire one crisp exhaust "phut / phat" pulse every 2 crank revolutions (120 / RPM seconds!)
      if (!shiftCut) {
        const basePeriod = Math.max(0.021, 120 / Math.max(660, rpm));
        this.thumpTimer -= dt;
        let guard = 0;
        while (this.thumpTimer <= 0 && guard < 3) {
          this._triggerThump(rpm, throttle, boostActive);
          // Authentic uneven carbureted cast-iron Bullet idle cadence below 1700 RPM!
          const jitter = rpm < 1700 ? 0.89 + Math.random() * 0.22 : 0.98 + Math.random() * 0.04;
          this.thumpTimer += basePeriod * jitter;
          guard++;
        }
      }

      const speedNorm = Math.min(1, speedMs / 86);
      this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1450 + boostActive * 450, now, 0.05);
      this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.19 + boostActive * 0.10, now, 0.05);
      const tireVol = Math.min(0.22, slip * 0.16 + scrape * 0.34);
      this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1700, now, 0.04);
      this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
      return;
    }

    if (this.lastThrottle > 0.65 && throttle < 0.12 && rpm > 8500) {
      this.playPop(0.55);
    }
    this.lastThrottle = throttle;

    const f = Math.max(38, (rpm / 60) * v.mult * this.basePitch);
    const revNorm = Math.min(1, rpm / 17000);

    // Distinct crank-angle firing cadence & harmonic ratios for EVERY bike!
    this.osc1.frequency.setTargetAtTime(f, now, 0.011);
    this.osc2.frequency.setTargetAtTime(f * v.h2, now, 0.011);
    this.osc3.frequency.setTargetAtTime(f * v.h3, now, 0.011);
    this.oscSub.frequency.setTargetAtTime(f * v.sub, now, 0.014);
    this.oscWhine.frequency.setTargetAtTime(f * 4.5, now, 0.02);
    this.whineGain.gain.setTargetAtTime(v.whine * (0.15 + revNorm * 0.85), now, 0.04);

    // Uneven firing pulse modulation gives CP4 & Twin-Pulse V4 their unmistakable rumble/bark!
    this.lfo.frequency.setTargetAtTime(v.lfoRate + revNorm * 38, now, 0.04);
    this.lfoGain.gain.setTargetAtTime(v.lfoDepth * (1.15 - revNorm * 0.35), now, 0.04);

    const cut = shiftCut ? 0.14 : 1.0;
    const engLevel = (0.14 + throttle * 0.18 + revNorm * 0.20 + boostActive * 0.12) * cut;
    this.engineBus.gain.setTargetAtTime(engLevel, now, 0.022);
    // Firing-order amplitude pulsation (strong uneven heartbeat on V4/CP4, silky on Triple!)
    if (this.pulseLfo && this.pulseLfoGain) {
      this.pulseLfo.frequency.setTargetAtTime(Math.max(10, v.lfoRate * 0.72 + revNorm * 28), now, 0.04);
      this.pulseLfoGain.gain.setTargetAtTime((v.pulseDepth || 0) * engLevel * (1.0 - revNorm * 0.35), now, 0.03);
    }
    if (this.exhNoiseFlt && this.exhNoiseGain) {
      this.exhNoiseFlt.frequency.setTargetAtTime(v.screamMin * 0.7 + revNorm * 1400, now, 0.04);
      this.exhNoiseGain.gain.setTargetAtTime((v.noiseAmt || 0.10) * (0.3 + throttle * 0.7) * cut, now, 0.03);
    }
    this.screamFilter.frequency.setTargetAtTime(v.screamMin + revNorm * v.screamSpan + throttle * 850 + boostActive * 1100, now, 0.028);
    this.bodyFilter.frequency.setTargetAtTime(v.bodyMin + revNorm * v.bodySpan, now, 0.03);
    this.osc3Gain.gain.setTargetAtTime(v.g3 * (0.45 + revNorm * 0.75), now, 0.028);

    const speedNorm = Math.min(1, speedMs / 86);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1650 + boostActive * 550, now, 0.05);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.22 + boostActive * 0.14, now, 0.05);

    const tireVol = Math.min(0.24, slip * 0.18 + scrape * 0.34);
    this.tireFilter.frequency.setTargetAtTime(scrape > 0.1 ? 820 : 1800 + speedNorm * 420, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);
  }
}
