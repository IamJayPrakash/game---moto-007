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
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c6052';
  ctx.fillRect(0, 0, 256, 256);

  // Soft strata & moss patches
  for (let i = 0; i < 48; i++) {
    const x = hash(i * 2.7) * 256;
    const y = hash(i * 5.3) * 256;
    const w = 18 + hash(i * 3.1) * 48;
    const h = 8 + hash(i * 7.9) * 24;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(132, 118, 98, 0.25)' : 'rgba(54, 68, 46, 0.28)';
    ctx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 4200; i++) {
    const x = hash(i * 4.19) * 256;
    const y = hash(i * 6.83) * 256;
    const sz = 2 + Math.floor(hash(i * 9.7) * 4);
    const v = hash(i * 11.3);
    ctx.fillStyle = v > 0.55 ? 'rgba(116, 120, 96, 0.26)' : 'rgba(34, 34, 38, 0.28)';
    ctx.fillRect(x, y, sz, sz);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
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
export function createBannerTexture(text = 'PASSO SERA') {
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
