import * as THREE from 'three';
import { createGlowTexture } from '../world/textures.js';

const CAR_COLORS = [0xd6dce2, 0x263242, 0x8f2c24, 0x3f5b4f, 0xc29e4c, 0x4b5262, 0xe8e4dc, 0x2d4870];

let _headTex = null;
let _tailTex = null;

function createCarMesh(color, isVan = false) {
  if (!_headTex) _headTex = createGlowTexture('rgba(255,244,210,1)', 'rgba(255,220,150,0.4)');
  if (!_tailTex) _tailTex = createGlowTexture('rgba(255,55,40,1)', 'rgba(255,20,15,0.45)');

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x111a28, roughness: 0.08, metalness: 0.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88 });

  const w = isVan ? 1.92 : 1.78;
  const h = isVan ? 1.15 : 0.56;
  const len = isVan ? 4.5 : 4.15;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), bodyMat);
  chassis.position.y = 0.34 + h / 2;
  g.add(chassis);

  if (!isVan) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.50, len * 0.52), glassMat);
    cabin.position.set(0, 0.34 + h + 0.22, 0.12);
    g.add(cabin);
  } else {
    const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.44, 0.12), glassMat);
    wind.position.set(0, 1.32, -len / 2 + 0.05);
    g.add(wind);
  }

  // Wheels
  const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  wg.rotateZ(Math.PI / 2);
  for (const sx of [-w / 2 + 0.08, w / 2 - 0.08]) {
    for (const sz of [-len * 0.32, len * 0.32]) {
      const wh = new THREE.Mesh(wg, wheelMat);
      wh.position.set(sx, 0.32, sz);
      g.add(wh);
    }
  }

  // Front warm headlights (-Z)
  for (const sx of [-w * 0.34, w * 0.34]) {
    const hl = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _headTex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    hl.scale.set(1.2, 1.0, 1);
    hl.position.set(sx, 0.62, -len / 2 - 0.06);
    g.add(hl);

    // Rear red tail lights (+Z)
    const tl = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: _tailTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tl.scale.set(1.1, 0.8, 1);
    tl.position.set(sx, 0.66, len / 2 + 0.06);
    g.add(tl);
  }

  return g;
}

/**
 * Lightweight recycling pool of mountain-pass traffic cars (oncoming left lane + cruising right lane).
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
      const isVan = i % 5 === 0;
      const mesh = createCarMesh(CAR_COLORS[i % CAR_COLORS.length], isVan);
      mesh.visible = false;
      scene.add(mesh);
      this.cars.push({
        mesh,
        oncoming,
        isVan,
        s: 0,
        d: oncoming ? -2.65 : 2.65,
        speed: oncoming ? 16 + (i % 4) * 2.5 : 14 + (i % 5) * 2.8,
        halfW: isVan ? 0.98 : 0.92,
        halfL: isVan ? 2.28 : 2.1,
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

      // Recycle smoothly ahead of the rider as they carve down the pass
      if (c.s < bike.s - 55 || c.s > bike.s + 540) {
        c.s = Math.min(this.route.length - 30, bike.s + 170 + Math.random() * 290);
        c.d = c.oncoming ? -2.65 + (Math.random() - 0.5) * 0.45 : 2.65 + (Math.random() - 0.5) * 0.45;
        c.nearMissed = false;
      }

      this._syncCar(c);

      // Collision & Near-Miss detection
      const ds = Math.abs(c.s - bike.s);
      const dd = Math.abs(c.d - bike.d);

      if (ds < c.halfL + 0.9 && dd < c.halfW + 0.48 && c.hitCooldown <= 0) {
        c.hitCooldown = 0.85;
        bike.speed *= 0.48;
        bike.lean *= 0.4;
        bike.scrapeIntensity = 1.0;
        // Gently push bike clear of car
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
        callbacks.onNearMiss?.(this.combo, pts, c.oncoming);
      }
    }
  }
}
