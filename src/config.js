export const ROUTE_LENGTH = 12000; // 12 km continuous alpine-to-coast descent
export const ROAD_HALF_WIDTH = 5.5; // 11m sweeping two-lane mountain pass

export const STAGES = [
  { name: 'Mirror Lake', start: 0, end: 2000, biome: 'lake', desc: 'High mountain lake & dam overlook' },
  { name: 'Pine Ridge', start: 2000, end: 4000, biome: 'forest', desc: 'Forest switchbacks & twilight shade' },
  { name: 'Hilltop Village', start: 4000, end: 6000, biome: 'village', desc: 'Hillside cottages & warm streetlamps' },
  { name: 'Stone Canyon', start: 6000, end: 8000, biome: 'canyon', desc: 'Cliffside bridges & rock tunnel' },
  { name: 'Eagle Pass', start: 8000, end: 10000, biome: 'crest', desc: 'Fast summit sweepers & hairpins' },
  { name: 'Starlight Point', start: 10000, end: 12000, biome: 'coast', desc: 'Sea breeze & lighthouse finish' }
];

export const BIKES = [
  {
    id: 0,
    name: 'Viper R4',
    engineLabel: '998cc Twin-Pulse V4',
    layout: 'V4',
    voice: 'ducati_v4',
    aero: 'ducati',
    exhaust: 'undertail',
    tailAero: 'stego',
    noseShape: 'blunt',
    color: 0xd93025,       // Corsa Red
    accent: 0xf4f4ed,      // Pearl White
    frameColor: 0x2a3038,
    wheelRim: 0xe63b2e,
    forkColor: 0xe5ac4c,
    suitPrimary: 0x1b1f26,
    suitAccent: 0xe03a2d,
    helmetColor: 0xf4f4ed,
    helmetVisor: 0x121926,
    metalness: 0.42,
    roughness: 0.22,
    number: '007',
    maxSpeedKmh: 342,
    redlineRpm: 16500,
    basePitch: 1.02,
    accel: 1.18,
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
    name: 'Corvette 427',
    engineLabel: '7.0L V8 + Jet Turbine',
    bodyStyle: 'corvette',
    layout: 'V8',
    voice: 'buggy_boxer',
    aero: 'corvette',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0x242832,       // Gunmetal Carmageddon Armor
    accent: 0xe63b2e,      // Crimson Trim
    frameColor: 0x1a1e26,
    wheelRim: 0xb8bec8,
    forkColor: 0x8e95a0,
    suitPrimary: 0x171a21,
    suitAccent: 0xf4a34c,
    helmetColor: 0x1e222b,
    helmetVisor: 0xdf902b,
    metalness: 0.62,
    roughness: 0.24,
    number: '007',
    maxSpeedKmh: 368,
    idleRpm: 950,
    redlineRpm: 7200,
    rpmScale: 24.0,
    basePitch: 0.78,
    accel: 1.28,
    grip: 1.12,
    leanMaxDeg: 4,
    turnRate: 1.06,
    brake: 1.12,
    stability: 1.25,
    gearRatios: [2.66, 1.92, 1.48, 1.20, 1.00, 0.84],
    finalDrive: 2.38,
    statSpeed: 97,
    statAccel: 94,
    statHandling: 90
  },
  {
    id: 2,
    name: 'Dieselpunk',
    engineLabel: 'Heavy Industrial Twin',
    bodyStyle: 'dieselpunk',
    layout: 'S1',
    voice: 'enfield_thump',
    aero: 'dieselpunk',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'round',
    color: 0x7c5a3c,       // Weathered Brass / Iron
    accent: 0xd9a845,      // Industrial Amber
    frameColor: 0x2b2622,
    wheelRim: 0x5c4c3e,
    forkColor: 0x8e7c66,
    suitPrimary: 0x3b2f26,
    suitAccent: 0xd9a845,
    helmetColor: 0x3a322c,
    helmetVisor: 0xc27b26,
    metalness: 0.52,
    roughness: 0.42,
    number: '007',
    maxSpeedKmh: 332,
    idleRpm: 820,
    redlineRpm: 6800,
    rpmScale: 20.0,
    basePitch: 0.70,
    accel: 1.16,
    grip: 1.12,
    leanMaxDeg: 46,
    turnRate: 1.08,
    brake: 1.08,
    gearRatios: [2.66, 2.02, 1.62, 1.36, 1.19, 1.05],
    finalDrive: 2.46,
    statSpeed: 79,
    statAccel: 84,
    statHandling: 95
  },
  {
    id: 3,
    name: 'Splendor+',
    engineLabel: '97.2cc Air-Cooled Single',
    bodyStyle: 'commuter',
    layout: 'S1',
    voice: 'splendor_commuter',
    aero: 'commuter',
    exhaust: 'commuter',
    tailAero: 'clean',
    noseShape: 'rect',
    color: 0x16191f,       // Classic Gloss Black
    accent: 0xc9252c,      // Iconic Hero Red graphic swoosh
    stripeColor: 0xcfd6de, // Brushed Silver pinstripe
    frameColor: 0x12151a,
    wheelRim: 0x252a32,    // Black 5-spoke cast alloys
    forkColor: 0xbac2cc,   // Silver fork lowers
    suitPrimary: 0x4b79a8, // Crisp sky-blue commuter shirt/jacket (pops clearly at dusk!)
    suitAccent: 0xe6edf5,  // Light collar & cuff trim
    helmetColor: 0xdfe4ea, // Clean silver/white commuter helmet
    helmetVisor: 0x1a202c,
    metalness: 0.48,
    roughness: 0.22,
    number: '007',
    maxSpeedKmh: 356,
    redlineRpm: 16800,
    basePitch: 1.06,
    accel: 1.30,
    grip: 0.98,
    leanMaxDeg: 54,
    turnRate: 1.0,
    brake: 1.02,
    gearRatios: [2.62, 1.98, 1.58, 1.32, 1.14, 1.00],
    finalDrive: 2.40,
    statSpeed: 90,
    statAccel: 97,
    statHandling: 84
  },
  {
    id: 4,
    name: 'Mustang GT6',
    engineLabel: '7.0L V8 Shelby Fastback',
    bodyStyle: 'mustang',
    layout: 'V8',
    voice: 'buggy_boxer',
    aero: 'mustang',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0x5c6470,       // Eleanor Pepper Grey Metallic
    accent: 0x1a1e26,      // Twin Le Mans Racing Stripes
    frameColor: 0x1a1e26,
    wheelRim: 0xc8ced6,
    forkColor: 0xc8ced6,
    suitPrimary: 0x171a21,
    suitAccent: 0xe63b2e,
    helmetColor: 0xe6e8ee,
    helmetVisor: 0x121926,
    metalness: 0.78,
    roughness: 0.18,
    number: '007',
    maxSpeedKmh: 362,
    idleRpm: 920,
    redlineRpm: 7000,
    rpmScale: 22.0,
    basePitch: 0.74,
    accel: 1.24,
    grip: 1.15,
    leanMaxDeg: 4,
    turnRate: 1.04,
    brake: 1.14,
    stability: 1.30,
    gearRatios: [2.62, 1.90, 1.44, 1.18, 0.96, 0.80],
    finalDrive: 2.38,
    statSpeed: 94,
    statAccel: 91,
    statHandling: 93
  },
  {
    id: 5,
    name: 'Velocity 90',
    engineLabel: 'Anti-Grav Pulse Drive',
    bodyStyle: 'velocity',
    layout: 'V4',
    voice: 'scooter_cvt',
    aero: 'velocity',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'swept',
    color: 0xeef2f7,       // Pearl Sci-Fi White
    accent: 0x26c6ff,      // Cyan Repulsor Glow
    frameColor: 0x181d26,
    wheelRim: 0x26c6ff,
    forkColor: 0x26c6ff,
    suitPrimary: 0xe5e8ef,
    suitAccent: 0x26c6ff,
    helmetColor: 0x141b26,
    helmetVisor: 0x26c6ff,
    metalness: 0.42,
    roughness: 0.16,
    number: '007',
    maxSpeedKmh: 374,
    redlineRpm: 16500,
    basePitch: 1.22,
    accel: 1.32,
    grip: 1.20,
    leanMaxDeg: 52,
    turnRate: 1.14,
    brake: 1.18,
    stability: 1.22,
    gearRatios: [2.50, 1.90, 1.52, 1.28, 1.12, 0.99],
    finalDrive: 2.33,
    statSpeed: 98,
    statAccel: 98,
    statHandling: 96
  },
  {
    id: 6,
    name: 'Enfield 350',
    engineLabel: '349cc Long-Stroke Single',
    bodyStyle: 'cruiser',
    layout: 'S1',
    voice: 'enfield_thump',
    aero: 'classic',
    exhaust: 'peashooter',
    tailAero: 'clean',
    noseShape: 'round',
    color: 0x205941,       // Classic Royal British Racing Green
    accent: 0xd9a845,      // Hand-painted Antique Gold pinstripe
    frameColor: 0x15181c,  // Gloss black double-cradle steel frame
    wheelRim: 0xd8dde4,    // Polished chrome wire rims
    forkColor: 0x1b1e24,   // Black fork lowers + rubber gaiters
    saddleColor: 0x6b3b1e, // Quilted vintage tan/brown leather
    suitPrimary: 0x9c683c, // Warm camel/tan heritage touring jacket (high visibility!)
    suitAccent: 0xe8d9b8,  // Cream shoulder panels & heritage stripe
    helmetColor: 0xf2ede0, // Retro ivory/cream open-face dome helmet
    helmetVisor: 0x1e2228, // Dark smoked aviator goggles
    metalness: 0.46,
    roughness: 0.22,
    number: '007',
    maxSpeedKmh: 380,
    idleRpm: 780,
    redlineRpm: 6200,
    rpmScale: 16.5,
    basePitch: 0.72,
    accel: 1.28,
    grip: 1.38,
    leanMaxDeg: 40,
    turnRate: 1.04,
    brake: 1.24,
    stability: 1.35,
    gearRatios: [2.72, 1.96, 1.50, 1.20, 0.98],
    finalDrive: 2.38,
    statSpeed: 100,
    statAccel: 95,
    statHandling: 100
  },
  {
    id: 7,
    name: 'Dune Buggy',
    engineLabel: '1600cc Baja Flat-4',
    bodyStyle: 'buggy',
    layout: 'F4',
    voice: 'buggy_boxer',
    aero: 'buggy',
    exhaust: 'twinbuggy',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0xe6841c,       // Baja Desert Orange
    accent: 0x1d2228,      // Matte Steel Roll-Cage
    frameColor: 0x20252c,  // Black Tubular Chassis
    wheelRim: 0xe8b238,    // Gold Beadlock Off-Road Rims
    forkColor: 0xde4528,   // Red Coil-Over Springs
    suitPrimary: 0x2e4e6e, // Crisp rally suit / racing jacket
    suitAccent: 0xf4a34c,  // Desert gold trim
    helmetColor: 0xf4f2eb, // Bright white open-face rally helmet
    helmetVisor: 0x141922,
    metalness: 0.34,
    roughness: 0.32,
    number: '007',
    maxSpeedKmh: 245,
    idleRpm: 1100,
    redlineRpm: 7200,
    rpmScale: 38.0,
    basePitch: 0.86,
    accel: 1.16,
    grip: 1.12,
    leanMaxDeg: 6,
    turnRate: 1.08,
    brake: 1.06,
    gearRatios: [2.78, 1.92, 1.42, 1.12, 0.92],
    finalDrive: 2.65,
    statSpeed: 64,
    statAccel: 84,
    statHandling: 96
  },
  {
    id: 8,
    name: 'Auto Rickshaw',
    engineLabel: '198cc 3-Wheel CNG',
    bodyStyle: 'auto',
    layout: 'S1',
    voice: 'auto_tuk_tuk',
    aero: 'auto',
    exhaust: 'auto',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0x0f6b3a,       // Classic Indian Auto Green
    accent: 0xf4c41c,      // Iconic Taxi Yellow Canopy & Nose
    frameColor: 0x1a1e24,
    wheelRim: 0xd0d6de,
    forkColor: 0xf4c41c,
    suitPrimary: 0xc29e68, // Classic khaki auto driver shirt
    suitAccent: 0x2f3b4c,
    helmetColor: 0x22262e,
    helmetVisor: 0x141820,
    metalness: 0.28,
    roughness: 0.34,
    number: '007',
    maxSpeedKmh: 165,
    idleRpm: 1050,
    redlineRpm: 5800,
    rpmScale: 32.0,
    basePitch: 0.92,
    accel: 0.95,
    grip: 1.06,
    leanMaxDeg: 8,
    turnRate: 1.12,
    brake: 0.96,
    gearRatios: [3.10, 2.05, 1.44, 1.02],
    finalDrive: 2.95,
    statSpeed: 42,
    statAccel: 66,
    statHandling: 86
  },
  {
    id: 9,
    name: 'Horse Buggy',
    engineLabel: '1 HP Royal Carriage',
    bodyStyle: 'carriage',
    layout: 'HP',
    voice: 'horse_gallop',
    aero: 'carriage',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0x6b1d24,       // Royal Burgundy Wood
    accent: 0xd8a642,      // Antique Brass Trim & Lanterns
    frameColor: 0x1c1715,
    wheelRim: 0x5c3620,    // Carved Hardwood Spokes
    forkColor: 0xd8a642,
    suitPrimary: 0x243448, // Heritage coachman navy coat
    suitAccent: 0xd8a642,
    helmetColor: 0x1a1718, // Classic coachman top/bowler hat
    helmetVisor: 0x141416,
    metalness: 0.22,
    roughness: 0.42,
    number: '007',
    maxSpeedKmh: 138,
    idleRpm: 600,
    redlineRpm: 4200,
    rpmScale: 24.0,
    basePitch: 1.0,
    accel: 0.88,
    grip: 1.04,
    leanMaxDeg: 5,
    turnRate: 1.02,
    brake: 0.92,
    gearRatios: [2.80, 1.85, 1.32, 0.98],
    finalDrive: 2.75,
    statSpeed: 34,
    statAccel: 58,
    statHandling: 78
  },
  {
    id: 10,
    name: 'Sidecar 350',
    engineLabel: '349cc Classic + Disc Car',
    bodyStyle: 'sidecar',
    layout: 'S1',
    voice: 'enfield_thump',
    aero: 'sidecar',
    exhaust: 'peashooter',
    tailAero: 'clean',
    noseShape: 'round',
    color: 0x1e5640,       // Heritage Forest Green
    accent: 0xd9a845,      // Classic Gold Pinstripe
    frameColor: 0x15181c,
    wheelRim: 0xd8dde4,
    forkColor: 0x1b1e24,
    saddleColor: 0x6b3b1e,
    suitPrimary: 0x9c683c,
    suitAccent: 0xe8d9b8,
    helmetColor: 0xf2ede0,
    helmetVisor: 0x1e2228,
    metalness: 0.42,
    roughness: 0.24,
    number: '007',
    maxSpeedKmh: 198,
    idleRpm: 780,
    redlineRpm: 6200,
    rpmScale: 34.0,
    basePitch: 0.72,
    accel: 0.98,
    grip: 1.08,
    leanMaxDeg: 6,
    turnRate: 1.04,
    brake: 1.06,
    gearRatios: [2.95, 2.02, 1.52, 1.21, 1.00],
    finalDrive: 2.86,
    statSpeed: 50,
    statAccel: 65,
    statHandling: 86
  },
  {
    id: 11,
    name: 'Tractor 55',
    engineLabel: '2730cc 3-Cyl Diesel',
    bodyStyle: 'tractor',
    layout: 'D3',
    voice: 'tractor_diesel',
    aero: 'tractor',
    exhaust: 'stack',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0xc92624,       // Classic Indian Tractor Red
    accent: 0xd9dde2,      // Silver Front Grille & Rims
    frameColor: 0x1c2026,
    wheelRim: 0xe6e6e0,
    forkColor: 0xc92624,
    suitPrimary: 0x3b6e4c,
    suitAccent: 0xf4e8d2,
    helmetColor: 0xf2e9d8,
    helmetVisor: 0x1c2026,
    metalness: 0.30,
    roughness: 0.36,
    number: '007',
    maxSpeedKmh: 122,
    idleRpm: 680,
    redlineRpm: 2800,
    rpmScale: 24.0,
    basePitch: 0.65,
    accel: 0.88,
    grip: 1.12,
    leanMaxDeg: 4,
    turnRate: 0.96,
    brake: 0.98,
    gearRatios: [3.20, 2.15, 1.48, 1.05],
    finalDrive: 2.90,
    statSpeed: 30,
    statAccel: 64,
    statHandling: 82
  },
  {
    id: 12,
    name: 'Tractor Trolley',
    engineLabel: '2730cc Diesel + Cargo Trailer',
    bodyStyle: 'trolley',
    layout: 'D3',
    voice: 'tractor_diesel',
    aero: 'trolley',
    exhaust: 'stack',
    tailAero: 'clean',
    noseShape: 'blunt',
    color: 0xc92624,       // Red Tractor + Blue Farm Trolley
    accent: 0x1e5c8e,      // Classic Indian Trolley Blue
    frameColor: 0x1c2026,
    wheelRim: 0xe6e6e0,
    forkColor: 0xc92624,
    suitPrimary: 0x3b6e4c,
    suitAccent: 0xf4e8d2,
    helmetColor: 0xf2e9d8,
    helmetVisor: 0x1c2026,
    metalness: 0.28,
    roughness: 0.40,
    number: '007',
    maxSpeedKmh: 108,
    idleRpm: 680,
    redlineRpm: 2800,
    rpmScale: 24.0,
    basePitch: 0.62,
    accel: 0.78,
    grip: 1.08,
    leanMaxDeg: 3,
    turnRate: 0.88,
    brake: 0.90,
    gearRatios: [3.35, 2.25, 1.54, 1.08],
    finalDrive: 3.05,
    statSpeed: 24,
    statAccel: 52,
    statHandling: 74
  },
  {
    id: 13,
    name: 'Desi Cycle',
    engineLabel: '1 Leg-Power Roadster',
    bodyStyle: 'cycle',
    layout: 'LP',
    voice: 'cycle_bell',
    aero: 'cycle',
    exhaust: 'none',
    tailAero: 'clean',
    noseShape: 'round',
    color: 0x16181c,       // Classic Black Atlas Steel
    accent: 0xd8a642,      // Gold Pinstripe & Chrome
    frameColor: 0x16181c,
    wheelRim: 0xe0e6ee,
    forkColor: 0xd8dee6,
    saddleColor: 0x6b3a1e,
    suitPrimary: 0x3a78b2,
    suitAccent: 0xf4f4ed,
    helmetColor: 0xe8edf2,
    helmetVisor: 0x1e242c,
    metalness: 0.55,
    roughness: 0.24,
    number: '007',
    maxSpeedKmh: 96,
    idleRpm: 400,
    redlineRpm: 2400,
    rpmScale: 18.0,
    basePitch: 1.0,
    accel: 0.85,
    grip: 1.15,
    leanMaxDeg: 28,
    turnRate: 1.24,
    brake: 0.96,
    gearRatios: [2.40, 1.65, 1.18],
    finalDrive: 2.20,
    statSpeed: 22,
    statAccel: 62,
    statHandling: 96
  },
  {
    id: 14,
    name: 'Scooter 110',
    engineLabel: '109.5cc Gearless CVT',
    bodyStyle: 'scooter',
    layout: 'S1',
    voice: 'scooter_cvt',
    aero: 'scooter',
    exhaust: 'stubby',
    tailAero: 'clean',
    noseShape: 'round',
    color: 0xc2c8d2,       // Classic Indian Pearl Silver
    accent: 0x20262f,      // Matte Black Floor & Seat
    frameColor: 0x1c2028,
    wheelRim: 0x9aa4b0,
    forkColor: 0x9098a4,
    suitPrimary: 0xb8523e,
    suitAccent: 0xf4e8d8,
    helmetColor: 0xf2f0eb,
    helmetVisor: 0x1a202c,
    metalness: 0.52,
    roughness: 0.22,
    number: '007',
    maxSpeedKmh: 162,
    idleRpm: 1400,
    redlineRpm: 7800,
    rpmScale: 42.0,
    basePitch: 1.18,
    accel: 1.02,
    grip: 1.08,
    leanMaxDeg: 36,
    turnRate: 1.14,
    brake: 0.98,
    gearRatios: [2.85, 1.98, 1.46, 1.12],
    finalDrive: 2.55,
    statSpeed: 42,
    statAccel: 76,
    statHandling: 90
  }
];

export const RIVAL_LIVERIES = [
  { name: 'Cole', color: 0x2266d0, accent: 0xf0f4ff, number: '23', skill: 0.99 },
  { name: 'Ryder', color: 0xe67e22, accent: 0x1c2026, number: '7', skill: 0.95 },
  { name: 'Hayes', color: 0x2e9e5b, accent: 0xf4f7f2, number: '64', skill: 0.92 },
  { name: 'Vance', color: 0x8e3ac4, accent: 0xf4e8ff, number: '31', skill: 0.88 },
  { name: 'Blake', color: 0xd9c236, accent: 0x181c22, number: '95', skill: 0.84 }
];

export const SKY_PRESETS = {
  dusk: {
    label: 'Dusk',
    top: '#0f1730',
    mid: '#3b3c68',
    horizon: '#df7d4f',
    ground: '#26212a',
    fogColor: '#56475c',
    fogDensity: 0.0017,
    sunColor: '#ffc288',
    sunDir: [-0.60, 0.174, -0.78],
    sunIntensity: 2.15,
    hemiSky: '#7d90cc',
    hemiGround: '#604538',
    hemiIntensity: 1.45,
    starStrength: 0.55,
    lampGlow: 1.0
  },
  golden: {
    label: 'Golden',
    top: '#244b7c',
    mid: '#6a7ca8',
    horizon: '#f3b16c',
    ground: '#3c342e',
    fogColor: '#907f82',
    fogDensity: 0.00135,
    sunColor: '#ffe0aa',
    sunDir: [-0.72, 0.28, -0.63],
    sunIntensity: 2.45,
    hemiSky: '#a4bce4',
    hemiGround: '#755a45',
    hemiIntensity: 1.5,
    starStrength: 0.04,
    lampGlow: 0.45
  },
  night: {
    label: 'Night',
    top: '#050814',
    mid: '#101a36',
    horizon: '#2a3960',
    ground: '#0b0d14',
    fogColor: '#151d34',
    fogDensity: 0.0022,
    sunColor: '#8cb0e6',
    sunDir: [-0.45, 0.32, -0.83],
    sunIntensity: 0.9,
    hemiSky: '#3d5894',
    hemiGround: '#24232d',
    hemiIntensity: 0.95,
    starStrength: 1.0,
    lampGlow: 1.35
  }
};

export const QUALITY_PRESETS = {
  low: {
    label: 'Low (Battery)',
    maxDpr: 1.0,
    viewAhead: 360,
    viewBehind: 70,
    shadows: false,
    shadowSize: 512,
    antialias: false,
    exposure: 1.10,
    bloomStrength: 0,
    planarReflections: false
  },
  balanced: {
    label: 'Balanced (Auto)',
    maxDpr: 1.35,
    viewAhead: 540,
    viewBehind: 95,
    shadows: false,
    shadowSize: 1024,
    antialias: true,
    exposure: 1.12,
    bloomStrength: 0,
    planarReflections: false
  },
  high: {
    label: 'High',
    maxDpr: 2.0,
    viewAhead: 760,
    viewBehind: 125,
    shadows: true,
    shadowSize: 1024,
    antialias: true,
    exposure: 1.14,
    bloomStrength: 0.28,
    planarReflections: true
  },
  ultra: {
    label: 'Ultra',
    maxDpr: 2.5,
    viewAhead: 1020,
    viewBehind: 170,
    shadows: true,
    shadowSize: 2048,
    antialias: true,
    exposure: 1.16,
    bloomStrength: 0.36,
    planarReflections: true
  }
};

export const MODES = {
  free: { label: 'Free Ride', desc: 'Cruise or push solo from alpine lake to coast.' },
  race: { label: 'Road Race', desc: 'Battle 5 MotoGP rivals down the full 12 km pass.' },
  time: { label: 'Time Trial', desc: 'Chase your ghost bike for a clean pass record.' },
  traffic: { label: 'Traffic', desc: 'Weave through oncoming & cruising pass traffic!' }
};

export const DEFAULT_SETTINGS = {
  quality: 'balanced',
  fpsLimit: 0,
  adaptiveDpr: true,
  weather: 'clear',
  postFx: 'auto',
  units: 'kmh',
  transmission: 'auto',
  sky: 'dusk',
  sound: true,
  music: true,
  sfxVolume: 0.78,
  musicVolume: 0.50,
  steerSensitivity: 1.0,
  touchMode: 'auto',
  bikeId: 0,
  mode: 'race'
};

const STORAGE_KEY = 'moto_passo_sera_v1';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch { /* ignore */ }
}

const BEST_TIME_KEY = 'moto_passo_sera_best_v1';

export function loadBestRecord(bikeId) {
  try {
    const raw = localStorage.getItem(`${BEST_TIME_KEY}_${bikeId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveBestRecord(bikeId, timeSec, ghostSamples) {
  try {
    localStorage.setItem(`${BEST_TIME_KEY}_${bikeId}`, JSON.stringify({ time: timeSec, ghost: ghostSamples }));
  } catch { /* ignore */ }
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s - Math.floor(s)) * 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
