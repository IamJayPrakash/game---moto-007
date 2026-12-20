export const ROUTE_LENGTH = 12000; // 12 km continuous alpine-to-coast descent
export const ROAD_HALF_WIDTH = 5.4; // 10.8m sweeping two-lane mountain pass

export const STAGES = [
  { name: 'Lago di Sera', start: 0, end: 2000, biome: 'lake', desc: 'High alpine water & dam overlook' },
  { name: 'Bosco Verde', start: 2000, end: 4000, biome: 'forest', desc: 'Pine switchbacks & cool twilight shade' },
  { name: 'San Luca', start: 4000, end: 6000, biome: 'village', desc: 'Amber ridge lamps & flowing S-bends' },
  { name: 'Val di Rocca', start: 6000, end: 8000, biome: 'canyon', desc: 'Cliffside viaducts & rock galleries' },
  { name: 'Passo delle Aquile', start: 8000, end: 10000, biome: 'crest', desc: 'Fast summit sweepers & hairpins' },
  { name: 'Punta Stella', start: 10000, end: 12000, biome: 'coast', desc: 'Sea breeze & lighthouse finish' }
];

export const BIKES = [
  {
    id: 0,
    name: 'Verona R4',
    engineLabel: '998cc Inline-4',
    layout: 'I4',
    color: 0xd93829,       // Corsa Red
    accent: 0xf4f4ed,      // Pearl White
    frameColor: 0x20262e,
    wheelRim: 0xd93829,
    forkColor: 0xe2a84a,   // Gold Ohlins-style anodized forks
    suitPrimary: 0x1c2128,
    suitAccent: 0xe44432,
    helmetColor: 0xf4f4ed,
    helmetVisor: 0x111722,
    number: '47',
    maxSpeedKmh: 308,
    redlineRpm: 16000,
    basePitch: 1.0,
    accel: 1.0,
    grip: 1.02,
    leanMaxDeg: 54,
    turnRate: 1.02,
    brake: 1.0,
    gearRatios: [2.58, 1.94, 1.56, 1.32, 1.15, 1.02],
    finalDrive: 2.38,
    statSpeed: 84,
    statAccel: 86,
    statHandling: 88
  },
  {
    id: 1,
    name: 'Furia V4R',
    engineLabel: '1103cc V4 Desmo',
    layout: 'V4',
    color: 0x1d232d,       // Midnight Carbon
    accent: 0xf4a34c,      // Amber Gold
    frameColor: 0x151920,
    wheelRim: 0xf4a34c,
    forkColor: 0xf0b857,
    suitPrimary: 0x15181e,
    suitAccent: 0xf4a34c,
    helmetColor: 0x181c24,
    helmetVisor: 0xd68928,
    number: '11',
    maxSpeedKmh: 326,
    redlineRpm: 16500,
    basePitch: 0.86,
    accel: 1.08,
    grip: 0.96,
    leanMaxDeg: 52,
    turnRate: 0.96,
    brake: 1.04,
    gearRatios: [2.46, 1.88, 1.50, 1.26, 1.10, 0.97],
    finalDrive: 2.30,
    statSpeed: 96,
    statAccel: 94,
    statHandling: 81
  },
  {
    id: 2,
    name: 'Saetta 880',
    engineLabel: '888cc Triple',
    layout: 'I3',
    color: 0x14828c,       // Alpine Teal
    accent: 0xe6edf0,      // Brushed Silver
    frameColor: 0x262d36,
    wheelRim: 0x4fd2dc,
    forkColor: 0xcbd5df,
    suitPrimary: 0x18252b,
    suitAccent: 0x3ecad4,
    helmetColor: 0x15909b,
    helmetVisor: 0x111820,
    number: '82',
    maxSpeedKmh: 296,
    redlineRpm: 15000,
    basePitch: 1.14,
    accel: 0.96,
    grip: 1.12,
    leanMaxDeg: 57,
    turnRate: 1.12,
    brake: 1.08,
    gearRatios: [2.66, 2.02, 1.62, 1.36, 1.19, 1.05],
    finalDrive: 2.46,
    statSpeed: 76,
    statAccel: 83,
    statHandling: 97
  }
];

export const RIVAL_LIVERIES = [
  { name: 'Bellini', color: 0x2266d0, accent: 0xf0f4ff, number: '23', skill: 0.99 },
  { name: 'Rinaldi', color: 0xe67e22, accent: 0x1c2026, number: '7', skill: 0.95 },
  { name: 'Marchetti', color: 0x2e9e5b, accent: 0xf4f7f2, number: '64', skill: 0.92 },
  { name: 'Conti', color: 0x8e3ac4, accent: 0xf4e8ff, number: '31', skill: 0.88 },
  { name: 'Ferri', color: 0xd9c236, accent: 0x181c22, number: '95', skill: 0.84 }
];

export const SKY_PRESETS = {
  dusk: {
    label: 'Dusk',
    top: '#101830',
    mid: '#3b3c63',
    horizon: '#df7b4d',
    ground: '#262129',
    fogColor: '#4c4257',
    fogDensity: 0.00185,
    sunColor: '#ffbe82',
    sunDir: [-0.62, 0.145, -0.77],
    sunIntensity: 1.85,
    hemiSky: '#6876aa',
    hemiGround: '#4a332a',
    hemiIntensity: 1.15,
    starStrength: 0.55,
    lampGlow: 1.0,
    ambientTint: '#1a2030'
  },
  golden: {
    label: 'Golden',
    top: '#244b7c',
    mid: '#6a7ca8',
    horizon: '#f3b16c',
    ground: '#3c342e',
    fogColor: '#8d7d82',
    fogDensity: 0.00145,
    sunColor: '#ffe0aa',
    sunDir: [-0.72, 0.28, -0.63],
    sunIntensity: 2.25,
    hemiSky: '#98b4dc',
    hemiGround: '#6b533e',
    hemiIntensity: 1.25,
    starStrength: 0.05,
    lampGlow: 0.45,
    ambientTint: '#2a2824'
  },
  night: {
    label: 'Night',
    top: '#050814',
    mid: '#101933',
    horizon: '#28365b',
    ground: '#0b0d14',
    fogColor: '#12192e',
    fogDensity: 0.00235,
    sunColor: '#7ea2db',
    sunDir: [-0.45, 0.32, -0.83],
    sunIntensity: 0.65,
    hemiSky: '#2f4575',
    hemiGround: '#1a1a22',
    hemiIntensity: 0.68,
    starStrength: 1.0,
    lampGlow: 1.35,
    ambientTint: '#080b12'
  }
};

export const QUALITY_PRESETS = {
  low: {
    label: 'Low',
    maxDpr: 1.0,
    viewAhead: 360,
    viewBehind: 70,
    treeStep: 18,
    lampStep: 52,
    rockStep: 28,
    terrainWidthSteps: 10,
    shadows: false,
    antialias: false
  },
  balanced: {
    label: 'Balanced',
    maxDpr: 1.35,
    viewAhead: 500,
    viewBehind: 90,
    treeStep: 11,
    lampStep: 42,
    rockStep: 18,
    terrainWidthSteps: 14,
    shadows: false,
    antialias: true
  },
  high: {
    label: 'High',
    maxDpr: 2.0,
    viewAhead: 650,
    viewBehind: 110,
    treeStep: 7.5,
    lampStep: 36,
    rockStep: 13,
    terrainWidthSteps: 18,
    shadows: true,
    antialias: true
  }
};

export const MODES = {
  free: { label: 'Free Ride', desc: 'Cruise or push solo from alpine lake to coast.' },
  race: { label: 'Road Race', desc: 'Battle 5 MotoGP rivals down the full 12 km pass.' },
  time: { label: 'Time Trial', desc: 'Chase your ghost bike for a clean pass record.' }
};

export const DEFAULT_SETTINGS = {
  quality: 'balanced',
  fpsLimit: 60, // 30, 60, 0 (display)
  units: 'kmh', // 'kmh' | 'mph'
  transmission: 'auto', // 'auto' | 'manual'
  sky: 'dusk',
  sound: true,
  music: true,
  steerSensitivity: 1.0,
  touchMode: 'auto', // 'auto' | 'on' | 'off'
  bikeId: 0,
  mode: 'race'
};

const STORAGE_KEY = 'moto_passo_sera_v1';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota or private-mode restrictions
  }
}

const BEST_TIME_KEY = 'moto_passo_sera_best_v1';

export function loadBestRecord(bikeId) {
  try {
    const raw = localStorage.getItem(`${BEST_TIME_KEY}_${bikeId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveBestRecord(bikeId, timeSec, ghostSamples) {
  try {
    localStorage.setItem(
      `${BEST_TIME_KEY}_${bikeId}`,
      JSON.stringify({ time: timeSec, ghost: ghostSamples })
    );
  } catch {
    // Ignore storage overflow
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s - Math.floor(s)) * 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
