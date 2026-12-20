import * as THREE from 'three';
import { createContactShadowTexture, createGlowTexture } from '../world/textures.js';

let _shadowTex = null;
let _tailGlowTex = null;
let _suitTexCache = new Map();
let _helmetTexCache = new Map();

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
    steerPivot.add(grip);
  }

  const fender = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.025, 0.052, 6, 12, Math.PI * 0.56), paintMat);
  fender.rotation.y = Math.PI / 2;
  fender.rotation.z = Math.PI * 0.22;
  fender.scale.set(1.0, 1.0, 1.45);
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
  body.add(hugger);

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

  // Side accent livery decals matching each bike
  for (const sx of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.BoxGeometry(0.015, aero === 'ducati' ? 0.11 : 0.075, 0.46), accentMat);
    decal.position.set(sx * (aero === 'triple' ? 0.21 : 0.245), 0.56, -0.34);
    decal.rotation.x = -0.22;
    body.add(decal);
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
  body.add(screen);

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

  // Rear LED Brake Light Bar + halo
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.038, 0.035), tailMat);
  tailBar.position.set(0, aero === 'kawasaki' ? 1.00 : 0.94, aero === 'aprilia' ? 0.95 : 0.90);
  body.add(tailBar);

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

  // Classic painted toolbox side panels under seat
  for (const sx of [-0.14, 0.14]) {
    const box = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), paintMat);
    box.scale.set(0.42, 0.85, 1.25);
    box.position.set(sx, 0.56, 0.26);
    body.add(box);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, 0.12), goldMat);
    badge.position.set(sx + Math.sign(sx) * 0.045, 0.57, 0.26);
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

  // Classic rubber tank knee pads + gold heritage emblem wing bars!
  for (const sx of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), rubberMat);
    pad.scale.set(0.22, 0.62, 1.35);
    pad.position.set(sx * 0.195, 0.82, -0.08);
    pad.rotation.x = 0.22;
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.16), goldMat);
    emblem.position.set(sx * 0.21, 0.89, -0.26);
    emblem.rotation.x = 0.18;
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
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.012), mat(0xedeae0, 0.55, 0.1));
  plate.position.set(0, 0.52, 1.15);
  plate.rotation.x = -0.25;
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
