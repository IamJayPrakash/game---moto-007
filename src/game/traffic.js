import * as THREE from 'three';
import { createContactShadowTexture, createGlowTexture } from '../world/textures.js';

const CAR_COLORS = [0xd6dce4, 0x222c3c, 0xa12822, 0x3a5448, 0xc8a24a, 0x454d5c, 0xeae6de, 0x1e4a8c];

let _headTex = null;
let _tailTex = null;
let _shadowTex = null;

/** Smooth sculpted multi-station car body (zero boxy bricks!) */
function makeLoftedCar(stations, radialSegs = 12) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < stations.length; i++) {
    const [z, yBot, yTop, hwBot, hwTop] = stations[i];
    for (let j = 0; j <= radialSegs; j++) {
      const t = j / radialSegs;
      const ang = t * Math.PI * 2;
      const sy = Math.cos(ang);
      const sx = Math.sin(ang);
      const y = (yBot + yTop) * 0.5 + sy * (yTop - yBot) * 0.5;
      const hw = sy > 0 ? hwTop + (hwBot - hwTop) * (1 - sy) : hwBot;
      pos.push(sx * hw, y, z);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createCarMesh(color, kind = 'sedan') {
  if (!_headTex) _headTex = createGlowTexture('rgba(255,244,210,1)', 'rgba(255,220,150,0.42)');
  if (!_tailTex) _tailTex = createGlowTexture('rgba(255,55,40,1)', 'rgba(255,20,15,0.45)');
  if (!_shadowTex) _shadowTex = createContactShadowTexture();

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.16,
    metalness: 0.58,
    envMapIntensity: 1.35
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0e1828,
    roughness: 0.05,
    metalness: 0.92,
    envMapIntensity: 1.45
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0da, roughness: 0.25, metalness: 0.85 });

  const isVan = kind === 'van';
  const isCoupe = kind === 'coupe';

  // Ground contact shadow
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(isVan ? 2.55 : 2.35, isVan ? 5.2 : 4.8),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  g.add(sh);

  // Sculpted lofted body profile
  const stations = isVan
    ? [
        [-2.30, 0.34, 0.92, 0.88, 0.82],
        [-1.92, 0.32, 1.34, 0.96, 0.88],
        [-1.30, 0.32, 1.72, 0.98, 0.88],
        [1.92, 0.32, 1.72, 0.98, 0.88],
        [2.26, 0.34, 1.56, 0.94, 0.84],
        [2.32, 0.38, 0.65, 0.82, 0.74]
      ]
    : isCoupe
      ? [
          [-2.18, 0.26, 0.58, 0.80, 0.72],
          [-1.75, 0.24, 0.78, 0.94, 0.84],
          [-0.95, 0.24, 0.86, 0.96, 0.86],
          [-0.35, 0.24, 1.24, 0.95, 0.72],
          [0.55, 0.24, 1.22, 0.95, 0.70],
          [1.48, 0.24, 0.92, 0.96, 0.82],
          [2.08, 0.28, 0.82, 0.86, 0.76],
          [2.18, 0.32, 0.52, 0.72, 0.64]
        ]
      : [
          [-2.16, 0.28, 0.62, 0.82, 0.74],
          [-1.72, 0.26, 0.82, 0.92, 0.84],
          [-0.92, 0.26, 0.90, 0.94, 0.86],
          [-0.42, 0.26, 1.38, 0.94, 0.72],
          [0.82, 0.26, 1.36, 0.94, 0.72],
          [1.52, 0.26, 0.96, 0.94, 0.82],
          [2.08, 0.30, 0.88, 0.86, 0.78],
          [2.18, 0.34, 0.54, 0.72, 0.64]
        ];

  g.add(new THREE.Mesh(makeLoftedCar(stations, 12), bodyMat));

  // Reflective glass greenhouse belt
  if (!isVan) {
    const gh = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, isCoupe ? 1.85 : 2.15), glassMat);
    gh.position.set(0, isCoupe ? 1.04 : 1.14, isCoupe ? 0.14 : 0.22);
    g.add(gh);
  } else {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.48, 0.14), glassMat);
    wf.position.set(0, 1.38, -1.78);
    wf.rotation.x = -0.35;
    g.add(wf);
  }

  // Wheels + bright metallic alloy rims
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.23, 12);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.24, 10);
  rGeo.rotateZ(Math.PI / 2);
  const halfW = isVan ? 0.92 : 0.88;
  const wbZ = isVan ? 1.48 : 1.36;
  for (const sx of [-halfW, halfW]) {
    for (const sz of [-wbZ, wbZ]) {
      const wh = new THREE.Mesh(wGeo, wheelMat);
      wh.position.set(sx, 0.32, sz);
      const rm = new THREE.Mesh(rGeo, rimMat);
      rm.position.set(sx, 0.32, sz);
      g.add(wh, rm);
    }
  }

  // Sleek LED headlights + wrap-around rear LED taillight bar!
  const hlBarMat = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  const tlBarMat = new THREE.MeshBasicMaterial({ color: 0xff281c });
  const frontZ = isVan ? -2.28 : -2.14;
  const rearZ = isVan ? 2.30 : 2.14;
  for (const sx of [-0.62, 0.62]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.06), hlBarMat);
    strip.position.set(sx, isVan ? 0.72 : 0.56, frontZ);
    g.add(strip);

    const hl = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _headTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    hl.scale.set(1.3, 1.0, 1);
    hl.position.set(sx, isVan ? 0.72 : 0.56, frontZ - 0.12);
    g.add(hl);
  }
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(isVan ? 1.45 : 1.38, 0.075, 0.06), tlBarMat);
  tlBar.position.set(0, isVan ? 0.90 : 0.72, rearZ);
  g.add(tlBar);
  for (const sx of [-0.60, 0.60]) {
    const tl = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _tailTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tl.scale.set(1.1, 0.85, 1);
    tl.position.set(sx, isVan ? 0.90 : 0.72, rearZ + 0.12);
    g.add(tl);
  }

  return g;
}

/**
 * Lightweight recycling pool of sculpted mountain-pass traffic cars.
 * Zero allocations during driving!
 */
export class TrafficManager {
  constructor(scene, route, count = 16) {
    this.scene = scene;
    this.route = route;
    this.cars = [];
    this.sampleBuf = {};
    this.visible = false;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;

    for (let i = 0; i < count; i++) {
      const oncoming = i % 2 === 0;
      const kind = i % 5 === 0 ? 'van' : i % 3 === 0 ? 'coupe' : 'sedan';
      const mesh = createCarMesh(CAR_COLORS[i % CAR_COLORS.length], kind);
      mesh.visible = false;
      scene.add(mesh);
      this.cars.push({
        mesh,
        oncoming,
        kind,
        s: 0,
        d: oncoming ? -2.65 : 2.65,
        speed: oncoming ? 16 + (i % 4) * 2.5 : 14 + (i % 5) * 2.8,
        halfW: kind === 'van' ? 0.98 : 0.92,
        halfL: kind === 'van' ? 2.3 : 2.15,
        nearMissed: false,
        hitCooldown: 0
      });
    }
  }

  setVisible(on, startS = 26) {
    this.visible = on;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      c.mesh.visible = on;
      c.s = Math.min(this.route.length - 40, startS + 75 + i * 38);
      c.d = c.oncoming ? -2.65 : 2.65;
      c.nearMissed = false;
      c.hitCooldown = 0;
      this._syncCar(c);
    }
  }

  _syncCar(c) {
    const rs = this.route.sample(c.s, this.sampleBuf);
    const bk = Math.sin(rs.bank);
    c.mesh.position.set(rs.x + rs.rx * c.d, rs.y + c.d * bk, rs.z + rs.rz * c.d);
    c.mesh.rotation.y = rs.heading + (c.oncoming ? Math.PI : 0);
  }

  update(dt, bike, callbacks) {
    if (!this.visible) return;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    for (const c of this.cars) {
      if (c.hitCooldown > 0) c.hitCooldown -= dt;
      c.s += (c.oncoming ? -c.speed : c.speed) * dt;

      if (c.s < bike.s - 55 || c.s > bike.s + 540) {
        c.s = Math.min(this.route.length - 30, bike.s + 170 + Math.random() * 290);
        c.d = c.oncoming ? -2.65 + (Math.random() - 0.5) * 0.45 : 2.65 + (Math.random() - 0.5) * 0.45;
        c.nearMissed = false;
      }

      this._syncCar(c);

      const ds = Math.abs(c.s - bike.s);
      const dd = Math.abs(c.d - bike.d);

      if (ds < c.halfL + 0.9 && dd < c.halfW + 0.48 && c.hitCooldown <= 0) {
        c.hitCooldown = 0.85;
        bike.speed *= 0.48;
        bike.lean *= 0.4;
        bike.scrapeIntensity = 1.0;
        bike.d += bike.d >= c.d ? 1.15 : -1.15;
        this.combo = 0;
        callbacks.onHit?.();
      } else if (!c.nearMissed && ds < c.halfL + 1.4 && dd < c.halfW + 1.85 && bike.speed > 20) {
        c.nearMissed = true;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 4.2;
        const pts = (c.oncoming ? 250 : 150) * this.combo;
        this.score += pts;
        bike.boost = Math.min(1, bike.boost + 0.14);
        callbacks.onNearMiss?.(this.combo, pts, c.oncoming, Math.max(-1, Math.min(1, (c.d - bike.d) / 3.5)));
      }
    }
  }
}
