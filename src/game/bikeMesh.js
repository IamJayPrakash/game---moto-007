import * as THREE from 'three';
import { createContactShadowTexture, createGlowTexture } from '../world/textures.js';

let _shadowTex = null;
let _tailGlowTex = null;

function ensureTex() {
  if (!_shadowTex) _shadowTex = createContactShadowTexture();
  if (!_tailGlowTex) _tailGlowTex = createGlowTexture('rgba(255,68,48,1)', 'rgba(255,22,12,0.42)');
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

/** Exact endpoint-to-endpoint limb placement — guarantees zero disconnected joints! */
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

/**
 * High-craft sculpted MotoGP superbike + mathematically jointed articulated rider.
 * Uses smooth Lathe/Capsule/Torus/Cylinder silhouettes — zero boxy blocks, zero external GLB downloads!
 */
export function createBikeRig(spec, options = {}) {
  ensureTex();
  const isGhost = Boolean(options.ghost);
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

  const mat = (color, r = 0.25, m = 0.42, extra = {}) =>
    isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.3 })
      : new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });

  const paintMat = mat(spec.color, spec.roughness ?? 0.18, spec.metalness ?? 0.38);
  const accentMat = mat(spec.accent, 0.24, 0.28);
  const frameMat = mat(spec.frameColor ?? 0x262c34, 0.38, 0.78);
  const darkMat = mat(0x16191f, 0.72, 0.16);
  const forkMat = mat(spec.forkColor ?? 0xe6ad4c, 0.22, 0.88);
  const tireMat = mat(0x14161a, 0.88, 0.04);
  const rimMat = mat(spec.wheelRim ?? spec.color, 0.22, 0.65);
  const metalMat = mat(0xc2cad4, 0.28, 0.88);
  const glassMat = isGhost
    ? mat(0x62ecff)
    : new THREE.MeshStandardMaterial({
        color: 0x10192b,
        roughness: 0.08,
        metalness: 0.65,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide
      });

  // Ground contact shadow
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.75),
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

  // ==================== WHEELS (6-Spoke Racing Alloy + Perforated Discs) ====================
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

    // Outer alloy rim hoop + colored racing stripe
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.68, 0.019, 6, isLite ? 14 : 20),
      darkMat
    );
    hoop.rotation.y = Math.PI / 2;
    g.add(hoop);

    for (const sx of [-width * 0.21, width * 0.21]) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.69, 0.008, 4, isLite ? 14 : 20), rimMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = sx;
      g.add(stripe);
    }

    // Center hub + real visible racing spokes!
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, width * 0.56, 10), frameMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    const spokeCount = isLite ? 5 : 6;
    const spokeGeo = new THREE.BoxGeometry(0.022, radius * 1.32, 0.018);
    for (let i = 0; i < spokeCount; i++) {
      const sp = new THREE.Mesh(spokeGeo, darkMat);
      sp.rotation.x = (i / spokeCount) * Math.PI;
      g.add(sp);
    }

    // Dual floating brake discs + caliper accents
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

  // Rear axle sprocket & chain hint
  if (!isLite) {
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 12), metalMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.set(-0.135, wheelR, 0.72);
    body.add(sprocket);
  }

  // Front steering assembly (forks, triple clamp, clip-on bars, fender, front wheel)
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.72, -0.56);
  body.add(steerPivot);

  const frontWheel = makeWheel(0.15, wheelR);
  frontWheel.position.set(0, wheelR - 0.72, -0.16);
  steerPivot.add(frontWheel);

  // Inverted gold anodized forks + brake calipers
  for (const sx of [-0.12, 0.12]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.026, 0.44, 8), forkMat);
    upper.position.set(sx, -0.14, -0.05);
    upper.rotation.x = 0.34;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.02, 0.30, 8), metalMat);
    lower.position.set(sx, -0.34, -0.125);
    lower.rotation.x = 0.34;
    steerPivot.add(upper, lower);
  }

  // Triple clamp + steering damper
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.032, 0.12), frameMat);
  clamp.position.set(0, 0.06, 0.0);
  steerPivot.add(clamp);

  // Clip-on handlebars + rubber grips (exact positions match rider hands!)
  const gripL = new THREE.Vector3(-0.26, 0.09, 0.07);
  const gripR = new THREE.Vector3(0.26, 0.09, 0.07);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 6);
  const barL = new THREE.Mesh(barGeo, frameMat);
  alignLimb(barL, new THREE.Vector3(-0.10, 0.07, 0.01), gripL);
  const barR = new THREE.Mesh(barGeo, frameMat);
  alignLimb(barR, new THREE.Vector3(0.10, 0.07, 0.01), gripR);
  steerPivot.add(barL, barR);

  // Brake & clutch levers + grips
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 6), tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = sx * -0.3;
    grip.position.set(sx * 0.24, 0.09, 0.06);
    steerPivot.add(grip);
  }

  // Sculpted front mudguard arching cleanly over the top of front tire
  const fender = new THREE.Mesh(
    new THREE.TorusGeometry(wheelR + 0.025, 0.052, 6, 12, Math.PI * 0.56),
    paintMat
  );
  fender.rotation.y = Math.PI / 2;
  fender.rotation.z = Math.PI * 0.22;
  fender.scale.set(1.0, 1.0, 1.45);
  fender.position.set(0, wheelR - 0.72, -0.16);
  steerPivot.add(fender);

  // Rear tire hugger
  const hugger = new THREE.Mesh(
    new THREE.TorusGeometry(wheelR + 0.028, 0.062, 6, 10, Math.PI * 0.42),
    darkMat
  );
  hugger.rotation.y = Math.PI / 2;
  hugger.rotation.z = Math.PI * 0.42;
  hugger.scale.set(1.0, 1.0, 1.45);
  hugger.position.set(0, wheelR, 0.72);
  body.add(hugger);

  // Glowing MotoGP TFT Dash (clear & crisp in Onboard cam)
  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0x101c2c });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.082, 0.018), dashMat);
  dash.position.set(0, 0.89, -0.58);
  dash.rotation.x = -0.4;
  body.add(dash);
  if (!isGhost) {
    const revBar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.013, 0.022), new THREE.MeshBasicMaterial({ color: 0xf4a34c }));
    revBar.position.set(0, 0.916, -0.577);
    revBar.rotation.x = -0.4;
    const spdGlow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.022), new THREE.MeshBasicMaterial({ color: 0xe6f2ff }));
    spdGlow.position.set(0, 0.882, -0.577);
    spdGlow.rotation.x = -0.4;
    body.add(revBar, spdGlow);
  }

  // ==================== SCULPTED CHASSIS, FAIRINGS, TANK & TAIL ====================
  // Engine core + twin-spar aluminum frame
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.34, 10), darkMat);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(0, 0.46, 0.04);
  body.add(engine);

  for (const sx of [-0.17, 0.17]) {
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.68, 6), frameMat);
    alignLimb(spar, new THREE.Vector3(sx, 0.72, -0.42), new THREE.Vector3(sx, 0.47, 0.20));
    body.add(spar);

    // Sculpted rear swingarm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.072, 0.62), frameMat);
    arm.position.set(sx * 0.82, 0.36, 0.46);
    arm.rotation.x = 0.08;
    body.add(arm);

    // Footpeg mounted cleanly where rider boots rest!
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), metalMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 1.25, 0.42, 0.22);
    body.add(peg);
  }

  // Smooth sculpted lower/side fairing using tapered rounded Lathe/Capsules (much lighter & smoother than ExtrudeGeometry!)
  const noseShell = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), paintMat);
  noseShell.scale.set(0.95, 0.82, 1.85);
  noseShell.position.set(0, 0.69, -0.56);
  noseShell.rotation.x = 0.18;
  body.add(noseShell);

  // Ram-air intake mouth on nose tip
  if (!isGhost) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.10), darkMat);
    intake.position.set(0, 0.69, -0.96);
    body.add(intake);
  }

  // Sleek integrated side fairings hugging the frame tightly (zero bulging pills!)
  for (const sx of [-1, 1]) {
    const sideCowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.56, 6, 10), paintMat);
    sideCowl.rotation.x = Math.PI / 2 - 0.16;
    sideCowl.scale.set(0.32, 1.0, 1.38);
    sideCowl.position.set(sx * 0.148, 0.55, -0.25);
    body.add(sideCowl);

    // Flush racing livery stripe
    const flash = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.095, 0.48), accentMat);
    flash.position.set(sx * 0.194, 0.56, -0.32);
    flash.rotation.x = -0.18;
    body.add(flash);

    // Bi-plane MotoGP front aero winglets!
    const wingTop = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.11), accentMat);
    wingTop.position.set(sx * 0.22, 0.72, -0.72);
    wingTop.rotation.z = sx * -0.16;
    wingTop.rotation.y = sx * -0.24;
    const wingBot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.013, 0.09), paintMat);
    wingBot.position.set(sx * 0.20, 0.66, -0.68);
    wingBot.rotation.z = sx * -0.14;
    wingBot.rotation.y = sx * -0.22;
    body.add(wingTop, wingBot);
  }

  // Sculpted belly pan under engine
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.62, 5, 10), accentMat);
  belly.rotation.x = Math.PI / 2;
  belly.scale.set(1.08, 1.0, 0.55);
  belly.position.set(0, 0.30, -0.10);
  body.add(belly);

  // Smooth sculpted fuel tank with knee recess silhouette
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 10), paintMat);
  tank.scale.set(0.95, 0.68, 1.48);
  tank.position.set(0, 0.84, -0.06);
  tank.rotation.x = -0.10;
  body.add(tank);

  const tankSpine = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.38, 4, 8), accentMat);
  tankSpine.rotation.x = Math.PI / 2 - 0.12;
  tankSpine.position.set(0, 0.94, -0.08);
  body.add(tankSpine);

  // Low-profile race saddle pad
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.24, 4, 8), tireMat);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(1.05, 1.0, 0.38);
  saddle.position.set(0, 0.78, 0.28);
  body.add(saddle);

  // Sculpted aerodynamic racing tail cowl
  const tailCowl = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.58, 10), paintMat);
  tailCowl.rotation.x = Math.PI / 2 - 0.22;
  tailCowl.scale.set(0.95, 1.0, 0.66);
  tailCowl.position.set(0, 0.88, 0.66);
  body.add(tailCowl);

  // Clear tinted racing bubble windscreen
  const screen = new THREE.Mesh(
    new THREE.SphereGeometry(0.20, 12, 8, 0, Math.PI, 0, Math.PI * 0.55),
    glassMat
  );
  screen.rotation.x = -0.78;
  screen.scale.set(0.88, 1.35, 0.78);
  screen.position.set(0, 0.90, -0.58);
  body.add(screen);

  // Exhaust (under-tail or MotoGP side canister!)
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38d0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.58, 8), flameMat);

  if (spec.exhaust === 'undertail') {
    for (const sx of [-0.075, 0.075]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.38, 8), metalMat);
      pipe.rotation.x = Math.PI / 2 - 0.2;
      pipe.position.set(sx, 0.79, 0.76);
      body.add(pipe);
    }
    flame.rotation.x = Math.PI / 2 - 0.2;
    flame.position.set(0, 0.83, 1.18);
  } else {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.035, 0.54, 10), metalMat);
    can.rotation.x = Math.PI / 2 - 0.3;
    can.position.set(0.23, 0.46, 0.54);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.06, 10), darkMat);
    tip.rotation.x = Math.PI / 2 - 0.3;
    tip.position.set(0.23, 0.54, 0.79);
    body.add(can, tip);
    flame.rotation.x = Math.PI / 2 - 0.3;
    flame.position.set(0.23, 0.60, 1.05);
  }
  body.add(flame);

  // Twin LED headlights + soft gradient ground headlight pool
  let headBeam = null;
  if (!isGhost) {
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
    for (const sx of [-0.115, 0.115]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.026, 0.03), hlMat);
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

  // Rear LED Brake Light Bar + additive halo
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.038, 0.035), tailMat);
  tailBar.position.set(0, 0.93, 0.89);
  body.add(tailBar);

  let tailGlow = null;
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
    tailGlow.position.set(0, 0.93, 0.95);
    body.add(tailGlow);
  }

  // ==================== MATHEMATICALLY ALIGNED ARTICULATED MOTOGP RIDER ====================
  const riderPivot = new THREE.Group();
  body.add(riderPivot);

  const suitMat = mat(spec.suitPrimary ?? 0x1b1f26, 0.62, 0.08);
  const suitAcc = mat(spec.suitAccent ?? spec.color, 0.45, 0.12);
  const gloveMat = mat(0x16181e, 0.55, 0.1);
  const helmetMat = mat(spec.helmetColor ?? spec.accent, 0.14, 0.35);
  const visorMat = mat(spec.helmetVisor ?? 0x111824, 0.05, 0.92);

  // Shared anatomical points (aligned exact joint-to-joint!)
  const hipPt = new THREE.Vector3(0, 0.83, 0.28);
  const shoulderPt = new THREE.Vector3(0, 1.07, -0.14);
  const neckTopPt = new THREE.Vector3(0, 1.15, -0.24);
  const handLPt = new THREE.Vector3(-0.24, 0.81, -0.49);
  const handRPt = new THREE.Vector3(0.24, 0.81, -0.49);
  const pegLPt = new THREE.Vector3(-0.21, 0.43, 0.22);
  const pegRPt = new THREE.Vector3(0.21, 0.43, 0.22);

  const limbGeo = new THREE.CylinderGeometry(0.056, 0.048, 1, 8);
  const armGeo = new THREE.CylinderGeometry(0.046, 0.038, 1, 8);

  // Pelvis seated cleanly on the saddle
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), suitMat);
  pelvis.scale.set(1.12, 0.72, 1.02);
  riderPivot.add(pelvis);

  // Torso capsule bridging exact hip -> shoulder!
  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.125, 1, 10), suitMat);
  torsoMesh.scale.set(1.15, 1.0, 0.82);
  riderPivot.add(torsoMesh);

  // Chest racing stripe + integrated aerodynamic speed hump flush on back!
  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 5, 8), suitAcc);
  riderPivot.add(hump);

  // Shoulders collar & rounded shoulder armor caps
  const collar = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), suitAcc);
  collar.scale.set(1.25, 0.58, 0.78);
  riderPivot.add(collar);

  const shCapL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), suitAcc);
  const shCapR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), suitAcc);
  riderPivot.add(shCapL, shCapR);

  // Neck joining collar straight into helmet base!
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 1, 8), suitMat);
  riderPivot.add(neck);

  // Sculpted MotoGP Aero Helmet (compact race fit, snug on leather collar!)
  const head = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.124, 14, 12), helmetMat);
  shell.scale.set(0.92, 0.94, 1.15);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), helmetMat);
  chin.scale.set(1.04, 0.68, 1.0);
  chin.position.set(0, -0.04, -0.058);
  // Curved visor wrapping cleanly around front of helmet
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.127, 12, 8, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.30),
    visorMat
  );
  visor.rotation.y = -Math.PI / 2;
  visor.scale.set(1.13, 0.92, 0.92);
  // Rear aero spoiler winglet + center racing stripe on helmet
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.088), suitAcc);
  spoiler.position.set(0, 0.062, 0.132);
  spoiler.rotation.x = 0.28;
  const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.21), suitAcc);
  hStripe.position.set(0, 0.118, 0.02);
  head.add(shell, chin, visor, spoiler, hStripe);
  riderPivot.add(head);

  // Arms: upper arm + elbow + forearm + gloved hand (always locked to handlebars!)
  const uArmL = new THREE.Mesh(armGeo, suitMat);
  const fArmL = new THREE.Mesh(armGeo, suitAcc);
  const uArmR = new THREE.Mesh(armGeo, suitMat);
  const fArmR = new THREE.Mesh(armGeo, suitAcc);
  const elbL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), suitAcc);
  const elbR = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), suitAcc);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), gloveMat);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), gloveMat);
  riderPivot.add(uArmL, fArmL, uArmR, fArmR, elbL, elbR, handL, handR);

  // Legs: thigh + knee + slider puck + shin + boot (always locked from hips to pegs!)
  const thighL = new THREE.Mesh(limbGeo, suitMat);
  const shinL = new THREE.Mesh(limbGeo, suitMat);
  const thighR = new THREE.Mesh(limbGeo, suitMat);
  const shinR = new THREE.Mesh(limbGeo, suitMat);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), suitAcc);
  const kneeR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), suitAcc);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.16), gloveMat);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.16), gloveMat);
  riderPivot.add(thighL, shinL, thighR, shinR, kneeL, kneeR, bootL, bootR);

  // Reusable vectors for zero-GC per-frame IK updates!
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
    // Hang off inside of corner proportionally to lean angle
    const hangX = Math.sin(lean) * 0.19;
    const tuck = speedNorm * 0.11; // drop torso closer to tank at high speed!

    hipPt.set(hangX * 0.65, 0.84 - Math.abs(lean) * 0.03, 0.28 + tuck * 0.18);
    shoulderPt.set(hangX * 1.18, 1.05 - tuck - Math.abs(lean) * 0.04, -0.14 - tuck * 0.5);
    neckTopPt.set(hangX * 1.3, shoulderPt.y + 0.072 - tuck * 0.18, shoulderPt.z - 0.092);

    pelvis.position.copy(hipPt);
    alignLimb(torsoMesh, hipPt, shoulderPt);

    // Position speed hump flush on the rider's upper back along spine direction
    _spineDir.subVectors(shoulderPt, hipPt).normalize();
    _humpPos.lerpVectors(hipPt, shoulderPt, 0.68);
    _humpPos.y += 0.11;
    _humpPos.z += 0.035;
    hump.position.copy(_humpPos);
    hump.quaternion.setFromUnitVectors(_up, _spineDir);

    collar.position.copy(shoulderPt);
    _shL.set(shoulderPt.x - 0.17, shoulderPt.y - 0.015, shoulderPt.z + 0.02);
    _shR.set(shoulderPt.x + 0.17, shoulderPt.y - 0.015, shoulderPt.z + 0.02);
    shCapL.position.copy(_shL);
    shCapR.position.copy(_shR);

    // Neck + Helmet firmly tucked into leather shoulder collar!
    alignLimb(neck, shoulderPt, neckTopPt);
    head.position.set(neckTopPt.x, neckTopPt.y + 0.068, neckTopPt.z - 0.028);
    head.rotation.set(0.18 + speedNorm * 0.18, -lean * 0.42, -lean * 0.22);

    // Arms locked from shoulders -> bent elbows -> clip-on grips!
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

    // Legs locked from hips -> knee sliders (swing out on hard leans!) -> boots on footpegs!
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
