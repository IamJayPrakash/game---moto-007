import * as THREE from 'three';
import {
  BIKES,
  RIVAL_LIVERIES,
  QUALITY_PRESETS,
  loadSettings,
  saveSettings,
  loadBestRecord,
  saveBestRecord,
  formatTime
} from './config.js';
import { Route } from './world/route.js';
import { WorldScene } from './world/scene.js';
import { createBikeRig } from './game/bikeMesh.js';
import { BikePhysics, RivalAI } from './game/physics.js';
import { TrafficManager } from './game/traffic.js';
import { MotoAudio } from './audio/synth.js';
import { HUD } from './ui/hud.js';
import { createBootIntro } from './ui/bootIntro.js';

const CAM_NAMES = ['Chase', 'Onboard', 'Wide', 'Hip / Tail', 'Left Side', 'Right Side', 'Front'];

const settings = loadSettings();
const bootIntro = createBootIntro(settings.sound);
bootIntro.setProgress(16, 'INITIALIZING RACE ENGINE');

// Vehicle-switch & real async 3D model loading coordinator
let _modelLoadCount = 0;
let _switchFlashTimer = null;
let _bootReadyCalled = false;

function markBootReady() {
  if (_bootReadyCalled) return;
  _bootReadyCalled = true;
  bootIntro.markReady();
}

function flashVehicleLoader(label = 'LOADING MOTO…', ms = 360) {
  const el = document.getElementById('modelLoading');
  const txt = document.getElementById('modelLoadingText');
  if (txt) txt.textContent = label;
  if (el) el.hidden = false;
  clearTimeout(_switchFlashTimer);
  _switchFlashTimer = setTimeout(() => {
    _switchFlashTimer = null;
    if (_modelLoadCount === 0 && el) el.hidden = true;
  }, ms);
}

window.__setModelLoading = (loading) => {
  _modelLoadCount = Math.max(0, _modelLoadCount + (loading ? 1 : -1));
  const el = document.getElementById('modelLoading');
  const txt = document.getElementById('modelLoadingText');
  if (_modelLoadCount > 0) {
    if (txt) txt.textContent = 'LOADING MOTO…';
    if (el) el.hidden = false;
    if (!_bootReadyCalled) bootIntro.setProgress(86, 'PREPARING MOTORCYCLE');
  } else if (!_switchFlashTimer && el) {
    el.hidden = true;
  }
  // Real completion signal: initial Draco vehicle finished decoding!
  if (!loading && _modelLoadCount === 0 && !_bootReadyCalled) {
    markBootReady();
  }
};
// Safety fallback so slow/offline networks can never stall the intro forever
setTimeout(markBootReady, 4200);

const canvas = document.getElementById('world');

const initialQ = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.balanced;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: initialQ.antialias,
  powerPreference: 'high-performance'
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const isMobile = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 760;
let currentDpr = Math.min(window.devicePixelRatio || 1, isMobile ? Math.min(1.2, initialQ.maxDpr) : initialQ.maxDpr);
renderer.setPixelRatio(currentDpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);

// Lazy-loaded Emissive Bloom + Filmic Color Grading pipeline (zero initial bloat on Low/Balanced!)
let postFx = null;
let postFxLoading = false;
function shouldUsePostFx() {
  if (settings.postFx === 'on') return true;
  if (settings.postFx === 'off') return false;
  return settings.quality === 'high' || settings.quality === 'ultra';
}
function syncPostFx() {
  const want = shouldUsePostFx();
  const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.balanced;
  const strength = q.bloomStrength || 0.28;
  if (!want) {
    return;
  }
  if (postFx) {
    postFx.configure({ bloomStrength: strength, isRain: settings.weather === 'rain', skyKey: settings.sky });
    postFx.setSize(window.innerWidth, window.innerHeight);
    return;
  }
  if (postFxLoading) return;
  postFxLoading = true;
  import('./world/postfx.js')
    .then(({ createPostPipeline }) => {
      postFx = createPostPipeline(renderer, world.scene, camera, window.innerWidth, window.innerHeight);
      postFx.configure({ bloomStrength: strength, isRain: settings.weather === 'rain', skyKey: settings.sky });
      postFxLoading = false;
    })
    .catch(() => { postFxLoading = false; });
}

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 1300);

bootIntro.setProgress(32, 'LOADING TRACK DATA');
const route = new Route();
bootIntro.setProgress(52, 'PREPARING RACE ENVIRONMENT');
const world = new WorldScene(renderer, route, settings);
bootIntro.setProgress(66, 'CALIBRATING PHYSICS');
const audio = new MotoAudio();
audio.setEnabled(settings.sound);
audio.setMusicEnabled(settings.music);
audio.setSfxVolume(settings.sfxVolume ?? 0.78);
audio.setMusicVolume(settings.musicVolume ?? 0.50);
audio.onTrackChange = (name, _on, fmMode) => {
  hud.syncSettings(settings, CAM_NAMES[camIndex], name, Boolean(fmMode ?? audio.fmMode));
};

// Player bike state
let playerSpec = BIKES.find((b) => b.id === settings.bikeId) || BIKES[0];
audio.setBikeSpec(playerSpec);
const bike = new BikePhysics(route, playerSpec);
bootIntro.setProgress(78, 'PREPARING MOTORCYCLE');
let playerRig = createBikeRig(playerSpec, { lite: false });
world.scene.add(playerRig.root);

// 5 Distinct AI Rivals (real varied MotoGP aero packages across the pack!)
const RIVAL_AERO = ['yamaha', 'aprilia', 'kawasaki', 'triple', 'ducati'];
const RIVAL_EXHAUST = ['stubby', 'undertail', 'megaphone', 'triple', 'twinhigh'];
const RIVAL_TAIL = ['clean', 'legwings', 'fins', 'clean', 'stego'];
const rivals = [];
const rivalRigs = [];
for (let i = 0; i < RIVAL_LIVERIES.length; i++) {
  const rSpec = {
    ...RIVAL_LIVERIES[i],
    aero: RIVAL_AERO[i % RIVAL_AERO.length],
    exhaust: RIVAL_EXHAUST[i % RIVAL_EXHAUST.length],
    tailAero: RIVAL_TAIL[i % RIVAL_TAIL.length],
    suitPrimary: 0x1a1e24,
    suitAccent: RIVAL_LIVERIES[i].color,
    helmetColor: RIVAL_LIVERIES[i].accent,
    wheelRim: RIVAL_LIVERIES[i].color,
    forkColor: 0xd9a14a,
    frameColor: 0x20262e
  };
  const ai = new RivalAI(route, rSpec, i, RIVAL_LIVERIES.length);
  const rig = createBikeRig(rSpec, { lite: true });
  world.scene.add(rig.root);
  rivals.push(ai);
  rivalRigs.push(rig);
}

// Translucent Ghost bike (for Time Trial mode)
const ghostRig = createBikeRig(playerSpec, { ghost: true, lite: true });
ghostRig.root.visible = false;
world.scene.add(ghostRig.root);

// Lightweight Traffic pool (for Traffic mode)
const traffic = new TrafficManager(world.scene, route, 16);
let signalTimer = 0;

// Game state
let state = 'title'; // 'title' | 'countdown' | 'playing' | 'paused' | 'finished'
let camIndex = 0;
let countdownTimer = 0;
let raceTime = 0;
let topSpeedKmh = 0;
let lastGear = 1;
let skidAccum = 0;
let smokeAccum = 0;
let wasScraping = false;

// Ghost recording/playback
let bestRecord = loadBestRecord(settings.bikeId);
let ghostSamples = [];
let ghostRecordAccum = 0;

// Camera smoothing vectors
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const tmpVec = new THREE.Vector3();
const tmpLook = new THREE.Vector3();
let camInit = false;

// Input state (keyboard + touch)
const keys = new Set();
const touchHeld = new Set();
let lookBackLocked = false;
let steerSmooth = 0;

function rebuildPlayerBike(bikeId) {
  settings.bikeId = bikeId;
  saveSettings(settings);
  playerSpec = BIKES[bikeId] || BIKES[0];
  bike.setSpec(playerSpec);
  audio.setBikeSpec(playerSpec);
  bestRecord = loadBestRecord(bikeId);

  flashVehicleLoader(`TUNING ${playerSpec.name.toUpperCase()}…`, 380);
  world.scene.remove(playerRig.root);
  playerRig = createBikeRig(playerSpec, { lite: false });
  world.scene.add(playerRig.root);
  syncEntitiesToScene();
}

function setRivalsVisible(visible) {
  for (const r of rivalRigs) r.root.visible = visible;
}

function startRun() {
  audio.unlock();
  audio.setInGarage(false);
  bike.reset(26, 0);
  lastGear = bike.gear;
  topSpeedKmh = 0;
  raceTime = 0;
  ghostSamples = [];
  ghostRecordAccum = 0;
  wasScraping = false;
  camInit = false;

  for (const r of rivals) r.reset();
  setRivalsVisible(settings.mode === 'race');
  traffic.setVisible(settings.mode === 'traffic', 26);
  ghostRig.root.visible = settings.mode === 'time' && Boolean(bestRecord?.ghost?.length);
  signalTimer = 0;

  hud.hideOverlay();
  hud.showHUD(true);
  hud.toggleMap(false);
  hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
  hud.lastStage = -1;

  if (settings.mode === 'free' || settings.mode === 'traffic') {
    state = 'playing';
    hud.setSignal('');
  } else {
    state = 'countdown';
    countdownTimer = 2.8;
  }
}

function goHome() {
  state = 'title';
  audio.setInGarage(true);
  bike.reset(26, 0);
  setRivalsVisible(false);
  traffic.setVisible(false);
  ghostRig.root.visible = false;
  hud.showHUD(false);
  hud.setSignal('');
  hud.showTitle(settings);
  audio.update({ active: false, rpm: 1450, throttle: 0, speedMs: 0, slip: 0, boostActive: 0, shiftCut: false, scrape: 0 });
}

function setCameraIndex(nextIdx) {
  camIndex = ((nextIdx % CAM_NAMES.length) + CAM_NAMES.length) % CAM_NAMES.length;
  hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
  playerRig.riderPivot.visible = camIndex !== 1;
  camInit = false;
  if (state === 'playing' || state === 'countdown') {
    hud.setSignal(`CAM · ${CAM_NAMES[camIndex].toUpperCase()}`);
    signalTimer = 1.0;
  }
}

function cycleCamera() {
  setCameraIndex(camIndex + 1);
}

function togglePause() {
  if (state === 'playing' || state === 'countdown') {
    state = 'paused';
    hud.showPause(settings);
    audio.update({ active: false, rpm: 1450, throttle: 0, speedMs: 0, slip: 0, boostActive: 0, shiftCut: false, scrape: 0 });
  } else if (state === 'paused') {
    state = countdownTimer > 0 && settings.mode !== 'free' ? 'countdown' : 'playing';
    hud.hideOverlay();
  }
}

const hud = new HUD(route, {
  onSelectMode: (m) => {
    settings.mode = m;
    saveSettings(settings);
  },
  onSelectBike: (id) => {
    rebuildPlayerBike(id);
  },
  onPlay: () => startRun(),
  onResume: () => togglePause(),
  onRestart: () => startRun(),
  onHome: () => goHome(),
  onSelectFM: (idx) => {
    audio.unlock();
    const res = audio.selectFMStation(idx);
    settings.music = true;
    saveSettings(settings);
    hud.renderFMStations(audio.fmStations, audio.fmIndex, audio.fmMode);
    hud.syncSettings(settings, CAM_NAMES[camIndex], res.name, true);
    hud.setSignal(`LIVE: ${res.name}`);
    signalTimer = 1.6;
  },
  onAction: (act) => {
    audio.unlock();
    if (act === 'camera') cycleCamera();
    else if (act === 'pause') togglePause();
    else if (act === 'sound') {
      settings.sound = !settings.sound;
      audio.setEnabled(settings.sound);
      saveSettings(settings);
      hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
    } else if (act === 'music') {
      settings.music = !settings.music;
      audio.setMusicEnabled(settings.music);
      saveSettings(settings);
      hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
    } else if (act === 'mixer') {
      hud.toggleMixer();
    } else if (act === 'fmClose') {
      hud.toggleFMPanel(false);
    } else if (act === 'fmOff') {
      audio.stopFM();
      hud.toggleFMPanel(false);
      hud.setSignal('BUILT-IN MUSIC');
      signalTimer = 1.4;
      hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, false);
    } else if (act === 'fmToggle') {
      const opening = hud.elFmPanel?.hidden;
      hud.toggleFMPanel(opening);
      if (opening) {
        if (audio.fmStations.length) {
          hud.renderFMStations(audio.fmStations, audio.fmIndex, audio.fmMode);
        } else {
          hud.elFmList.innerHTML = '<div class="fmStatus">Tuning live Indian FM stations…</div>';
          audio.ensureFMStations().then((list) => {
            hud.renderFMStations(list, audio.fmIndex, audio.fmMode);
          });
        }
      }
    } else if (act === 'nextTrack') {
      const tr = audio.nextTrack();
      if (audio.fmMode) hud.renderFMStations(audio.fmStations, audio.fmIndex, true);
      if (!settings.music) {
        settings.music = true;
        audio.setMusicEnabled(true);
        saveSettings(settings);
      }
      hud.syncSettings(settings, CAM_NAMES[camIndex], tr.name, audio.fmMode);
    } else if (act === 'loadMusic') {
      document.getElementById('musicFileInput')?.click();
    } else if (act === 'horn') {
      audio.playHornTap();
      if (settings.mode === 'traffic') {
        for (const c of traffic.cars) {
          if (c.s > bike.s && c.s - bike.s < 80 && !c.oncoming) {
            c.d = Math.min(3.55, c.d + 0.55); // nudges cruising cars slightly aside!
          }
        }
      }
    } else if (act === 'upshift') {
      bike.shiftUp();
      audio.playPop(0.8);
    } else if (act === 'downshift') {
      bike.shiftDown();
      audio.playPop(0.6);
    }
  },
  onSettingChange: (key, val) => {
    settings[key] = val;
    saveSettings(settings);
    if (key === 'sky') {
      world.applySky(val);
      syncPostFx();
    }
    if (key === 'weather') {
      world.applyWeather(val);
      syncPostFx();
    }
    if (key === 'postFx') {
      syncPostFx();
    }
    if (key === 'sfxVolume') audio.setSfxVolume(val);
    if (key === 'musicVolume') audio.setMusicVolume(val);
    if (key === 'quality' || key === 'adaptiveDpr') {
      world.applyQuality(settings.quality);
      const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.balanced;
      currentDpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.far = settings.quality === 'ultra' ? 1500 : 1300;
      camera.updateProjectionMatrix();
      syncPostFx();
    }
    hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
  }
});

// Keyboard handling
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  keys.add(code);

  if (code === 'Enter') {
    if (state === 'title' || state === 'finished') {
      e.preventDefault();
      startRun();
    } else if (state === 'paused') {
      e.preventDefault();
      togglePause();
    }
    return;
  }

  if (state === 'title' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
    const idx = BIKES.findIndex((b) => b.id === settings.bikeId);
    const nextIdx = (idx + (code === 'ArrowRight' ? 1 : -1) + BIKES.length) % BIKES.length;
    rebuildPlayerBike(BIKES[nextIdx].id);
    hud.showTitle(settings);
    return;
  }

  if (code === 'Escape') {
    if (state === 'playing' || state === 'countdown' || state === 'paused') togglePause();
  } else if (code === 'KeyC' && (state === 'playing' || state === 'countdown')) {
    cycleCamera();
  } else if ((state === 'playing' || state === 'countdown') && /^Digit[1-7]$/.test(code)) {
    setCameraIndex(Number(code.slice(5)) - 1);
  } else if (code === 'KeyM') {
    if (e.shiftKey) {
      settings.sound = !settings.sound;
      audio.setEnabled(settings.sound);
      saveSettings(settings);
      hud.syncSettings(settings, CAM_NAMES[camIndex], audio.getCurrentTrack().name, audio.fmMode);
    } else if (state === 'playing' || state === 'countdown') {
      hud.toggleMap();
    }
  } else if (code === 'KeyH' && (state === 'playing' || state === 'countdown')) {
    audio.unlock();
    audio.setHorn(true);
    if (settings.mode === 'traffic') {
      for (const c of traffic.cars) {
        if (c.s > bike.s && c.s - bike.s < 80 && !c.oncoming) c.d = Math.min(3.55, c.d + 0.55);
      }
    }
  } else if (code === 'KeyR' && state === 'playing') {
    bike.recover();
  } else if (code === 'KeyE' && state === 'playing' && settings.transmission === 'manual') {
    bike.shiftUp();
    audio.playPop(0.8);
  } else if (code === 'KeyQ' && state === 'playing' && settings.transmission === 'manual') {
    bike.shiftDown();
    audio.playPop(0.6);
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'KeyH') audio.setHorn(false);
});
window.addEventListener('blur', () => {
  keys.clear();
  touchHeld.clear();
  lookBackLocked = false;
  audio.setHorn(false);
  document.querySelectorAll('[data-hold].held').forEach((el) => el.classList.remove('held'));
});

// Touch / mouse hold controls (with quick-tap toggle support on Look-Back button!)
document.querySelectorAll('[data-hold]').forEach((btn) => {
  const name = btn.getAttribute('data-hold');
  let downAt = 0;
  const start = (e) => {
    e.preventDefault();
    audio.unlock();
    downAt = performance.now();
    touchHeld.add(name);
    btn.classList.add('held');
  };
  const end = (e) => {
    e.preventDefault();
    const heldMs = downAt ? performance.now() - downAt : 999;
    downAt = 0;
    touchHeld.delete(name);
    if (name === 'lookback' && btn.id === 'lookBackBtn' && heldMs < 240) {
      lookBackLocked = !lookBackLocked;
      btn.classList.toggle('held', lookBackLocked);
      return;
    }
    if (name === 'lookback' && btn.id === 'lookBackBtn') {
      lookBackLocked = false;
    }
    btn.classList.remove('held');
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('pointerleave', (e) => {
    if (touchHeld.has(name)) {
      touchHeld.delete(name);
      if (!(name === 'lookback' && lookBackLocked && btn.id === 'lookBackBtn')) {
        btn.classList.remove('held');
      }
    }
  });
});

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if (postFx) postFx.setSize(window.innerWidth, window.innerHeight);
});

// Custom real music file loader (+ button OR drag-and-drop any MP3/WAV/OGG/M4A!)
function handleCustomAudioFile(file) {
  if (!file || !file.type.startsWith('audio/')) return;
  audio.unlock();
  const tr = audio.loadCustomFile(file);
  if (tr) {
    settings.music = true;
    saveSettings(settings);
    hud.syncSettings(settings, CAM_NAMES[camIndex], tr.name);
    hud.setSignal(`NOW PLAYING: ${tr.name}`);
    signalTimer = 2.0;
  }
}
document.getElementById('musicFileInput')?.addEventListener('change', (e) => {
  handleCustomAudioFile(e.target.files?.[0]);
  e.target.value = '';
});
document.getElementById('sfxVolSlider')?.addEventListener('input', (e) => {
  settings.sfxVolume = Number(e.target.value) / 100;
  audio.unlock();
  audio.setSfxVolume(settings.sfxVolume);
  saveSettings(settings);
  const el = document.getElementById('sfxVolPct');
  if (el) el.textContent = `${e.target.value}%`;
});
document.getElementById('musicVolSlider')?.addEventListener('input', (e) => {
  settings.musicVolume = Number(e.target.value) / 100;
  audio.unlock();
  audio.setMusicVolume(settings.musicVolume);
  saveSettings(settings);
  const el = document.getElementById('musicVolPct');
  if (el) el.textContent = `${e.target.value}%`;
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  handleCustomAudioFile(e.dataTransfer?.files?.[0]);
});

function readInput(dt) {
  const throttle = keys.has('KeyW') || keys.has('ArrowUp') || touchHeld.has('throttle') ? 1 : 0;
  const brake = keys.has('KeyS') || keys.has('ArrowDown') || touchHeld.has('brake') ? 1 : 0;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') || touchHeld.has('left');
  const right = keys.has('KeyD') || keys.has('ArrowRight') || touchHeld.has('right');
  const targetSteer = (right ? 1 : 0) - (left ? 1 : 0);
  // Crisp steering filter so keyboard feels smooth & bike-like
  steerSmooth += (targetSteer * settings.steerSensitivity - steerSmooth) * Math.min(1, dt * 11);

  return {
    throttle,
    brake,
    steer: steerSmooth,
    handbrake: keys.has('Space') || touchHeld.has('handbrake'),
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight') || touchHeld.has('boost')
  };
}

function getRank() {
  let pos = 1;
  for (const r of rivals) {
    if (bike.finished && r.finished) {
      if (r.finishTime !== null && r.finishTime < raceTime) pos++;
    } else if (r.s > bike.s || (r.finished && !bike.finished)) {
      pos++;
    }
  }
  return pos;
}

function buildRaceStandings() {
  const finishS = route.length - 18;
  const entries = [
    { name: 'You', isYou: true, s: bike.s, finished: true, finishTime: raceTime },
    ...rivals.map((r) => ({
      name: r.spec.name,
      isYou: false,
      s: r.s,
      finished: r.finished,
      finishTime: r.finishTime
    }))
  ];
  entries.sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.s - a.s;
  });
  const leader = entries[0];
  return entries.map((e, i) => {
    let gapText = '';
    if (i === 0) {
      gapText = e.finished ? formatTime(e.finishTime) : 'Leader';
    } else if (e.finished && leader.finished) {
      gapText = `+${(e.finishTime - leader.finishTime).toFixed(2)}s`;
    } else {
      const distGap = Math.max(1, Math.round(finishS - e.s));
      gapText = `+${distGap} m`;
    }
    return { name: e.name, isYou: e.isYou, gapText };
  });
}

function syncEntitiesToScene() {
  playerRig.root.position.set(bike.worldX, bike.worldY, bike.worldZ);
  playerRig.root.rotation.y = bike.worldYaw;
  playerRig.updatePose({
    wheelSpin: bike.wheelSpin,
    lean: bike.lean,
    steer: bike.steerVis,
    pitch: bike.pitch,
    brake: bike.brakeInput,
    speedNorm: Math.min(1, Math.abs(bike.speed) / 80),
    boost: bike.boostActive,
    pop: bike.popTimer > 0 ? bike.popTimer / 0.22 : 0
  });

  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i];
    const rig = rivalRigs[i];
    rig.root.position.set(r.worldX, r.worldY, r.worldZ);
    rig.root.rotation.y = r.worldYaw;
    rig.updatePose({
      wheelSpin: r.wheelSpin,
      lean: r.lean,
      steer: 0,
      pitch: r.pitch,
      brake: r.brake,
      speedNorm: Math.min(1, r.speed / 80),
      boost: 0,
      pop: 0
    });
  }
}

function updateGhost() {
  if (!ghostRig.root.visible || !bestRecord?.ghost?.length) return;
  const arr = bestRecord.ghost;
  // Samples saved every 0.2s -> [s, d, lean]
  const fi = raceTime / 0.2;
  const i0 = Math.min(arr.length - 1, Math.floor(fi));
  const i1 = Math.min(arr.length - 1, i0 + 1);
  const t = fi - i0;
  const s = arr[i0][0] + (arr[i1][0] - arr[i0][0]) * t;
  const d = arr[i0][1] + (arr[i1][1] - arr[i0][1]) * t;
  const lean = arr[i0][2] + (arr[i1][2] - arr[i0][2]) * t;
  const rs = route.sample(s);
  ghostRig.root.position.set(rs.x + rs.rx * d, rs.y + d * Math.sin(rs.bank), rs.z + rs.rz * d);
  ghostRig.root.rotation.y = rs.heading;
  ghostRig.updatePose({ wheelSpin: s / 0.315, lean, speedNorm: 0.7 });
}

function updateCamera(dt, time) {
  if (state === 'title') {
    // Cinematic side-3/4 dusk showcase showing rider posture, sculpted fairings, winglets & wheels!
    const a = time * 0.16 + 1.88;
    const isCarriage = playerSpec.bodyStyle === 'carriage' || playerSpec.bodyStyle === 'trolley' || playerSpec.bodyStyle === 'corvette' || playerSpec.bodyStyle === 'mustang';
    const isSidecar = playerSpec.bodyStyle === 'sidecar' || playerSpec.bodyStyle === 'tractor';
    const dist = (playerSpec.bodyStyle === 'corvette' || playerSpec.bodyStyle === 'mustang') ? 6.1 : isCarriage ? 5.6 : isSidecar ? 4.4 : 3.65;
    const cx = bike.worldX + Math.sin(a) * dist;
    const cz = bike.worldZ + Math.cos(a) * dist;
    const cy = bike.worldY + ((playerSpec.bodyStyle === 'corvette' || playerSpec.bodyStyle === 'mustang') ? 1.75 : isCarriage ? 1.85 : isSidecar ? 1.45 : 1.18) + Math.sin(time * 0.35) * 0.10;
    camera.up.set(0, 1, 0);
    camera.position.set(cx, cy, cz);
    camera.lookAt(bike.worldX, bike.worldY + (isCarriage ? 1.05 : isSidecar ? 0.85 : 0.72), bike.worldZ + (playerSpec.bodyStyle === 'trolley' ? 0.65 : isCarriage ? -0.55 : -0.05));
    camera.fov = 45;
    camera.updateProjectionMatrix();
    playerRig.riderPivot.visible = true;
    return;
  }

  const fwdX = -Math.sin(bike.worldYaw);
  const fwdZ = -Math.cos(bike.worldYaw);
  const rightX = Math.cos(bike.worldYaw);
  const rightZ = -Math.sin(bike.worldYaw);
  const spdNorm = Math.min(1, Math.abs(bike.speed) / 86);

  const isLookBack = lookBackLocked || keys.has('KeyB') || keys.has('KeyV') || touchHeld.has('lookback');
  if (isLookBack) {
    // Rear / Back-View mirror camera — look straight behind to see chasing rivals & traffic!
    const distBack = playerSpec.bodyStyle === 'mustang' || playerSpec.bodyStyle === 'corvette' ? 6.2 : 4.8;
    const height = 1.68;
    camera.up.set(0, 1, 0);
    camera.position.set(bike.worldX + fwdX * distBack, bike.worldY + height, bike.worldZ + fwdZ * distBack);
    camera.lookAt(bike.worldX - fwdX * 16, bike.worldY + 0.92, bike.worldZ - fwdZ * 16);
    camera.fov = 62;
    camera.updateProjectionMatrix();
    playerRig.riderPivot.visible = true;
    return;
  }

  // Ensure onboard cam stays unobstructed after exiting Look Back!
  playerRig.riderPivot.visible = camIndex !== 1;
  camera.up.set(0, 1, 0);

  const isFourWheel = ['corvette', 'mustang', 'carriage', 'trolley'].includes(playerSpec.bodyStyle);
  const isWideVeh = isFourWheel || playerSpec.bodyStyle === 'sidecar' || playerSpec.bodyStyle === 'tractor' || playerSpec.bodyStyle === 'auto';

  if (camIndex === 1) {
    // Iconic MotoGP Onboard / Tank Cam (shows TFT dash, windscreen & leaning horizon!)
    const lx = Math.sin(bike.lean) * 0.34;
    const ly = 1.24 + Math.sin(bike.pitch) * 0.22;
    tmpVec.set(
      bike.worldX + rightX * lx - fwdX * 0.02,
      bike.worldY + ly,
      bike.worldZ + rightZ * lx - fwdZ * 0.02
    );
    tmpLook.set(
      bike.worldX + fwdX * 26 + rightX * (lx * 1.4),
      bike.worldY + 0.92 + bike.pitch * 4.2,
      bike.worldZ + fwdZ * 26 + rightZ * (lx * 1.4)
    );
    camera.position.copy(tmpVec);
    camera.lookAt(tmpLook);
    camera.rotateZ(-bike.lean * 0.62); // thrilling horizon lean!
    camera.fov += (66 + spdNorm * 18 + bike.boostActive * 10 - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }

  if (camIndex === 3) {
    // Iconic MotoGP Hip / Tail-Cowl "Bum Cam" (right behind the rider's seat looking past elbows & apex!)
    const hipBack = isFourWheel ? 2.85 : isWideVeh ? 2.15 : 1.38;
    const hipH = isFourWheel ? 1.38 : 1.02;
    const hipSide = Math.sin(bike.lean) * (isFourWheel ? 0.12 : 0.26);
    camera.position.set(
      bike.worldX - fwdX * hipBack + rightX * hipSide,
      bike.worldY + hipH - Math.abs(bike.lean) * 0.10,
      bike.worldZ - fwdZ * hipBack + rightZ * hipSide
    );
    camera.lookAt(
      bike.worldX + fwdX * 24 + rightX * (hipSide * 0.55),
      bike.worldY + 0.88 + bike.pitch * 2.5,
      bike.worldZ + fwdZ * 24 + rightZ * (hipSide * 0.55)
    );
    camera.rotateZ(-bike.lean * 0.44);
    camera.fov += (68 + spdNorm * 16 + bike.boostActive * 9 - camera.fov) * Math.min(1, dt * 9);
    camera.updateProjectionMatrix();
    return;
  }

  if (camIndex === 4 || camIndex === 5) {
    // Dynamic Left-Side / Right-Side MotoGP Tracking Cam (shows leaning body, exhaust/clutch & rushing tarmac!)
    const sgn = camIndex === 4 ? -1 : 1;
    const sideDist = isFourWheel ? 3.55 : isWideVeh ? 2.85 : 2.15;
    const backOff = isFourWheel ? 1.35 : 0.88;
    const sideH = isFourWheel ? 1.28 : 0.96;
    camera.position.set(
      bike.worldX + rightX * (sgn * sideDist) - fwdX * backOff,
      bike.worldY + sideH,
      bike.worldZ + rightZ * (sgn * sideDist) - fwdZ * backOff
    );
    camera.lookAt(
      bike.worldX + fwdX * 8.5,
      bike.worldY + 0.78,
      bike.worldZ + fwdZ * 8.5
    );
    camera.rotateZ(-bike.lean * 0.12);
    camera.fov += (64 + spdNorm * 14 + bike.boostActive * 8 - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }

  if (camIndex === 6) {
    // Dramatic Low Front / Nose Broadcast Cam looking back across headlights & rider charging toward you!
    const frontDist = isFourWheel ? 5.6 : isWideVeh ? 4.4 : 3.65;
    const frontH = isFourWheel ? 1.36 : 1.08;
    camera.position.set(
      bike.worldX + fwdX * frontDist + rightX * (bike.lean * 0.35),
      bike.worldY + frontH,
      bike.worldZ + fwdZ * frontDist + rightZ * (bike.lean * 0.35)
    );
    camera.lookAt(
      bike.worldX - fwdX * 6,
      bike.worldY + 0.82,
      bike.worldZ - fwdZ * 6
    );
    camera.fov += (56 + spdNorm * 12 + bike.boostActive * 6 - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }

  const isWide = camIndex === 2;
  const distExtra = playerSpec.bodyStyle === 'trolley' ? 3.2 : (playerSpec.bodyStyle === 'corvette' || playerSpec.bodyStyle === 'mustang') ? 2.2 : playerSpec.bodyStyle === 'carriage' ? 1.8 : playerSpec.bodyStyle === 'tractor' ? 1.4 : playerSpec.bodyStyle === 'auto' ? 0.8 : 0;
  const distBack = (isWide ? 6.6 : 4.55) + distExtra + spdNorm * 0.85 + bike.boostActive * 0.6;
  const height = (isWide ? 2.6 : 1.72) + (['carriage', 'auto', 'tractor', 'trolley'].includes(playerSpec.bodyStyle) ? 0.65 : 0);
  const sideBias = bike.lean * (isWide ? 0.8 : 0.55);

  tmpVec.set(
    bike.worldX - fwdX * distBack + rightX * sideBias,
    bike.worldY + height - bike.roadSample.ty * 1.4,
    bike.worldZ - fwdZ * distBack + rightZ * sideBias
  );
  tmpLook.set(
    bike.worldX + fwdX * 14,
    bike.worldY + 0.92,
    bike.worldZ + fwdZ * 14
  );

  if (!camInit) {
    camPos.copy(tmpVec);
    camLook.copy(tmpLook);
    camInit = true;
  } else {
    const smooth = 1 - Math.exp(-dt * 12);
    camPos.lerp(tmpVec, smooth);
    camLook.lerp(tmpLook, smooth);
  }

  camera.position.copy(camPos);
  // Subtle Forza/MotoGP high-speed & scrape micro-camera shake
  const shakeAmt = Math.max(0, spdNorm - 0.65) * 0.04 + bike.boostActive * 0.035 + bike.scrapeIntensity * 0.09;
  if (shakeAmt > 0.002) {
    camera.position.x += (Math.random() - 0.5) * shakeAmt;
    camera.position.y += (Math.random() - 0.5) * shakeAmt * 0.7;
  }
  camera.lookAt(camLook);
  // Subtle MotoGP horizon tilt in chase cam!
  camera.rotateZ(-bike.lean * (isWide ? 0.14 : 0.24));
  const targetFov = (isWide ? 60 : 62) + spdNorm * 18 + bike.boostActive * 10;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
  camera.updateProjectionMatrix();
}

// ==================== MAIN LOOP (Fixed Substep + FPS Cap + Adaptive DPR) ====================
let lastTime = performance.now();
let accumulator = 0;
let elapsed = 0;
let lastRenderTime = 0;
let fpsAccum = 0;
let fpsFrames = 0;
let currentFps = 60;
const FIXED_DT = 1 / 120;

// Boot straight into live dusk title scene!
syncPostFx();
setRivalsVisible(false);
syncEntitiesToScene();
hud.showTitle(settings);
audio.setInGarage(true);
audio.tryStartGarageMusic();
const _startGarageOnGesture = () => {
  if (state === 'title') audio.tryStartGarageMusic();
  window.removeEventListener('pointerdown', _startGarageOnGesture);
  window.removeEventListener('keydown', _startGarageOnGesture);
};
window.addEventListener('pointerdown', _startGarageOnGesture, { passive: true });
window.addEventListener('keydown', _startGarageOnGesture, { passive: true });
if (_modelLoadCount === 0) {
  markBootReady();
}

function loop(now) {
  requestAnimationFrame(loop);

  // Optional FPS limit (saves battery & thermals on phones/low-end laptops!)
  if (settings.fpsLimit > 0) {
    const minInterval = 1000 / settings.fpsLimit;
    if (now - lastRenderTime < minInterval - 1) return;
  }
  lastRenderTime = now;

  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += rawDt;

  // FPS measurement + gentle adaptive pixel-ratio scaling
  fpsAccum += rawDt;
  fpsFrames++;
  if (fpsAccum >= 0.75) {
    currentFps = fpsFrames / fpsAccum;
    fpsAccum = 0;
    fpsFrames = 0;
    const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.balanced;
    if (settings.adaptiveDpr !== false) {
      if (currentFps < 38 && currentDpr > 0.78) {
        currentDpr = Math.max(0.75, currentDpr - 0.1);
        renderer.setPixelRatio(currentDpr);
      } else if (currentFps > 57 && currentDpr < Math.min(window.devicePixelRatio || 1, q.maxDpr)) {
        currentDpr = Math.min(window.devicePixelRatio || 1, q.maxDpr, currentDpr + 0.05);
        renderer.setPixelRatio(currentDpr);
      }
    }
  }

  if (state === 'countdown') {
    countdownTimer -= rawDt;
    if (countdownTimer > 2) hud.setSignal('3');
    else if (countdownTimer > 1) hud.setSignal('2');
    else if (countdownTimer > 0) hud.setSignal('1');
    else {
      hud.setSignal('GO!');
      state = 'playing';
      setTimeout(() => { if (state === 'playing') hud.setSignal(''); }, 700);
    }
    // Allow revving on the grid!
    const inp = readInput(rawDt);
    bike.rpm += ((inp.throttle ? playerSpec.redlineRpm * 0.72 : 1650) - bike.rpm) * Math.min(1, rawDt * 12);
    audio.update({
      dt: rawDt,
      active: true,
      rpm: bike.rpm,
      throttle: inp.throttle,
      speedMs: 0,
      slip: 0,
      boostActive: 0,
      shiftCut: false,
      scrape: 0
    });
  } else if (state === 'playing') {
    if (signalTimer > 0) {
      signalTimer -= rawDt;
      if (signalTimer <= 0) hud.setSignal('');
    }
    const inp = readInput(rawDt);
    const wetGrip = settings.weather === 'rain' ? 0.91 : 1.0;
    accumulator += rawDt;
    while (accumulator >= FIXED_DT) {
      bike.step(FIXED_DT, inp, settings.transmission, wetGrip);
      if (bike.autoRecovered) {
        hud.setSignal('BACK ON TRACK');
        signalTimer = 1.0;
      }
      if (bike.gear !== lastGear) {
        if (bike.gear > lastGear) audio.playPop(0.85);
        else audio.playPop(0.55);
        lastGear = bike.gear;
      }
      accumulator -= FIXED_DT;
    }

    // Subtle funny cue + glowing sparks spraying off the guardrail when scraping!
    const isScraping = bike.scrapeIntensity >= 0.24 && Math.abs(bike.speed) > 4;
    if (isScraping) {
      const sideSign = Math.sign(bike.d) || 1;
      world.emitSparks(
        bike.worldX + bike.roadSample.rx * 0.42 * sideSign,
        bike.worldY + 0.36,
        bike.worldZ + bike.roadSample.rz * 0.42 * sideSign,
        -Math.sin(bike.worldYaw) * Math.min(18, bike.speed * 0.25),
        0.8,
        -Math.cos(bike.worldYaw) * Math.min(18, bike.speed * 0.25),
        3
      );
      if (!wasScraping) audio.playFaaah();
    }
    wasScraping = isScraping;

    if (settings.mode === 'race') {
      for (const r of rivals) r.update(rawDt, bike.s, true, raceTime);
    }
    if (settings.mode === 'traffic') {
      traffic.update(rawDt, bike, {
        onHit: () => {
          audio.playImpact();
          audio.playFaaah();
          hud.setSignal('IMPACT!');
          signalTimer = 0.65;
        },
        onNearMiss: (combo, pts, oncoming, pan = 0) => {
          audio.playWhoosh(0.95, oncoming, pan);
          hud.setSignal(`${oncoming ? 'ONCOMING' : 'NEAR MISS'} ×${combo}  +${pts}`);
          signalTimer = 1.05;
        }
      });
    }
    if (settings.mode === 'race' || settings.mode === 'time' || settings.mode === 'traffic') {
      raceTime += rawDt;
    }
    if (settings.mode === 'time') {
      ghostRecordAccum += rawDt;
      if (ghostRecordAccum >= 0.2 && ghostSamples.length < 1800) {
        ghostRecordAccum = 0;
        ghostSamples.push([Number(bike.s.toFixed(1)), Number(bike.d.toFixed(2)), Number(bike.lean.toFixed(2))]);
      }
      updateGhost();
    }

    topSpeedKmh = Math.max(topSpeedKmh, bike.getSpeedKmh());

    // Subtle wet tire road-spray mist behind the bike when riding fast in Rain!
    if (settings.weather === 'rain' && Math.abs(bike.speed) > 14) {
      smokeAccum += rawDt;
      if (smokeAccum >= 0.065) {
        smokeAccum = 0;
        const bx = bike.worldX + Math.sin(bike.worldYaw) * 0.9;
        const bz = bike.worldZ + Math.cos(bike.worldYaw) * 0.9;
        world.emitSmoke(bx, bike.worldY + 0.12, bz, (Math.random() - 0.5) * 1.1, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 1.1, 0.42);
      }
    }

    // Skid marks & subtle tire smoke on drifts / hard lean
    if (bike.slip > 0.25 && Math.abs(bike.speed) > 10) {
      skidAccum += rawDt;
      if (skidAccum >= 0.032) {
        skidAccum = 0;
        world.addSkid(bike.worldX, bike.worldY, bike.worldZ, bike.worldYaw, bike.roadSample.bank);
      }
      smokeAccum += rawDt;
      if (smokeAccum >= 0.055) {
        smokeAccum = 0;
        const bx = bike.worldX + Math.sin(bike.worldYaw) * 0.72;
        const bz = bike.worldZ + Math.cos(bike.worldYaw) * 0.72;
        world.emitSmoke(bx, bike.worldY + 0.14, bz, (Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 0.7, (Math.random() - 0.5) * 1.4, 0.55);
      }
    }

    audio.update({
      dt: rawDt,
      active: true,
      rpm: bike.rpm,
      throttle: bike.throttleInput,
      speedMs: Math.abs(bike.speed),
      slip: bike.slip,
      boostActive: bike.boostActive,
      shiftCut: bike.shiftTimer > 0,
      scrape: bike.scrapeIntensity,
      pan: bike.scrapeIntensity > 0.1 ? Math.sign(bike.d) * 0.78 : 0
    });

    if (bike.finished) {
      state = 'finished';
      let isNewBest = false;
      if ((settings.mode === 'race' || settings.mode === 'time') && (!bestRecord || raceTime < bestRecord.time)) {
        isNewBest = true;
        bestRecord = { time: raceTime, ghost: ghostSamples };
        saveBestRecord(settings.bikeId, raceTime, ghostSamples);
      }
      const standings = settings.mode === 'race' ? buildRaceStandings() : [];
      const rank = settings.mode === 'race' ? Math.max(1, standings.findIndex((e) => e.isYou) + 1) : getRank();
      audio.playFinish();
      audio.update({ dt: rawDt, active: false, rpm: 1450, throttle: 0, speedMs: 0, slip: 0, boostActive: 0, shiftCut: false, scrape: 0 });
      hud.showHUD(false);
      hud.setSignal('');
      hud.showFinish({
        mode: settings.mode,
        time: raceTime,
        rank,
        isNewBest,
        topSpeedKmh,
        units: settings.units,
        standings
      });
    }
  }

  syncEntitiesToScene();
  updateCamera(rawDt, elapsed);
  const tWorld0 = performance.now();
  world.update(rawDt, elapsed, camera, playerRig.root.position, bike.s, Math.abs(bike.speed));
  const worldUpdateMs = performance.now() - tWorld0;

  if (state === 'playing' || state === 'countdown') {
    hud.update({
      bike,
      rivals,
      trafficCars: traffic.cars,
      trafficScore: traffic.score,
      trafficCombo: traffic.combo,
      settings,
      mode: settings.mode,
      raceTime,
      bestTime: bestRecord?.time || null,
      rank: getRank(),
      fps: currentFps
    });
  }

  const tRender0 = performance.now();
  let postFxMs = 0;
  if (postFx && shouldUsePostFx()) {
    const kmh = state === 'playing' ? bike.getSpeedKmh() : 0;
    const blurAmt = Math.max(0, Math.min(0.028, ((kmh - 150) / 220) * 0.018 + bike.boostActive * 0.012));
    postFx.setMotionBlur(blurAmt, elapsed);
    postFx.render();
    postFxMs = postFx.timings.frameMs;
  } else {
    renderer.render(world.scene, camera);
  }
  const cpuRenderMs = performance.now() - tRender0;
  window.__perfStats = {
    fps: Number(currentFps.toFixed(1)),
    quality: settings.quality,
    dpr: Number(currentDpr.toFixed(2)),
    worldUpdateMs: Number(worldUpdateMs.toFixed(2)),
    cpuRenderMs: Number(cpuRenderMs.toFixed(2)),
    postFxMs: Number(postFxMs.toFixed(2)),
    totalFrameMs: Number((worldUpdateMs + cpuRenderMs).toFixed(2)),
    tier: world.perfTier,
    postFxActive: Boolean(postFx && shouldUsePostFx())
  };
  // Keep music ticking gently even while paused or orbiting the garage after audio unlock!
  if (state === 'title' || state === 'paused' || state === 'finished') {
    audio.update({ dt: rawDt, active: false, rpm: 1450, throttle: 0, speedMs: 0, slip: 0, boostActive: 0, shiftCut: false, scrape: 0 });
  }
}

requestAnimationFrame(loop);
