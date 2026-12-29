import * as THREE from 'three';
import { createContactShadowTexture, createGlowTexture, createPanelPBRTextures } from '../world/textures.js';

const _glbCache = new Map();
let _loadersPromise = null;
function loadGlbModel(url) {
  if (_glbCache.has(url)) return _glbCache.get(url);
  if (!_loadersPromise) {
    _loadersPromise = Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/loaders/DRACOLoader.js')
    ]).then(([{ GLTFLoader }, { DRACOLoader }]) => {
      const draco = new DRACOLoader();
      draco.setDecoderPath('./draco/');
      draco.preload();
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      return loader;
    });
  }
  const p = _loadersPromise.then(
    (loader) => new Promise((resolve, reject) => loader.load(url, (g) => resolve(g.scene), undefined, reject))
  );
  _glbCache.set(url, p);
  return p;
}
function loadViperV4Glb() {
  return loadGlbModel('./models/viper-v4.glb');
}

let _shadowTex = null;
let _tailGlowTex = null;
let _suitTexCache = new Map();
let _helmetTexCache = new Map();
let _decalTexCache = new Map();

function getDecalTexture(key, w, h, drawFn) {
  if (_decalTexCache.has(key)) return _decalTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _decalTexCache.set(key, tex);
  return tex;
}

/** Crisp reusable "007" license plate CanvasTexture (white private / yellow commercial auto!) */
function getPlate007Mat(style = 'white') {
  const key = `plate_007_${style}`;
  const tex = getDecalTexture(key, 192, 96, (ctx, w, h) => {
    const bg = style === 'yellow' ? '#f4c41c' : style === 'vintage' ? '#f2ebd8' : '#f4f6f8';
    const border = style === 'vintage' ? '#8c6626' : '#181c22';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    // Subtle corner bolt dots
    ctx.fillStyle = '#555';
    ctx.beginPath(); ctx.arc(20, 18, 3.5, 0, Math.PI * 2); ctx.arc(w - 20, 18, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14161a';
    ctx.font = '900 56px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('007', w / 2, h / 2 + 4);
  });
  return new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
}

function ensureTex() {
  if (!_shadowTex) _shadowTex = createContactShadowTexture();
  if (!_tailGlowTex) _tailGlowTex = createGlowTexture('rgba(255,68,48,1)', 'rgba(255,22,12,0.42)');
}

/** Procedural factory MotoGP full-face helmet livery texture (sweeping graphics, zero blocks!) */
function getHelmetTexture(baseHex, accentHex, visorHex) {
  const key = `${baseHex}_${accentHex}_${visorHex}`;
  if (_helmetTexCache.has(key)) return _helmetTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const bCol = '#' + baseHex.toString(16).padStart(6, '0');
  const aCol = '#' + accentHex.toString(16).padStart(6, '0');

  // Gloss base coat
  ctx.fillStyle = bCol;
  ctx.fillRect(0, 0, 256, 128);

  // Sweeping factory MotoGP aero chevron stripes wrapping cleanly around helmet!
  ctx.fillStyle = aCol;
  ctx.beginPath();
  ctx.moveTo(0, 12); ctx.lineTo(256, 12); ctx.lineTo(256, 28); ctx.lineTo(0, 28); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(30, 88); ctx.lineTo(128, 36); ctx.lineTo(226, 88); ctx.lineTo(212, 102); ctx.lineTo(128, 56); ctx.lineTo(44, 102);
  ctx.closePath();
  ctx.fill();

  // Subtle dark carbon lower chin trim + front chin intake vents
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 98, 256, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(118, 86, 20, 4);
  ctx.fillRect(122, 92, 12, 3);

  // Metallic twin top crown pin-stripes
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(114, 0, 4, 48);
  ctx.fillRect(138, 0, 4, 48);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _helmetTexCache.set(key, tex);
  return tex;
}

/** True smooth sculpted MotoGP full-face aero helmet geometry (ZERO floating boxes!) */
function makeMotoGPHelmetGeometry() {
  const geo = new THREE.SphereGeometry(0.132, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Narrow sporty width, slightly taller crown
    x *= 0.90;
    y *= 0.95;

    // Elongate rear seamlessly into an aerodynamic teardrop MotoGP tail/ducktail spoiler!
    if (z > 0) {
      const backFactor = z / 0.132;
      z *= 1.0 + 0.36 * Math.pow(backFactor, 1.3);
      // Taper sides subtly toward the aero rear tail
      x *= 1.0 - 0.24 * Math.pow(backFactor, 1.6);
      // Sculpt crisp integrated upper ducktail lip smoothly out of the shell itself!
      if (y > 0.015) {
        y += 0.032 * Math.pow(backFactor, 2.2) * Math.min(1, (y - 0.015) / 0.08);
      }
      // Tuck rear nape cleanly in toward neck
      if (y < -0.02) {
        z *= 1.0 - 0.22 * Math.min(1, (-y - 0.02) / 0.09);
      }
    } else {
      // Sculpt sleek pointed MotoGP chin guard curving cleanly around mouth/jaw!
      const fwd = -z / 0.132;
      if (y < 0.01) {
        z *= 1.0 + 0.18 * Math.pow(fwd, 1.4);
        x *= 1.0 - 0.14 * Math.pow(fwd, 1.5);
      }
      // Subtle brow ridge curve above visor
      if (y > 0.025 && y < 0.09) {
        z -= 0.008 * fwd;
      }
    }

    // Flatten bottom skirt slightly so helmet nests naturally onto neck roll
    if (y < -0.092) y = -0.092 + (y + 0.092) * 0.35;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function getSuitTexture(primaryHex, accentHex) {
  const key = `${primaryHex}_${accentHex}`;
  if (_suitTexCache.has(key)) return _suitTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const pCol = '#' + primaryHex.toString(16).padStart(6, '0');
  const aCol = '#' + accentHex.toString(16).padStart(6, '0');
  ctx.fillStyle = pCol;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle leather grain + stitched vertical center zip + armored side chevron bands
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 128, 1);
  ctx.fillStyle = aCol;
  ctx.fillRect(10, 0, 16, 128);
  ctx.fillRect(102, 0, 16, 128);
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  ctx.fillRect(61, 0, 6, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.lineTo(27, 128);
  ctx.moveTo(101, 0); ctx.lineTo(101, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _suitTexCache.set(key, tex);
  return tex;
}

/**
 * Smooth multi-station lofted BufferGeometry builder — creates authentic sculpted
 * fiberglass/carbon MotoGP race bodywork with zero boxy blocks!
 * Each station: [z, centerY, halfWidth, halfHeight, topPinch=1, bottomPinch=1]
 */
function makeLoftedShell(stations, radialSegs = 14) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < stations.length; i++) {
    const [z, cy, hw, hh, topP = 1, botP = 1] = stations[i];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const sx = Math.sin(a);
      const sy = Math.cos(a);
      const pinch = sy > 0 ? topP : botP;
      const x = sx * hw * (1 - (1 - pinch) * Math.abs(sy));
      const y = cy + sy * hh;
      pos.push(x, y, z);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1);
      idx.push(a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Muscular tapered limb using LatheGeometry (much more realistic than plain cylinders!) */
function makeMuscularLimb(rTop, rMid, rBot, segs = 10) {
  const pts = [
    new THREE.Vector2(0.001, -0.5),
    new THREE.Vector2(rBot, -0.46),
    new THREE.Vector2(rBot * 1.06, -0.22),
    new THREE.Vector2(rMid, 0.05),
    new THREE.Vector2(rMid * 1.05, 0.24),
    new THREE.Vector2(rTop, 0.45),
    new THREE.Vector2(0.001, 0.5)
  ];
  return new THREE.LatheGeometry(pts, segs);
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

function alignLimb(mesh, p1, p2) {
  _dir.subVectors(p2, p1);
  const len = _dir.length();
  _mid.addVectors(p1, p2).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  mesh.scale.set(1, len, 1);
  if (len > 1e-4) {
    _dir.multiplyScalar(1 / len);
    mesh.quaternion.setFromUnitVectors(_up, _dir);
  }
}

export function createBikeRig(spec, options = {}) {
  ensureTex();
  if (spec.bodyStyle === 'cruiser') {
    return createCruiserRig(spec, options);
  }
  if (spec.bodyStyle === 'commuter') {
    return createCommuterRig(spec, options);
  }
  if (spec.bodyStyle === 'buggy') {
    return createBuggyRig(spec, options);
  }
  if (spec.bodyStyle === 'auto') {
    return createAutoRig(spec, options);
  }
  if (spec.bodyStyle === 'carriage') {
    return createCarriageRig(spec, options);
  }
  if (spec.bodyStyle === 'sidecar') {
    return createSidecarRig(spec, options);
  }
  if (spec.bodyStyle === 'tractor') {
    return createTractorRig(spec, options);
  }
  if (spec.bodyStyle === 'trolley') {
    return createTrolleyRig(spec, options);
  }
  if (spec.bodyStyle === 'cycle') {
    return createCycleRig(spec, options);
  }
  if (spec.bodyStyle === 'scooter') {
    return createScooterRig(spec, options);
  }
  if (spec.bodyStyle === 'corvette' && !options.ghost) {
    return createCorvetteRig(spec, options);
  }
  if (spec.bodyStyle === 'dieselpunk' && !options.ghost) {
    return createDieselpunkRig(spec, options);
  }
  if (spec.bodyStyle === 'mustang' && !options.ghost) {
    return createMustangRig(spec, options);
  }
  if (spec.bodyStyle === 'velocity' && !options.ghost) {
    return createVelocityRig(spec, options);
  }
  if (spec.id === 0 && !options.ghost) {
    return createDucatiV4Rig(spec, options);
  }
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);
  const aero = spec.aero || 'ducati';

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.72);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.72);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);
  const procBody = body;

  const mat = (color, r = 0.2, m = 0.42, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color, spec.roughness ?? 0.14, spec.metalness ?? 0.56, { envMapIntensity: 1.35 });
  const accentMat = mat(spec.accent, 0.18, 0.36, { envMapIntensity: 1.2 });
  const carbonMat = mat(0x161920, 0.32, 0.62, { envMapIntensity: 1.15 });
  const frameMat = mat(spec.frameColor ?? 0x262d36, 0.30, 0.85, { envMapIntensity: 1.25 });
  const forkMat = mat(spec.forkColor ?? 0xe6ad4c, 0.18, 0.92, { envMapIntensity: 1.35 });
  const tireMat = mat(0x131519, 0.90, 0.04);
  const rimMat = mat(spec.wheelRim ?? spec.color, 0.18, 0.72, { envMapIntensity: 1.2 });
  const metalMat = mat(0xc8d0da, 0.22, 0.92, { envMapIntensity: 1.35 });
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({
        color: 0x10192b,
        roughness: 0.08,
        metalness: 0.72,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide
      });

  // Ground contact shadow
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 2.8),
      new THREE.MeshBasicMaterial({
        map: _shadowTex,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // ==================== WHEELS (6-Spoke Racing Alloy + Discs) ====================
  const wheelR = 0.315;
  const makeWheel = (width, radius) => {
    const g = new THREE.Group();
    const tireTube = width * 0.35;
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube * 0.82, tireTube, isLite ? 8 : 12, isLite ? 16 : 24),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    g.add(tire);

    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.019, 6, isLite ? 14 : 22), carbonMat);
    hoop.rotation.y = Math.PI / 2;
    g.add(hoop);

    for (const sx of [-width * 0.21, width * 0.21]) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.69, 0.009, 4, isLite ? 14 : 22), rimMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = sx;
      g.add(stripe);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, width * 0.56, 10), frameMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    const spokeCount = isLite ? 5 : 6;
    const spokeGeo = new THREE.BoxGeometry(0.021, radius * 1.32, 0.019);
    for (let i = 0; i < spokeCount; i++) {
      const sp = new THREE.Mesh(spokeGeo, carbonMat);
      sp.rotation.x = (i / spokeCount) * Math.PI;
      g.add(sp);
    }

    const discGeo = new THREE.TorusGeometry(radius * 0.49, 0.024, 4, 16);
    for (const sx of [-width * 0.28, width * 0.28]) {
      const disc = new THREE.Mesh(discGeo, metalMat);
      disc.rotation.y = Math.PI / 2;
      disc.position.x = sx;
      g.add(disc);
    }
    return g;
  };

  const rearWheel = makeWheel(0.22, wheelR);
  rearWheel.position.set(0, wheelR, 0.72);
  body.add(rearWheel);

  if (!isLite) {
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 12), metalMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.set(-0.135, wheelR, 0.72);
    body.add(sprocket);
  }

  // Front steering assembly
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.72, -0.56);
  body.add(steerPivot);

  const frontWheel = makeWheel(0.15, wheelR);
  frontWheel.position.set(0, wheelR - 0.72, -0.16);
  steerPivot.add(frontWheel);

  for (const sx of [-0.12, 0.12]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.026, 0.44, 8), forkMat);
    upper.position.set(sx, -0.14, -0.05);
    upper.rotation.x = 0.34;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.02, 0.30, 8), metalMat);
    lower.position.set(sx, -0.34, -0.125);
    lower.rotation.x = 0.34;
    // Radial Brembo-style brake caliper accent
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.075, 0.052), accentMat);
    cal.position.set(sx * 0.92, -0.37, -0.08);
    steerPivot.add(upper, lower, cal);
  }

  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.032, 0.12), frameMat);
  clamp.position.set(0, 0.06, 0.0);
  steerPivot.add(clamp);

  const gripL = new THREE.Vector3(-0.26, 0.09, 0.07);
  const gripR = new THREE.Vector3(0.26, 0.09, 0.07);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 6);
  const barL = new THREE.Mesh(barGeo, frameMat);
  alignLimb(barL, new THREE.Vector3(-0.10, 0.07, 0.01), gripL);
  const barR = new THREE.Mesh(barGeo, frameMat);
  alignLimb(barR, new THREE.Vector3(0.10, 0.07, 0.01), gripR);
  steerPivot.add(barL, barR);

  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 6), tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = sx * -0.3;
    grip.position.set(sx * 0.24, 0.09, 0.06);
    // MotoGP bar-end brake/clutch lever guard!
    const lGuard = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.09), accentMat);
    lGuard.position.set(sx * 0.295, 0.09, 0.015);
    steerPivot.add(grip, lGuard);
  }

  // Crisp thin curved carbon/painted front mudguard (clean 2.5 cm clearance above 0.315 m tire!)
  const fenderMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.roughness ?? 0.14,
        metalness: spec.metalness ?? 0.56,
        envMapIntensity: 1.35,
        side: THREE.DoubleSide
      });
  const fender = new THREE.Mesh(
    makeCurvedFender(wheelR + 0.025, 0.016, 0.155, -Math.PI * 0.26, Math.PI * 0.56, 14),
    fenderMat
  );
  fender.position.set(0, wheelR - 0.72, -0.16);
  steerPivot.add(fender);

  // Fork-mounted mini spoilers on Factory GP25 & Aprilia RS-GP!
  if (!isLite && (aero === 'factory' || aero === 'aprilia')) {
    for (const sx of [-1, 1]) {
      const fWing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.09), carbonMat);
      fWing.position.set(sx * 0.17, -0.30, -0.09);
      fWing.rotation.z = sx * -0.25;
      steerPivot.add(fWing);
    }
  }

  // Rear tire hugger + swingarm
  const hugger = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.028, 0.062, 6, 10, Math.PI * 0.42), carbonMat);
  hugger.rotation.y = Math.PI / 2;
  hugger.rotation.z = Math.PI * 0.42;
  hugger.scale.set(1.0, 1.0, 1.45);
  hugger.position.set(0, wheelR, 0.72);
  procBody.add(hugger);

  // Glowing TFT dash
  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0x101c2c });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.082, 0.018), dashMat);
  dash.position.set(0, 0.90, -0.58);
  dash.rotation.x = -0.4;
  body.add(dash);
  if (!isGhost) {
    const revBar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.013, 0.022), new THREE.MeshBasicMaterial({ color: 0xf4a34c }));
    revBar.position.set(0, 0.926, -0.577);
    revBar.rotation.x = -0.4;
    const spdGlow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.022), new THREE.MeshBasicMaterial({ color: 0xe6f2ff }));
    spdGlow.position.set(0, 0.892, -0.577);
    spdGlow.rotation.x = -0.4;
    body.add(revBar, spdGlow);
  }

  // Twin-spar frame + swingarm + footpegs
  for (const sx of [-0.17, 0.17]) {
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.026, 0.68, 6), frameMat);
    alignLimb(spar, new THREE.Vector3(sx, 0.72, -0.42), new THREE.Vector3(sx, 0.47, 0.20));
    body.add(spar);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.078, 0.64), frameMat);
    arm.position.set(sx * 0.82, 0.36, 0.46);
    arm.rotation.x = 0.08;
    body.add(arm);

    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), metalMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 1.25, 0.42, 0.22);
    body.add(peg);
  }

  // ==================== 6 DISTINCT SCULPTED LOFTED MOTOGP FAIRINGS ====================
  let fairingStations;
  let tankStations;
  let tailStations;

  if (aero === 'ducati') {
    // Verona R4 (Desmosedici): Blunt wide muscular front, high bulbous tank, sharp tall tail
    fairingStations = [
      [-0.96, 0.70, 0.09, 0.07, 0.85, 0.85],
      [-0.78, 0.66, 0.23, 0.19, 0.78, 0.92],
      [-0.50, 0.56, 0.26, 0.28, 0.72, 0.95],
      [-0.18, 0.51, 0.24, 0.25, 0.78, 0.92],
      [0.14, 0.44, 0.18, 0.17, 0.85, 0.85],
      [0.34, 0.39, 0.06, 0.08, 1, 1]
    ];
    tankStations = [
      [-0.42, 0.86, 0.13, 0.09, 0.75, 1],
      [-0.14, 0.89, 0.20, 0.14, 0.68, 1],
      [0.12, 0.83, 0.15, 0.10, 0.8, 1],
      [0.24, 0.77, 0.08, 0.05, 1, 1]
    ];
    tailStations = [
      [0.34, 0.79, 0.12, 0.05, 0.9, 1],
      [0.58, 0.86, 0.15, 0.09, 0.75, 0.85],
      [0.86, 0.95, 0.10, 0.065, 0.7, 0.85],
      [0.98, 0.98, 0.03, 0.025, 1, 1]
    ];
  } else if (aero === 'aprilia') {
    // Furia V4R (RS-GP): Low sleek swept nose, sculpted ground-effect waist, dramatic sci-fi tail
    fairingStations = [
      [-0.99, 0.67, 0.06, 0.05, 0.9, 0.9],
      [-0.78, 0.63, 0.21, 0.16, 0.65, 0.96],
      [-0.48, 0.54, 0.25, 0.25, 0.62, 0.98],
      [-0.14, 0.49, 0.22, 0.23, 0.70, 0.95],
      [0.18, 0.43, 0.16, 0.15, 0.82, 0.88],
      [0.38, 0.38, 0.05, 0.07, 1, 1]
    ];
    tankStations = [
      [-0.40, 0.83, 0.12, 0.08, 0.75, 1],
      [-0.10, 0.85, 0.18, 0.12, 0.65, 1],
      [0.16, 0.80, 0.14, 0.08, 0.8, 1],
      [0.26, 0.76, 0.07, 0.04, 1, 1]
    ];
    tailStations = [
      [0.32, 0.78, 0.14, 0.05, 0.9, 1],
      [0.56, 0.85, 0.16, 0.08, 0.75, 0.88],
      [0.92, 0.92, 0.11, 0.055, 0.7, 0.9],
      [1.04, 0.95, 0.04, 0.025, 1, 1]
    ];
  } else if (aero === 'triple') {
    // Saetta 880 (Street-GP): Compact rounded classic nose, super slender agile waist!
    fairingStations = [
      [-0.90, 0.70, 0.07, 0.07, 0.92, 0.92],
      [-0.70, 0.67, 0.19, 0.18, 0.82, 0.9],
      [-0.44, 0.56, 0.21, 0.24, 0.78, 0.9],
      [-0.14, 0.50, 0.19, 0.21, 0.82, 0.88],
      [0.12, 0.43, 0.14, 0.14, 0.88, 0.85],
      [0.28, 0.39, 0.05, 0.06, 1, 1]
    ];
    tankStations = [
      [-0.36, 0.84, 0.11, 0.08, 0.8, 1],
      [-0.12, 0.86, 0.17, 0.115, 0.72, 1],
      [0.14, 0.80, 0.12, 0.075, 0.82, 1],
      [0.24, 0.77, 0.06, 0.04, 1, 1]
    ];
    tailStations = [
      [0.32, 0.79, 0.11, 0.045, 0.9, 1],
      [0.54, 0.87, 0.12, 0.07, 0.8, 0.85],
      [0.78, 0.96, 0.08, 0.05, 0.75, 0.85],
      [0.88, 0.98, 0.025, 0.02, 1, 1]
    ];
  } else if (aero === 'kawasaki') {
    // Lampo ZX10 (H2R/ZX10R): Angular razor-flat shovel nose & steep stepped superbike tail!
    fairingStations = [
      [-1.00, 0.66, 0.12, 0.045, 0.65, 0.98],
      [-0.78, 0.65, 0.24, 0.17, 0.55, 0.95],
      [-0.48, 0.57, 0.25, 0.26, 0.6, 0.96],
      [-0.16, 0.50, 0.22, 0.24, 0.68, 0.92],
      [0.16, 0.43, 0.17, 0.16, 0.8, 0.88],
      [0.34, 0.39, 0.06, 0.07, 1, 1]
    ];
    tankStations = [
      [-0.42, 0.85, 0.13, 0.08, 0.7, 1],
      [-0.14, 0.88, 0.19, 0.13, 0.6, 1],
      [0.12, 0.82, 0.14, 0.09, 0.75, 1],
      [0.24, 0.78, 0.07, 0.04, 1, 1]
    ];
    tailStations = [
      [0.30, 0.79, 0.13, 0.05, 0.85, 1],
      [0.52, 0.90, 0.14, 0.085, 0.65, 0.85],
      [0.86, 1.01, 0.09, 0.055, 0.65, 0.85],
      [0.98, 1.03, 0.03, 0.025, 1, 1]
    ];
  } else if (aero === 'yamaha') {
    // Azzurra M1 (YZR-M1): Smooth organic rounded nose, clean narrow laminar flank!
    fairingStations = [
      [-0.94, 0.70, 0.08, 0.08, 0.95, 0.95],
      [-0.74, 0.65, 0.20, 0.18, 0.88, 0.94],
      [-0.46, 0.56, 0.22, 0.25, 0.82, 0.94],
      [-0.16, 0.50, 0.20, 0.22, 0.84, 0.9],
      [0.14, 0.44, 0.15, 0.15, 0.88, 0.88],
      [0.32, 0.39, 0.06, 0.06, 1, 1]
    ];
    tankStations = [
      [-0.38, 0.84, 0.12, 0.085, 0.82, 1],
      [-0.12, 0.86, 0.18, 0.12, 0.78, 1],
      [0.14, 0.81, 0.13, 0.08, 0.84, 1],
      [0.24, 0.77, 0.07, 0.04, 1, 1]
    ];
    tailStations = [
      [0.34, 0.79, 0.11, 0.045, 0.9, 1],
      [0.58, 0.86, 0.13, 0.075, 0.8, 0.85],
      [0.86, 0.93, 0.09, 0.05, 0.78, 0.88],
      [0.96, 0.95, 0.03, 0.02, 1, 1]
    ];
  } else {
    // Bianca GP25 (Factory V4 Proto): Wide sculpted muscular shoulders + aggressive high tail
    fairingStations = [
      [-0.98, 0.69, 0.08, 0.06, 0.86, 0.92],
      [-0.78, 0.65, 0.24, 0.18, 0.7, 0.95],
      [-0.48, 0.56, 0.27, 0.27, 0.68, 0.96],
      [-0.15, 0.51, 0.23, 0.24, 0.74, 0.94],
      [0.16, 0.44, 0.17, 0.16, 0.84, 0.86],
      [0.36, 0.39, 0.06, 0.08, 1, 1]
    ];
    tankStations = [
      [-0.42, 0.87, 0.13, 0.09, 0.72, 1],
      [-0.12, 0.90, 0.205, 0.145, 0.66, 1],
      [0.14, 0.82, 0.15, 0.09, 0.8, 1],
      [0.24, 0.77, 0.08, 0.05, 1, 1]
    ];
    tailStations = [
      [0.32, 0.79, 0.13, 0.05, 0.9, 1],
      [0.58, 0.87, 0.155, 0.09, 0.72, 0.85],
      [0.90, 0.96, 0.11, 0.065, 0.68, 0.85],
      [1.02, 0.99, 0.035, 0.025, 1, 1]
    ];
  }

  body.add(new THREE.Mesh(makeLoftedShell(fairingStations, isLite ? 10 : 16), paintMat));
  body.add(new THREE.Mesh(makeLoftedShell(tankStations, isLite ? 8 : 14), paintMat));
  body.add(new THREE.Mesh(makeLoftedShell(tailStations, isLite ? 8 : 12), paintMat));

  // Accent belly pan + racing number stripe hugging the fairing curve
  const belly = new THREE.Mesh(
    makeLoftedShell([
      [-0.62, 0.36, 0.13, 0.07, 1, 0.8],
      [-0.24, 0.32, 0.20, 0.085, 1, 0.85],
      [0.14, 0.32, 0.15, 0.065, 1, 0.85]
    ], 10),
    accentMat
  );
  body.add(belly);

  // Tank center spine accent
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.03, 0.44), accentMat);
  spine.position.set(0, 0.995, -0.10);
  spine.rotation.x = -0.12;
  body.add(spine);

  // Ram-air intake mouth (shape matches bike!)
  if (!isGhost) {
    const intake = aero === 'yamaha'
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.08, 10), carbonMat)
      : new THREE.Mesh(new THREE.BoxGeometry(aero === 'kawasaki' ? 0.20 : 0.14, 0.055, 0.08), carbonMat);
    if (aero === 'yamaha') intake.rotation.x = Math.PI / 2;
    intake.position.set(0, aero === 'kawasaki' ? 0.66 : 0.70, aero === 'kawasaki' ? -0.99 : -0.94);
    body.add(intake);
  }

  // Side accent livery decals + crisp procedural MotoGP racing number plates on BOTH flanks!
  const numTex = isGhost
    ? null
    : getDecalTexture(`race_${spec.number}_${spec.color}_${spec.accent}`, 128, 80, (ctx, w, h) => {
        const bg = '#' + (spec.color).toString(16).padStart(6, '0');
        ctx.clearRect(0, 0, w, h);
        // Clean bold outlined MotoGP racing number (zero clash with fairing stripe!)
        ctx.font = 'italic 900 54px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = bg;
        ctx.strokeText(String(spec.number || '1'), w * 0.5, h * 0.52);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(spec.number || '1'), w * 0.5, h * 0.52);
      });
  const numMat = numTex ? new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }) : accentMat;
  for (const sx of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.BoxGeometry(0.015, aero === 'ducati' ? 0.11 : 0.075, 0.46), accentMat);
    decal.position.set(sx * (aero === 'triple' ? 0.21 : 0.245), 0.56, -0.34);
    decal.rotation.x = -0.22;
    body.add(decal);

    if (!isGhost) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), numMat);
      plate.position.set(sx * (aero === 'triple' ? 0.225 : 0.268), 0.67, -0.45);
      plate.rotation.y = sx * Math.PI / 2;
      body.add(plate);
    }
  }

  // ==================== DISTINCT MOTOGP AERO WINGLET PACKAGES ====================
  if (aero === 'ducati') {
    // Iconic multi-element stacked box wings with endplates!
    for (const sx of [-1, 1]) {
      const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.14), accentMat);
      wTop.position.set(sx * 0.26, 0.74, -0.74);
      wTop.rotation.y = sx * -0.18;
      const wBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.12), carbonMat);
      wBot.position.set(sx * 0.25, 0.65, -0.70);
      wBot.rotation.y = sx * -0.18;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.11, 0.14), paintMat);
      plate.position.set(sx * 0.34, 0.695, -0.72);
      body.add(wTop, wBot, plate);
    }
  } else if (aero === 'aprilia') {
    // Wide swept-back full-nose bat-wing spoiler!
    const batWing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.016, 0.15), carbonMat);
    batWing.position.set(0, 0.67, -0.82);
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.13), accentMat);
    tipL.position.set(-0.34, 0.70, -0.82);
    const tipR = tipL.clone();
    tipR.position.x = 0.34;
    body.add(batWing, tipL, tipR);
  } else if (aero === 'kawasaki') {
    // Sharp angular front chin splitter + swept-up outer winglets
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.14), carbonMat);
    splitter.position.set(0, 0.61, -0.88);
    body.add(splitter);
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.015, 0.13), paintMat);
      w.position.set(sx * 0.28, 0.74, -0.70);
      w.rotation.z = sx * 0.26;
      w.rotation.y = sx * -0.28;
      body.add(w);
    }
  } else if (aero === 'yamaha') {
    // Minimalist curved mustache integrated side wings
    for (const sx of [-1, 1]) {
      const must = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.013, 0.10), accentMat);
      must.position.set(sx * 0.22, 0.71, -0.76);
      must.rotation.z = sx * -0.28;
      must.rotation.y = sx * -0.32;
      body.add(must);
    }
  } else if (aero === 'factory') {
    // Dual stepped swept wings
    for (const sx of [-1, 1]) {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.015, 0.13), accentMat);
      w1.position.set(sx * 0.27, 0.74, -0.72);
      w1.rotation.z = sx * -0.14;
      w1.rotation.y = sx * -0.24;
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.11), carbonMat);
      w2.position.set(sx * 0.24, 0.66, -0.66);
      w2.rotation.z = sx * -0.12;
      w2.rotation.y = sx * -0.22;
      body.add(w1, w2);
    }
  }

  // ==================== DISTINCT TAIL AERO FINS ====================
  if (spec.tailAero === 'stego') {
    // Rear "stegosaurus" aero fins (Ducati & Factory GP25 signature!)
    for (const sx of [-0.075, 0, 0.075]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.16), carbonMat);
      fin.position.set(sx, 0.99, 0.72);
      fin.rotation.x = -0.35;
      body.add(fin);
    }
  } else if (spec.tailAero === 'legwings') {
    // Aprilia RS-GP seat-base leg wings!
    for (const sx of [-1, 1]) {
      const lw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.016, 0.26), accentMat);
      lw.position.set(sx * 0.19, 0.74, 0.42);
      lw.rotation.z = sx * -0.25;
      body.add(lw);
    }
  } else if (spec.tailAero === 'fins') {
    for (const sx of [-0.11, 0.11]) {
      const tf = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.08, 0.20), accentMat);
      tf.position.set(sx, 1.01, 0.74);
      tf.rotation.z = sx * -1.4;
      body.add(tf);
    }
  }

  // Saddle pad
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), tireMat);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(1.05, 1.0, 0.36);
  saddle.position.set(0, 0.78, 0.28);
  body.add(saddle);

  // Clear tinted racing bubble windscreen
  const screen = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI, 0, Math.PI * 0.56),
    glassMat
  );
  screen.rotation.x = -0.78;
  screen.scale.set(aero === 'yamaha' ? 0.85 : 0.92, 1.38, 0.80);
  screen.position.set(0, 0.90, -0.58);
  procBody.add(screen);

  // ==================== 6 DISTINCT MOTOGP EXHAUST STYLES ====================
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38d0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.58, 8), flameMat);

  if (spec.exhaust === 'undertail' || spec.exhaust === 'twinhigh') {
    const gap = spec.exhaust === 'twinhigh' ? 0.105 : 0.072;
    for (const sx of [-gap, gap]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.029, 0.40, 8), metalMat);
      pipe.rotation.x = Math.PI / 2 - 0.22;
      pipe.position.set(sx, spec.exhaust === 'twinhigh' ? 0.82 : 0.78, 0.78);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.05, 8), carbonMat);
      tip.rotation.x = Math.PI / 2 - 0.22;
      tip.position.set(sx, spec.exhaust === 'twinhigh' ? 0.86 : 0.82, 0.97);
      body.add(pipe, tip);
    }
    flame.rotation.x = Math.PI / 2 - 0.22;
    flame.position.set(0, 0.84, 1.24);
  } else if (spec.exhaust === 'triple') {
    // Iconic MV/Triumph triple stacked side-exit pipes!
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.46, 8), metalMat);
      pipe.rotation.x = Math.PI / 2 - 0.26;
      pipe.position.set(0.225, 0.42 + i * 0.052, 0.54 - i * 0.02);
      body.add(pipe);
    }
    flame.rotation.x = Math.PI / 2 - 0.26;
    flame.position.set(0.225, 0.52, 0.98);
  } else if (spec.exhaust === 'megaphone') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.034, 0.58, 10), metalMat);
    can.rotation.x = Math.PI / 2 - 0.32;
    can.position.set(0.235, 0.47, 0.56);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.07, 10), carbonMat);
    tip.rotation.x = Math.PI / 2 - 0.32;
    tip.position.set(0.235, 0.56, 0.83);
    body.add(can, tip);
    flame.rotation.x = Math.PI / 2 - 0.32;
    flame.position.set(0.235, 0.63, 1.09);
  } else if (spec.exhaust === 'stubby') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.040, 0.28, 10), metalMat);
    can.rotation.x = Math.PI / 2 - 0.16;
    can.position.set(0.22, 0.34, 0.38);
    body.add(can);
    flame.rotation.x = Math.PI / 2 - 0.16;
    flame.position.set(0.22, 0.37, 0.68);
  } else {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.035, 0.52, 10), metalMat);
    can.rotation.x = Math.PI / 2 - 0.30;
    can.position.set(0.23, 0.46, 0.54);
    body.add(can);
    flame.rotation.x = Math.PI / 2 - 0.30;
    flame.position.set(0.23, 0.59, 1.02);
  }
  body.add(flame);

  // Twin LED headlights + soft gradient headlight pool
  let headBeam = null;
  if (!isGhost) {
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
    for (const sx of [-0.115, 0.115]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.025, 0.03), hlMat);
      hl.position.set(sx, 0.72, -0.92);
      hl.rotation.z = sx * -0.9;
      body.add(hl);
    }
    if (!isLite) {
      const poolGeo = new THREE.PlaneGeometry(7.6, 28);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(0xffe9bc) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec2 vUv;
          void main(){
            float w = mix(0.14, 0.50, vUv.y);
            float side = smoothstep(1.0, 0.12, abs(vUv.x - 0.5) / w);
            float along = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
            gl_FragColor = vec4(uColor, side * along * 0.25);
          }
        `
      });
      headBeam = new THREE.Mesh(poolGeo, poolMat);
      headBeam.position.set(0, 0.045, -14.8);
      body.add(headBeam);
    }
  }

  // Rear LED Brake Light Bar + halo + compact "007" tail plate!
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.038, 0.035), tailMat);
  tailBar.position.set(0, aero === 'kawasaki' ? 1.00 : 0.94, aero === 'aprilia' ? 0.95 : 0.90);
  body.add(tailBar);
  if (!isGhost) {
    const sPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), getPlate007Mat('white'));
    sPlate.position.set(0, tailBar.position.y - 0.11, tailBar.position.z + 0.01);
    sPlate.rotation.x = -0.35;
    body.add(sPlate);
  }

  let tailGlow = null;
  let tailPool = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: _tailGlowTex,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    tailGlow.scale.set(0.62, 0.42, 1);
    tailGlow.position.set(0, tailBar.position.y, tailBar.position.z + 0.05);
    body.add(tailGlow);

    // Iconic red twilight brake reflection pool on the asphalt behind the rear tire!
    tailPool = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.8),
      new THREE.MeshBasicMaterial({
        map: _tailGlowTex,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5
      })
    );
    tailPool.rotation.x = -Math.PI / 2;
    tailPool.position.set(0, 0.04, 1.9);
    body.add(tailPool);
  }

  // ==================== REALISTIC LEATHER-CLAD MOTOGP RIDER ====================
  const riderPivot = new THREE.Group();
  body.add(riderPivot);

  const suitTex = isGhost ? null : getSuitTexture(spec.suitPrimary ?? 0x1b1f26, spec.suitAccent ?? spec.color);
  const suitMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({ map: suitTex, roughness: 0.56, metalness: 0.08 });
  const suitSolid = mat(spec.suitPrimary ?? 0x1b1f26, 0.58, 0.08);
  const suitAcc = mat(spec.suitAccent ?? spec.color, 0.42, 0.14);
  const gloveMat = mat(0x16181e, 0.52, 0.12);
  const helmetMat = mat(spec.helmetColor ?? spec.accent, 0.12, 0.40);
  const visorMat = mat(spec.helmetVisor ?? 0x111824, 0.03, 0.96, { envMapIntensity: 1.5 });

  const hipPt = new THREE.Vector3(0, 0.83, 0.28);
  const shoulderPt = new THREE.Vector3(0, 1.05, -0.14);
  const neckTopPt = new THREE.Vector3(0, 1.12, -0.23);
  const handLPt = new THREE.Vector3(-0.24, 0.81, -0.49);
  const handRPt = new THREE.Vector3(0.24, 0.81, -0.49);
  const pegLPt = new THREE.Vector3(-0.21, 0.43, 0.22);
  const pegRPt = new THREE.Vector3(0.21, 0.43, 0.22);

  // Muscular tapered anatomical limbs via LatheGeometry!
  const thighGeo = makeMuscularLimb(0.082, 0.070, 0.056, 10);
  const shinGeo = makeMuscularLimb(0.060, 0.056, 0.044, 10);
  const uArmGeo = makeMuscularLimb(0.056, 0.050, 0.042, 10);
  const fArmGeo = makeMuscularLimb(0.044, 0.040, 0.032, 10);
  const torsoGeo = makeMuscularLimb(0.165, 0.148, 0.128, 12);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), suitSolid);
  pelvis.scale.set(1.12, 0.72, 1.02);
  riderPivot.add(pelvis);

  const torsoMesh = new THREE.Mesh(torsoGeo, suitMat);
  torsoMesh.scale.set(1.16, 1.0, 0.80);
  riderPivot.add(torsoMesh);

  // Sculpted leather aerodynamic speed hump (carbon-accented back spine!)
  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.070, 0.20, 6, 10), suitAcc);
  hump.scale.set(0.88, 1.0, 0.82);
  riderPivot.add(hump);

  // Broad padded leather shoulders & racing neck roll
  const collar = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 8), suitAcc);
  collar.scale.set(1.28, 0.56, 0.78);
  riderPivot.add(collar);

  const shCapL = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), suitAcc);
  const shCapR = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), suitAcc);
  riderPivot.add(shCapL, shCapR);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.062, 1, 8), suitSolid);
  riderPivot.add(neck);

  // True sculpted MotoGP full-face aero helmet (ZERO floating blocks — single seamless shell + flush curved iridium visor!)
  const head = new THREE.Group();
  const helmetTex = isGhost ? null : getHelmetTexture(spec.helmetColor ?? spec.accent, spec.suitAccent ?? spec.color, spec.helmetVisor ?? 0x111824);
  const helmPaintMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({ map: helmetTex, roughness: 0.12, metalness: 0.42, envMapIntensity: 1.4 });
  const shell = new THREE.Mesh(makeMotoGPHelmetGeometry(), helmPaintMat);
  // Flush curved dark iridium visor contoured strictly to the helmet's front (-Z) eye-port!
  // In Three.js SphereGeometry: z = r*sin(phi)*sin(theta), so phi = 1.5*PI points STRAIGHT along -Z!
  const visorGeo = new THREE.SphereGeometry(0.1355, 20, 12, Math.PI * 1.14, Math.PI * 0.72, Math.PI * 0.30, Math.PI * 0.25);
  const vPos = visorGeo.attributes.position;
  for (let i = 0; i < vPos.count; i++) {
    let vx = vPos.getX(i) * 0.905;
    let vy = vPos.getY(i) * 0.955;
    let vz = vPos.getZ(i);
    if (vz < 0) {
      const fwd = -vz / 0.1355;
      vz -= 0.004 * fwd;
    }
    vPos.setXYZ(i, vx, vy, vz);
  }
  visorGeo.computeVertexNormals();
  const visor = new THREE.Mesh(visorGeo, visorMat);
  // Smooth soft rubber bottom neck gasket hugging collar
  const gasket = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 16), gloveMat);
  gasket.rotation.x = Math.PI / 2;
  gasket.position.set(0, -0.088, 0.0);
  head.add(shell, visor, gasket);
  riderPivot.add(head);

  // Arms: biceps + elbow armor + forearm + gauntlet glove
  const uArmL = new THREE.Mesh(uArmGeo, suitSolid);
  const fArmL = new THREE.Mesh(fArmGeo, suitAcc);
  const uArmR = new THREE.Mesh(uArmGeo, suitSolid);
  const fArmR = new THREE.Mesh(fArmGeo, suitAcc);
  const elbL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), suitAcc);
  const elbR = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), suitAcc);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), gloveMat);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), gloveMat);
  riderPivot.add(uArmL, fArmL, uArmR, fArmR, elbL, elbR, handL, handR);

  // Legs: muscular thigh + knee slider puck + shin pad + racing boot
  const thighL = new THREE.Mesh(thighGeo, suitSolid);
  const shinL = new THREE.Mesh(shinGeo, suitSolid);
  const thighR = new THREE.Mesh(thighGeo, suitSolid);
  const shinR = new THREE.Mesh(shinGeo, suitSolid);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), suitAcc);
  const kneeR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), suitAcc);
  const bootL = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.10, 4, 8), gloveMat);
  bootL.rotation.x = Math.PI / 2;
  const bootR = bootL.clone();
  riderPivot.add(thighL, shinL, thighR, shinR, kneeL, kneeR, bootL, bootR);

  const _shL = new THREE.Vector3();
  const _shR = new THREE.Vector3();
  const _elbL = new THREE.Vector3();
  const _elbR = new THREE.Vector3();
  const _hipL = new THREE.Vector3();
  const _hipR = new THREE.Vector3();
  const _knL = new THREE.Vector3();
  const _knR = new THREE.Vector3();
  const _humpPos = new THREE.Vector3();
  const _spineDir = new THREE.Vector3();

  function solveRiderPose(lean = 0, speedNorm = 0) {
    const hangX = Math.sin(lean) * 0.20;
    const tuck = speedNorm * 0.12;

    hipPt.set(hangX * 0.65, 0.84 - Math.abs(lean) * 0.03, 0.28 + tuck * 0.18);
    shoulderPt.set(hangX * 1.18, 1.05 - tuck - Math.abs(lean) * 0.04, -0.14 - tuck * 0.5);
    neckTopPt.set(hangX * 1.3, shoulderPt.y + 0.070 - tuck * 0.18, shoulderPt.z - 0.092);

    pelvis.position.copy(hipPt);
    alignLimb(torsoMesh, hipPt, shoulderPt);

    _spineDir.subVectors(shoulderPt, hipPt).normalize();
    _humpPos.lerpVectors(hipPt, shoulderPt, 0.68);
    _humpPos.y += 0.11;
    _humpPos.z += 0.035;
    hump.position.copy(_humpPos);
    hump.quaternion.setFromUnitVectors(_up, _spineDir);

    collar.position.copy(shoulderPt);
    _shL.set(shoulderPt.x - 0.175, shoulderPt.y - 0.015, shoulderPt.z + 0.02);
    _shR.set(shoulderPt.x + 0.175, shoulderPt.y - 0.015, shoulderPt.z + 0.02);
    shCapL.position.copy(_shL);
    shCapR.position.copy(_shR);

    alignLimb(neck, shoulderPt, neckTopPt);
    head.position.set(neckTopPt.x, neckTopPt.y + 0.068, neckTopPt.z - 0.028);
    head.rotation.set(0.18 + speedNorm * 0.18, -lean * 0.42, -lean * 0.22);

    _elbL.set(_shL.x - 0.08 - (lean < 0 ? Math.abs(lean) * 0.07 : 0), (_shL.y + handLPt.y) * 0.5 - 0.04, (_shL.z + handLPt.z) * 0.5 + 0.04);
    _elbR.set(_shR.x + 0.08 + (lean > 0 ? Math.abs(lean) * 0.07 : 0), (_shR.y + handRPt.y) * 0.5 - 0.04, (_shR.z + handRPt.z) * 0.5 + 0.04);
    elbL.position.copy(_elbL);
    elbR.position.copy(_elbR);
    handL.position.copy(handLPt);
    handR.position.copy(handRPt);
    alignLimb(uArmL, _shL, _elbL);
    alignLimb(fArmL, _elbL, handLPt);
    alignLimb(uArmR, _shR, _elbR);
    alignLimb(fArmR, _elbR, handRPt);

    const kneeOutL = lean < -0.18 ? Math.min(1, (-lean - 0.18) * 1.9) : 0;
    const kneeOutR = lean > 0.18 ? Math.min(1, (lean - 0.18) * 1.9) : 0;

    _hipL.set(hipPt.x - 0.125, hipPt.y - 0.02, hipPt.z - 0.04);
    _hipR.set(hipPt.x + 0.125, hipPt.y - 0.02, hipPt.z - 0.04);
    _knL.set(-0.19 - kneeOutL * 0.24, 0.61 - kneeOutL * 0.11, -0.04 - kneeOutL * 0.04);
    _knR.set(0.19 + kneeOutR * 0.24, 0.61 - kneeOutR * 0.11, -0.04 - kneeOutR * 0.04);

    kneeL.position.copy(_knL);
    kneeR.position.copy(_knR);
    bootL.position.copy(pegLPt);
    bootR.position.copy(pegRPt);

    alignLimb(thighL, _hipL, _knL);
    alignLimb(shinL, _knL, pegLPt);
    alignLimb(thighR, _hipR, _knR);
    alignLimb(shinR, _knR, pegRPt);
  }

  solveRiderPose(0, 0);

  return {
    root,
    leanPivot,
    pitchPivot,
    body,
    steerPivot,
    frontWheel,
    rearWheel,
    riderPivot,
    shadowMesh,
    tailMat,
    tailGlow,
    flame,
    flameMat,
    dashMat,
    headBeam,

    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, speedNorm = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch;
      steerPivot.rotation.y = steer * 0.24;
      frontWheel.rotation.x = -wheelSpin;
      rearWheel.rotation.x = -wheelSpin;

      solveRiderPose(lean, speedNorm);

      if (shadowMesh) {
        shadowMesh.position.x = Math.sin(lean) * 0.22;
        shadowMesh.material.opacity = Math.max(0.28, 0.68 - Math.abs(pitch) * 0.7);
      }
      if (!isGhost && tailGlow) {
        tailGlow.material.opacity = 0.36 + brake * 0.64;
        tailGlow.scale.set(0.55 + brake * 0.65, 0.38 + brake * 0.42, 1);
        tailMat.color.setHex(brake > 0.15 ? 0xff4532 : 0xcc1f18);
        if (tailPool) {
          tailPool.material.opacity = 0.18 + brake * 0.52;
          tailPool.scale.set(0.85 + brake * 0.65, 0.85 + brake * 0.7, 1);
        }
      }
      const flameStrength = Math.max(boost, pop);
      if (flameStrength > 0.04 && !isGhost) {
        flameMat.opacity = Math.min(0.95, flameStrength);
        flameMat.color.setHex(boost > pop ? 0x38d0ff : 0xffaa44);
        flame.scale.set(1, 0.6 + flameStrength * (0.9 + Math.random() * 0.45), 1);
        flame.visible = true;
      } else {
        flame.visible = false;
      }
    }
  };
}

/**
 * Crisp curved stamped-steel fender arc (innerR clears tire cleanly, zero overlap!).
 * Arc lies around +Y in the YZ plane, extruded along X width with rolled outer lip.
 */
function makeCurvedFender(innerR, thickness, width, startAng, arcAng, segs = 18) {
  const outerR = innerR + thickness;
  const hw = width * 0.5;
  const profSegs = 6; // U-shaped wrap across fender width
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = startAng + (i / segs) * arcAng;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    for (let j = 0; j <= profSegs; j++) {
      const t = j / profSegs; // 0..1 across width
      const angW = (t - 0.5) * Math.PI; // -pi/2 .. +pi/2
      const x = Math.sin(angW) * hw;
      // Curve edges down gently toward tire for authentic rolled steel mudguard profile
      const drop = (1 - Math.cos(angW)) * thickness * 1.45;
      const r = outerR - drop;
      pos.push(x, cosA * r, sinA * r);
    }
  }
  const stride = profSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < profSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, a + 1, b);
      idx.push(a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic Royal Enfield Classic 350 / Bullet retro cruiser rig.
 * ZERO MotoGP fairings — features steel wire-spoke wheels, teardrop tank w/ gold pinstripe,
 * round chrome headlight nacelle + twin tiger-eye pilot lamps, rubber fork gaiters,
 * air-cooled finned single-cylinder engine + chrome crankcase egg covers, crash guard,
 * long right-side chrome peashooter muffler, twin coil rear shocks, quilted brown sprung
 * saddle + pillion seat, upright cruiser rider, and retro open-face helmet!
 */
function createCruiserRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.78);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.78);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.2, m = 0.45, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color, 0.16, 0.46, { envMapIntensity: 1.35 });
  const goldMat = mat(spec.accent ?? 0xd4a442, 0.24, 0.85, { envMapIntensity: 1.35 });
  const chromeMat = mat(0xe4eaf2, 0.12, 0.96, { envMapIntensity: 1.55 });
  const engineMat = mat(0xb8c0ca, 0.36, 0.78, { envMapIntensity: 1.15 });
  const frameMat = mat(spec.frameColor ?? 0x15181c, 0.34, 0.55, { envMapIntensity: 1.1 });
  const tireMat = mat(0x14161a, 0.92, 0.04);
  const rubberMat = mat(0x181a1f, 0.86, 0.05);
  const leatherMat = mat(spec.saddleColor ?? 0x5c341d, 0.72, 0.06);
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({
        color: 0xfff6dd,
        emissive: 0xffd280,
        emissiveIntensity: 1.1,
        roughness: 0.12,
        metalness: 0.2
      });

  // Ground contact shadow
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 2.95),
      new THREE.MeshBasicMaterial({
        map: _shadowTex,
        transparent: true,
        opacity: 0.70,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // ==================== CLASSIC WIRE-SPOKE WHEELS (19" Front / 18" Rear feel) ====================
  const makeSpokeWheel = (width, radius) => {
    const g = new THREE.Group();
    const tireTube = width * 0.42;
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube * 0.80, tireTube, isLite ? 8 : 12, isLite ? 18 : 26),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    g.add(tire);

    // Classic polished chrome steel rim hoop
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.70, 0.022, 8, isLite ? 18 : 26), chromeMat);
    rim.rotation.y = Math.PI / 2;
    g.add(rim);

    // Classic heavy chrome hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, width * 0.65, 12), chromeMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    // Criss-crossing thin steel wire spokes!
    const spokes = isLite ? 8 : 12;
    const spGeo = new THREE.CylinderGeometry(0.004, 0.004, radius * 1.38, 4);
    for (let i = 0; i < spokes; i++) {
      const sp = new THREE.Mesh(spGeo, chromeMat);
      sp.rotation.x = (i / spokes) * Math.PI;
      sp.position.x = i % 2 === 0 ? 0.015 : -0.015;
      g.add(sp);
    }

    // Classic single front/rear brake disc or drum plate
    const disc = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.44, 0.022, 4, 16), engineMat);
    disc.rotation.y = Math.PI / 2;
    disc.position.x = -width * 0.30;
    g.add(disc);
    return g;
  };

  const rearR = 0.34;
  const frontR = 0.35;
  const rearWheel = makeSpokeWheel(0.145, rearR);
  rearWheel.position.set(0, rearR, 0.78);
  body.add(rearWheel);

  // Classic rear steel drive chain sprocket
  if (!isLite) {
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.016, 14), engineMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.set(-0.11, rearR, 0.78);
    body.add(sprocket);
  }

  // ==================== FRONT FORKS, GAITERS, NACELLE HEADLIGHT & WIDE CRUISER BARS ====================
  // Raised steerPivot & nacelle so there is generous crisp air gap ABOVE the green front mudguard!
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.78, -0.58);
  body.add(steerPivot);

  const axleF = new THREE.Vector3(0, frontR - 0.78, -0.22); // world (0, 0.35, -0.80)
  // Front tire outer radius = (frontR - tireTube*0.8) + tireTube = 0.35 + 0.01 = 0.36 m
  const frontWheel = makeSpokeWheel(0.12, frontR);
  frontWheel.position.copy(axleF);
  steerPivot.add(frontWheel);

  // Telescopic forks + iconic pleated black rubber gaiters!
  for (const sx of [-0.118, 0.118]) {
    const topPt = new THREE.Vector3(sx, 0.22, 0.02);
    const botPt = new THREE.Vector3(sx, axleF.y, axleF.z);
    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.025, 1, 8), chromeMat);
    alignLimb(forkTube, topPt, botPt);
    steerPivot.add(forkTube);

    // Painted upper fork shroud around upper stanchion
    const shroudBot = new THREE.Vector3().lerpVectors(topPt, botPt, 0.30);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.030, 1, 10), paintMat);
    alignLimb(shroud, topPt, shroudBot);
    steerPivot.add(shroud);

    // Black lower slider leg wrapping axle
    const sliderTop = new THREE.Vector3().lerpVectors(topPt, botPt, 0.62);
    const slider = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), frameMat);
    alignLimb(slider, sliderTop, botPt);
    steerPivot.add(slider);

    // Pleated rubber fork gaiters (visible cleanly in the air gap between headlight & mudguard!)
    for (let r = 0; r < 5; r++) {
      const t = 0.34 + r * 0.052;
      const gp = new THREE.Vector3().lerpVectors(topPt, botPt, t);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.009, 6, 10), rubberMat);
      rib.position.copy(gp);
      rib.rotation.x = Math.PI / 2 - 0.34;
      steerPivot.add(rib);
    }

    // Slender chrome mudguard stay struts connecting slider up to mudguard flanks
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), chromeMat);
    alignLimb(stay, botPt, new THREE.Vector3(sx * 0.72, axleF.y + 0.38, axleF.z - 0.14));
    steerPivot.add(stay);
  }

  // Crisp stamped-steel rounded front mudguard:
  // innerR = 0.392 m (3.2 cm CLEAR AIR GAP above the 0.36 m outer tire!), thickness = 0.018 m -> crown at y = -0.020 m!
  const fFenderMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.16,
        metalness: 0.46,
        envMapIntensity: 1.35,
        side: THREE.DoubleSide
      });
  const fFender = new THREE.Mesh(
    makeCurvedFender(0.392, 0.022, 0.145, -Math.PI * 0.36, Math.PI * 0.76, 18),
    fFenderMat
  );
  fFender.position.copy(axleF);
  steerPivot.add(fFender);

  // Gold center pinstripe painted flush along crown of front mudguard
  const fStripe = new THREE.Mesh(
    makeCurvedFender(0.415, 0.004, 0.018, -Math.PI * 0.33, Math.PI * 0.70, 16),
    goldMat
  );
  fStripe.position.copy(axleF);
  steerPivot.add(fStripe);

  // Iconic Royal Enfield headlight casquette ("Nacelle") mounted HIGH & CLEAR above front mudguard!
  // Center y = 0.165 m, radius = 0.105 m -> bottom at y = +0.060 m (8 cm CLEAR AIR GAP above mudguard crown!)
  const hlY = 0.165;
  const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.094, 0.18, 16), paintMat);
  nacelle.rotation.x = Math.PI / 2;
  nacelle.position.set(0, hlY, -0.095);
  const hlBezel = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.015, 8, 20), chromeMat);
  hlBezel.position.set(0, hlY, -0.185);
  const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.092, 16), glassMat);
  hlLens.rotation.y = Math.PI;
  hlLens.position.set(0, hlY, -0.187);
  // Classic chrome headlamp visor hood
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.101, 0.101, 0.05, 14, 1, true, 0, Math.PI), chromeMat);
  hood.rotation.z = Math.PI / 2;
  hood.rotation.y = Math.PI / 2;
  hood.position.set(0, hlY + 0.005, -0.202);
  steerPivot.add(nacelle, hlBezel, hlLens, hood);

  // Twin "tiger-eye" pilot lamps flanking the headlight!
  for (const sx of [-0.112, 0.112]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.020, 0.048, 8), chromeMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, hlY + 0.058, -0.135);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), glassMat);
    lens.rotation.y = Math.PI;
    lens.position.set(sx, hlY + 0.058, -0.161);
    steerPivot.add(pod, lens);
  }

  // Round chrome turn indicators mounted cleanly beside lower nacelle
  for (const sx of [-0.19, 0.19]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 6), chromeMat);
    stalk.rotation.z = Math.PI / 2;
    stalk.position.set(sx * 0.85, hlY - 0.055, -0.07);
    const ind = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), mat(0xff9b28, 0.25, 0.1, { emissive: 0x663000 }));
    ind.position.set(sx, hlY - 0.055, -0.07);
    steerPivot.add(stalk, ind);
  }

  // Classic single round chrome analog speedometer pod perched atop nacelle
  const dashPod = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.049, 0.045, 14), chromeMat);
  dashPod.rotation.x = 0.65;
  dashPod.position.set(0, hlY + 0.125, -0.04);
  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xffe4a8 });
  const dashFace = new THREE.Mesh(new THREE.CircleGeometry(0.045, 14), dashMat);
  dashFace.position.set(0, hlY + 0.145, -0.022);
  dashFace.rotation.x = -0.92;
  steerPivot.add(dashPod, dashFace);

  // Classic tall wide swept-back chrome cruiser handlebars + black rubber grips + round mirrors!
  const gripL = new THREE.Vector3(-0.37, 0.30, 0.16);
  const gripR = new THREE.Vector3(0.37, 0.30, 0.16);
  const riseL = new THREE.Vector3(-0.18, 0.32, 0.05);
  const riseR = new THREE.Vector3(0.18, 0.32, 0.05);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 8);
  const centerBar = new THREE.Mesh(barGeo, chromeMat);
  alignLimb(centerBar, riseL, riseR);
  const bL = new THREE.Mesh(barGeo, chromeMat);
  alignLimb(bL, riseL, gripL);
  const bR = new THREE.Mesh(barGeo, chromeMat);
  alignLimb(bR, riseR, gripR);
  const stL = new THREE.Mesh(barGeo, chromeMat);
  alignLimb(stL, new THREE.Vector3(-0.07, 0.21, 0.02), new THREE.Vector3(-0.10, 0.32, 0.04));
  const stR = new THREE.Mesh(barGeo, chromeMat);
  alignLimb(stR, new THREE.Vector3(0.07, 0.21, 0.02), new THREE.Vector3(0.10, 0.32, 0.04));
  steerPivot.add(centerBar, bL, bR, stL, stR);

  for (const sx of [-1, 1]) {
    const gMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 8), rubberMat);
    gMesh.rotation.z = Math.PI / 2;
    gMesh.rotation.y = sx * -0.52;
    gMesh.position.set(sx * 0.34, 0.30, 0.145);
    steerPivot.add(gMesh);

    // Classic round chrome rear-view mirror on tall slender stalk!
    const mStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), chromeMat);
    alignLimb(mStalk, new THREE.Vector3(sx * 0.28, 0.31, 0.10), new THREE.Vector3(sx * 0.35, 0.47, 0.08));
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 14), chromeMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.rotation.z = sx * -0.2;
    mirror.position.set(sx * 0.35, 0.48, 0.08);
    steerPivot.add(mStalk, mirror);
  }

  // ==================== DOUBLE-CRADLE BLACK STEEL FRAME, FENDER, SHOCKS & CRASH GUARD ====================
  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 8), frameMat);
  alignLimb(downTube, new THREE.Vector3(0, 0.78, -0.50), new THREE.Vector3(0, 0.30, -0.34));
  const spineTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 8), frameMat);
  alignLimb(spineTube, new THREE.Vector3(0, 0.78, -0.50), new THREE.Vector3(0, 0.66, 0.28));
  body.add(downTube, spineTube);

  for (const sx of [-0.14, 0.14]) {
    const cradleBot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), frameMat);
    cradleBot.rotation.x = Math.PI / 2;
    cradleBot.position.set(sx * 0.75, 0.28, -0.02);
    const swingArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.56, 8), frameMat);
    swingArm.rotation.x = Math.PI / 2;
    swingArm.position.set(sx, 0.34, 0.52);
    body.add(cradleBot, swingArm);

    // Classic twin-coil chrome rear shock absorber!
    const topSh = new THREE.Vector3(sx * 1.18, 0.68, 0.56);
    const botSh = new THREE.Vector3(sx * 1.18, 0.34, 0.78);
    const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), chromeMat);
    alignLimb(shockRod, topSh, botSh);
    body.add(shockRod);
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Vector3().lerpVectors(topSh, botSh, 0.22 + k * 0.105);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 10), k % 2 === 0 ? chromeMat : frameMat);
      coil.position.copy(sp);
      coil.rotation.x = Math.PI / 2 - 0.55;
      body.add(coil);
    }

    // Rider mid-cruiser footpegs
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), rubberMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 1.65, 0.34, 0.02);
    body.add(peg);
  }

  // Iconic tubular black steel engine crash guard / leg guard!
  for (const sx of [-1, 1]) {
    const cgVert = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.42, 8), chromeMat);
    cgVert.position.set(sx * 0.31, 0.48, -0.34);
    const cgTop = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 8), chromeMat);
    alignLimb(cgTop, new THREE.Vector3(0, 0.66, -0.38), new THREE.Vector3(sx * 0.31, 0.67, -0.34));
    const cgBot = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 8), chromeMat);
    alignLimb(cgBot, new THREE.Vector3(0, 0.30, -0.34), new THREE.Vector3(sx * 0.31, 0.29, -0.34));
    body.add(cgVert, cgTop, cgBot);
  }

  // Heavy sweeping steel rear fender with crisp 3.0 cm clearance above rear tire (outer tire = 0.352 m)!
  const rFender = new THREE.Mesh(
    makeCurvedFender(0.382, 0.026, 0.175, -Math.PI * 0.24, Math.PI * 0.72, 18),
    fFenderMat
  );
  rFender.position.set(0, rearR, 0.78);
  body.add(rFender);

  const rStripe = new THREE.Mesh(
    makeCurvedFender(0.410, 0.004, 0.020, -Math.PI * 0.22, Math.PI * 0.68, 16),
    goldMat
  );
  rStripe.position.set(0, rearR, 0.78);
  body.add(rStripe);

  // Classic painted toolbox side panels under seat with crisp gold "350" badge plates!
  const badge350Tex = isGhost
    ? null
    : getDecalTexture('enfield_350_badge', 160, 80, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        // Classic gold oval border
        ctx.strokeStyle = '#e6b850';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(10, 12, w - 20, h - 24, 18);
        ctx.fillStyle = '#183f2f';
        ctx.fill();
        ctx.stroke();
        // Bold classic serif "350"
        ctx.fillStyle = '#f5d98a';
        ctx.font = 'bold 42px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('350', w / 2, h / 2 + 2);
      });
  const badge350Mat = badge350Tex
    ? new THREE.MeshBasicMaterial({ map: badge350Tex, transparent: true, side: THREE.DoubleSide })
    : goldMat;
  for (const sx of [-0.14, 0.14]) {
    const box = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), paintMat);
    box.scale.set(0.42, 0.85, 1.25);
    box.position.set(sx, 0.56, 0.26);
    body.add(box);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.082), badge350Mat);
    badge.position.set(sx + Math.sign(sx) * 0.052, 0.565, 0.26);
    badge.rotation.y = Math.sign(sx) * (Math.PI / 2);
    body.add(badge);
  }

  // ==================== ICONIC TEARDROP FUEL TANK W/ GOLD PINSTRIPE & KNEE PADS ====================
  const tankStations = [
    [-0.48, 0.84, 0.08, 0.06, 0.9, 0.95],
    [-0.36, 0.88, 0.19, 0.13, 0.78, 0.98],
    [-0.14, 0.87, 0.21, 0.135, 0.76, 0.98],
    [0.08, 0.80, 0.14, 0.095, 0.84, 0.95],
    [0.18, 0.76, 0.07, 0.045, 1, 1]
  ];
  body.add(new THREE.Mesh(makeLoftedShell(tankStations, isLite ? 10 : 16), paintMat));

  // Classic rubber tank knee pads + gold "ROYAL ENFIELD" tank emblem script!
  const reTankTex = isGhost
    ? null
    : getDecalTexture('enfield_tank_logo', 256, 64, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        // Subtle wing lines flanking script
        ctx.strokeStyle = '#e6b850';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(8, 32); ctx.lineTo(36, 32);
        ctx.moveTo(w - 36, 32); ctx.lineTo(w - 8, 32);
        ctx.stroke();
        ctx.fillStyle = '#f5d47a';
        ctx.font = 'bold 21px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ROYAL ENFIELD', w / 2, 23);
        ctx.font = 'bold 18px Georgia, serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('CLASSIC 350', w / 2, 46);
      });
  const reTankMat = reTankTex
    ? new THREE.MeshBasicMaterial({ map: reTankTex, transparent: true, side: THREE.DoubleSide })
    : goldMat;
  for (const sx of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), rubberMat);
    pad.scale.set(0.22, 0.62, 1.35);
    pad.position.set(sx * 0.195, 0.82, -0.08);
    pad.rotation.x = 0.22;
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.068), reTankMat);
    emblem.position.set(sx * 0.214, 0.90, -0.22);
    emblem.rotation.y = sx * (Math.PI / 2);
    body.add(pad, emblem);
  }
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.022, 12), chromeMat);
  fuelCap.position.set(0, 1.005, -0.22);
  body.add(fuelCap);

  // ==================== AIR-COOLED FINNED SINGLE-CYLINDER ENGINE & CHROME EGG CRANKCASE ====================
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.26, 14), engineMat);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0, 0.36, -0.04);
  body.add(crank);

  // Iconic polished chrome oval side engine covers ("Bullet egg")!
  for (const sx of [-0.145, 0.145]) {
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), chromeMat);
    egg.scale.set(0.45, 0.86, 1.30);
    egg.position.set(sx, 0.36, -0.02);
    body.add(egg);
  }

  // Tall upright air-cooled cylinder barrel with 7 horizontal cooling fins!
  const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.26, 10), engineMat);
  cylCore.position.set(0, 0.56, -0.14);
  body.add(cylCore);
  for (let i = 0; i < 7; i++) {
    const w = i >= 4 ? 0.22 : 0.175;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(w, 0.011, w * 0.92), i % 2 === 0 ? engineMat : chromeMat);
    fin.position.set(0, 0.45 + i * 0.036, -0.14);
    body.add(fin);
  }
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.15), chromeMat);
  headCap.position.set(0, 0.72, -0.14);
  body.add(headCap);

  // ==================== LONG RIGHT-SIDE CHROME PEASHOOTER / BOTTLE EXHAUST ====================
  const headerDown = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 10), chromeMat);
  alignLimb(headerDown, new THREE.Vector3(0.06, 0.60, -0.22), new THREE.Vector3(0.20, 0.30, -0.26));
  const headerMid = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 1, 10), chromeMat);
  alignLimb(headerMid, new THREE.Vector3(0.20, 0.30, -0.26), new THREE.Vector3(0.21, 0.28, 0.28));
  // Heavy tapered classic bottle muffler!
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.030, 0.68, 12), chromeMat);
  muffler.rotation.x = Math.PI / 2 - 0.03;
  muffler.position.set(0.215, 0.295, 0.62);
  const muffCone = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.056, 0.14, 12), chromeMat);
  muffCone.rotation.x = Math.PI / 2 - 0.03;
  muffCone.position.set(0.215, 0.308, 1.02);
  body.add(headerDown, headerMid, muffler, muffCone);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffaa44,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.34, 8), flameMat);
  flame.rotation.x = Math.PI / 2 - 0.03;
  flame.position.set(0.215, 0.312, 1.24);
  body.add(flame);

  // ==================== QUILTED BROWN LEATHER SPRUNG SADDLE + PILLION + GRAB RAIL ====================
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), leatherMat);
  saddle.scale.set(1.08, 0.36, 1.28);
  saddle.position.set(0, 0.74, 0.26);
  // Twin shiny chrome saddle coil springs under rider seat!
  for (const sx of [-0.10, 0.10]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 8), chromeMat);
    sp.position.set(sx, 0.67, 0.35);
    body.add(sp);
  }
  const pillion = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.34), leatherMat);
  pillion.position.set(0, 0.76, 0.66);
  // Chrome rear grab rail hoop wrapping pillion
  const grabBack = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), chromeMat);
  grabBack.rotation.z = Math.PI / 2;
  grabBack.position.set(0, 0.79, 0.85);
  for (const sx of [-0.135, 0.135]) {
    const sideGrab = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), chromeMat);
    sideGrab.rotation.x = Math.PI / 2;
    sideGrab.position.set(sx, 0.79, 0.67);
    body.add(sideGrab);
  }
  body.add(saddle, pillion, grabBack);

  // Classic vintage round chrome-bezel red taillight + license plate!
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.06, 12), chromeMat);
  tailBezel.rotation.x = Math.PI / 2;
  tailBezel.position.set(0, 0.63, 1.13);
  const tailLens = new THREE.Mesh(new THREE.CircleGeometry(0.046, 12), tailMat);
  tailLens.position.set(0, 0.63, 1.162);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.10),
    isGhost ? mat(0x62ecff) : getPlate007Mat('white')
  );
  plate.position.set(0, 0.52, 1.158);
  plate.rotation.x = -0.22;
  body.add(tailBezel, tailLens, plate);

  let tailGlow = null;
  let tailPool = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: _tailGlowTex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    tailGlow.scale.set(0.55, 0.42, 1);
    tailGlow.position.set(0, 0.63, 1.22);
    body.add(tailGlow);

    tailPool = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.6),
      new THREE.MeshBasicMaterial({
        map: _tailGlowTex,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5
      })
    );
    tailPool.rotation.x = -Math.PI / 2;
    tailPool.position.set(0, 0.04, 1.9);
    body.add(tailPool);
  }

  // Warm vintage halogen headlight ground beam
  let headBeam = null;
  if (!isGhost && !isLite) {
    const poolGeo = new THREE.PlaneGeometry(6.8, 24);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffdfa0) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float w = mix(0.12, 0.48, vUv.y);
          float side = smoothstep(1.0, 0.14, abs(vUv.x - 0.5) / w);
          float along = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          gl_FragColor = vec4(uColor, side * along * 0.24);
        }
      `
    });
    headBeam = new THREE.Mesh(poolGeo, poolMat);
    headBeam.position.set(0, 0.045, -12.8);
    body.add(headBeam);
  }

  // ==================== RELAXED UPRIGHT ROYAL ENFIELD CRUISER RIDER (HIGH-CONTRAST HERITAGE GEAR!) ====================
  const riderPivot = new THREE.Group();
  body.add(riderPivot);

  const jacketMat = mat(spec.suitPrimary ?? 0x9c683c, 0.50, 0.08, { envMapIntensity: 1.15 });
  const creamMat = mat(spec.suitAccent ?? 0xe8d9b8, 0.45, 0.06, { envMapIntensity: 1.15 });
  const jeansMat = mat(0x3a567a, 0.78, 0.04, { envMapIntensity: 1.0 });
  const bootMat = mat(0x7a4a24, 0.58, 0.08);
  const gloveMat = mat(0x2a1e16, 0.58, 0.08);
  const skinMat = mat(0xd29c74, 0.68, 0.02);
  const helmMat = mat(spec.helmetColor ?? 0xf2ede0, 0.16, 0.28, { envMapIntensity: 1.35 });
  const visorMat = mat(spec.helmetVisor ?? 0x1e2228, 0.04, 0.90, { envMapIntensity: 1.45 });

  const thighGeo = makeMuscularLimb(0.082, 0.072, 0.058, 10);
  const shinGeo = makeMuscularLimb(0.060, 0.056, 0.046, 10);
  const uArmGeo = makeMuscularLimb(0.056, 0.050, 0.042, 10);
  const fArmGeo = makeMuscularLimb(0.044, 0.040, 0.032, 10);
  const torsoGeo = makeMuscularLimb(0.168, 0.150, 0.132, 12);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), jeansMat);
  pelvis.scale.set(1.12, 0.72, 1.02);
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.scale.set(1.16, 1.0, 0.80);
  // Crisp cream heritage center racing stripe down the back of the jacket so rider pops at dusk!
  const jStripe = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.36, 0.024), creamMat);
  riderPivot.add(pelvis, torsoMesh, jStripe);

  // Matching jacket shoulders so arms blend seamlessly (zero detached white egg pads!)
  const shCapL = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), jacketMat);
  const shCapR = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), jacketMat);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1, 8), skinMat);
  riderPivot.add(shCapL, shCapR, neck);

  // Retro ivory/cream open-face dome helmet with flush curved green center stripe, chrome trim & smoked goggles!
  const head = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), helmMat);
  dome.scale.set(0.95, 0.96, 1.00);
  // Curved British-green racing stripe hugging the dome flush (zero flat floating bars!)
  const hStripe = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.011, 6, 22, Math.PI * 0.90), paintMat);
  hStripe.rotation.y = Math.PI / 2;
  hStripe.rotation.z = Math.PI * 0.05;
  hStripe.scale.set(1.0, 0.96, 0.95);
  const lowerFace = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 10), skinMat);
  lowerFace.position.set(0, -0.028, -0.022);
  const gaiter = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 6, 14), gloveMat);
  gaiter.rotation.x = Math.PI / 2;
  gaiter.position.set(0, -0.095, -0.005);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.010, 8, 20), chromeMat);
  trim.rotation.x = Math.PI / 2 - 0.12;
  trim.position.set(0, -0.018, 0.006);
  // Subtle flush curved sun peak tucked neatly onto brow (-Z)
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.136, 0.012, 14, 1, false, Math.PI * 0.72, Math.PI * 0.56), paintMat);
  peak.position.set(0, 0.046, -0.026);
  peak.rotation.x = 0.24;
  const goggles = new THREE.Mesh(new THREE.CylinderGeometry(0.131, 0.131, 0.048, 16, 1, true, Math.PI * 0.74, Math.PI * 0.52), visorMat);
  goggles.position.set(0, 0.022, -0.008);
  const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.008, 6, 18), leatherMat);
  gStrap.rotation.x = Math.PI / 2;
  gStrap.position.set(0, 0.022, 0.0);
  head.add(lowerFace, gaiter, dome, hStripe, trim, peak, goggles, gStrap);
  riderPivot.add(head);

  const uArmL = new THREE.Mesh(uArmGeo, jacketMat);
  const fArmL = new THREE.Mesh(fArmGeo, jacketMat);
  const uArmR = new THREE.Mesh(uArmGeo, jacketMat);
  const fArmR = new THREE.Mesh(fArmGeo, jacketMat);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), gloveMat);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), gloveMat);
  riderPivot.add(uArmL, fArmL, uArmR, fArmR, handL, handR);

  const thighL = new THREE.Mesh(thighGeo, jeansMat);
  const shinL = new THREE.Mesh(shinGeo, jeansMat);
  const thighR = new THREE.Mesh(thighGeo, jeansMat);
  const shinR = new THREE.Mesh(shinGeo, jeansMat);
  const bootL = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.11, 4, 8), bootMat);
  bootL.rotation.x = Math.PI / 2;
  const bootR = bootL.clone();
  riderPivot.add(thighL, shinL, thighR, shinR, bootL, bootR);

  const hipPt = new THREE.Vector3();
  const shoulderPt = new THREE.Vector3();
  const neckTopPt = new THREE.Vector3();
  const handLPt = new THREE.Vector3(-0.34, 1.08, -0.43);
  const handRPt = new THREE.Vector3(0.34, 1.08, -0.43);
  const pegLPt = new THREE.Vector3(-0.23, 0.36, 0.02);
  const pegRPt = new THREE.Vector3(0.23, 0.36, 0.02);
  const _shL = new THREE.Vector3();
  const _shR = new THREE.Vector3();
  const _elbL = new THREE.Vector3();
  const _elbR = new THREE.Vector3();
  const _hipL = new THREE.Vector3();
  const _hipR = new THREE.Vector3();
  const _knL = new THREE.Vector3();
  const _knR = new THREE.Vector3();

  function solveCruiserPose(lean = 0) {
    // Classic proud upright Bullet riding posture!
    const sway = Math.sin(lean) * 0.10;
    hipPt.set(sway * 0.5, 0.82, 0.25);
    shoulderPt.set(sway * 0.9, 1.25, 0.14);
    neckTopPt.set(sway * 0.95, 1.33, 0.11);

    pelvis.position.copy(hipPt);
    alignLimb(torsoMesh, hipPt, shoulderPt);
    // Keep cream heritage racing stripe flush on the OUTSIDE rear surface of the jacket
    jStripe.position.set(sway * 0.72, 1.035, 0.325);
    jStripe.rotation.x = -0.24;

    _shL.set(shoulderPt.x - 0.155, shoulderPt.y - 0.025, shoulderPt.z);
    _shR.set(shoulderPt.x + 0.155, shoulderPt.y - 0.025, shoulderPt.z);
    shCapL.position.copy(_shL);
    shCapR.position.copy(_shR);
    alignLimb(neck, shoulderPt, neckTopPt);
    head.position.set(neckTopPt.x, neckTopPt.y + 0.088, neckTopPt.z - 0.015);
    head.rotation.set(0.03, -lean * 0.28, -lean * 0.15);

    _elbL.set(_shL.x - 0.10, (_shL.y + handLPt.y) * 0.5 - 0.06, (_shL.z + handLPt.z) * 0.5 + 0.04);
    _elbR.set(_shR.x + 0.10, (_shR.y + handRPt.y) * 0.5 - 0.06, (_shR.z + handRPt.z) * 0.5 + 0.04);
    handL.position.copy(handLPt);
    handR.position.copy(handRPt);
    alignLimb(uArmL, _shL, _elbL);
    alignLimb(fArmL, _elbL, handLPt);
    alignLimb(uArmR, _shR, _elbR);
    alignLimb(fArmR, _elbR, handRPt);

    _hipL.set(hipPt.x - 0.125, hipPt.y - 0.02, hipPt.z - 0.04);
    _hipR.set(hipPt.x + 0.125, hipPt.y - 0.02, hipPt.z - 0.04);
    _knL.set(-0.23, 0.65, -0.09);
    _knR.set(0.23, 0.65, -0.09);
    bootL.position.copy(pegLPt);
    bootR.position.copy(pegRPt);
    alignLimb(thighL, _hipL, _knL);
    alignLimb(shinL, _knL, pegLPt);
    alignLimb(thighR, _hipR, _knR);
    alignLimb(shinR, _knR, pegRPt);
  }

  solveCruiserPose(0);

  return {
    root,
    leanPivot,
    pitchPivot,
    body,
    steerPivot,
    frontWheel,
    rearWheel,
    riderPivot,
    shadowMesh,
    tailMat,
    tailGlow,
    flame,
    flameMat,
    dashMat,
    headBeam,

    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch;
      steerPivot.rotation.y = steer * 0.24;
      frontWheel.rotation.x = -wheelSpin;
      rearWheel.rotation.x = -wheelSpin;

      solveCruiserPose(lean);

      if (shadowMesh) {
        shadowMesh.position.x = Math.sin(lean) * 0.18;
        shadowMesh.material.opacity = Math.max(0.32, 0.70 - Math.abs(pitch) * 0.6);
      }
      if (!isGhost && tailGlow) {
        tailGlow.material.opacity = 0.36 + brake * 0.64;
        tailGlow.scale.set(0.50 + brake * 0.60, 0.38 + brake * 0.42, 1);
        tailMat.color.setHex(brake > 0.15 ? 0xff4532 : 0xcc1f18);
        if (tailPool) {
          tailPool.material.opacity = 0.18 + brake * 0.48;
        }
      }
      const flameStrength = Math.max(boost, pop);
      if (flameStrength > 0.04 && !isGhost) {
        flameMat.opacity = Math.min(0.65, flameStrength * 0.7);
        flame.scale.set(1, 0.5 + flameStrength * 0.7, 1);
        flame.visible = true;
      } else {
        flame.visible = false;
      }
    }
  };
}

/**
 * Authentic Indian Hero Splendor+ commuter motorcycle rig.
 * Features rectangular headlight bikini cowl + tinted mini-visor, glossy black & red/silver
 * Splendor+ graphic decals on tank & side panels, 5-spoke black cast alloy wheels,
 * thin curved mudguards with clean tire & cowl clearance, tubular chrome leg guard,
 * air-cooled 97.2cc slanted finned engine, FULL-ENCLOSED silver rear chain cover (left side!),
 * black exhaust muffler with brushed-chrome heat shield (right side!),
 * long flat ribbed black commuter seat, shiny chrome rear luggage grab carrier,
 * rectangular amber indicators, square red taillight, and crisp upright commuter rider!
 */
function createCommuterRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.70);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.70);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.2, m = 0.45, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color ?? 0x16191f, 0.16, 0.46, { envMapIntensity: 1.35 });
  const redMat = mat(spec.accent ?? 0xc9252c, 0.20, 0.32, { envMapIntensity: 1.25 });
  const silverMat = mat(spec.stripeColor ?? 0xcfd6de, 0.26, 0.78, { envMapIntensity: 1.3 });
  const chromeMat = mat(0xe4eaf2, 0.12, 0.96, { envMapIntensity: 1.55 });
  const engineMat = mat(0x9ea7b2, 0.38, 0.75, { envMapIntensity: 1.15 });
  const frameMat = mat(0x16191f, 0.36, 0.55);
  const tireMat = mat(0x14161a, 0.92, 0.04);
  const seatMat = mat(0x1d1f24, 0.85, 0.04);
  const fenderMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({ color: spec.color ?? 0x16191f, roughness: 0.18, metalness: 0.42, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({ color: 0xfff8e4, emissive: 0xffd584, emissiveIntensity: 1.15, roughness: 0.12, metalness: 0.2 });

  // Contact shadow
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 2.65),
      new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // ==================== CLASSIC 18" BLACK 5-SPOKE ALLOY WHEELS ====================
  const makeAlloyWheel = (width, radius) => {
    const g = new THREE.Group();
    const tireTube = width * 0.42;
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube * 0.80, tireTube, isLite ? 8 : 12, isLite ? 18 : 24),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    g.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.018, 6, isLite ? 16 : 22), frameMat);
    rim.rotation.y = Math.PI / 2;
    g.add(rim);
    // Silver machined rim pinstripe
    for (const sx of [-width * 0.20, width * 0.20]) {
      const st = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.73, 0.005, 4, 20), silverMat);
      st.rotation.y = Math.PI / 2;
      st.position.x = sx;
      g.add(st);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, width * 0.58, 12), silverMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    // Classic Hero 5-spoke star alloy wheel
    const spGeo = new THREE.BoxGeometry(0.020, radius * 0.70, 0.024);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spGeo, frameMat);
      sp.position.set(0, Math.cos(ang) * radius * 0.36, Math.sin(ang) * radius * 0.36);
      sp.rotation.x = ang;
      g.add(sp);
    }
    return g;
  };

  const wR = 0.305; // outer tire radius ~ 0.315 m
  const rearWheel = makeAlloyWheel(0.115, wR);
  rearWheel.position.set(0, wR, 0.70);
  body.add(rearWheel);

  // ==================== FRONT FORKS, THIN MUDGUARD, RECTANGULAR BIKINI COWL & HEADLIGHT ====================
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.76, -0.52);
  body.add(steerPivot);

  const axleF = new THREE.Vector3(0, wR - 0.76, -0.18); // y = -0.455 -> world y = 0.305
  const frontWheel = makeAlloyWheel(0.105, wR);
  frontWheel.position.copy(axleF);
  steerPivot.add(frontWheel);

  // Telescopic forks (chrome upper tubes, silver lower sliders — classic Splendor+!)
  for (const sx of [-0.098, 0.098]) {
    const topPt = new THREE.Vector3(sx, 0.14, 0.0);
    const botPt = new THREE.Vector3(sx, axleF.y, axleF.z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 8), chromeMat);
    alignLimb(upper, topPt, new THREE.Vector3().lerpVectors(topPt, botPt, 0.54));
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 1, 8), silverMat);
    alignLimb(lower, new THREE.Vector3().lerpVectors(topPt, botPt, 0.50), botPt);
    steerPivot.add(upper, lower);
  }

  // Thin crisp curved front mudguard (innerR = 0.342 -> 2.7 cm gap over tire, crown y = -0.095 -> 11 cm gap under cowl!)
  const fFender = new THREE.Mesh(
    makeCurvedFender(0.342, 0.018, 0.125, -Math.PI * 0.32, Math.PI * 0.70, 16),
    fenderMat
  );
  fFender.position.copy(axleF);
  steerPivot.add(fFender);

  // Iconic Hero Splendor+ rectangular bikini cowl + multi-reflector square headlight + mini smoked visor!
  const cowlY = 0.12;
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.16), paintMat);
  cowl.position.set(0, cowlY, -0.09);
  cowl.rotation.x = 0.14;
  // Cheek graphics on cowl (silver + red accents)
  for (const sx of [-1, 1]) {
    const cRed = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.14), redMat);
    cRed.position.set(sx * 0.121, cowlY + 0.02, -0.085);
    cRed.rotation.x = 0.32;
    steerPivot.add(cRed);
  }
  const hlFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.115, 0.022), chromeMat);
  hlFrame.position.set(0, cowlY - 0.01, -0.172);
  const hlGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.025), glassMat);
  hlGlass.position.set(0, cowlY - 0.01, -0.175);
  // Smoked top mini-visor above headlight
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.014), mat(0x101824, 0.12, 0.6, { transparent: true, opacity: 0.78 }));
  visor.position.set(0, cowlY + 0.135, -0.115);
  visor.rotation.x = -0.35;
  steerPivot.add(cowl, hlFrame, hlGlass, visor);

  // Iconic rectangular amber Hero indicators flanking cowl!
  for (const sx of [-0.17, 0.17]) {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.038), mat(0xff8c1a, 0.3, 0.1, { emissive: 0x552800 }));
    ind.position.set(sx, cowlY - 0.02, -0.08);
    steerPivot.add(ind);
  }

  // Twin-pod analog commuter speedometer + fuel meter console
  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xd6f4ff });
  const dashBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.068, 0.055), frameMat);
  dashBox.position.set(0, cowlY + 0.10, -0.02);
  dashBox.rotation.x = -0.55;
  const dashScreen = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.046, 0.058), dashMat);
  dashScreen.position.set(0, cowlY + 0.10, -0.018);
  dashScreen.rotation.x = -0.55;
  steerPivot.add(dashBox, dashScreen);

  // Upright chrome commuter handlebars + black grips + rectangular Hero mirrors!
  const gripL = new THREE.Vector3(-0.32, 0.24, 0.08);
  const gripR = new THREE.Vector3(0.32, 0.24, 0.08);
  const riseL = new THREE.Vector3(-0.14, 0.26, 0.02);
  const riseR = new THREE.Vector3(0.14, 0.26, 0.02);
  const bGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
  const cBar = new THREE.Mesh(bGeo, chromeMat); alignLimb(cBar, riseL, riseR);
  const lBar = new THREE.Mesh(bGeo, chromeMat); alignLimb(lBar, riseL, gripL);
  const rBar = new THREE.Mesh(bGeo, chromeMat); alignLimb(rBar, riseR, gripR);
  const stL = new THREE.Mesh(bGeo, chromeMat); alignLimb(stL, new THREE.Vector3(-0.06, 0.16, 0.0), new THREE.Vector3(-0.09, 0.26, 0.02));
  const stR = new THREE.Mesh(bGeo, chromeMat); alignLimb(stR, new THREE.Vector3(0.06, 0.16, 0.0), new THREE.Vector3(0.09, 0.26, 0.02));
  steerPivot.add(cBar, lBar, rBar, stL, stR);

  for (const sx of [-1, 1]) {
    const gM = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 6), tireMat);
    gM.rotation.z = Math.PI / 2;
    gM.rotation.y = sx * -0.25;
    gM.position.set(sx * 0.295, 0.24, 0.072);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6), frameMat);
    alignLimb(stalk, new THREE.Vector3(sx * 0.24, 0.25, 0.05), new THREE.Vector3(sx * 0.31, 0.39, 0.04));
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.052, 0.016), frameMat);
    mir.position.set(sx * 0.31, 0.40, 0.04);
    steerPivot.add(gM, stalk, mir);
  }

  // ==================== TUBULAR FRAME, FULL SILVER CHAIN COVER, SHOCKS & LEG GUARD ====================
  const downT = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 1, 6), frameMat);
  alignLimb(downT, new THREE.Vector3(0, 0.72, -0.44), new THREE.Vector3(0, 0.36, -0.24));
  const spineT = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), frameMat);
  alignLimb(spineT, new THREE.Vector3(0, 0.72, -0.44), new THREE.Vector3(0, 0.65, 0.24));
  body.add(downT, spineT);

  for (const sx of [-0.11, 0.11]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.044, 0.56), silverMat);
    arm.position.set(sx, 0.31, 0.44);
    body.add(arm);

    // Classic chrome twin coil rear shock absorbers
    const topSh = new THREE.Vector3(sx * 1.15, 0.68, 0.52);
    const botSh = new THREE.Vector3(sx * 1.15, 0.32, 0.70);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), chromeMat);
    alignLimb(rod, topSh, botSh);
    body.add(rod);
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Vector3().lerpVectors(topSh, botSh, 0.22 + k * 0.12);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.005, 6, 10), chromeMat);
      coil.position.copy(sp);
      coil.rotation.x = Math.PI / 2 - 0.5;
      body.add(coil);
    }

    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.10, 6), tireMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 1.75, 0.30, 0.04);
    body.add(peg);
  }

  // Iconic full-enclosed silver Indian commuter REAR CHAIN COVER (left side!)
  const chainBox = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.135, 0.62), silverMat);
  chainBox.position.set(-0.105, 0.31, 0.44);
  const chainCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.052, 12), silverMat);
  chainCap.rotation.z = Math.PI / 2;
  chainCap.position.set(-0.105, 0.305, 0.70);
  body.add(chainBox, chainCap);

  // Classic curved chrome leg guard / crash guard
  for (const sx of [-1, 1]) {
    const cgV = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.36, 6), chromeMat);
    cgV.position.set(sx * 0.25, 0.46, -0.32);
    const cgT = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6), chromeMat);
    alignLimb(cgT, new THREE.Vector3(0, 0.63, -0.36), new THREE.Vector3(sx * 0.25, 0.63, -0.32));
    const cgB = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6), chromeMat);
    alignLimb(cgB, new THREE.Vector3(0, 0.30, -0.28), new THREE.Vector3(sx * 0.25, 0.29, -0.32));
    body.add(cgV, cgT, cgB);
  }

  // Thin rear fender (clean clearance over 0.315 m tire!)
  const rFender = new THREE.Mesh(
    makeCurvedFender(0.342, 0.018, 0.14, -Math.PI * 0.20, Math.PI * 0.66, 16),
    fenderMat
  );
  rFender.position.set(0, wR, 0.70);
  body.add(rFender);

  // ==================== SLENDER SPLENDOR+ TANK & "Splendor+" SIDE DECALS ====================
  const tankStations = [
    [-0.44, 0.79, 0.07, 0.055, 0.85, 0.92],
    [-0.32, 0.84, 0.155, 0.105, 0.72, 0.95],
    [-0.08, 0.82, 0.15, 0.10, 0.74, 0.95],
    [0.14, 0.77, 0.115, 0.075, 0.82, 0.95],
    [0.24, 0.74, 0.06, 0.04, 1, 1]
  ];
  body.add(new THREE.Mesh(makeLoftedShell(tankStations, isLite ? 10 : 14), paintMat));

  const splTankTex = isGhost
    ? null
    : getDecalTexture('splendor_tank_gfx', 256, 72, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        // Classic Hero red & silver angled swoosh stickers!
        ctx.fillStyle = '#c9252c';
        ctx.beginPath();
        ctx.moveTo(10, h * 0.68); ctx.lineTo(w - 16, h * 0.24); ctx.lineTo(w - 10, h * 0.42); ctx.lineTo(14, h * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#dce2ea';
        ctx.beginPath();
        ctx.moveTo(16, h * 0.84); ctx.lineTo(w - 10, h * 0.44); ctx.lineTo(w - 8, h * 0.56); ctx.lineTo(24, h * 0.94);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic bold 26px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HERO', w * 0.52, h * 0.32);
      });
  const splPanelTex = isGhost
    ? null
    : getDecalTexture('splendor_panel_gfx', 256, 80, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#181b22';
        ctx.beginPath();
        ctx.roundRect(4, 6, w - 8, h - 12, 14);
        ctx.fill();
        ctx.strokeStyle = '#c9252c';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic bold 34px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Splendor+', w / 2, h / 2 + 2);
      });

  const splTankMat = splTankTex ? new THREE.MeshBasicMaterial({ map: splTankTex, transparent: true, side: THREE.DoubleSide }) : redMat;
  const splPanelMat = splPanelTex ? new THREE.MeshBasicMaterial({ map: splPanelTex, transparent: true, side: THREE.DoubleSide }) : silverMat;

  for (const sx of [-1, 1]) {
    const tDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.10), splTankMat);
    tDecal.position.set(sx * 0.158, 0.825, -0.14);
    tDecal.rotation.y = sx * (Math.PI / 2);
    body.add(tDecal);

    // Classic trapezoidal Splendor+ utility side cover box
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.32), paintMat);
    panel.position.set(sx * 0.125, 0.62, 0.28);
    body.add(panel);

    const pDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.095), splPanelMat);
    pDecal.position.set(sx * 0.144, 0.62, 0.28);
    pDecal.rotation.y = sx * (Math.PI / 2);
    body.add(pDecal);
  }

  // ==================== SLANTED 97.2cc AIR-COOLED ENGINE + BLACK/CHROME MUFFLER ====================
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.22, 12), engineMat);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0, 0.34, -0.02);
  body.add(crank);
  // Slanted horizontal-ish 100cc cylinder barrel with cooling fins
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.11, 0.20), engineMat);
  barrel.position.set(0, 0.40, -0.19);
  barrel.rotation.x = 0.25;
  body.add(barrel);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.008, 0.16), silverMat);
    fin.position.set(0, 0.36 + i * 0.024, -0.18 - i * 0.01);
    fin.rotation.x = 0.25;
    body.add(fin);
  }

  // Right-side black cylindrical muffler + iconic brushed-chrome heat shield plate!
  const header = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1, 8), frameMat);
  alignLimb(header, new THREE.Vector3(0.06, 0.36, -0.26), new THREE.Vector3(0.165, 0.28, 0.16));
  const muff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.66, 10), frameMat);
  muff.rotation.x = Math.PI / 2 - 0.12;
  muff.position.set(0.175, 0.33, 0.50);
  const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.064, 0.44), chromeMat);
  heatShield.rotation.x = -0.12;
  heatShield.position.set(0.215, 0.335, 0.46);
  body.add(header, muff, heatShield);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.040, 0.32, 8), flameMat);
  flame.rotation.x = Math.PI / 2 - 0.12;
  flame.position.set(0.175, 0.37, 0.94);
  body.add(flame);

  // ==================== LONG FLAT BLACK SEAT + CHROME LUGGAGE CARRIER + SQUARE TAILLIGHT ====================
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.095, 0.68), seatMat);
  seat.position.set(0, 0.74, 0.42);
  const seatNose = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.20, 8), seatMat);
  seatNose.rotation.z = Math.PI / 2;
  seatNose.scale.set(0.55, 1.0, 1.1);
  seatNose.position.set(0, 0.74, 0.11);
  body.add(seat, seatNose);

  // Shiny chrome rear luggage carrier / grab rail rack (iconic Splendor+ silhouette from behind!)
  for (const sx of [-0.115, 0.115]) {
    const rSide = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.46, 6), chromeMat);
    rSide.rotation.x = Math.PI / 2;
    rSide.position.set(sx, 0.78, 0.72);
    body.add(rSide);
  }
  const rBack = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 6), chromeMat);
  rBack.rotation.z = Math.PI / 2;
  rBack.position.set(0, 0.78, 0.95);
  const rCross = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 6), chromeMat);
  rCross.rotation.z = Math.PI / 2;
  rCross.position.set(0, 0.78, 0.85);
  body.add(rBack, rCross);

  // Classic big square Hero taillight + amber indicators + rectangular white plate!
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.072, 0.036), tailMat);
  tailLens.position.set(0, 0.67, 0.96);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.10),
    isGhost ? mat(0x62ecff) : getPlate007Mat('white')
  );
  plate.position.set(0, 0.55, 0.986);
  plate.rotation.x = -0.22;
  body.add(tailLens, plate);
  for (const sx of [-0.145, 0.145]) {
    const rInd = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.032), mat(0xff8c1a, 0.3, 0.1, { emissive: 0x552800 }));
    rInd.position.set(sx, 0.66, 0.92);
    body.add(rInd);
  }

  let tailGlow = null;
  let tailPool = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tailGlow.scale.set(0.55, 0.38, 1);
    tailGlow.position.set(0, 0.67, 1.04);
    body.add(tailGlow);

    tailPool = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 3.4),
      new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })
    );
    tailPool.rotation.x = -Math.PI / 2;
    tailPool.position.set(0, 0.04, 1.8);
    body.add(tailPool);
  }

  // Headlight beam
  let headBeam = null;
  if (!isGhost && !isLite) {
    const poolGeo = new THREE.PlaneGeometry(6.4, 22);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffe6b0) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float w = mix(0.12, 0.46, vUv.y);
          float side = smoothstep(1.0, 0.15, abs(vUv.x - 0.5) / w);
          float along = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          gl_FragColor = vec4(uColor, side * along * 0.22);
        }
      `
    });
    headBeam = new THREE.Mesh(poolGeo, poolMat);
    headBeam.position.set(0, 0.045, -11.6);
    body.add(headBeam);
  }

  // ==================== CRISP UPRIGHT INDIAN COMMUTER RIDER ====================
  const riderPivot = new THREE.Group();
  body.add(riderPivot);

  const shirtMat = mat(spec.suitPrimary ?? 0x4b79a8, 0.72, 0.04);
  const pantMat = mat(0x232a36, 0.85, 0.02);
  const shoeMat = mat(0x1b1d22, 0.65, 0.08);
  const skinMat = mat(0xc78f66, 0.72, 0.02);
  const helmMat = mat(spec.helmetColor ?? 0xdfe4ea, 0.18, 0.35, { envMapIntensity: 1.35 });
  const visorMat = mat(0x18202c, 0.04, 0.90, { envMapIntensity: 1.4 });

  const thighGeo = makeMuscularLimb(0.076, 0.068, 0.054, 10);
  const shinGeo = makeMuscularLimb(0.056, 0.052, 0.042, 10);
  const uArmGeo = makeMuscularLimb(0.050, 0.046, 0.038, 10);
  const fArmGeo = makeMuscularLimb(0.040, 0.036, 0.028, 10);
  const torsoGeo = makeMuscularLimb(0.158, 0.142, 0.126, 12);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), pantMat);
  pelvis.scale.set(1.1, 0.72, 1.0);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.scale.set(1.14, 1.0, 0.78);
  const shCapL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), shirtMat);
  const shCapR = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), shirtMat);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 1, 8), skinMat);
  riderPivot.add(pelvis, torsoMesh, shCapL, shCapR, neck);

  // Clean silver/white commuter full-face/half-face helmet with flush visor
  const head = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 16), helmMat);
  shell.scale.set(0.94, 0.98, 1.04);
  const hBand = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.010, 6, 20, Math.PI * 0.85), redMat);
  hBand.rotation.y = Math.PI / 2;
  hBand.rotation.z = Math.PI * 0.075;
  const visorG = new THREE.SphereGeometry(0.131, 18, 10, Math.PI * 1.15, Math.PI * 0.70, Math.PI * 0.30, Math.PI * 0.25);
  const cVisor = new THREE.Mesh(visorG, visorMat);
  head.add(shell, hBand, cVisor);
  riderPivot.add(head);

  const uArmL = new THREE.Mesh(uArmGeo, shirtMat);
  const fArmL = new THREE.Mesh(fArmGeo, shirtMat);
  const uArmR = new THREE.Mesh(uArmGeo, shirtMat);
  const fArmR = new THREE.Mesh(fArmGeo, shirtMat);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 8), skinMat);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 8), skinMat);
  const thighL = new THREE.Mesh(thighGeo, pantMat);
  const shinL = new THREE.Mesh(shinGeo, pantMat);
  const thighR = new THREE.Mesh(thighGeo, pantMat);
  const shinR = new THREE.Mesh(shinGeo, pantMat);
  const shoeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.10, 4, 8), shoeMat); shoeL.rotation.x = Math.PI / 2;
  const shoeR = shoeL.clone();
  riderPivot.add(uArmL, fArmL, uArmR, fArmR, handL, handR, thighL, shinL, thighR, shinR, shoeL, shoeR);

  const hipPt = new THREE.Vector3();
  const shoulderPt = new THREE.Vector3();
  const neckTopPt = new THREE.Vector3();
  const handLPt = new THREE.Vector3(-0.30, 1.00, -0.44);
  const handRPt = new THREE.Vector3(0.30, 1.00, -0.44);
  const pegLPt = new THREE.Vector3(-0.20, 0.32, 0.04);
  const pegRPt = new THREE.Vector3(0.20, 0.32, 0.04);
  const _shL = new THREE.Vector3(), _shR = new THREE.Vector3();
  const _elbL = new THREE.Vector3(), _elbR = new THREE.Vector3();
  const _hipL = new THREE.Vector3(), _hipR = new THREE.Vector3();
  const _knL = new THREE.Vector3(), _knR = new THREE.Vector3();

  function solveCommuterPose(lean = 0) {
    const sway = Math.sin(lean) * 0.12;
    hipPt.set(sway * 0.5, 0.80, 0.25);
    shoulderPt.set(sway * 0.95, 1.22, 0.12);
    neckTopPt.set(sway, 1.30, 0.09);

    pelvis.position.copy(hipPt);
    alignLimb(torsoMesh, hipPt, shoulderPt);
    _shL.set(shoulderPt.x - 0.15, shoulderPt.y - 0.02, shoulderPt.z);
    _shR.set(shoulderPt.x + 0.15, shoulderPt.y - 0.02, shoulderPt.z);
    shCapL.position.copy(_shL);
    shCapR.position.copy(_shR);
    alignLimb(neck, shoulderPt, neckTopPt);
    head.position.set(neckTopPt.x, neckTopPt.y + 0.088, neckTopPt.z - 0.01);
    head.rotation.set(0.05, -lean * 0.3, -lean * 0.18);

    _elbL.set(_shL.x - 0.09, (_shL.y + handLPt.y) * 0.5 - 0.06, (_shL.z + handLPt.z) * 0.5 + 0.03);
    _elbR.set(_shR.x + 0.09, (_shR.y + handRPt.y) * 0.5 - 0.06, (_shR.z + handRPt.z) * 0.5 + 0.03);
    handL.position.copy(handLPt);
    handR.position.copy(handRPt);
    alignLimb(uArmL, _shL, _elbL);
    alignLimb(fArmL, _elbL, handLPt);
    alignLimb(uArmR, _shR, _elbR);
    alignLimb(fArmR, _elbR, handRPt);

    _hipL.set(hipPt.x - 0.115, hipPt.y - 0.02, hipPt.z - 0.04);
    _hipR.set(hipPt.x + 0.115, hipPt.y - 0.02, hipPt.z - 0.04);
    _knL.set(-0.20, 0.62, -0.07);
    _knR.set(0.20, 0.62, -0.07);
    shoeL.position.copy(pegLPt);
    shoeR.position.copy(pegRPt);
    alignLimb(thighL, _hipL, _knL);
    alignLimb(shinL, _knL, pegLPt);
    alignLimb(thighR, _hipR, _knR);
    alignLimb(shinR, _knR, pegRPt);
  }

  solveCommuterPose(0);

  return {
    root, leanPivot, pitchPivot, body, steerPivot, frontWheel, rearWheel,
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,

    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch;
      steerPivot.rotation.y = steer * 0.24;
      frontWheel.rotation.x = -wheelSpin;
      rearWheel.rotation.x = -wheelSpin;
      solveCommuterPose(lean);
      if (shadowMesh) {
        shadowMesh.position.x = Math.sin(lean) * 0.18;
        shadowMesh.material.opacity = Math.max(0.30, 0.68 - Math.abs(pitch) * 0.6);
      }
      if (!isGhost && tailGlow) {
        tailGlow.material.opacity = 0.36 + brake * 0.64;
        tailGlow.scale.set(0.50 + brake * 0.55, 0.34 + brake * 0.38, 1);
        tailMat.color.setHex(brake > 0.15 ? 0xff4532 : 0xcc1f18);
        if (tailPool) tailPool.material.opacity = 0.18 + brake * 0.45;
      }
      const flameStrength = Math.max(boost, pop);
      if (flameStrength > 0.04 && !isGhost) {
        flameMat.opacity = Math.min(0.6, flameStrength * 0.65);
        flame.scale.set(1, 0.5 + flameStrength * 0.7, 1);
        flame.visible = true;
      } else {
        flame.visible = false;
      }
    }
  };
}

/**
 * Authentic Baja / Desert Off-Road Dune Buggy (4-wheel tubular roll-cage vehicle!).
 * Features wide knobby rear tires, narrower steered front tires, gold beadlock rims,
 * visible A-arm suspension + red coil-over shocks, Baja orange sculpted body tub & hood,
 * matte black steel roll cage, 4-pod roof LED light bar, exposed rear flat-4 engine,
 * twin upturned chrome stinger exhaust pipes, bucket seats, steering wheel, and rally driver!
 */
function createBuggyRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.90);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.90);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.25, m = 0.42, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color ?? 0xe6841c, 0.24, 0.32, { envMapIntensity: 1.3 });
  const cageMat = mat(spec.accent ?? 0x1d2228, 0.46, 0.68, { envMapIntensity: 1.1 });
  const frameMat = mat(spec.frameColor ?? 0x20252c, 0.42, 0.58);
  const goldMat = mat(spec.wheelRim ?? 0xe8b238, 0.22, 0.85, { envMapIntensity: 1.35 });
  const shockMat = mat(spec.forkColor ?? 0xde4528, 0.30, 0.55);
  const metalMat = mat(0xcad2dc, 0.22, 0.92, { envMapIntensity: 1.4 });
  const tireMat = mat(0x14161a, 0.94, 0.03);
  const seatMat = mat(0x1c2026, 0.82, 0.06);
  const lampMat = isGhost ? mat(0x62ecff) : new THREE.MeshBasicMaterial({ color: 0xfff6dc });

  // Ground contact shadow (wide 4-wheel footprint!)
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.3),
      new THREE.MeshBasicMaterial({
        map: _shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // ==================== 4 CHUNKY KNOBBY OFF-ROAD WHEELS W/ GOLD BEADLOCKS ====================
  const makeBuggyWheel = (width, radius) => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, isLite ? 14 : 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    g.add(tire);
    // Subtle chunky sidewall tread blocks
    if (!isLite) {
      const treadGeo = new THREE.BoxGeometry(width * 0.96, 0.036, 0.068);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tr = new THREE.Mesh(treadGeo, tireMat);
        tr.position.set(0, Math.cos(a) * (radius + 0.008), Math.sin(a) * (radius + 0.008));
        tr.rotation.x = a;
        g.add(tr);
      }
    }
    // Recessed wheel barrel + gold beadlock ring + 5-spoke center
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.012, 14), cageMat);
    rim.rotation.z = Math.PI / 2;
    g.add(rim);
    const bead = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.54, 0.022, 6, 16), goldMat);
    bead.rotation.y = Math.PI / 2;
    bead.position.x = width * 0.51;
    const beadIn = bead.clone();
    beadIn.position.x = -width * 0.51;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, width + 0.03, 10), goldMat);
    hub.rotation.z = Math.PI / 2;
    g.add(bead, beadIn, hub);
    return g;
  };

  const rRad = 0.39, fRad = 0.34;
  const rTrack = 0.88, fTrack = 0.82;
  const rZ = 0.88, fZ = -0.92;

  const rearL = makeBuggyWheel(0.28, rRad);
  rearL.position.set(-rTrack, rRad, rZ);
  const rearR = makeBuggyWheel(0.28, rRad);
  rearR.position.set(rTrack, rRad, rZ);
  body.add(rearL, rearR);

  const steerPivotL = new THREE.Group();
  steerPivotL.position.set(-fTrack, fRad, fZ);
  const frontL = makeBuggyWheel(0.21, fRad);
  steerPivotL.add(frontL);
  const steerPivotR = new THREE.Group();
  steerPivotR.position.set(fTrack, fRad, fZ);
  const frontR = makeBuggyWheel(0.21, fRad);
  steerPivotR.add(frontR);
  body.add(steerPivotL, steerPivotR);

  // ==================== LONG-TRAVEL WISHBONE SUSPENSION & RED COIL-OVER SHOCKS ====================
  const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
  const addTube = (p1, p2, m = cageMat, thick = 1.0) => {
    const t = new THREE.Mesh(tubeGeo, m);
    alignLimb(t, p1, p2);
    t.scale.x *= thick;
    t.scale.z *= thick;
    body.add(t);
    return t;
  };

  for (const sx of [-1, 1]) {
    // Front A-arms & red coil-over shock
    addTube(new THREE.Vector3(sx * 0.30, 0.34, fZ - 0.14), new THREE.Vector3(sx * fTrack, fRad - 0.04, fZ), frameMat, 1.05);
    addTube(new THREE.Vector3(sx * 0.30, 0.34, fZ + 0.16), new THREE.Vector3(sx * fTrack, fRad - 0.04, fZ), frameMat, 1.05);
    addTube(new THREE.Vector3(sx * 0.34, 0.56, fZ), new THREE.Vector3(sx * fTrack, fRad + 0.08, fZ), frameMat, 0.85);
    addTube(new THREE.Vector3(sx * 0.42, 0.78, fZ + 0.02), new THREE.Vector3(sx * (fTrack - 0.14), fRad + 0.02, fZ), shockMat, 1.25);

    // Rear trailing arms & beefy red coil-over shock
    addTube(new THREE.Vector3(sx * 0.38, 0.32, 0.25), new THREE.Vector3(sx * (rTrack - 0.12), rRad, rZ), frameMat, 1.25);
    addTube(new THREE.Vector3(sx * 0.46, 0.88, rZ - 0.10), new THREE.Vector3(sx * (rTrack - 0.16), rRad + 0.04, rZ), shockMat, 1.4);

    // Side rock-slider nerf bar
    addTube(new THREE.Vector3(sx * 0.62, 0.34, -0.50), new THREE.Vector3(sx * 0.62, 0.34, 0.52), cageMat, 1.15);
    addTube(new THREE.Vector3(sx * 0.48, 0.34, -0.50), new THREE.Vector3(sx * 0.62, 0.34, -0.50), cageMat, 1.0);
    addTube(new THREE.Vector3(sx * 0.48, 0.34, 0.52), new THREE.Vector3(sx * 0.62, 0.34, 0.52), cageMat, 1.0);
  }

  // ==================== SCULPTED BAJA DESERT ORANGE BODY TUB & HOOD ====================
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.10, 1.88), frameMat);
  floorPan.position.set(0, 0.32, 0.0);
  body.add(floorPan);

  // Sloped nose hood + center vent
  const hoodStations = [
    [-1.16, 0.58, 0.28, 0.07, 0.9, 0.9],
    [-0.86, 0.66, 0.44, 0.12, 0.82, 0.95],
    [-0.44, 0.74, 0.50, 0.13, 0.84, 0.95],
    [-0.28, 0.73, 0.48, 0.12, 0.9, 0.95]
  ];
  body.add(new THREE.Mesh(makeLoftedShell(hoodStations, isLite ? 8 : 12), paintMat));

  // Side sculpted door/body flanks + racing #007 badge!
  const b88Tex = isGhost
    ? null
    : getDecalTexture('buggy_007_side', 128, 72, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#1b1f26';
        ctx.beginPath();
        ctx.roundRect(8, 8, w - 16, h - 16, 10);
        ctx.fill();
        ctx.strokeStyle = '#f4a34c';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic 900 38px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('007', w / 2, h / 2 + 2);
      });
  const b88Mat = b88Tex ? new THREE.MeshBasicMaterial({ map: b88Tex, transparent: true, side: THREE.DoubleSide }) : goldMat;

  for (const sx of [-1, 1]) {
    const flank = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.30, 1.32), paintMat);
    flank.position.set(sx * 0.51, 0.50, -0.02);
    body.add(flank);
    if (!isGhost) {
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), b88Mat);
      badge.position.set(sx * 0.556, 0.52, -0.06);
      badge.rotation.y = sx * (Math.PI / 2);
      body.add(badge);
    }
    // Swept rear side fender cowling
    const rPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.54), paintMat);
    rPod.position.set(sx * 0.56, 0.72, 0.76);
    body.add(rPod);
  }

  // Front tubular bull-bar bumper + twin round off-road headlights!
  addTube(new THREE.Vector3(-0.44, 0.50, -1.24), new THREE.Vector3(0.44, 0.50, -1.24), cageMat, 1.3);
  addTube(new THREE.Vector3(-0.34, 0.34, -1.16), new THREE.Vector3(-0.36, 0.50, -1.24), cageMat, 1.0);
  addTube(new THREE.Vector3(0.34, 0.34, -1.16), new THREE.Vector3(0.36, 0.50, -1.24), cageMat, 1.0);
  for (const sx of [-0.24, 0.24]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.09, 12), cageMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 0.62, -1.19);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.068, 12), lampMat);
    lens.rotation.y = Math.PI;
    lens.position.set(sx, 0.62, -1.238);
    body.add(pod, lens);
  }

  // ==================== FULL TUBULAR STEEL ROLL CAGE + ROOF LED LIGHT BAR ====================
  for (const sx of [-0.46, 0.46]) {
    // A-pillar swept back from dash to roof
    addTube(new THREE.Vector3(sx, 0.76, -0.34), new THREE.Vector3(sx * 0.90, 1.44, 0.08), cageMat, 1.25);
    // Roof rail
    addTube(new THREE.Vector3(sx * 0.90, 1.44, 0.08), new THREE.Vector3(sx * 0.90, 1.44, 0.56), cageMat, 1.25);
    // B-pillar down behind seats
    addTube(new THREE.Vector3(sx * 0.90, 1.44, 0.56), new THREE.Vector3(sx, 0.38, 0.62), cageMat, 1.25);
    // Rear engine diagonal brace down to back bumper
    addTube(new THREE.Vector3(sx * 0.90, 1.44, 0.56), new THREE.Vector3(sx * 0.92, 0.62, 1.18), cageMat, 1.15);
  }
  // Cross bars + rear X-brace
  addTube(new THREE.Vector3(-0.42, 1.44, 0.08), new THREE.Vector3(0.42, 1.44, 0.08), cageMat, 1.25);
  addTube(new THREE.Vector3(-0.42, 1.44, 0.56), new THREE.Vector3(0.42, 1.44, 0.56), cageMat, 1.25);
  addTube(new THREE.Vector3(-0.42, 1.44, 0.56), new THREE.Vector3(0.42, 0.62, 1.18), cageMat, 0.95);
  addTube(new THREE.Vector3(0.42, 1.44, 0.56), new THREE.Vector3(-0.42, 0.62, 1.18), cageMat, 0.95);
  addTube(new THREE.Vector3(-0.48, 0.56, 1.20), new THREE.Vector3(0.48, 0.56, 1.20), cageMat, 1.35);

  // Subtle painted Baja roof visor panel
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.036, 0.52), paintMat);
  roof.position.set(0, 1.46, 0.32);
  body.add(roof);

  // 4-pod roof rally LED spotlight bar!
  const lBarBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.07), cageMat);
  lBarBase.position.set(0, 1.50, 0.08);
  body.add(lBarBase);
  for (const lx of [-0.27, -0.09, 0.09, 0.27]) {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.06, 10), cageMat);
    spot.rotation.x = Math.PI / 2;
    spot.position.set(lx, 1.535, 0.06);
    const lLens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 10), lampMat);
    lLens.rotation.y = Math.PI;
    lLens.position.set(lx, 1.535, 0.028);
    body.add(spot, lLens);
  }

  // ==================== EXPOSED REAR FLAT-4 BAJA ENGINE & TWIN STINGER EXHAUST ====================
  const engBlock = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.30, 0.42), metalMat);
  engBlock.position.set(0, 0.54, 0.96);
  const fanHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), paintMat);
  fanHousing.position.set(0, 0.72, 0.92);
  body.add(engBlock, fanHousing);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38d0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.55, 8), flameMat);
  flame.rotation.x = Math.PI / 2 - 0.35;
  flame.position.set(0, 0.86, 1.44);
  body.add(flame);

  for (const sx of [-0.17, 0.17]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.48, 8), metalMat);
    pipe.rotation.x = Math.PI / 2 - 0.35;
    pipe.position.set(sx, 0.72, 1.16);
    body.add(pipe);
  }

  // Wide rear LED brake light bar across roll cage!
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.068, 0.045), tailMat);
  tailBar.position.set(0, 1.10, 0.84);
  body.add(tailBar);
  if (!isGhost) {
    const bPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), getPlate007Mat('white'));
    bPlate.position.set(0, 0.56, 1.24);
    body.add(bPlate);
  }

  let tailGlow = null;
  let tailPool = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tailGlow.scale.set(1.25, 0.48, 1);
    tailGlow.position.set(0, 1.10, 0.92);
    body.add(tailGlow);

    tailPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.2),
      new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })
    );
    tailPool.rotation.x = -Math.PI / 2;
    tailPool.position.set(0, 0.04, 2.1);
    body.add(tailPool);
  }

  // Bright wide rally headlight pool on road
  let headBeam = null;
  if (!isGhost && !isLite) {
    const poolGeo = new THREE.PlaneGeometry(9.2, 30);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xfff0ca) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float w = mix(0.18, 0.50, vUv.y);
          float side = smoothstep(1.0, 0.14, abs(vUv.x - 0.5) / w);
          float along = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
          gl_FragColor = vec4(uColor, side * along * 0.28);
        }
      `
    });
    headBeam = new THREE.Mesh(poolGeo, poolMat);
    headBeam.position.set(0, 0.045, -16.0);
    body.add(headBeam);
  }

  // ==================== TWIN BUCKET SEATS, STEERING WHEEL & RALLY DRIVER ====================
  for (const sx of [-0.23, 0.23]) {
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.38), seatMat);
    sBase.position.set(sx, 0.42, 0.22);
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.09), seatMat);
    sBack.position.set(sx, 0.72, 0.42);
    sBack.rotation.x = -0.18;
    body.add(sBase, sBack);
  }

  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0x38d0ff });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.12), cageMat);
  dash.position.set(0, 0.76, -0.32);
  body.add(dash);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 8, 16), cageMat);
  steerWheel.position.set(-0.22, 0.80, -0.18);
  steerWheel.rotation.x = -0.38;
  body.add(steerWheel);

  const riderPivot = new THREE.Group();
  body.add(riderPivot);

  const suitMat = mat(spec.suitPrimary ?? 0x2e4e6e, 0.58, 0.08);
  const helmMat = mat(spec.helmetColor ?? 0xf4f2eb, 0.16, 0.35, { envMapIntensity: 1.35 });
  const visorMat = mat(spec.helmetVisor ?? 0x141922, 0.04, 0.90);

  const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.22), suitMat);
  dTorso.position.set(-0.22, 0.74, 0.26);
  dTorso.rotation.x = -0.14;
  const dHead = new THREE.Group();
  const hShell = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), helmMat);
  hShell.scale.set(0.95, 0.98, 1.04);
  const hVisor = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 10, Math.PI * 1.15, Math.PI * 0.70, Math.PI * 0.30, Math.PI * 0.25), visorMat);
  const hStripe = new THREE.Mesh(new THREE.TorusGeometry(0.123, 0.011, 6, 18, Math.PI * 0.88), paintMat);
  hStripe.rotation.y = Math.PI / 2;
  hStripe.rotation.z = Math.PI * 0.06;
  dHead.add(hShell, hVisor, hStripe);
  dHead.position.set(-0.22, 1.08, 0.22);
  const armGeo = makeMuscularLimb(0.048, 0.042, 0.036, 8);
  const armL = new THREE.Mesh(armGeo, suitMat);
  alignLimb(armL, new THREE.Vector3(-0.37, 0.88, 0.22), new THREE.Vector3(-0.34, 0.81, -0.14));
  const armR = new THREE.Mesh(armGeo, suitMat);
  alignLimb(armR, new THREE.Vector3(-0.07, 0.88, 0.22), new THREE.Vector3(-0.10, 0.81, -0.14));
  riderPivot.add(dTorso, dHead, armL, armR);

  return {
    root,
    leanPivot,
    pitchPivot,
    body,
    steerPivot: steerWheel,
    frontWheel: frontL,
    rearWheel: rearL,
    riderPivot,
    shadowMesh,
    tailMat,
    tailGlow,
    flame,
    flameMat,
    dashMat,
    headBeam,

    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      // Subtle realistic 4-wheel body roll instead of motorcycle lean!
      leanPivot.rotation.z = -lean * 0.9;
      pitchPivot.rotation.x = pitch;
      steerPivotL.rotation.y = steer * 0.34;
      steerPivotR.rotation.y = steer * 0.34;
      steerWheel.rotation.z = steer * -0.9;
      frontL.rotation.x = -wheelSpin;
      frontR.rotation.x = -wheelSpin;
      rearL.rotation.x = -wheelSpin;
      rearR.rotation.x = -wheelSpin;

      if (shadowMesh) {
        shadowMesh.material.opacity = Math.max(0.42, 0.72 - Math.abs(pitch) * 0.5);
      }
      if (!isGhost && tailGlow) {
        tailGlow.material.opacity = 0.38 + brake * 0.62;
        tailGlow.scale.set(1.1 + brake * 0.45, 0.42 + brake * 0.32, 1);
        tailMat.color.setHex(brake > 0.15 ? 0xff4532 : 0xcc1f18);
        if (tailPool) tailPool.material.opacity = 0.20 + brake * 0.50;
      }
      const flameStrength = Math.max(boost, pop);
      if (flameStrength > 0.04 && !isGhost) {
        flameMat.opacity = Math.min(0.85, flameStrength);
        flameMat.color.setHex(boost > pop ? 0x38d0ff : 0xffaa44);
        flame.scale.set(1, 0.6 + flameStrength * 0.85, 1);
        flame.visible = true;
      } else {
        flame.visible = false;
      }
    }
  };
}

/**
 * Iconic Indian Bajaj RE 3-Wheel Auto-Rickshaw (Green lower body + Yellow nose/canopy!)
 */
function createAutoRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.82);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.82);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.28, m = 0.35, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const greenMat = mat(spec.color ?? 0x0f6b3a, 0.26, 0.28, { envMapIntensity: 1.25 });
  const yellowMat = mat(spec.accent ?? 0xf4c41c, 0.28, 0.22, { envMapIntensity: 1.2 });
  const canopyMat = mat(0x1e2228, 0.90, 0.04, { side: THREE.DoubleSide });
  const chromeMat = mat(0xe4eaf2, 0.14, 0.95);
  const frameMat = mat(0x1a1e24, 0.48, 0.55);
  const tireMat = mat(0x14161a, 0.92, 0.03);
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({ color: 0x8cc2e0, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  const lampMat = isGhost ? mat(0x62ecff) : new THREE.MeshBasicMaterial({ color: 0xfff5d6 });

  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 3.0),
      new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // 3 small chunky 8" auto-rickshaw wheels
  const makeAutoWheel = () => {
    const g = new THREE.Group();
    const r = 0.22, w = 0.11;
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.35, w * 0.44, 8, 16), tireMat);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w * 0.58, 12), mat(0xcfd6de, 0.28, 0.75));
    rim.rotation.z = Math.PI / 2;
    g.add(tire, rim);
    return g;
  };
  const rearL = makeAutoWheel(); rearL.position.set(-0.56, 0.22, 0.74);
  const rearR = makeAutoWheel(); rearR.position.set(0.56, 0.22, 0.74);
  body.add(rearL, rearR);

  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.46, -0.84);
  const frontW = makeAutoWheel(); frontW.position.set(0, -0.24, -0.02);
  const fFork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 8), frameMat);
  fFork.position.set(0, -0.06, 0.0);
  const fFender = new THREE.Mesh(makeCurvedFender(0.255, 0.018, 0.15, -Math.PI * 0.35, Math.PI * 0.72, 12), yellowMat);
  fFender.position.set(0, -0.24, -0.02);
  steerPivot.add(frontW, fFork, fFender);
  body.add(steerPivot);

  // Lower chassis floor & iconic green/yellow sheet-metal body tub
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 2.04), frameMat);
  floor.position.set(0, 0.28, 0.06);
  const rearTub = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.56, 1.06), greenMat);
  rearTub.position.set(0, 0.60, 0.55);
  const yellowBand = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.12, 1.08), yellowMat);
  yellowBand.position.set(0, 0.90, 0.55);
  // Sloped iconic green+yellow front nose shield!
  const noseLow = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.58, 0.56), greenMat);
  noseLow.position.set(0, 0.58, -0.68);
  const noseTrim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.58), yellowMat);
  noseTrim.position.set(0, 0.92, -0.68);
  const frontGuard = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.055, 0.055), frameMat);
  frontGuard.position.set(0, 0.38, -1.04);
  body.add(floor, rearTub, yellowBand, noseLow, noseTrim, frontGuard);

  // Side lower trim skirts
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.92), greenMat);
    skirt.position.set(sx * 0.62, 0.38, -0.10);
    body.add(skirt);
  }

  // Round front headlight + amber indicators
  const hlPod = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.08, 14), chromeMat);
  hlPod.rotation.x = Math.PI / 2; hlPod.position.set(0, 0.64, -0.97);
  const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 14), lampMat);
  hlLens.rotation.y = Math.PI; hlLens.position.set(0, 0.64, -1.012);
  body.add(hlPod, hlLens);
  for (const sx of [-0.42, 0.42]) {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), mat(0xff9218, 0.3, 0.1, { emissive: 0x552600 }));
    ind.position.set(sx, 0.66, -0.97);
    body.add(ind);
  }

  // Panoramic clear front windshield + frame + single wiper blade!
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.045), yellowMat);
  wsFrame.position.set(0, 1.24, -0.56);
  wsFrame.rotation.x = 0.18;
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 0.055), glassMat);
  wsGlass.position.set(0, 1.24, -0.56);
  wsGlass.rotation.x = 0.18;
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.02), frameMat);
  wiper.position.set(0.06, 1.15, -0.60);
  wiper.rotation.set(0.18, 0, 0.42);
  body.add(wsFrame, wsGlass, wiper);

  // Iconic rounded black canvas canopy top spanning cleanly from front windshield to rear wall!
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 1.72), canopyMat);
  canopy.position.set(0, 1.56, 0.24);
  const canopyCrown = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 1.66), canopyMat);
  canopyCrown.position.set(0, 1.66, 0.24);
  const rearCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.62, 0.08), yellowMat);
  rearCanopy.position.set(0, 1.24, 1.06);
  body.add(canopy, canopyCrown, rearCanopy);
  for (const sx of [-0.56, 0.56]) {
    const pFront = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.56, 6), yellowMat);
    pFront.position.set(sx, 1.32, -0.58);
    const pMid = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.64, 6), yellowMat);
    pMid.position.set(sx, 1.26, 0.02);
    const pBack = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 6), yellowMat);
    pBack.position.set(sx, 1.26, 1.02);
    body.add(pFront, pMid, pBack);
  }

  // Rear "AUTO" plate + green/yellow back panel + taillights!
  if (!isGhost) {
    const autoTex = getDecalTexture('auto_back_plate', 256, 80, (ctx, w, h) => {
      ctx.fillStyle = '#0f6b3a'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f4c41c'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f4c41c'; ctx.font = 'bold 34px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('AUTO · RE', w / 2, h / 2 + 2);
    });
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.24), new THREE.MeshBasicMaterial({ map: autoTex }));
    backSign.position.set(0, 0.62, 1.09);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.18), getPlate007Mat('yellow'));
    plate.position.set(0, 0.39, 1.096);
    body.add(backSign, plate);
  }

  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  for (const sx of [-0.46, 0.46]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.03), tailMat);
    tl.position.set(sx, 0.58, 1.09);
    body.add(tl);
  }

  let tailGlow = null, tailPool = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    tailGlow.scale.set(1.3, 0.45, 1); tailGlow.position.set(0, 0.58, 1.15);
    body.add(tailGlow);
    tailPool = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.6), new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }));
    tailPool.rotation.x = -Math.PI / 2; tailPool.position.set(0, 0.04, 2.0);
    body.add(tailPool);
  }

  // Driver seat + bench + driver silhouette inside cab
  const riderPivot = new THREE.Group();
  const dSeat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.34), frameMat);
  dSeat.position.set(0, 0.46, -0.18);
  const pBench = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 0.44), frameMat);
  pBench.position.set(0, 0.52, 0.62);
  const shirtMat = mat(spec.suitPrimary ?? 0xc29e68, 0.72, 0.04);
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.20), shirtMat);
  dBody.position.set(0, 0.80, -0.16);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mat(0xc78f66, 0.72, 0.02));
  dHead.position.set(0, 1.12, -0.18);
  riderPivot.add(dBody, dHead);
  body.add(dSeat, pBench, riderPivot);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 8), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(-0.22, 0.24, 1.24);
  body.add(flame);

  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xffdc70 });
  let headBeam = null;
  if (!isGhost && !isLite) {
    const pGeo = new THREE.PlaneGeometry(7.2, 24); pGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(pGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffe6b0) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.12,0.48,vUv.y); float s=smoothstep(1.0,0.14,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.18,vUv.y); gl_FragColor=vec4(uColor,s*a*0.24); }`
    }));
    headBeam.position.set(0, 0.045, -13.0);
    body.add(headBeam);
  }

  return {
    root, leanPivot, pitchPivot, body, steerPivot, frontWheel: frontW, rearWheel: rearL,
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean * 0.9;
      pitchPivot.rotation.x = pitch;
      steerPivot.rotation.y = steer * 0.36;
      frontW.rotation.x = -wheelSpin;
      rearL.rotation.x = -wheelSpin;
      rearR.rotation.x = -wheelSpin;
      if (shadowMesh) shadowMesh.material.opacity = Math.max(0.45, 0.72 - Math.abs(pitch) * 0.5);
      if (!isGhost && tailGlow) {
        tailGlow.material.opacity = 0.36 + brake * 0.64;
        tailMat.color.setHex(brake > 0.15 ? 0xff4532 : 0xcc1f18);
        if (tailPool) tailPool.material.opacity = 0.18 + brake * 0.45;
      }
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.04 && !isGhost;
      if (flame.visible) { flameMat.opacity = Math.min(0.65, fs); flame.scale.set(1, 0.5 + fs * 0.8, 1); }
    }
  };
}

/**
 * Royal Heritage Wooden Horse Buggy / Carriage with an animated galloping chestnut horse!
 */
function createCarriageRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 1.0);
  const body = new THREE.Group();
  body.position.set(0, 0, -1.0);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.42, m = 0.25, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const woodMat = mat(spec.color ?? 0x6b1d24, 0.36, 0.16, { envMapIntensity: 1.15 });
  const brassMat = mat(spec.accent ?? 0xd8a642, 0.22, 0.88, { envMapIntensity: 1.4 });
  const spokeMat = mat(0x6e4324, 0.65, 0.08);
  const ironMat = mat(0x1e1e20, 0.55, 0.65);
  const canopyMat = mat(0x1c181a, 0.88, 0.04, { side: THREE.DoubleSide });
  const seatMat = mat(0x8e242c, 0.72, 0.05);
  const horseMat = mat(0x6d3b1e, 0.76, 0.03);
  const maneMat = mat(0x1b1410, 0.90, 0.02);
  const lampMat = isGhost ? mat(0x62ecff) : new THREE.MeshBasicMaterial({ color: 0xffe09c });

  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.2),
      new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, 0.025, -0.35);
    root.add(shadowMesh);
  }

  // Tall classic spoked hardwood carriage wheels with iron rims!
  const makeCarriageWheel = (r) => {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.028, 6, 20), ironMat);
    rim.rotation.y = Math.PI / 2;
    const felloe = new THREE.Mesh(new THREE.TorusGeometry(r - 0.025, 0.022, 6, 20), spokeMat);
    felloe.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 10), brassMat);
    hub.rotation.z = Math.PI / 2;
    const spGeo = new THREE.CylinderGeometry(0.012, 0.014, r * 1.92, 5);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(spGeo, spokeMat);
      sp.rotation.x = (i / 6) * Math.PI;
      g.add(sp);
    }
    g.add(rim, felloe, hub);
    return g;
  };
  const rR = 0.56, fR = 0.44;
  const rearL = makeCarriageWheel(rR); rearL.position.set(-0.78, rR, 1.05);
  const rearR = makeCarriageWheel(rR); rearR.position.set(0.78, rR, 1.05);
  const frontL = makeCarriageWheel(fR); frontL.position.set(-0.74, fR, -0.10);
  const frontR = makeCarriageWheel(fR); frontR.position.set(0.74, fR, -0.10);
  body.add(rearL, rearR, frontL, frontR);

  // Axles & ornate burgundy carriage body
  const rAx = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.62, 6), ironMat);
  rAx.rotation.z = Math.PI / 2; rAx.position.set(0, rR, 1.05);
  const fAx = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.54, 6), ironMat);
  fAx.rotation.z = Math.PI / 2; fAx.position.set(0, fR, -0.10);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.52, 1.55), woodMat);
  tub.position.set(0, 0.84, 0.62);
  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.06, 1.59), brassMat);
  brassTrim.position.set(0, 1.08, 0.62);
  const pSeat = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.22, 0.56), seatMat);
  pSeat.position.set(0, 1.06, 1.04);
  const pBack = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.52, 0.14), seatMat);
  pBack.position.set(0, 1.38, 1.30);
  const footBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.52), woodMat);
  footBox.position.set(0, 0.86, -0.14);
  body.add(rAx, fAx, tub, brassTrim, pSeat, pBack, footBox);

  // Arched folding heritage buggy canopy (flush across rear seat!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 1.02), canopyMat);
  roof.position.set(0, 1.74, 0.96);
  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.09, 0.94), canopyMat);
  roofCrown.position.set(0, 1.84, 0.96);
  body.add(roof, roofCrown);
  for (const sx of [-0.64, 0.64]) {
    const pF = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 6), brassMat);
    pF.position.set(sx, 1.40, 0.54);
    const pB = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 6), brassMat);
    pB.position.set(sx, 1.40, 1.38);
    body.add(pF, pB);
  }

  // Warm glowing brass coach lanterns
  for (const sx of [-0.72, 0.72]) {
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 8), lampMat);
    lan.position.set(sx, 1.24, -0.04);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 8), brassMat);
    cap.position.set(sx, 1.34, -0.04);
    body.add(lan, cap);
  }

  // Coachman seated up front
  const riderPivot = new THREE.Group();
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.22), mat(0x243448, 0.65, 0.06));
  cBody.position.set(0, 1.24, -0.04);
  const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(0xc7926b, 0.72, 0.02));
  cHead.position.set(0, 1.54, -0.04);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 12), ironMat);
  hatBrim.position.set(0, 1.63, -0.04);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 12), ironMat);
  hatTop.position.set(0, 1.71, -0.04);
  riderPivot.add(cBody, cHead, hatBrim, hatTop);
  body.add(riderPivot);

  // Twin wooden hitch shafts connecting carriage to the horse!
  for (const sx of [-0.36, 0.36]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), spokeMat);
    alignLimb(shaft, new THREE.Vector3(sx, 0.76, -0.26), new THREE.Vector3(sx * 0.92, 0.96, -1.78));
    body.add(shaft);
  }

  // ==================== ANIMATED GALLOPING CHESTNUT HORSE ====================
  const horse = new THREE.Group();
  horse.position.set(0, 0, -1.68);
  body.add(horse);

  const hBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.88, 6, 12), horseMat);
  hBody.rotation.x = Math.PI / 2; hBody.position.set(0, 1.12, 0);
  const hNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.21, 0.58, 10), horseMat);
  hNeck.rotation.x = -0.52; hNeck.position.set(0, 1.44, -0.52);
  // Naturally sculpted forward-angled horse head & tapered muzzle!
  const hHead = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.26, 6, 10), horseMat);
  hHead.rotation.x = 1.02; hHead.position.set(0, 1.64, -0.82);
  const hMane = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.11), maneMat);
  hMane.rotation.x = -0.52; hMane.position.set(0, 1.50, -0.44);
  const hTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.58, 8), maneMat);
  hTail.rotation.x = -0.35; hTail.position.set(0, 0.98, 0.70);
  horse.add(hBody, hNeck, hHead, hMane, hTail);
  for (const sx of [-0.072, 0.072]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.10, 6), horseMat);
    ear.position.set(sx, 1.80, -0.68);
    horse.add(ear);
  }
  // Leather harness strap & reins connecting bridle back to coachman
  for (const sx of [-0.12, 0.12]) {
    const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 5), maneMat);
    alignLimb(rein, new THREE.Vector3(sx, 1.60, -0.86), new THREE.Vector3(sx * 1.4, 1.24, 1.52));
    horse.add(rein);
  }

  // 4 articulated pivoting legs that trot/gallop smoothly!
  const makeLeg = (x, z) => {
    const piv = new THREE.Group();
    piv.position.set(x, 1.02, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.54, 8), horseMat);
    upper.position.y = -0.27;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.48, 8), horseMat);
    lower.position.y = -0.72;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.08, 8), maneMat);
    hoof.position.y = -0.98;
    piv.add(upper, lower, hoof);
    horse.add(piv);
    return piv;
  };
  const legFL = makeLeg(-0.18, -0.42);
  const legFR = makeLeg(0.18, -0.42);
  const legBL = makeLeg(-0.19, 0.40);
  const legBR = makeLeg(0.19, 0.40);

  // Subtle rear brass lamp glow & placeholders
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff3b22 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.04), tailMat);
  tailL.position.set(-0.56, 0.90, 1.40);
  const tailR = tailL.clone(); tailR.position.x = 0.56;
  body.add(tailL, tailR);
  if (!isGhost) {
    const cPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.19), getPlate007Mat('vintage'));
    cPlate.position.set(0, 0.88, 1.41);
    body.add(cPlate);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), flameMat);
  flame.visible = false; body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd8a642 });

  return {
    root, leanPivot, pitchPivot, body, steerPivot: horse, frontWheel: frontL, rearWheel: rearL,
    riderPivot, shadowMesh, tailMat, tailGlow: null, flame, flameMat, dashMat, headBeam: null,
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0 }) {
      leanPivot.rotation.z = -lean * 0.6;
      pitchPivot.rotation.x = pitch * 0.4;
      horse.rotation.y = -steer * 0.25;
      rearL.rotation.x = -wheelSpin * 0.72;
      rearR.rotation.x = -wheelSpin * 0.72;
      frontL.rotation.x = -wheelSpin * 0.92;
      frontR.rotation.x = -wheelSpin * 0.92;
      // Smooth galloping horse animation synced to movement!
      const p = wheelSpin * 0.85;
      const amp = Math.min(0.55, 0.42);
      legFL.rotation.x = Math.sin(p) * amp;
      legFR.rotation.x = Math.sin(p + 0.55) * amp;
      legBL.rotation.x = -Math.sin(p + 0.35) * amp;
      legBR.rotation.x = -Math.sin(p + 0.85) * amp;
      horse.position.y = Math.abs(Math.sin(p)) * 0.08;
      hTail.rotation.x = -0.35 - Math.abs(Math.sin(p * 0.5)) * 0.28;
      tailMat.color.setHex(brake > 0.15 ? 0xff5a38 : 0xcc2b18);
    }
  };
}

/**
 * Heritage Classic 350 Motorcycle + Matching Right-Side Passenger Sidecar Tub with Disc-Brake Wheel!
 */
function createSidecarRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  // Reuse the polished Classic 350 cruiser rig cleanly on the left side!
  const bike = createCruiserRig(spec, options);
  bike.body.position.x = -0.38;

  const mat = (color, r = 0.25, m = 0.42, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color ?? 0x1e5640, 0.18, 0.46, { envMapIntensity: 1.35 });
  const goldMat = mat(spec.accent ?? 0xd9a845, 0.22, 0.85);
  const chromeMat = mat(0xe4eaf2, 0.14, 0.96);
  const frameMat = mat(0x16191f, 0.40, 0.62);
  const tireMat = mat(0x14161a, 0.92, 0.04);
  const seatMat = mat(spec.saddleColor ?? 0x6b3b1e, 0.70, 0.06);
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({ color: 0xb8d8ee, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.44, side: THREE.DoubleSide });

  const car = new THREE.Group();
  car.position.set(0.56, 0, 0.12);
  bike.body.add(car);

  // 3 solid tubular steel sidecar chassis struts connecting bike & boat!
  for (const [z1, z2, y] of [[-0.24, -0.34, 0.30], [0.46, 0.36, 0.30], [0.16, 0.10, 0.56]]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), frameMat);
    alignLimb(strut, new THREE.Vector3(-0.38, y, z1), new THREE.Vector3(0.56, y, z2));
    bike.body.add(strut);
  }

  // Sculpted torpedo/bullet passenger sidecar tub with gold pinstripe!
  const tubStations = [
    [-0.88, 0.42, 0.12, 0.12, 0.9, 0.95],
    [-0.64, 0.48, 0.26, 0.20, 0.85, 0.95],
    [-0.14, 0.49, 0.30, 0.22, 0.85, 0.96],
    [0.44, 0.47, 0.28, 0.21, 0.85, 0.95],
    [0.72, 0.44, 0.18, 0.14, 0.9, 0.95]
  ];
  car.add(new THREE.Mesh(makeLoftedShell(tubStations, 14), paintMat));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 1.10), goldMat);
  stripe.position.set(0, 0.52, -0.06);
  car.add(stripe);

  // Sidecar cockpit cutout, leather passenger seat, chrome grab rail & curved windscreen!
  const sSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.38), seatMat);
  sSeat.position.set(0, 0.54, 0.18);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.10), seatMat);
  sBack.position.set(0, 0.72, 0.36);
  const sScreen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.022), glassMat);
  sScreen.position.set(0, 0.78, -0.22);
  sScreen.rotation.x = -0.45;
  const sRail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), chromeMat);
  sRail.rotation.z = Math.PI / 2; sRail.position.set(0, 0.71, -0.08);
  car.add(sSeat, sBack, sScreen, sRail);

  // Sidecar nose bullet headlight + rear red brake lamp!
  const sHL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.05, 12), chromeMat);
  sHL.rotation.x = Math.PI / 2; sHL.position.set(0, 0.46, -0.89);
  const sHLLens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), mat(0xfff4d2, 0.2, 0.1, { emissive: 0xffd07a }));
  sHLLens.rotation.y = Math.PI; sHLLens.position.set(0, 0.46, -0.92);
  const sTail = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c }));
  sTail.position.set(0, 0.46, 0.74);
  car.add(sHL, sHLLens, sTail);

  // Happy passenger seated inside sidecar wearing classic ivory helmet!
  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.20), mat(0x3a567a, 0.72, 0.04));
  pTorso.position.set(0, 0.72, 0.16);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), mat(0xf2ede0, 0.18, 0.3));
  pHead.position.set(0, 1.00, 0.14);
  car.add(pTorso, pHead);

  // 3rd right-side wheel with PROMINENT drilled silver BRAKE DISC & gold caliper!
  const scWheel = new THREE.Group();
  const wR = 0.28, wW = 0.125;
  scWheel.position.set(0.42, wR, 0.18);
  const tire = new THREE.Mesh(new THREE.TorusGeometry(wR - wW * 0.34, wW * 0.42, 10, 20), tireMat);
  tire.rotation.y = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(wR * 0.68, 0.020, 6, 20), chromeMat);
  rim.rotation.y = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.10, 10), chromeMat);
  hub.rotation.z = Math.PI / 2;
  // Visible outer drilled silver brake DISC rotor + red/gold caliper!
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.016, 20), chromeMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = 0.068;
  const discCut = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.020, 14), frameMat);
  discCut.rotation.z = Math.PI / 2;
  discCut.position.x = 0.068;
  scWheel.add(tire, rim, hub, disc, discCut);
  // Thin green curved sidecar mudguard over the disc wheel!
  const sFender = new THREE.Mesh(makeCurvedFender(wR + 0.032, 0.018, 0.15, -Math.PI * 0.30, Math.PI * 0.68, 14), new THREE.MeshStandardMaterial({ color: spec.color ?? 0x1e5640, roughness: 0.2, metalness: 0.42, side: THREE.DoubleSide }));
  sFender.position.set(0.42, wR, 0.18);
  // Fixed red/gold disc caliper mounted above rotor
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.068), mat(0xd93025, 0.32, 0.55));
  cal.position.set(0.49, wR + 0.12, 0.06);
  car.add(scWheel, sFender, cal);

  const origUpdate = bike.updatePose.bind(bike);
  bike.updatePose = (args) => {
    origUpdate({ ...args, lean: (args.lean || 0) * 0.9 });
    scWheel.rotation.x = -(args.wheelSpin || 0);
  };
  return bike;
}

/**
 * Classic Indian Red Farm Tractor (Mahindra / Massey style!)
 */
function createTractorRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.95);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.95);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.34, m = 0.32, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const redMat = mat(spec.color ?? 0xc92624, 0.30, 0.34, { envMapIntensity: 1.25 });
  const silverMat = mat(0xd8dde4, 0.28, 0.72);
  const darkMat = mat(0x1a1e24, 0.56, 0.45);
  const tireMat = mat(0x131518, 0.94, 0.03);
  const canopyMat = mat(0x1d4f38, 0.72, 0.14, { side: THREE.DoubleSide });
  const lampMat = isGhost ? mat(0x62ecff) : new THREE.MeshBasicMaterial({ color: 0xfff5d4 });

  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.6),
      new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  const makeTrWheel = (r, w) => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.014, 14), silverMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.04, 10), redMat);
    hub.rotation.z = Math.PI / 2;
    g.add(tire, rim, hub);
    return g;
  };

  // Giant iconic rear tractor tires + smaller steered front tires!
  const rearL = makeTrWheel(0.62, 0.34); rearL.position.set(-0.84, 0.62, 0.78);
  const rearR = makeTrWheel(0.62, 0.34); rearR.position.set(0.84, 0.62, 0.78);
  body.add(rearL, rearR);

  const steerL = new THREE.Group(); steerL.position.set(-0.68, 0.32, -0.96);
  const frontL = makeTrWheel(0.32, 0.17); steerL.add(frontL);
  const steerR = new THREE.Group(); steerR.position.set(0.68, 0.32, -0.96);
  const frontR = makeTrWheel(0.32, 0.17); steerR.add(frontR);
  body.add(steerL, steerR);

  // Heavy black chassis + iconic long red bonnet/hood + slatted grille + bumper + headlights
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 2.02), darkMat);
  chassis.position.set(0, 0.56, -0.06);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.54, 1.44), redMat);
  hood.position.set(0, 1.00, -0.44);
  const hoodCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.86, 4, 10), redMat);
  hoodCap.rotation.x = Math.PI / 2; hoodCap.scale.set(1.03, 0.94, 0.22); hoodCap.position.set(0, 1.24, -0.44);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.05), darkMat);
  grille.position.set(0, 1.00, -1.17);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.12), redMat);
  bumper.position.set(0, 0.56, -1.24);
  body.add(chassis, hood, hoodCap, grille, bumper);
  for (let g = 0; g < 4; g++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.032, 0.025), silverMat);
    slat.position.set(0, 0.87 + g * 0.09, -1.195);
    body.add(slat);
  }
  if (!isGhost) {
    const f007 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.14), getPlate007Mat('white'));
    f007.rotation.y = Math.PI; f007.position.set(0, 0.56, -1.31);
    body.add(f007);
  }
  for (const sx of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.10, 10), darkMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(sx, 0.94, -1.04);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.068, 10), lampMat);
    lens.rotation.y = Math.PI; lens.position.set(sx, 0.94, -1.095);
    // Curved red rear mudguard above giant rear tire
    const fender = new THREE.Mesh(makeCurvedFender(0.68, 0.04, 0.38, -Math.PI * 0.36, Math.PI * 0.72, 16), redMat);
    fender.position.set(sx * 2.0, 0.62, 0.78);
    body.add(hl, lens, fender);
  }

  // Tall vertical black exhaust chimney stack + flip cap!
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.96, 8), darkMat);
  stack.position.set(0.28, 1.62, -0.58);
  const sTip = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.14, 8), silverMat);
  sTip.position.set(0.28, 2.12, -0.58);
  body.add(stack, sTip);

  // Driver deck, steering wheel & tall canopy!
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.38), darkMat);
  seat.position.set(0, 1.24, 0.72);
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 8, 14), darkMat);
  steerWheel.position.set(0, 1.48, 0.30); steerWheel.rotation.x = -0.62;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.18), canopyMat);
  canopy.position.set(0, 2.34, 0.70);
  body.add(seat, steerWheel, canopy);
  for (const sx of [-0.66, 0.66]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.08, 6), darkMat);
    post.position.set(sx, 1.80, 0.92);
    body.add(post);
  }

  // Farmer / driver seated high with arms gripping steering wheel!
  const riderPivot = new THREE.Group();
  const kurtaMat = mat(0x3b6e4c, 0.72, 0.04);
  const skinMat = mat(0xc78f66, 0.72, 0.02);
  const dBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 10), kurtaMat);
  dBody.scale.set(1.12, 1.0, 0.72);
  dBody.position.set(0, 1.54, 0.72);
  const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 8), skinMat);
  dNeck.position.set(0, 1.77, 0.71);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skinMat);
  dHead.position.set(0, 1.88, 0.70);
  const pagri = new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 10), mat(0xe6841c, 0.82, 0.02));
  pagri.scale.set(1.08, 0.72, 1.08);
  pagri.position.set(0, 1.96, 0.70);
  const tArmGeo = makeMuscularLimb(0.046, 0.038, 0.032, 8);
  const tArmL = new THREE.Mesh(tArmGeo, kurtaMat); alignLimb(tArmL, new THREE.Vector3(-0.18, 1.66, 0.68), new THREE.Vector3(-0.18, 1.48, 0.34));
  const tArmR = new THREE.Mesh(tArmGeo, kurtaMat); alignLimb(tArmR, new THREE.Vector3(0.18, 1.66, 0.68), new THREE.Vector3(0.18, 1.48, 0.34));
  const tLegGeo = makeMuscularLimb(0.062, 0.054, 0.042, 8);
  const tLegL = new THREE.Mesh(tLegGeo, darkMat); alignLimb(tLegL, new THREE.Vector3(-0.11, 1.32, 0.66), new THREE.Vector3(-0.19, 0.98, 0.32));
  const tLegR = new THREE.Mesh(tLegGeo, darkMat); alignLimb(tLegR, new THREE.Vector3(0.11, 1.32, 0.66), new THREE.Vector3(0.19, 0.98, 0.32));
  riderPivot.add(dBody, dNeck, dHead, pagri, tArmL, tArmR, tLegL, tLegR);
  body.add(riderPivot);

  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  for (const sx of [-0.84, 0.84]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), tailMat);
    tl.position.set(sx, 1.18, 1.24);
    body.add(tl);
  }
  if (!isGhost && spec.bodyStyle === 'tractor') {
    const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.19), getPlate007Mat('white'));
    p007.position.set(0, 0.82, 1.16);
    body.add(p007);
  }

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.50, 8), flameMat);
  flame.position.set(0.28, 2.42, -0.58);
  body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffdc70 });

  return {
    root, leanPivot, pitchPivot, body, steerPivot: steerWheel, frontWheel: frontL, rearWheel: rearL,
    riderPivot, shadowMesh, tailMat, tailGlow: null, flame, flameMat, dashMat, headBeam: null,
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean * 0.8;
      pitchPivot.rotation.x = pitch * 0.6;
      steerL.rotation.y = steer * 0.34;
      steerR.rotation.y = steer * 0.34;
      steerWheel.rotation.z = steer * -0.9;
      frontL.rotation.x = -wheelSpin * 1.4;
      frontR.rotation.x = -wheelSpin * 1.4;
      rearL.rotation.x = -wheelSpin * 0.68;
      rearR.rotation.x = -wheelSpin * 0.68;
      tailMat.color.setHex(brake > 0.15 ? 0xff5a38 : 0xcc2018);
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.05 && !isGhost;
      if (flame.visible) { flameMat.opacity = Math.min(0.8, fs); flame.scale.set(1, 0.6 + fs * 0.7, 1); }
    }
  };
}

/**
 * Classic Indian Red Tractor pulling a hitched Blue Wooden Farm Trolley loaded with golden wheat sacks!
 */
function createTrolleyRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const tractor = createTractorRig(spec, options);
  const mat = (color, r = 0.48, m = 0.22) =>
    isGhost ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 }) : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m });

  const blueMat = mat(spec.accent ?? 0x1e5c8e, 0.46, 0.26);
  const darkMat = mat(0x1b1e24, 0.56, 0.45);
  const grainMat = mat(0xdcb464, 0.90, 0.02);
  const tireMat = mat(0x131518, 0.94, 0.03);

  const trailer = new THREE.Group();
  trailer.position.set(0, 0, 2.75);
  tractor.body.add(trailer);

  // Hitch towbar linking tractor axle to trolley
  const tow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 1.35), darkMat);
  tow.position.set(0, 0.48, -1.25);
  trailer.add(tow);

  // Heavy blue metal trolley bed + tall slatted walls + rear gate!
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 2.35), darkMat);
  bed.position.set(0, 0.68, 0);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 2.32), blueMat);
  wallL.position.set(-0.90, 1.20, 0);
  const wallR = wallL.clone(); wallR.position.x = 0.90;
  const wallF = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.92, 0.08), blueMat);
  wallF.position.set(0, 1.20, -1.14);
  const wallB = wallF.clone(); wallB.position.z = 1.14;
  trailer.add(bed, wallL, wallR, wallF, wallB);
  // Metal side ribs & corner rails for authentic Indian farm trolley look!
  const railMat = mat(0xf4b23c, 0.42, 0.28);
  for (const sx of [-0.945, 0.945]) {
    for (const z of [-1.06, -0.36, 0.36, 1.06]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.94, 0.05), darkMat);
      rib.position.set(sx, 1.20, z);
      trailer.add(rib);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.07, 2.34), railMat);
    trim.position.set(sx, 1.62, 0);
    trailer.add(trim);
  }
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.07, 0.03), railMat);
  backTrim.position.set(0, 1.62, 1.185);
  trailer.add(backTrim);

  // Stacked golden wheat/grain sacks inside trolley!
  for (let i = 0; i < 6; i++) {
    const sack = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.48, 5, 10), grainMat);
    sack.rotation.z = Math.PI / 2;
    sack.position.set((i % 2 === 0 ? -0.34 : 0.34), 1.30 + Math.floor(i / 2) * 0.24, -0.58 + (i % 3) * 0.56);
    trailer.add(sack);
  }

  // 2 chunky trailer wheels
  const makeTrlW = () => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16), tireMat); t.rotation.z = Math.PI / 2;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 12), mat(0xd8dde4, 0.3, 0.7)); r.rotation.z = Math.PI / 2;
    g.add(t, r);
    return g;
  };
  const twL = makeTrlW(); twL.position.set(-0.88, 0.38, 0.22);
  const twR = makeTrlW(); twR.position.set(0.88, 0.38, 0.22);
  trailer.add(twL, twR);

  // Rear reflectors + crisp "007" plate on trolley tailgate!
  if (!isGhost) {
    const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), getPlate007Mat('white'));
    p007.position.set(0, 1.02, 1.20);
    trailer.add(p007);
    const refMat = new THREE.MeshBasicMaterial({ color: 0xff281c });
    for (const sx of [-0.68, 0.68]) {
      const rf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.03), refMat);
      rf.position.set(sx, 1.02, 1.19);
      trailer.add(rf);
    }
  }

  const orig = tractor.updatePose.bind(tractor);
  tractor.updatePose = (args) => {
    orig(args);
    twL.rotation.x = -(args.wheelSpin || 0);
    twR.rotation.x = -(args.wheelSpin || 0);
  };
  return tractor;
}

/**
 * Classic Indian Black Atlas / Hero Steel Roadster Bicycle with Animated Pedaling Rider!
 */
function createCycleRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.56);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.56);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.28, m = 0.65) =>
    isGhost ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 }) : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m });

  const frameMat = mat(0x16181c, 0.24, 0.68);
  const chromeMat = mat(0xe4eaf2, 0.14, 0.96);
  const tireMat = mat(0x16181c, 0.92, 0.04);
  const leatherMat = mat(0x6b3a1e, 0.72, 0.06);

  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.2), new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);
  }

  // Tall slender 28" spoked roadster wheels!
  const makeCycleWheel = () => {
    const g = new THREE.Group();
    const r = 0.36;
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 8, 22), tireMat); tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.015, 0.011, 6, 22), chromeMat); rim.rotation.y = Math.PI / 2;
    const spGeo = new THREE.CylinderGeometry(0.003, 0.003, r * 1.94, 4);
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(spGeo, chromeMat); sp.rotation.x = (i / 8) * Math.PI; g.add(sp); }
    g.add(tire, rim);
    return g;
  };
  const rearW = makeCycleWheel(); rearW.position.set(0, 0.36, 0.56);
  const steerPivot = new THREE.Group(); steerPivot.position.set(0, 0.76, -0.44);
  const frontW = makeCycleWheel(); frontW.position.set(0, -0.40, -0.14);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6), frameMat);
  alignLimb(fork, new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, -0.40, -0.14));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), chromeMat);
  stem.position.set(0, 0.14, 0.0);
  const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.54, 6), chromeMat);
  hBar.rotation.z = Math.PI / 2; hBar.position.set(0, 0.24, 0.04);
  // Small wire steel front basket + round dynamo lamp
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.20), chromeMat);
  basket.position.set(0, 0.08, -0.18);
  basket.material = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, wireframe: true });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.06, 10), chromeMat);
  lamp.rotation.x = Math.PI / 2; lamp.position.set(0, 0.12, -0.10);
  steerPivot.add(frontW, fork, stem, hBar, basket, lamp);
  body.add(rearW, steerPivot);

  // Classic double-bar diamond steel roadster frame + chrome rear luggage carrier!
  const addBar = (p1, p2, m = frameMat) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), m);
    alignLimb(b, p1, p2); body.add(b);
  };
  addBar(new THREE.Vector3(0, 0.78, -0.42), new THREE.Vector3(0, 0.78, 0.14));
  addBar(new THREE.Vector3(0, 0.71, -0.40), new THREE.Vector3(0, 0.68, 0.14));
  addBar(new THREE.Vector3(0, 0.74, -0.42), new THREE.Vector3(0, 0.36, -0.02));
  addBar(new THREE.Vector3(0, 0.84, 0.16), new THREE.Vector3(0, 0.36, -0.02));
  addBar(new THREE.Vector3(0, 0.36, -0.02), new THREE.Vector3(0, 0.36, 0.56));
  addBar(new THREE.Vector3(0, 0.80, 0.16), new THREE.Vector3(0, 0.36, 0.56));

  // Rear mudguard + carrier + plate
  const rMud = new THREE.Mesh(makeCurvedFender(0.39, 0.018, 0.068, -Math.PI * 0.44, Math.PI * 0.88, 16), frameMat);
  rMud.position.set(0, 0.36, 0.56);
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), leatherMat);
  saddle.scale.set(0.85, 0.34, 1.25); saddle.position.set(0, 0.88, 0.18);
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.38), chromeMat);
  carrier.position.set(0, 0.76, 0.58);
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14), chromeMat);
  crank.rotation.z = Math.PI / 2; crank.position.set(0.04, 0.36, -0.02);
  body.add(rMud, saddle, carrier, crank);

  if (!isGhost) {
    const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), getPlate007Mat('white'));
    p007.position.set(0, 0.64, 0.78);
    body.add(p007);
  }

  // Animated pedaling rider with rounded shoulders, neck, hair/cap & hands on grips!
  const riderPivot = new THREE.Group();
  const shirtMat = mat(spec.suitPrimary ?? 0x3a78b2, 0.72, 0.04);
  const skinMat = mat(0xc89068, 0.72, 0.02);
  const hairMat = mat(0x1b1815, 0.88, 0.02);
  const pantMat = mat(0x232a36, 0.82, 0.02);
  const rTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.25, 6, 10), shirtMat);
  rTorso.scale.set(1.06, 1.0, 0.70);
  rTorso.position.set(0, 1.12, 0.10); rTorso.rotation.x = -0.24;
  const rNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 8), skinMat);
  rNeck.position.set(0, 1.33, 0.04);
  const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 12), skinMat);
  rHead.position.set(0, 1.44, 0.02);
  const rHair = new THREE.Mesh(new THREE.SphereGeometry(0.114, 12, 10), hairMat);
  rHair.scale.set(1.02, 0.68, 1.06); rHair.position.set(0, 1.49, 0.03);
  const armGeo = makeMuscularLimb(0.042, 0.036, 0.028, 8);
  const armL = new THREE.Mesh(armGeo, shirtMat); alignLimb(armL, new THREE.Vector3(-0.15, 1.25, 0.06), new THREE.Vector3(-0.24, 1.00, -0.39));
  const armR = new THREE.Mesh(armGeo, shirtMat); alignLimb(armR, new THREE.Vector3(0.15, 1.25, 0.06), new THREE.Vector3(0.24, 1.00, -0.39));
  const handGeo = new THREE.SphereGeometry(0.030, 8, 6);
  const hL = new THREE.Mesh(handGeo, skinMat); hL.position.set(-0.24, 1.00, -0.39);
  const hR = new THREE.Mesh(handGeo, skinMat); hR.position.set(0.24, 1.00, -0.39);
  const legGeo = makeMuscularLimb(0.056, 0.048, 0.038, 8);
  const legL = new THREE.Mesh(legGeo, pantMat);
  const legR = new THREE.Mesh(legGeo, pantMat);
  riderPivot.add(rTorso, rNeck, rHead, rHair, armL, armR, hL, hR, legL, legR);
  body.add(riderPivot);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff281c });
  const tail = new THREE.Mesh(new THREE.CircleGeometry(0.035, 8), tailMat);
  tail.position.set(0, 0.74, 0.78); body.add(tail);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), flameMat); flame.visible = false; body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd8a642 });

  return {
    root, leanPivot, pitchPivot, body, steerPivot, frontWheel: frontW, rearWheel: rearW,
    riderPivot, shadowMesh, tailMat, tailGlow: null, flame, flameMat, dashMat, headBeam: null,
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch * 0.4;
      steerPivot.rotation.y = steer * 0.28;
      frontW.rotation.x = -wheelSpin;
      rearW.rotation.x = -wheelSpin;
      const p = wheelSpin * 0.8;
      alignLimb(legL, new THREE.Vector3(-0.11, 0.88, 0.16), new THREE.Vector3(-0.14, 0.40 + Math.sin(p) * 0.14, -0.02 + Math.cos(p) * 0.14));
      alignLimb(legR, new THREE.Vector3(0.11, 0.88, 0.16), new THREE.Vector3(0.14, 0.40 - Math.sin(p) * 0.14, -0.02 - Math.cos(p) * 0.14));
      tailMat.color.setHex(brake > 0.15 ? 0xff6244 : 0xcc1f18);
    }
  };
}

/**
 * Classic Indian Gearless 110cc Scooter (Honda Activa style!)
 */
function createScooterRig(spec, options = {}) {
  const isGhost = Boolean(options.ghost);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.62);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.62);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const mat = (color, r = 0.22, m = 0.50, extra = {}) =>
    isGhost ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 }) : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color ?? 0xc2c8d2, 0.20, 0.54, { envMapIntensity: 1.35 });
  const darkMat = mat(0x1c2028, 0.72, 0.14);
  const chromeMat = mat(0xe4eaf2, 0.14, 0.96);
  const tireMat = mat(0x14161a, 0.92, 0.04);
  const lampMat = isGhost ? mat(0x62ecff) : new THREE.MeshBasicMaterial({ color: 0xfff8e2 });

  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.4), new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.66, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);
  }

  // Small fat 10"/12" commuter scooter wheels
  const makeScW = (r = 0.23, w = 0.11) => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.34, w * 0.44, 8, 18), tireMat); tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.54, r * 0.54, w * 0.6, 12), mat(0x9aa4b0, 0.32, 0.72)); rim.rotation.z = Math.PI / 2;
    g.add(tire, rim);
    return g;
  };
  const rearW = makeScW(0.22, 0.115); rearW.position.set(0, 0.22, 0.60);
  const steerPivot = new THREE.Group(); steerPivot.position.set(0, 0.76, -0.44);
  const frontW = makeScW(0.23, 0.105); frontW.position.set(0, -0.53, -0.14);
  const fFender = new THREE.Mesh(makeCurvedFender(0.258, 0.018, 0.14, -Math.PI * 0.32, Math.PI * 0.68, 14), paintMat);
  fFender.position.set(0, -0.53, -0.14);
  // Iconic handlebar headlight cowl + round mirrors!
  const cowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.16, 6, 10), paintMat);
  cowl.rotation.z = Math.PI / 2; cowl.scale.set(1.0, 1.0, 1.15);
  cowl.position.set(0, 0.18, -0.02);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.02), lampMat);
  hl.position.set(0, 0.18, -0.105);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.64, 6), darkMat);
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.17, 0.03);
  for (const sx of [-0.26, 0.26]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5), chromeMat);
    stalk.position.set(sx, 0.28, 0.02); stalk.rotation.z = sx > 0 ? -0.35 : 0.35;
    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), darkMat);
    mir.scale.set(1.2, 0.85, 0.35); mir.position.set(sx * 1.18, 0.34, 0.02);
    steerPivot.add(stalk, mir);
  }
  steerPivot.add(frontW, fFender, cowl, hl, bar);
  body.add(rearW, steerPivot);

  // Iconic sculpted step-through scooter silhouette: curved front apron + flat floorboard + curvy rear body!
  const apron = new THREE.Mesh(new THREE.CapsuleGeometry(0.205, 0.36, 8, 14), paintMat);
  apron.scale.set(1.06, 1.0, 0.62);
  apron.position.set(0, 0.56, -0.45); apron.rotation.x = 0.20;
  const innerShield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.10), darkMat);
  innerShield.position.set(0, 0.54, -0.35); innerShield.rotation.x = 0.20;
  const chromeStrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.24, 5, 8), chromeMat);
  chromeStrip.position.set(0, 0.60, -0.57); chromeStrip.rotation.x = 0.20;
  const indMat = new THREE.MeshBasicMaterial({ color: 0xffaa2a });
  for (const sx of [-0.14, 0.14]) {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.036, 0.025), indMat);
    ind.position.set(sx, 0.62, -0.565);
    body.add(ind);
  }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.54), darkMat);
  floor.position.set(0, 0.28, -0.14);
  const rearBody = new THREE.Mesh(
    makeLoftedShell([
      [0.02, 0.52, 0.18, 0.18, 0.85, 0.95],
      [0.34, 0.56, 0.22, 0.21, 0.84, 0.95],
      [0.72, 0.58, 0.18, 0.16, 0.85, 0.92],
      [0.86, 0.60, 0.08, 0.08, 1, 1]
    ], 12),
    paintMat
  );
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.42, 6, 10), darkMat);
  seat.rotation.x = Math.PI / 2; seat.scale.set(1.02, 1.0, 0.46); seat.position.set(0, 0.72, 0.42);
  const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.30, 6), chromeMat);
  grab.rotation.z = Math.PI / 2; grab.position.set(0, 0.78, 0.80);
  const muff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.46, 10), darkMat);
  muff.rotation.x = Math.PI / 2 - 0.12; muff.position.set(0.18, 0.28, 0.56);
  body.add(apron, innerShield, chromeStrip, floor, rearBody, seat, grab, muff);

  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.03), tailMat);
  tail.position.set(0, 0.64, 0.87); body.add(tail);
  if (!isGhost) {
    const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), getPlate007Mat('white'));
    p007.position.set(0, 0.50, 0.88); body.add(p007);
  }

  // Upright rider with sculpted shoulders, open-face helmet + visor & hands on grips!
  const riderPivot = new THREE.Group();
  const sMat = mat(spec.suitPrimary ?? 0xb8523e, 0.68, 0.06);
  const skinMat = mat(0xc89068, 0.72, 0.02);
  const pMat = mat(0x222938, 0.82, 0.02);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 10), sMat);
  torso.scale.set(1.08, 1.0, 0.72);
  torso.position.set(0, 1.04, 0.26); torso.rotation.x = -0.10;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.08, 8), skinMat);
  neck.position.set(0, 1.26, 0.24);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), mat(0xf2f0eb, 0.18, 0.35));
  head.position.set(0, 1.38, 0.22);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 8, Math.PI * 1.15, Math.PI * 0.70, Math.PI * 0.28, Math.PI * 0.34), mat(0x161c28, 0.12, 0.85));
  visor.position.set(0, 1.38, 0.21);
  const armGeo = makeMuscularLimb(0.044, 0.038, 0.030, 8);
  const aL = new THREE.Mesh(armGeo, sMat); alignLimb(aL, new THREE.Vector3(-0.16, 1.18, 0.22), new THREE.Vector3(-0.27, 0.93, -0.40));
  const aR = new THREE.Mesh(armGeo, sMat); alignLimb(aR, new THREE.Vector3(0.16, 1.18, 0.22), new THREE.Vector3(0.27, 0.93, -0.40));
  const legGeo = makeMuscularLimb(0.060, 0.052, 0.042, 8);
  const lL = new THREE.Mesh(legGeo, pMat); alignLimb(lL, new THREE.Vector3(-0.10, 0.78, 0.16), new THREE.Vector3(-0.10, 0.34, -0.14));
  const lR = new THREE.Mesh(legGeo, pMat); alignLimb(lR, new THREE.Vector3(0.10, 0.78, 0.16), new THREE.Vector3(0.10, 0.34, -0.14));
  riderPivot.add(torso, neck, head, visor, aL, aR, lL, lR);
  body.add(riderPivot);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.28, 8), flameMat);
  flame.rotation.x = Math.PI / 2 - 0.12; flame.position.set(0.18, 0.32, 0.94); body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd6f4ff });

  return {
    root, leanPivot, pitchPivot, body, steerPivot, frontWheel: frontW, rearWheel: rearW,
    riderPivot, shadowMesh, tailMat, tailGlow: null, flame, flameMat, dashMat, headBeam: null,
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch * 0.6;
      steerPivot.rotation.y = steer * 0.28;
      frontW.rotation.x = -wheelSpin * 1.3;
      rearW.rotation.x = -wheelSpin * 1.3;
      tailMat.color.setHex(brake > 0.15 ? 0xff5a38 : 0xcc1f18);
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.05 && !isGhost;
      if (flame.visible) { flameMat.opacity = Math.min(0.6, fs * 0.65); flame.scale.set(1, 0.5 + fs * 0.7, 1); }
    }
  };
}

/**
 * Showroom-grade Ducati Panigale V4 R sculpted rig for Viper R4 (id: 0).
 * Real ExtrudeGeometry beveled side fairings, exposed V4 frame/engine/clutch,
 * drilled floating Brembo rotors + gold calipers, curved cast-aluminum swingarm,
 * Öhlins USD forks, biplane carbon aero winglets, twin titanium Akrapovič cans,
 * MeshPhysicalMaterial Corsa Red clearcoat lacquer, and tucked leather MotoGP rider.
 */
/**
 * Ducati Panigale V4 -> Viper R4 (Blender Draco .glb + exact hand-aligned MotoGP rider!)
 */
function createDucatiV4Rig(spec, options = {}) {
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.72);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.72);
  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const glbGroup = new THREE.Group();
  glbGroup.visible = false;
  body.add(glbGroup);
  const steerPivot = new THREE.Group();
  const frontWheel = new THREE.Group();
  const rearWheel = new THREE.Group();
  let glbSteer = null;
  let glbFrontW = null;
  let glbRearW = null;

  const sPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), getPlate007Mat('white'));
  sPlate.position.set(0, 0.79, 1.03); sPlate.rotation.x = -0.38;
  glbGroup.add(sPlate);

  if (!isLite) {
    window.__setModelLoading?.(true);
    loadViperV4Glb()
      .then((scene) => {
        const clone = scene.clone(true);
        clone.traverse((n) => {
          if (n.isMesh && n.material && n.material.isMeshStandardMaterial) {
            n.material = n.material.clone();
            if (n.material.name === 'DucatiCorsaRed') {
              n.material.envMapIntensity = 1.85;
            } else if (n.material.name === 'ClearWindscreen') {
              n.material.transparent = true;
              n.material.opacity = 0.42;
              n.material.depthWrite = false;
              n.material.side = THREE.DoubleSide;
            } else if (n.material.name === 'BrushedSilver' || n.material.name === 'Chrome' || n.material.name === 'OhlinsGold') {
              n.material.envMapIntensity = 1.6;
            }
          }
        });
        glbSteer = clone.getObjectByName('SteerPivot') || null;
        glbFrontW = clone.getObjectByName('FrontWheel') || null;
        glbRearW = clone.getObjectByName('RearWheel') || null;
        glbGroup.add(clone);
        glbGroup.visible = true;
        riderPivot.visible = true;
        window.__setModelLoading?.(false);
      })
      .catch(() => { window.__setModelLoading?.(false); });
  }

  // Soft wide grounded contact shadow
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.95),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.024;
  root.add(shadowMesh);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff261b });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x0e1d30 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.42, 8), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(0.14, 0.21, 0.48);
  body.add(flame);

  // Headlight road pool shader
  let headBeam = null;
  if (!isLite) {
    const poolGeo = new THREE.PlaneGeometry(7.6, 28); poolGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffe9bc) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.14,0.50,vUv.y); float s=smoothstep(1.0,0.12,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.16,vUv.y); gl_FragColor=vec4(uColor,s*a*0.26); }`
    }));
    headBeam.position.set(0, 0.045, -14.8); body.add(headBeam);
  }

  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false }));
  tailGlow.scale.set(0.65, 0.44, 1); tailGlow.position.set(0, 0.98, 0.98); glbGroup.add(tailGlow);
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }));
  tailPool.rotation.x = -Math.PI / 2; tailPool.position.set(0, 0.04, 1.9); body.add(tailPool);

  // ==================== ATHLETIC TUCKED LEATHER MOTOGP RIDER ====================
  const riderPivot = new THREE.Group();
  riderPivot.visible = false;
  body.add(riderPivot);

  const suitRed = new THREE.MeshStandardMaterial({ color: 0xcc1818, roughness: 0.48, metalness: 0.08 });
  const suitBlk = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.62, metalness: 0.06 });
  const suitWht = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.42, metalness: 0.06 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x0b111c, roughness: 0.04, metalness: 0.92, clearcoat: 1.0, envMapIntensity: 1.8 });

  const thighGeo = makeMuscularLimb(0.078, 0.068, 0.054, 12);
  const shinGeo = makeMuscularLimb(0.056, 0.050, 0.042, 12);
  const uArmGeo = makeMuscularLimb(0.052, 0.046, 0.040, 12);
  const fArmGeo = makeMuscularLimb(0.042, 0.038, 0.030, 12);
  const torsoGeo = makeMuscularLimb(0.155, 0.142, 0.125, 14);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), suitBlk);
  pelvis.scale.set(1.12, 0.72, 1.00);
  const torsoMesh = new THREE.Mesh(torsoGeo, suitRed);
  torsoMesh.scale.set(1.14, 1.0, 0.76);
  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.18, 6, 12), suitWht);
  hump.scale.set(0.84, 1.0, 0.65);
  const collar = new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 8), suitBlk);
  collar.scale.set(1.22, 0.50, 0.76);
  const shCapL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), suitWht);
  const shCapR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), suitWht);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1, 8), suitBlk);

  // Seamless sculpted MotoGP helmet + wrap-around dark iridium visor!
  const head = new THREE.Group();
  const helmetTex = getHelmetTexture(0xf4f5f7, 0xcc1818, 0x0b111c);
  const helmShell = new THREE.Mesh(
    makeMotoGPHelmetGeometry(),
    new THREE.MeshPhysicalMaterial({ map: helmetTex, roughness: 0.12, metalness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.65 })
  );
  const visorGeo = new THREE.SphereGeometry(0.134, 22, 12, Math.PI * 1.15, Math.PI * 0.70, Math.PI * 0.30, Math.PI * 0.25);
  const vPos = visorGeo.attributes.position;
  for (let i = 0; i < vPos.count; i++) {
    let vx = vPos.getX(i) * 0.902, vy = vPos.getY(i) * 0.952, vz = vPos.getZ(i);
    if (vz < 0) vz -= 0.004 * (-vz / 0.134);
    vPos.setXYZ(i, vx, vy, vz);
  }
  visorGeo.computeVertexNormals();
  const visor = new THREE.Mesh(visorGeo, visorMat);
  const gasket = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.013, 8, 16), suitBlk);
  gasket.rotation.x = Math.PI / 2; gasket.position.y = -0.086;
  head.add(helmShell, visor, gasket);

  const uArmL = new THREE.Mesh(uArmGeo, suitRed); const fArmL = new THREE.Mesh(fArmGeo, suitBlk);
  const uArmR = new THREE.Mesh(uArmGeo, suitRed); const fArmR = new THREE.Mesh(fArmGeo, suitBlk);
  const elbL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), suitWht);
  const elbR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), suitWht);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 8), suitBlk);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 8), suitBlk);
  const thighL = new THREE.Mesh(thighGeo, suitBlk); const shinL = new THREE.Mesh(shinGeo, suitBlk);
  const thighR = new THREE.Mesh(thighGeo, suitBlk); const shinR = new THREE.Mesh(shinGeo, suitBlk);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), suitRed);
  const kneeR = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), suitRed);
  const bootL = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.10, 4, 8), suitBlk); bootL.rotation.x = Math.PI / 2;
  const bootR = bootL.clone();
  riderPivot.add(pelvis, torsoMesh, hump, collar, shCapL, shCapR, neck, head, uArmL, fArmL, uArmR, fArmR, elbL, elbR, handL, handR, thighL, shinL, thighR, shinR, kneeL, kneeR, bootL, bootR);

  const _hip = new THREE.Vector3(), _sh = new THREE.Vector3(), _nk = new THREE.Vector3();
  const _shL = new THREE.Vector3(), _shR = new THREE.Vector3();
  const _elL = new THREE.Vector3(), _elR = new THREE.Vector3();
  // Exact measured coordinates of ROY's Ducati Panigale V4 clip-on grips (Cilindro.018: y=0.913, z=-0.447, x=±0.29)
  const _hl = new THREE.Vector3(-0.29, 0.913, -0.447), _hr = new THREE.Vector3(0.29, 0.913, -0.447);
  const _pL = new THREE.Vector3(-0.20, 0.42, 0.22), _pR = new THREE.Vector3(0.20, 0.42, 0.22);
  const _hipL = new THREE.Vector3(), _hipR = new THREE.Vector3(), _kL = new THREE.Vector3(), _kR = new THREE.Vector3();
  const _hp = new THREE.Vector3();

  const updatePose = ({ lean = 0, steer = 0, wheelSpin = 0, pitch = 0, brake = 0, boost = 0, pop = 0, tuck = 0.5 }) => {
    leanPivot.rotation.z = -lean;
    pitchPivot.rotation.x = pitch;
    steerPivot.rotation.y = steer * 0.26;
    frontWheel.rotation.x = -wheelSpin;
    rearWheel.rotation.x = -wheelSpin;
    if (glbSteer) glbSteer.rotation.y = steer * 0.26;
    if (glbFrontW) glbFrontW.rotation.x = -wheelSpin;
    if (glbRearW) glbRearW.rotation.x = -wheelSpin;

    const absL = Math.min(1, Math.abs(lean) / 0.92);
    const dir = Math.sign(lean) || 0;
    const off = dir * absL * 0.145;
    _hip.set(off, 0.78 - absL * 0.03, 0.24);
    _sh.set(off * 1.48, 1.04 - tuck * 0.07 - absL * 0.04, -0.14 - tuck * 0.04);
    _nk.set(off * 1.56, 1.12 - tuck * 0.08 - absL * 0.04, -0.23 - tuck * 0.04);

    pelvis.position.copy(_hip);
    alignLimb(torsoMesh, _hip, _sh);
    _hp.lerpVectors(_hip, _sh, 0.56); _hp.y += 0.088; _hp.z += 0.035;
    hump.position.copy(_hp); hump.rotation.x = -1.04 - tuck * 0.12;
    collar.position.copy(_sh);
    alignLimb(neck, _sh, _nk);
    head.position.set(_nk.x, _nk.y + 0.065, _nk.z - 0.055);
    head.rotation.set(-0.22 + tuck * 0.08, -dir * absL * 0.20, dir * absL * 0.12);

    _shL.set(_sh.x - 0.155, _sh.y - 0.015, _sh.z + 0.02);
    _shR.set(_sh.x + 0.155, _sh.y - 0.015, _sh.z + 0.02);
    shCapL.position.copy(_shL); shCapR.position.copy(_shR);
    _elL.set(_shL.x - 0.085, (_shL.y + _hl.y) * 0.5 - 0.03, (_shL.z + _hl.z) * 0.5 + 0.07);
    _elR.set(_shR.x + 0.085, (_shR.y + _hr.y) * 0.5 - 0.03, (_shR.z + _hr.z) * 0.5 + 0.07);
    alignLimb(uArmL, _shL, _elL); alignLimb(fArmL, _elL, _hl);
    alignLimb(uArmR, _shR, _elR); alignLimb(fArmR, _elR, _hr);
    elbL.position.copy(_elL); elbR.position.copy(_elR);
    handL.position.copy(_hl); handR.position.copy(_hr);

    _hipL.set(_hip.x - 0.105, _hip.y - 0.02, _hip.z - 0.02);
    _hipR.set(_hip.x + 0.105, _hip.y - 0.02, _hip.z - 0.02);
    const kOutL = dir < 0 ? 0.18 * absL : 0;
    const kOutR = dir > 0 ? 0.18 * absL : 0;
    _kL.set(-0.205 - kOutL, 0.59 - (dir < 0 ? 0.09 * absL : 0), -0.04);
    _kR.set(0.205 + kOutR, 0.59 - (dir > 0 ? 0.09 * absL : 0), -0.04);
    alignLimb(thighL, _hipL, _kL); alignLimb(shinL, _kL, _pL);
    alignLimb(thighR, _hipR, _kR); alignLimb(shinR, _kR, _pR);
    kneeL.position.copy(_kL); kneeR.position.copy(_kR);
    bootL.position.set(_pL.x, _pL.y + 0.015, _pL.z - 0.05);
    bootR.position.set(_pR.x, _pR.y + 0.015, _pR.z - 0.05);

    const bOn = brake > 0.12;
    tailMat.color.setHex(bOn ? 0xff6b44 : 0xff2218);
    tailGlow.material.opacity = bOn ? 0.88 : 0.44;
    tailPool.material.opacity = bOn ? 0.56 : 0.25;
    dashMat.color.setHex(boost > 0.2 ? 0x38d0ff : 0x102840);
    const fs = Math.max(boost, pop);
    flame.visible = fs > 0.04;
    if (flame.visible) { flameMat.opacity = Math.min(0.85, fs); flame.scale.set(1, 0.6 + fs * 0.9, 1); }
  };

  updatePose({});

  return {
    root, leanPivot, pitchPivot, body, steerPivot, frontWheel, rearWheel,
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose
  };
}

/**
 * Corvette 427 Carmageddon Tuning (by Vyacheslav) — real Blender-converted Draco .glb!
 */
function createCorvetteRig(spec, options = {}) {
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  const body = new THREE.Group();
  leanPivot.add(pitchPivot); pitchPivot.add(body); root.add(leanPivot);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 4.9),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);

  // NO ugly box placeholder — sleek loading pill displays until Draco .glb finishes decoding!
  const glbGroup = new THREE.Group();
  body.add(glbGroup);
  const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.20), getPlate007Mat('white'));
  p007.position.set(0, 0.44, 2.13); glbGroup.add(p007);
  glbGroup.visible = false;
  window.__setModelLoading?.(true);

  loadGlbModel('./models/corvette-427.glb').then((scene) => {
    const clone = scene.clone(true);
    clone.traverse((n) => {
      if (n.isMesh && n.material && n.material.isMeshStandardMaterial) {
        n.material = n.material.clone();
        n.material.envMapIntensity = 1.65;
        if (n.material.name.includes('window') || n.material.name.includes('glass')) {
          n.material.transparent = true; n.material.opacity = 0.55; n.material.depthWrite = false;
        }
      }
    });
    glbGroup.add(clone);
    glbGroup.visible = true;
    window.__setModelLoading?.(false);
  }).catch(() => { window.__setModelLoading?.(false); });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff281c });
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  tailGlow.scale.set(1.6, 0.55, 1); tailGlow.position.set(0, 0.58, 2.18); body.add(tailGlow);
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }));
  tailPool.rotation.x = -Math.PI / 2; tailPool.position.set(0, 0.04, 2.9); body.add(tailPool);

  let headBeam = null;
  if (!isLite) {
    const poolGeo = new THREE.PlaneGeometry(8.8, 30); poolGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffe9bc) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.18,0.52,vUv.y); float s=smoothstep(1.0,0.12,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.16,vUv.y); gl_FragColor=vec4(uColor,s*a*0.28); }`
    }));
    headBeam.position.set(0, 0.045, -16.2); body.add(headBeam);
  }

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 10), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(0, 0.50, 2.68); body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffdc70 });
  const riderPivot = new THREE.Group(); body.add(riderPivot);

  return {
    root, leanPivot, pitchPivot, body, steerPivot: new THREE.Group(), frontWheel: new THREE.Group(), rearWheel: new THREE.Group(),
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose({ lean = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean * 0.45;
      pitchPivot.rotation.x = pitch * 0.45;
      const bOn = brake > 0.12;
      tailMat.color.setHex(bOn ? 0xff6b44 : 0xff2218);
      tailGlow.material.opacity = bOn ? 0.90 : 0.44;
      tailPool.material.opacity = bOn ? 0.58 : 0.25;
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.04;
      if (flame.visible) { flameMat.opacity = Math.min(0.92, fs); flame.scale.set(1, 0.7 + fs * 1.1, 1); }
    }
  };
}

/**
 * Dieselpunk Motorbike (by TheAlex) — real FBX PBR textures converted to Draco .glb!
 */
function createDieselpunkRig(spec, options = {}) {
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, 0.77);
  const body = new THREE.Group();
  body.position.set(0, 0, -0.77);
  leanPivot.add(pitchPivot); pitchPivot.add(body); root.add(leanPivot);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 3.0),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);

  // NO ugly box placeholder — hide rider/bike until .glb arrives, show sleek loading pill!
  const glbGroup = new THREE.Group();
  body.add(glbGroup);
  glbGroup.visible = false;
  window.__setModelLoading?.(true);

  loadGlbModel('./models/dieselpunk.glb').then((scene) => {
    const clone = scene.clone(true);
    clone.traverse((n) => {
      if (n.isMesh && n.material && n.material.isMeshStandardMaterial) {
        n.material = n.material.clone();
        n.material.envMapIntensity = 1.45;
      }
    });
    glbGroup.add(clone);
    glbGroup.visible = true;
    riderPivot.visible = true;
    window.__setModelLoading?.(false);
  }).catch(() => { window.__setModelLoading?.(false); });

  // Rear "007" plate + brake light tucked flush to rear fender!
  const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), getPlate007Mat('vintage'));
  p007.position.set(0, 0.62, 0.99); p007.rotation.x = -0.22; glbGroup.add(p007);
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff281c });
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.03), tailMat);
  tb.position.set(0, 0.72, 0.96); body.add(tb);
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  tailGlow.scale.set(0.65, 0.42, 1); tailGlow.position.set(0, 0.72, 1.01); body.add(tailGlow);

  let headBeam = null;
  if (!isLite) {
    const poolGeo = new THREE.PlaneGeometry(7.2, 26); poolGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffdfa0) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.14,0.48,vUv.y); float s=smoothstep(1.0,0.12,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.16,vUv.y); gl_FragColor=vec4(uColor,s*a*0.26); }`
    }));
    headBeam.position.set(0, 0.045, -14.2); body.add(headBeam);
  }

  // Industrial rider locked directly onto measured Dieselpunk grips (y=1.129, z=-0.427, x=±0.42) & seat (y=0.718, z=0.496)!
  const riderPivot = new THREE.Group();
  riderPivot.visible = false;
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.72, metalness: 0.06 });
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.65, metalness: 0.12 });
  const helmMat = new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.36, metalness: 0.45 });
  const gogMat = new THREE.MeshStandardMaterial({ color: 0xd9942a, roughness: 0.12, metalness: 0.85 });

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), gearMat);
  pelvis.scale.set(1.12, 0.72, 1.0); pelvis.position.set(0, 0.80, 0.46);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.32, 6, 10), coatMat);
  torso.scale.set(1.12, 1.0, 0.74); torso.position.set(0, 1.06, 0.28); torso.rotation.x = -0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), helmMat);
  head.position.set(0, 1.33, 0.11);
  const goggles = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 14, 8, Math.PI * 1.15, Math.PI * 0.70, Math.PI * 0.30, Math.PI * 0.24),
    gogMat
  );
  goggles.position.set(0, 1.33, 0.11);
  const armGeo = makeMuscularLimb(0.050, 0.044, 0.036, 8);
  const aL = new THREE.Mesh(armGeo, coatMat); alignLimb(aL, new THREE.Vector3(-0.18, 1.18, 0.18), new THREE.Vector3(-0.42, 1.129, -0.427));
  const aR = new THREE.Mesh(armGeo, coatMat); alignLimb(aR, new THREE.Vector3(0.18, 1.18, 0.18), new THREE.Vector3(0.42, 1.129, -0.427));
  const handGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const hL = new THREE.Mesh(handGeo, gearMat); hL.position.set(-0.42, 1.129, -0.427);
  const hR = new THREE.Mesh(handGeo, gearMat); hR.position.set(0.42, 1.129, -0.427);
  const legGeo = makeMuscularLimb(0.068, 0.058, 0.046, 8);
  const lL = new THREE.Mesh(legGeo, gearMat); alignLimb(lL, new THREE.Vector3(-0.14, 0.78, 0.42), new THREE.Vector3(-0.24, 0.36, 0.16));
  const lR = new THREE.Mesh(legGeo, gearMat); alignLimb(lR, new THREE.Vector3(0.14, 0.78, 0.42), new THREE.Vector3(0.24, 0.36, 0.16));
  riderPivot.add(pelvis, torso, head, goggles, aL, aR, hL, hR, lL, lR);
  body.add(riderPivot);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.44, 8), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(0.26, 0.36, 1.05); body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffdc70 });

  return {
    root, leanPivot, pitchPivot, body, steerPivot: new THREE.Group(), frontWheel: new THREE.Group(), rearWheel: new THREE.Group(),
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose({ lean = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch * 0.75;
      const bOn = brake > 0.12;
      tailMat.color.setHex(bOn ? 0xff6b44 : 0xff2218);
      tailGlow.material.opacity = bOn ? 0.88 : 0.44;
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.04;
      if (flame.visible) { flameMat.opacity = Math.min(0.85, fs); flame.scale.set(1, 0.6 + fs * 0.8, 1); }
    }
  };
}

/**
 * Mustang Shelby GT500 Eleanor 1967 -> Mustang GT6 (Draco .glb, zero block flash!)
 */
function createMustangRig(spec, options = {}) {
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  const body = new THREE.Group();
  leanPivot.add(pitchPivot); pitchPivot.add(body); root.add(leanPivot);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 5.2),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);

  const glbGroup = new THREE.Group();
  glbGroup.visible = false;
  body.add(glbGroup);
  const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.20), getPlate007Mat('white'));
  p007.position.set(0, 0.48, 2.28); glbGroup.add(p007);
  window.__setModelLoading?.(true);

  loadGlbModel('./models/mustang-gt6.glb').then((scene) => {
    const clone = scene.clone(true);
    clone.traverse((n) => {
      if (n.isMesh && n.material && n.material.isMeshStandardMaterial) {
        n.material = n.material.clone();
        n.material.envMapIntensity = 1.75;
        if ((n.material.name || '').toLowerCase().includes('window')) {
          n.material.transparent = true; n.material.opacity = 0.56; n.material.depthWrite = false;
        }
      }
    });
    glbGroup.add(clone);
    glbGroup.visible = true;
    window.__setModelLoading?.(false);
  }).catch(() => { window.__setModelLoading?.(false); });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff261c });
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false }));
  tailGlow.scale.set(1.65, 0.48, 1); tailGlow.position.set(0, 0.62, 2.34); body.add(tailGlow);
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.4), new THREE.MeshBasicMaterial({ map: _tailGlowTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }));
  tailPool.rotation.x = -Math.PI / 2; tailPool.position.set(0, 0.04, 3.0); body.add(tailPool);

  let headBeam = null;
  if (!isLite) {
    const poolGeo = new THREE.PlaneGeometry(9.0, 32); poolGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffe9bc) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.18,0.52,vUv.y); float s=smoothstep(1.0,0.12,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.16,vUv.y); gl_FragColor=vec4(uColor,s*a*0.28); }`
    }));
    headBeam.position.set(0, 0.045, -16.8); body.add(headBeam);
  }

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.0, 8), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(0.55, 0.26, 2.55); body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffdc70 });
  const riderPivot = new THREE.Group(); body.add(riderPivot);

  return {
    root, leanPivot, pitchPivot, body, steerPivot: new THREE.Group(), frontWheel: new THREE.Group(), rearWheel: new THREE.Group(),
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose({ lean = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      leanPivot.rotation.z = -lean * 0.4;
      pitchPivot.rotation.x = pitch * 0.42;
      const bOn = brake > 0.12;
      tailMat.color.setHex(bOn ? 0xff6b44 : 0xff2218);
      tailGlow.material.opacity = bOn ? 0.90 : 0.42;
      tailPool.material.opacity = bOn ? 0.56 : 0.24;
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.04;
      if (flame.visible) { flameMat.opacity = Math.min(0.88, fs); flame.scale.set(1, 0.7 + fs * 1.0, 1); }
    }
  };
}

let _panelPbr = null;
function getPanelPBR() {
  if (!_panelPbr) _panelPbr = createPanelPBRTextures();
  return _panelPbr;
}

/**
 * Velocity 90 Sci-Fi Hover Bike (46.5 kB Draco .glb + painted panel/rivet/soot PBR + cyan anti-grav bob!)
 */
function createVelocityRig(spec, options = {}) {
  const isLite = Boolean(options.lite);
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const pitchPivot = new THREE.Group();
  const body = new THREE.Group();
  leanPivot.add(pitchPivot); pitchPivot.add(body); root.add(leanPivot);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 3.2),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.025; root.add(shadowMesh);

  // Soft glowing cyan anti-gravity hover field under the chassis!
  const hoverPool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 3.1),
    new THREE.MeshBasicMaterial({
      map: createGlowTexture('rgba(46,216,255,0.85)', 'rgba(18,120,255,0.18)'),
      transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5
    })
  );
  hoverPool.rotation.x = -Math.PI / 2; hoverPool.position.y = 0.04; root.add(hoverPool);

  const glbGroup = new THREE.Group();
  glbGroup.visible = false;
  body.add(glbGroup);
  const p007 = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.095), getPlate007Mat('white'));
  p007.position.set(0, 0.62, 1.32); p007.rotation.x = -0.25; glbGroup.add(p007);
  window.__setModelLoading?.(true);

  loadGlbModel('./models/velocity-90.glb').then((scene) => {
    const clone = scene.clone(true);
    const pbr = getPanelPBR();
    clone.traverse((n) => {
      if (n.isMesh && n.material && n.material.isMeshStandardMaterial) {
        n.material = n.material.clone();
        n.material.envMapIntensity = 1.75;
        // Apply painted panel lines, rivets, bare-metal edges & exhaust soot PBR set!
        n.material.map = pbr.map;
        n.material.roughnessMap = pbr.roughnessMap;
        n.material.metalnessMap = pbr.metalnessMap;
        n.material.bumpMap = pbr.bumpMap;
        n.material.bumpScale = 0.025;
        n.material.needsUpdate = true;
      }
    });
    glbGroup.add(clone);
    glbGroup.visible = true;
    window.__setModelLoading?.(false);
  }).catch(() => { window.__setModelLoading?.(false); });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0x26c6ff });
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createGlowTexture('rgba(64,220,255,0.95)', 'rgba(20,110,255,0.28)'),
    transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  tailGlow.scale.set(0.95, 0.52, 1); tailGlow.position.set(0, 0.68, 1.35); body.add(tailGlow);

  let headBeam = null;
  if (!isLite) {
    const poolGeo = new THREE.PlaneGeometry(7.8, 28); poolGeo.rotateX(-Math.PI / 2);
    headBeam = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0x9eeeff) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float w=mix(0.14,0.48,vUv.y); float s=smoothstep(1.0,0.12,abs(vUv.x-0.5)/w); float a=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.16,vUv.y); gl_FragColor=vec4(uColor,s*a*0.26); }`
    }));
    headBeam.position.set(0, 0.045, -14.8); body.add(headBeam);
  }

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.15, 10), flameMat);
  flame.rotation.x = Math.PI / 2; flame.position.set(0, 0.58, 1.82); body.add(flame);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x26c6ff });
  const riderPivot = new THREE.Group(); body.add(riderPivot);

  return {
    root, leanPivot, pitchPivot, body, steerPivot: new THREE.Group(), frontWheel: new THREE.Group(), rearWheel: new THREE.Group(),
    riderPivot, shadowMesh, tailMat, tailGlow, flame, flameMat, dashMat, headBeam,
    updatePose({ lean = 0, pitch = 0, brake = 0, boost = 0, pop = 0 }) {
      const t = performance.now() * 0.003;
      body.position.y = Math.sin(t) * 0.045;
      hoverPool.material.opacity = 0.45 + Math.sin(t * 2) * 0.12 + boost * 0.35;
      leanPivot.rotation.z = -lean;
      pitchPivot.rotation.x = pitch * 0.65;
      tailGlow.material.opacity = brake > 0.12 ? 0.92 : 0.58;
      const fs = Math.max(boost, pop);
      flame.visible = fs > 0.04;
      if (flame.visible) { flameMat.opacity = Math.min(0.95, fs); flame.scale.set(1, 0.7 + fs * 1.1, 1); }
    }
  };
}
