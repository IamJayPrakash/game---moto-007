import * as THREE from 'three';

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Procedural asphalt PBR set (albedo + damp tire-track roughness + tactile aggregate bump!)
export function createRoadTextures() {
  const w = 512;
  const h = 512;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const ctx = diffCanvas.getContext('2d');

  // Cool weathered alpine granite-asphalt base
  ctx.fillStyle = '#2d323b';
  ctx.fillRect(0, 0, w, h);

  // Subtle macro asphalt patching & damp darkening variation
  for (let i = 0; i < 42; i++) {
    const px = hash(i * 1.9) * w;
    const py = hash(i * 3.1) * h;
    const rx = 28 + hash(i * 4.7) * 65;
    const ry = 35 + hash(i * 6.3) * 90;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 22, 28, 0.16)' : 'rgba(66, 72, 82, 0.10)';
    ctx.fillRect(px - rx / 2, py - ry / 2, rx, ry);
  }

  // Subtle worn wheel-track lanes (center of left & right lanes darker & slightly damp)
  const drawLaneWear = (cx) => {
    const g = ctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    g.addColorStop(0, 'rgba(14,17,22,0)');
    g.addColorStop(0.5, 'rgba(12,15,20,0.34)');
    g.addColorStop(1, 'rgba(14,17,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 58, 0, 116, h);
  };
  drawLaneWear(w * 0.28);
  drawLaneWear(w * 0.72);

  // Subtle dust/gravel blending at outer edges
  const leftEdge = ctx.createLinearGradient(0, 0, 42, 0);
  leftEdge.addColorStop(0, 'rgba(110, 96, 82, 0.62)');
  leftEdge.addColorStop(1, 'rgba(110, 96, 82, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 42, h);

  const rightEdge = ctx.createLinearGradient(w, 0, w - 42, 0);
  rightEdge.addColorStop(0, 'rgba(110, 96, 82, 0.62)');
  rightEdge.addColorStop(1, 'rgba(110, 96, 82, 0)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(w - 42, 0, 42, h);

  // Tactile bump canvas (fine crisp granite aggregate!)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, 256, 256);

  // Aggregate speckles on both diffuse & bump
  for (let i = 0; i < 8500; i++) {
    const x = hash(i * 1.13) * w;
    const y = hash(i * 2.37) * h;
    const v = 34 + Math.floor(hash(i * 3.71) * 44);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
    if (i < 4200) {
      const bv = 85 + Math.floor(hash(i * 5.3) * 90);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }

  // Painted solid outer white edge lines (slightly weathered)
  ctx.fillStyle = 'rgba(235, 236, 228, 0.90)';
  ctx.fillRect(24, 0, 8, h);
  ctx.fillRect(w - 32, 0, 8, h);

  // Crisp MotoGP red/white apex curbing accents
  for (let y = 0; y < h; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(208, 56, 40, 0.62)' : 'rgba(238, 238, 230, 0.55)';
    ctx.fillRect(0, y, 16, 64);
    ctx.fillRect(w - 16, y, 16, 64);
  }

  // Center dashed line
  ctx.fillStyle = 'rgba(244, 238, 220, 0.92)';
  ctx.fillRect(w / 2 - 4, 28, 8, 186);
  ctx.fillRect(w / 2 - 4, 284, 8, 186);

  // Balanced roughness map (soft silk sheen on worn tracks — reflects PMREM sunset without blowing out!)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#c4c4c4';
  rctx.fillRect(0, 0, 256, 256);

  const drawGloss = (cx) => {
    const g = rctx.createLinearGradient(cx - 38, 0, cx + 38, 0);
    g.addColorStop(0, 'rgba(130,130,130,0)');
    g.addColorStop(0.5, 'rgba(72,72,72,0.72)');
    g.addColorStop(1, 'rgba(130,130,130,0)');
    rctx.fillStyle = g;
    rctx.fillRect(cx - 38, 0, 76, 256);
  };
  drawGloss(256 * 0.28);
  drawGloss(256 * 0.72);
  // Subtle damp twilight puddle variation
  for (let i = 0; i < 18; i++) {
    const gx = hash(i * 4.3) * 256;
    const gy = hash(i * 8.1) * 256;
    const gr = 18 + hash(i * 2.9) * 32;
    const pg = rctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
    pg.addColorStop(0, 'rgba(58,58,58,0.55)');
    pg.addColorStop(1, 'rgba(180,180,180,0)');
    rctx.fillStyle = pg;
    rctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  for (let i = 0; i < 2000; i++) {
    const x = hash(i * 5.1) * 256;
    const y = hash(i * 7.3) * 256;
    const g = 135 + Math.floor(hash(i * 2.9) * 85);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap, bumpMap };
}

// Soft radial shadow texture for bikes (cheap grounded contact shadow on all GPUs!)
export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Warm additive glow sprite for streetlamps, taillights, and lighthouse beam
export function createGlowTexture(inner = 'rgba(255,220,165,1)', mid = 'rgba(255,165,78,0.45)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Rich organic procedural alpine rock & meadow texture + subtle bump
export function createTerrainTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  // Natural calm PUBG/GTA olive-earth base (no harsh striped banding!)
  ctx.fillStyle = '#7e806e';
  ctx.fillRect(0, 0, S, S);

  // Soft organic grass, dry earth, and weathered stone blotches (seamless wrap feel)
  for (let i = 0; i < 240; i++) {
    const x = hash(i * 4.7) * S;
    const y = hash(i * 7.3) * S;
    const r = 18 + hash(i * 1.9) * 56;
    const pick = i % 4;
    const col =
      pick === 0
        ? 'rgba(84, 102, 68, 0.22)'   // muted hillside grass
        : pick === 1
          ? 'rgba(138, 126, 102, 0.20)' // sunlit dry soil / ochre
          : pick === 2
            ? 'rgba(104, 102, 98, 0.24)' // weathered granite
            : 'rgba(54, 58, 48, 0.20)';  // deep ground shade
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine natural gravel, dirt & grass tuft micro-grain (looks crisp close up!)
  for (let i = 0; i < 9500; i++) {
    const x = hash(i * 4.19) * S;
    const y = hash(i * 6.83) * S;
    const sz = 1 + Math.floor(hash(i * 9.7) * 3);
    const v = hash(i * 11.3);
    ctx.fillStyle =
      v > 0.72
        ? 'rgba(176, 168, 148, 0.22)'
        : v > 0.42
          ? 'rgba(92, 102, 74, 0.22)'
          : 'rgba(42, 42, 38, 0.24)';
    ctx.fillRect(x, y, sz, sz);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 3.2);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Organic soft grayscale bump map for subtle rocky/soil depth without artificial lines
export function createTerrainBumpTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const x = hash(i * 2.9) * S;
    const y = hash(i * 6.1) * S;
    const r = 8 + hash(i * 4.3) * 26;
    const tone = i % 2 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(55,55,55,0.22)';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 3200; i++) {
    const x = hash(i * 3.7) * S;
    const y = hash(i * 8.1) * S;
    const g = 60 + Math.floor(hash(i * 12.1) * 140);
    ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 3.2);
  return tex;
}

// Chevron curve-warning sign texture (black/amber Italian alpine marker)
export function createChevronTexture(dir = 'right') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f5a638';
  ctx.lineWidth = 22;
  ctx.lineCap = 'square';
  ctx.beginPath();
  if (dir === 'left') {
    ctx.moveTo(86, 18);
    ctx.lineTo(34, 64);
    ctx.lineTo(86, 110);
  } else {
    ctx.moveTo(42, 18);
    ctx.lineTo(94, 64);
    ctx.lineTo(42, 110);
  }
  ctx.stroke();
  ctx.strokeStyle = '#e6eaf0';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Start / Finish arch banner texture
export function createBannerTexture(text = 'SUNSET PASS') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111622';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#d94d26';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 88, 512, 8);
  ctx.fillStyle = '#f4f4ed';
  ctx.font = 'bold 42px Bahnschrift, "Arial Narrow", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Warm Italian villa plaster facade with glowing dusk windows
export function createVillaWallTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8b498';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle stucco grain
  for (let i = 0; i < 400; i++) {
    const x = hash(i * 3.1) * 128;
    const y = hash(i * 6.7) * 128;
    ctx.fillStyle = i % 2 ? 'rgba(255,245,228,0.18)' : 'rgba(90,72,56,0.12)';
    ctx.fillRect(x, y, 3, 3);
  }
  // Glowing warm dusk windows (2x2)
  const drawWin = (x, y, lit) => {
    ctx.fillStyle = '#2d2624';
    ctx.fillRect(x - 2, y - 2, 22, 28);
    ctx.fillStyle = lit ? '#ffbe68' : '#242b38';
    ctx.fillRect(x, y, 18, 24);
    ctx.fillStyle = '#2d2624';
    ctx.fillRect(x + 8, y, 2, 24);
    ctx.fillRect(x, y + 11, 18, 2);
  };
  drawWin(22, 22, true);
  drawWin(84, 22, false);
  drawWin(22, 74, true);
  drawWin(84, 74, true);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function createCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f2f2eb' : '#181c22';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-craft procedural Italian alpine spruce/pine branching foliage card (Strada-style, zero download!)
export function createPineFoliageTexture() {
  const w = 256;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Tapered dark bark trunk extending straight down into the terrain
  const tGrad = ctx.createLinearGradient(w / 2 - 9, 0, w / 2 + 9, 0);
  tGrad.addColorStop(0, '#5a3f2d');
  tGrad.addColorStop(0.5, '#332318');
  tGrad.addColorStop(1, '#1b120d');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 12, h);
  ctx.lineTo(w / 2 - 3, 30);
  ctx.lineTo(w / 2 + 3, 30);
  ctx.lineTo(w / 2 + 12, h);
  ctx.closePath();
  ctx.fill();

  // Overlapping downward-drooping feathered pine boughs (warm sunset left, cool twilight right!)
  const tiers = 16;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = 26 + f * (h - 94);
    const span = 14 + Math.pow(f, 0.85) * 98;
    const sprays = 14 + Math.floor(f * 28);

    for (let s = 0; s < sprays; s++) {
      const r1 = hash(t * 31.7 + s * 7.3);
      const r2 = hash(t * 17.1 + s * 13.9);
      const side = (s / (sprays - 1)) * 2 - 1;
      const bx = w / 2 + side * span * (0.20 + r1 * 0.85);
      const by = y + Math.abs(side) * (10 + f * 18) + (r2 - 0.5) * 16;

      const lit = side < 0 ? 1.0 - Math.abs(side) * 0.22 : 0.62;
      const rr = Math.floor((34 + r1 * 28) * lit + (side < -0.35 ? 24 : 0));
      const gg = Math.floor((62 + r2 * 40) * lit + (side < -0.35 ? 10 : 0));
      const bb = Math.floor((42 + r1 * 20) * (side > 0.2 ? 1.15 : 0.9));
      ctx.fillStyle = `rgba(${rr},${gg},${bb},0.98)`;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(side * (0.35 + r2 * 0.35));
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 + r1 * 14, 5.5 + r2 * 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Organic needle-tuft edge spikes
  for (let i = 0; i < 420; i++) {
    const f = hash(i * 2.13);
    const y = 24 + f * (h - 90);
    const span = 12 + Math.pow(f, 0.85) * 96;
    const x = w / 2 + (hash(i * 5.77) * 2 - 1) * span;
    const warm = x < w / 2 - 16;
    ctx.strokeStyle = warm ? 'rgba(92, 118, 66, 0.95)' : 'rgba(24, 44, 32, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (hash(i * 9.1) - 0.5) * 14, y + 6 + hash(i * 3.7) * 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-craft procedural Mediterranean Tuscan Cypress foliage card
export function createCypressFoliageTexture() {
  const w = 160;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#38271b';
  ctx.fillRect(w / 2 - 7, h - 78, 14, 78);

  for (let i = 0; i < 460; i++) {
    const f = hash(i * 3.41);
    const y = 16 + f * (h - 72);
    const profile = Math.sin(Math.pow(f, 0.78) * Math.PI) * 44 + 6;
    const side = hash(i * 7.19) * 2 - 1;
    const x = w / 2 + side * profile * (0.25 + hash(i * 11.3) * 0.78);
    const warm = side < -0.25;
    const rr = warm ? 64 + Math.floor(hash(i * 2.1) * 28) : 28 + Math.floor(hash(i * 4.1) * 18);
    const gg = warm ? 84 + Math.floor(hash(i * 5.1) * 32) : 52 + Math.floor(hash(i * 6.1) * 22);
    const bb = warm ? 42 + Math.floor(hash(i * 8.1) * 16) : 36 + Math.floor(hash(i * 9.1) * 14);
    ctx.fillStyle = `rgba(${rr},${gg},${bb},0.98)`;
    ctx.beginPath();
    ctx.ellipse(x, y, 7 + hash(i * 1.7) * 9, 10 + hash(i * 2.9) * 12, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural corrugated galvanized W-beam steel highway guardrail texture
export function createGuardrailTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0.0, '#c8cfd8');
  g.addColorStop(0.18, '#eef2f6');
  g.addColorStop(0.36, '#7a828c');
  g.addColorStop(0.50, '#d8dfe6');
  g.addColorStop(0.66, '#78808a');
  g.addColorStop(0.84, '#e4e8ee');
  g.addColorStop(1.0, '#969ea8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);

  // Subtle horizontal galvanized grain & splice seam bolts
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 4.3) * 256;
    const y = hash(i * 7.7) * 64;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(30,36,44,0.14)';
    ctx.fillRect(x, y, 8, 1);
  }
  ctx.fillStyle = 'rgba(40,46,54,0.55)';
  ctx.fillRect(126, 0, 3, 64);
  for (const bx of [120, 134]) {
    for (const by of [14, 32, 50]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
