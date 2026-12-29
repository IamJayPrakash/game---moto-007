/**
 * Offline Hydraulic-Erosion Heightmap Generator (Node.js Float32Array JIT)
 * Generates public/terrain/heightmap.bin (256x256 Uint16 LE = 128 KiB raw)
 *
 * Pipeline:
 *   1. Ridged multifractal noise with 2D domain warping
 *   2. Slope-following directional gullies incised along local height gradient
 *   3. 1,200,000 hydraulic erosion droplets (inertia, velocity, water, evaporation,
 *      sediment capacity, bilinear Gaussian brush erosion & deposition)
 *   4. Thermal talus slope relaxation (caps overly steep cliffs)
 *   5. Clear valley / road flight corridor (r < 0.20 kept flat & rock-free)
 *
 * Run: node art/generate_terrain.mjs public/terrain/heightmap.bin
 */
import fs from 'fs';
import path from 'path';

const SIZE = 256;
const DROPLETS = 1_200_000;
const MAX_STEPS = 44;
const BRUSH_R = 2;
const outPath = process.argv[2] || 'public/terrain/heightmap.bin';

const hmap = new Float32Array(SIZE * SIZE);
const tmp = new Float32Array(SIZE * SIZE);

function hash2f(x, y) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2f(ix, iy);
  const b = hash2f(ix + 1, iy);
  const c = hash2f(ix, iy + 1);
  const d = hash2f(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, oct) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * noise2(x * f, y * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return v;
}

function ridgedFbm(x, y, oct) {
  let sum = 0, amp = 0.52, f = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x * f, y * f) * 2 - 1);
    n = n * n * w;
    w = Math.max(0.25, Math.min(1, n * 1.55));
    sum += n * amp;
    f *= 2.08;
    amp *= 0.49;
  }
  return sum;
}

// Fast XorShift32 PRNG
let rng = 0xc0ffee42 | 0;
function rand01() {
  rng ^= rng << 13;
  rng ^= rng >>> 17;
  rng ^= rng << 5;
  return (rng >>> 0) / 4294967296;
}

const t0 = Date.now();

// 1. Domain-warped ridged multifractal peaks + central rock-free valley corridor
for (let y = 0; y < SIZE; y++) {
  const v = y / (SIZE - 1);
  const cz = v * 2 - 1;
  for (let x = 0; x < SIZE; x++) {
    const u = x / (SIZE - 1);
    const cx = u * 2 - 1;
    const r = Math.hypot(cx, cz);

    const wx = (fbm(u * 3.1 + 1.4, v * 3.1 - 2.2, 3) - 0.5) * 0.42;
    const wz = (fbm(u * 3.1 - 3.7, v * 3.1 + 0.9, 3) - 0.5) * 0.42;
    const rid = ridgedFbm((u + wx) * 3.6 + 2.1, (v + wz) * 3.6 - 1.3, 6);
    const rolling = fbm(u * 2.4 - 1.2, v * 2.4 + 3.8, 4);

    let basin = Math.max(0, Math.min(1, (r - 0.20) / 0.38));
    basin = basin * basin * (3 - 2 * basin);
    let edge = Math.max(0, Math.min(1, (1 - r) / 0.22));
    edge = edge * 0.28 + 0.72;

    hmap[y * SIZE + x] = basin * edge * (0.28 + rid * 0.85 + rolling * 0.30);
  }
}

// 2. Slope-following directional gullies incised along local steepest descent
tmp.set(hmap);
for (let y = 2; y < SIZE - 2; y++) {
  const v = y / SIZE;
  for (let x = 2; x < SIZE - 2; x++) {
    const u = x / SIZE;
    const gx = tmp[y * SIZE + x + 1] - tmp[y * SIZE + x - 1];
    const gy = tmp[(y + 1) * SIZE + x] - tmp[(y - 1) * SIZE + x];
    const slope = Math.hypot(gx, gy);
    const chan = 1 - Math.abs(noise2(u * 11 + gy * 6.5, v * 11 - gx * 6.5) * 2 - 1);
    const incision = Math.min(0.045, (1 - chan * chan) * (slope * 1.15));
    hmap[y * SIZE + x] -= incision;
  }
}

// 3. Precompute normalized erosion brush & run 1,200,000 hydraulic erosion droplets!
const brushOff = [];
const brushW = [];
let wSum = 0;
for (let dy = -BRUSH_R; dy <= BRUSH_R; dy++) {
  for (let dx = -BRUSH_R; dx <= BRUSH_R; dx++) {
    const d = Math.hypot(dx, dy);
    if (d <= BRUSH_R) {
      const w = BRUSH_R - d + 0.25;
      brushOff.push(dy * SIZE + dx);
      brushW.push(w);
      wSum += w;
    }
  }
}
for (let i = 0; i < brushW.length; i++) brushW[i] /= wSum;
const bLen = brushW.length;
const bOffArr = Int32Array.from(brushOff);
const bWArr = Float32Array.from(brushW);

const inertia = 0.12;
const capacityFactor = 2.8;
const minCapacity = 0.005;
const erodeSpeed = 0.22;
const depositSpeed = 0.30;
const evapFactor = 1 - 0.025;
const gravity = 4.0;
const maxCoord = SIZE - 2.001;

for (let drop = 0; drop < DROPLETS; drop++) {
  let px = 2 + rand01() * (SIZE - 5);
  let py = 2 + rand01() * (SIZE - 5);
  let dx = 0, dy = 0, speed = 1, water = 1, sediment = 0;

  for (let step = 0; step < MAX_STEPS; step++) {
    const ix = px | 0;
    const iy = py | 0;
    if (ix < BRUSH_R || ix >= SIZE - BRUSH_R - 1 || iy < BRUSH_R || iy >= SIZE - BRUSH_R - 1) break;
    const idx = iy * SIZE + ix;
    const u = px - ix;
    const v = py - iy;
    const hNW = hmap[idx];
    const hNE = hmap[idx + 1];
    const hSW = hmap[idx + SIZE];
    const hSE = hmap[idx + SIZE + 1];

    const gx = (hNE - hNW) * (1 - v) + (hSE - hSW) * v;
    const gy = (hSW - hNW) * (1 - u) + (hSE - hNE) * u;
    const hOld = hNW * (1 - u) * (1 - v) + hNE * u * (1 - v) + hSW * (1 - u) * v + hSE * u * v;

    dx = dx * inertia - gx * (1 - inertia);
    dy = dy * inertia - gy * (1 - inertia);
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      const a = rand01() * 6.283185;
      dx = Math.cos(a);
      dy = Math.sin(a);
    } else {
      dx /= len;
      dy /= len;
    }

    const nx = px + dx;
    const ny = py + dy;
    if (nx < 1 || nx >= maxCoord || ny < 1 || ny >= maxCoord) break;

    const nix = nx | 0;
    const niy = ny | 0;
    const nidx = niy * SIZE + nix;
    const nu = nx - nix;
    const nv = ny - niy;
    const hNew =
      hmap[nidx] * (1 - nu) * (1 - nv) +
      hmap[nidx + 1] * nu * (1 - nv) +
      hmap[nidx + SIZE] * (1 - nu) * nv +
      hmap[nidx + SIZE + 1] * nu * nv;

    const deltaH = hNew - hOld;
    let cap = -deltaH * speed * water * capacityFactor;
    if (cap < minCapacity) cap = minCapacity;

    if (sediment > cap || deltaH > 0) {
      const dep = deltaH > 0 ? Math.min(deltaH, sediment) : (sediment - cap) * depositSpeed;
      sediment -= dep;
      hmap[idx] += dep * (1 - u) * (1 - v);
      hmap[idx + 1] += dep * u * (1 - v);
      hmap[idx + SIZE] += dep * (1 - u) * v;
      hmap[idx + SIZE + 1] += dep * u * v;
    } else {
      const er = Math.max(0, Math.min((cap - sediment) * erodeSpeed, -deltaH * 0.85));
      for (let bi = 0; bi < bLen; bi++) {
        const ti = idx + bOffArr[bi];
        const delta = Math.min(hmap[ti], er * bWArr[bi]);
        hmap[ti] -= delta;
        sediment += delta;
      }
    }

    const sp2 = speed * speed + deltaH * gravity;
    speed = sp2 > 0.0001 ? Math.sqrt(sp2) : 0.01;
    water *= evapFactor;
    px = nx;
    py = ny;
  }
}

// 4. Thermal talus relaxation — clamps excessively steep cliffs cleanly
const maxSlope = 0.018;
for (let it = 0; it < 10; it++) {
  tmp.set(hmap);
  for (let y = 1; y < SIZE - 1; y++) {
    const row = y * SIZE;
    for (let x = 1; x < SIZE - 1; x++) {
      const i = row + x;
      const h = tmp[i];
      let maxD = 0, nIdx = -1;
      let d = h - tmp[i - 1]; if (d > maxD) { maxD = d; nIdx = i - 1; }
      d = h - tmp[i + 1]; if (d > maxD) { maxD = d; nIdx = i + 1; }
      d = h - tmp[i - SIZE]; if (d > maxD) { maxD = d; nIdx = i - SIZE; }
      d = h - tmp[i + SIZE]; if (d > maxD) { maxD = d; nIdx = i + SIZE; }
      if (nIdx >= 0 && maxD > maxSlope) {
        const move = (maxD - maxSlope) * 0.36;
        hmap[i] -= move;
        hmap[nIdx] += move;
      }
    }
  }
}

// 5. Re-enforce clear valley / flight path (r < 0.19 flat & rock-free) & pack to Uint16 LE
let minH = Infinity, maxH = -Infinity;
for (let y = 0; y < SIZE; y++) {
  const cz = (y / (SIZE - 1)) * 2 - 1;
  for (let x = 0; x < SIZE; x++) {
    const cx = (x / (SIZE - 1)) * 2 - 1;
    const r = Math.hypot(cx, cz);
    let clear = Math.max(0, Math.min(1, (r - 0.19) / 0.16));
    clear = clear * clear * (3 - 2 * clear);
    const i = y * SIZE + x;
    const h = hmap[i] * clear;
    hmap[i] = h;
    if (h < minH) minH = h;
    if (h > maxH) maxH = h;
  }
}

const span = Math.max(1e-6, maxH - minH);
const out = new Uint16Array(SIZE * SIZE);
for (let i = 0; i < out.length; i++) {
  out[i] = Math.max(0, Math.min(65535, Math.round(((hmap[i] - minH) / span) * 65535)));
}

fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
fs.writeFileSync(outPath, Buffer.from(out.buffer));
console.log(
  `Generated ${outPath} (${SIZE}x${SIZE} Uint16, ${DROPLETS.toLocaleString()} droplets, ` +
  `${(out.byteLength / 1024).toFixed(1)} KiB, min=${minH.toFixed(4)}, max=${maxH.toFixed(4)}, ${((Date.now() - t0) / 1000).toFixed(2)}s)`
);
