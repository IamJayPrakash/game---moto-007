import * as THREE from 'three';

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Procedural asphalt road texture with aggregate grain, crisp edge lines, centerline, & slight tire track sheen
export function createRoadTextures() {
  const w = 512;
  const h = 512;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const ctx = diffCanvas.getContext('2d');

  // Deep cool-charcoal alpine asphalt base
  ctx.fillStyle = '#26292e';
  ctx.fillRect(0, 0, w, h);

  // Subtle worn wheel-track lanes (center of left & right lanes slightly darker/smoother)
  const drawLaneWear = (cx) => {
    const g = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    g.addColorStop(0, 'rgba(14,16,20,0)');
    g.addColorStop(0.5, 'rgba(14,16,20,0.22)');
    g.addColorStop(1, 'rgba(14,16,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 56, 0, 112, h);
  };
  drawLaneWear(w * 0.28);
  drawLaneWear(w * 0.72);

  // Shoulder dust/gravel tint at extreme outer edges
  const leftEdge = ctx.createLinearGradient(0, 0, 34, 0);
  leftEdge.addColorStop(0, 'rgba(92, 82, 70, 0.55)');
  leftEdge.addColorStop(1, 'rgba(92, 82, 70, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 34, h);

  const rightEdge = ctx.createLinearGradient(w, 0, w - 34, 0);
  rightEdge.addColorStop(0, 'rgba(92, 82, 70, 0.55)');
  rightEdge.addColorStop(1, 'rgba(92, 82, 70, 0)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(w - 34, 0, 34, h);

  // Crisp aggregate grain (tiny fast deterministic speckles)
  for (let i = 0; i < 6500; i++) {
    const x = hash(i * 1.13) * w;
    const y = hash(i * 2.37) * h;
    const v = 28 + Math.floor(hash(i * 3.71) * 38);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Painted solid outer white edge lines
  ctx.fillStyle = 'rgba(232, 234, 228, 0.88)';
  ctx.fillRect(24, 0, 8, h);
  ctx.fillRect(w - 32, 0, 8, h);

  // Subtle racing curb rumble strip edge hints
  ctx.fillStyle = 'rgba(218, 92, 54, 0.16)';
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);

  // Center dashed line (clean warm-white Italian pass marking)
  ctx.fillStyle = 'rgba(244, 238, 222, 0.9)';
  ctx.fillRect(w / 2 - 4, 28, 8, 190);
  ctx.fillRect(w / 2 - 4, 284, 8, 190);

  // Roughness map (glossy faint tracks catch dusk sunset reflection!)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, 256, 256);

  const drawGloss = (cx) => {
    const g = rctx.createLinearGradient(cx - 34, 0, cx + 34, 0);
    g.addColorStop(0, 'rgba(130,130,130,0)');
    g.addColorStop(0.5, 'rgba(95,95,95,0.65)');
    g.addColorStop(1, 'rgba(130,130,130,0)');
    rctx.fillStyle = g;
    rctx.fillRect(cx - 34, 0, 68, 256);
  };
  drawGloss(256 * 0.28);
  drawGloss(256 * 0.72);
  for (let i = 0; i < 1800; i++) {
    const x = hash(i * 5.1) * 256;
    const y = hash(i * 7.3) * 256;
    const g = 140 + Math.floor(hash(i * 2.9) * 85);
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

  return { map, roughnessMap };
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

// Subtle procedural terrain grain texture
export function createTerrainTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3e4238';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = hash(i * 4.19) * 256;
    const y = hash(i * 6.83) * 256;
    const sz = 2 + Math.floor(hash(i * 9.7) * 5);
    const v = hash(i * 11.3);
    ctx.fillStyle = v > 0.5 ? 'rgba(92, 98, 72, 0.25)' : 'rgba(38, 36, 32, 0.28)';
    ctx.fillRect(x, y, sz, sz);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Chevron curve-warning sign texture (black/amber Italian alpine marker)
export function createChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#17191d';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f4a34c';
  ctx.lineWidth = 22;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(42, 18);
  ctx.lineTo(94, 64);
  ctx.lineTo(42, 110);
  ctx.stroke();
  ctx.strokeStyle = '#d8dce2';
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

// Start/Finish checkered line stripe texture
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
