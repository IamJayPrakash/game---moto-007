import { ROUTE_LENGTH, ROAD_HALF_WIDTH, STAGES } from '../config.js';

const STEP = 4; // 4m sample spacing -> 3001 points (tiny ~200 KB in RAM!)
const COUNT = Math.floor(ROUTE_LENGTH / STEP) + 1;

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Smooth Italian mountain-pass curvature recipe (signed radians per meter)
function curvatureAt(s) {
  const t = s / ROUTE_LENGTH;
  let k = 0;

  // Stage 1: Lago di Sera — gentle lakeside sweepers
  k += 0.0022 * Math.sin(s * 0.0052) * (1 - smoothstep(1600, 2200, s));
  // Dramatic switchback exiting the lake dam
  k += 0.0068 * Math.exp(-Math.pow((s - 1850) / 140, 2));

  // Stage 2: Bosco Verde — flowing rhythmic forest hairpins
  const forest = smoothstep(1800, 2300, s) * (1 - smoothstep(3800, 4200, s));
  k += forest * (0.0048 * Math.sin(s * 0.0095) - 0.0056 * Math.exp(-Math.pow((s - 2920) / 105, 2)));
  k += forest * 0.0062 * Math.exp(-Math.pow((s - 3480) / 110, 2));

  // Stage 3: San Luca — long fast mountain-ridge S-bends
  const village = smoothstep(3800, 4300, s) * (1 - smoothstep(5800, 6200, s));
  k += village * (0.0036 * Math.sin(s * 0.0068 + 0.8) + 0.0022 * Math.sin(s * 0.015));

  // Stage 4: Val di Rocca — canyon viaduct & tight rock bend
  const canyon = smoothstep(5800, 6300, s) * (1 - smoothstep(7800, 8200, s));
  k += canyon * (-0.0058 * Math.exp(-Math.pow((s - 6650) / 120, 2)) + 0.0052 * Math.exp(-Math.pow((s - 7350) / 115, 2)));
  k += canyon * 0.0028 * Math.sin(s * 0.0082);

  // Stage 5: Passo delle Aquile — exhilarating high-speed pass sweepers & double hairpin
  const crest = smoothstep(7800, 8300, s) * (1 - smoothstep(9800, 10200, s));
  k += crest * (0.0045 * Math.sin(s * 0.0105) + 0.0072 * Math.exp(-Math.pow((s - 8750) / 95, 2)) - 0.0070 * Math.exp(-Math.pow((s - 9280) / 98, 2)));

  // Stage 6: Punta Stella — sweeping coastal boulevard into lighthouse straight
  const coast = smoothstep(9800, 10300, s) * (1 - smoothstep(11550, 11900, s));
  k += coast * (0.0024 * Math.sin(s * 0.0058));

  // Keep the starting grid (0-240m) and finish line (11650-12000m) straight & majestic
  const startFade = smoothstep(120, 320, s);
  const endFade = 1 - smoothstep(11500, 11800, s);
  // Subtle overall heading arc toward the sunset sea
  const baseArc = 0.00018 * Math.sin(t * Math.PI * 2.2);

  return (k + baseArc) * startFade * endFade;
}

// Continuous elevation descending from 420m (alpine lake) down to 6m (sea coast)
function elevationAt(s) {
  const t = s / ROUTE_LENGTH;
  const descent = 414 * Math.pow(1 - t, 1.18) + 6;
  const undulation =
    14 * Math.sin(t * Math.PI * 7.0) * smoothstep(0.05, 0.15, t) * (1 - smoothstep(0.84, 0.96, t)) +
    6 * Math.sin(t * Math.PI * 16.0) * smoothstep(0.12, 0.25, t) * (1 - smoothstep(0.82, 0.95, t));
  return descent + undulation;
}

export class Route {
  constructor() {
    this.length = ROUTE_LENGTH;
    this.step = STEP;
    this.count = COUNT;
    this.halfWidth = ROAD_HALF_WIDTH;

    this.px = new Float32Array(COUNT);
    this.py = new Float32Array(COUNT);
    this.pz = new Float32Array(COUNT);
    this.tx = new Float32Array(COUNT);
    this.ty = new Float32Array(COUNT);
    this.tz = new Float32Array(COUNT);
    this.rx = new Float32Array(COUNT);
    this.rz = new Float32Array(COUNT);
    this.curv = new Float32Array(COUNT);
    this.heading = new Float32Array(COUNT);
    this.bank = new Float32Array(COUNT); // subtle MotoGP road camber

    let x = 0;
    let z = 0;
    let yaw = 0; // heading 0 points along -Z

    for (let i = 0; i < COUNT; i++) {
      const s = i * STEP;
      const k = curvatureAt(s);
      const y = elevationAt(s);

      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      this.curv[i] = k;
      this.heading[i] = yaw;
      this.bank[i] = Math.max(-0.085, Math.min(0.085, k * 11.5));

      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      // Forward vector along -Z rotated by yaw
      const fx = -sinY;
      const fz = -cosY;
      // Right vector (+X rotated by yaw)
      this.rx[i] = cosY;
      this.rz[i] = -sinY;

      this.tx[i] = fx;
      this.tz[i] = fz;

      yaw += k * STEP;
      x += fx * STEP;
      z += fz * STEP;
    }

    // Compute exact slope ty and normalize tangent
    for (let i = 0; i < COUNT; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(COUNT - 1, i + 1);
      const dx = this.px[i1] - this.px[i0];
      const dy = this.py[i1] - this.py[i0];
      const dz = this.pz[i1] - this.pz[i0];
      const inv = 1 / (Math.hypot(dx, dy, dz) || 1);
      this.tx[i] = dx * inv;
      this.ty[i] = dy * inv;
      this.tz[i] = dz * inv;
    }

    // Compute bounding box for full-route 2D map
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < COUNT; i += 4) {
      if (this.px[i] < minX) minX = this.px[i];
      if (this.px[i] > maxX) maxX = this.px[i];
      if (this.pz[i] < minZ) minZ = this.pz[i];
      if (this.pz[i] > maxZ) maxZ = this.pz[i];
    }
    this.bounds = { minX, maxX, minZ, maxZ };
    this.seaY = 1.5;
    this.lakeY = elevationAt(0) - 7.5;
  }

  sample(s, out) {
    const cs = Math.max(0, Math.min(this.length, s));
    const fi = cs / this.step;
    const i0 = Math.min(this.count - 2, Math.floor(fi));
    const t = fi - i0;
    const i1 = i0 + 1;

    const target = out || {
      x: 0, y: 0, z: 0,
      tx: 0, ty: 0, tz: -1,
      rx: 1, rz: 0,
      curv: 0, heading: 0, bank: 0,
      halfWidth: this.halfWidth,
      s: cs,
      stageIndex: 0
    };

    target.s = cs;
    target.x = this.px[i0] + (this.px[i1] - this.px[i0]) * t;
    target.y = this.py[i0] + (this.py[i1] - this.py[i0]) * t;
    target.z = this.pz[i0] + (this.pz[i1] - this.pz[i0]) * t;
    target.tx = this.tx[i0] + (this.tx[i1] - this.tx[i0]) * t;
    target.ty = this.ty[i0] + (this.ty[i1] - this.ty[i0]) * t;
    target.tz = this.tz[i0] + (this.tz[i1] - this.tz[i0]) * t;
    target.rx = this.rx[i0] + (this.rx[i1] - this.rx[i0]) * t;
    target.rz = this.rz[i0] + (this.rz[i1] - this.rz[i0]) * t;
    target.curv = this.curv[i0] + (this.curv[i1] - this.curv[i0]) * t;
    target.heading = this.heading[i0] + (this.heading[i1] - this.heading[i0]) * t;
    target.bank = this.bank[i0] + (this.bank[i1] - this.bank[i0]) * t;
    target.halfWidth = this.halfWidth;
    target.stageIndex = this.stageIndexAt(cs);
    return target;
  }

  stageIndexAt(s) {
    for (let i = 0; i < STAGES.length; i++) {
      if (s < STAGES[i].end) return i;
    }
    return STAGES.length - 1;
  }

  stageAt(s) {
    return STAGES[this.stageIndexAt(s)];
  }
}
