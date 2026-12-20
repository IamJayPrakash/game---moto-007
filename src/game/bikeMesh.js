import * as THREE from 'three';
import { createContactShadowTexture, createGlowTexture } from '../world/textures.js';

let _sharedShadowTex = null;
let _sharedHeadGlowTex = null;
let _sharedTailGlowTex = null;

function ensureSharedTex() {
  if (!_sharedShadowTex) _sharedShadowTex = createContactShadowTexture();
  if (!_sharedHeadGlowTex) _sharedHeadGlowTex = createGlowTexture('rgba(255,248,230,1)', 'rgba(200,225,255,0.45)');
  if (!_sharedTailGlowTex) _sharedTailGlowTex = createGlowTexture('rgba(255,70,50,1)', 'rgba(255,25,15,0.45)');
}

/**
 * Procedural low-poly MotoGP superbike + articulated leaning rider.
 * Oriented facing -Z (Three.js forward convention).
 * Zero external GLB download — instant load & tiny memory footprint.
 */
export function createBikeRig(spec, options = {}) {
  ensureSharedTex();
  const isGhost = Boolean(options.ghost);
  const isLite = Boolean(options.lite);

  const root = new THREE.Group(); // Placed at road contact point (x, y, z), yawed to bike heading
  const leanPivot = new THREE.Group(); // Rolls around ground tire contact line (Z axis)
  const pitchPivot = new THREE.Group(); // Wheelie / stoppie pitch around rear contact (X axis)
  pitchPivot.position.set(0, 0, 0.72); // pivot near rear axle for natural wheelies!
  const body = new THREE.Group();
  body.position.set(0, 0, -0.72); // shift bike geometry back to center over root

  leanPivot.add(pitchPivot);
  pitchPivot.add(body);
  root.add(leanPivot);

  const makeMat = (color, roughness = 0.25, metalness = 0.4, extra = {}) => {
    if (isGhost) {
      return new THREE.MeshBasicMaterial({
        color: 0x62ecff,
        transparent: true,
        opacity: 0.34,
        wireframe: false
      });
    }
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  };

  const paintMat = makeMat(spec.color, 0.16, 0.35);
  const accentMat = makeMat(spec.accent, 0.22, 0.25);
  const frameMat = makeMat(spec.frameColor ?? 0x20262e, 0.42, 0.72);
  const forkMat = makeMat(spec.forkColor ?? 0xe2a84a, 0.24, 0.85);
  const tireMat = makeMat(0x141619, 0.88, 0.04);
  const rimMat = makeMat(spec.wheelRim ?? spec.color, 0.22, 0.6);
  const discMat = makeMat(0xb8c0ca, 0.3, 0.85);
  const glassMat = isGhost
    ? makeMat(0x62ecff)
    : new THREE.MeshStandardMaterial({
        color: 0x101826,
        roughness: 0.08,
        metalness: 0.7,
        transparent: true,
        opacity: 0.42
      });

  // --- Grounded radial contact shadow (never leaves road!) ---
  let shadowMesh = null;
  if (!isGhost) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 2.75),
      new THREE.MeshBasicMaterial({
        map: _sharedShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    root.add(shadowMesh);
  }

  // --- Wheels (Front steered, Rear fixed to swingarm) ---
  const wheelRadius = 0.315;
  const makeWheel = (width, radius) => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - width * 0.28, width * 0.34, isLite ? 8 : 12, isLite ? 14 : 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width * 0.42, isLite ? 10 : 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width * 0.56, 8), frameMat);
    hub.rotation.z = Math.PI / 2;
    // Inner rim accent ring
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.66, 0.012, 6, isLite ? 12 : 18), rimMat);
    stripe.rotation.y = Math.PI / 2;
    const sL = stripe.clone();
    sL.position.x = -width * 0.23;
    stripe.position.x = width * 0.23;
    g.add(tire, rim, hub, stripe, sL);

    // Brake disc(s)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.018, 12), discMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = width * 0.28;
    const disc2 = disc.clone();
    disc2.position.x = -width * 0.28;
    g.add(disc, disc2);
    return g;
  };

  const rearWheel = makeWheel(0.22, wheelRadius);
  rearWheel.position.set(0, wheelRadius, 0.72);
  body.add(rearWheel);

  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.68, -0.58);
  body.add(steerPivot);

  const frontWheel = makeWheel(0.15, wheelRadius);
  frontWheel.position.set(0, wheelRadius - 0.68, -0.14);
  steerPivot.add(frontWheel);

  // Gold inverted front forks
  for (const sx of [-0.125, 0.125]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.68, 8), forkMat);
    fork.position.set(sx, -0.18, -0.04);
    fork.rotation.x = 0.36;
    steerPivot.add(fork);
  }
  // Clip-on handlebars (visible in onboard cam!)
  const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6), frameMat);
  barL.rotation.z = Math.PI / 2 - 0.16;
  barL.rotation.y = 0.22;
  barL.position.set(-0.22, 0.14, 0.04);
  const barR = barL.clone();
  barR.position.x = 0.22;
  barR.rotation.z = -(Math.PI / 2 - 0.16);
  barR.rotation.y = -0.22;
  steerPivot.add(barL, barR);

  // Glowing TFT MotoGP dash + RPM shift lights (crisp in onboard cam!)
  const dashMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0x162436 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.02), dashMat);
  dash.position.set(0, 0.88, -0.58);
  dash.rotation.x = -0.35;
  body.add(dash);
  if (!isGhost) {
    const dashBar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.016, 0.024), new THREE.MeshBasicMaterial({ color: 0xf4a34c }));
    dashBar.position.set(0, 0.905, -0.578);
    dashBar.rotation.x = -0.35;
    const speedBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.024), new THREE.MeshBasicMaterial({ color: 0xeef4ff }));
    speedBar.position.set(0, 0.87, -0.578);
    speedBar.rotation.x = -0.35;
    body.add(dashBar, speedBar);
  }

  // Rear swingarm
  for (const sx of [-0.135, 0.135]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, 0.68), frameMat);
    arm.position.set(sx, 0.36, 0.42);
    arm.rotation.x = 0.08;
    body.add(arm);
  }

  // Twin-spar frame + engine core
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.56), frameMat);
  engineBlock.position.set(0, 0.46, 0.02);
  body.add(engineBlock);

  for (const sx of [-0.17, 0.17]) {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.72), frameMat);
    spar.position.set(sx, 0.65, -0.05);
    spar.rotation.x = -0.28;
    body.add(spar);
  }

  // Sculpted side fairings + belly pan + sleek MotoGP curves (extruded profile!)
  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(-0.56, 0.28);
  fairingShape.lineTo(0.32, 0.28);
  fairingShape.quadraticCurveTo(0.55, 0.42, 0.62, 0.68);
  fairingShape.lineTo(0.36, 0.82);
  fairingShape.quadraticCurveTo(0.05, 0.86, -0.22, 0.72);
  fairingShape.lineTo(-0.54, 0.56);
  fairingShape.closePath();
  const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
    depth: 0.40,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  fairingGeo.center();
  fairingGeo.rotateY(Math.PI / 2); // profile spans along Z (-front/+rear)
  const fairingMain = new THREE.Mesh(fairingGeo, paintMat);
  fairingMain.position.set(0, 0.56, -0.24);
  body.add(fairingMain);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.78), accentMat);
  bellyPan.position.set(0, 0.30, -0.10);
  bellyPan.rotation.x = 0.06;
  body.add(bellyPan);

  // Subtle side racing accent stripe tucked flush against sculpted fairing
  for (const sx of [-0.228, 0.228]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.44), accentMat);
    stripe.position.set(sx, 0.56, -0.26);
    stripe.rotation.x = -0.20;
    body.add(stripe);
  }

  // Aggressive aerodynamic nose cone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.48, 8), paintMat);
  nose.rotation.x = -Math.PI / 2 - 0.12;
  nose.scale.set(1.02, 1.0, 0.82);
  nose.position.set(0, 0.74, -0.82);
  body.add(nose);

  // Front mudguard arching cleanly over the top of the front tire
  const fender = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius + 0.02, 0.048, 6, 12, Math.PI * 0.58),
    paintMat
  );
  fender.rotation.y = Math.PI / 2;
  fender.rotation.z = Math.PI * 0.21;
  fender.scale.set(1.0, 1.0, 1.55);
  fender.position.set(0, wheelRadius - 0.68, -0.14);
  steerPivot.add(fender);

  // MotoGP aero winglets tucked cleanly into nose fairing
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.13), accentMat);
    wing.position.set(sx * 0.20, 0.70, -0.74);
    wing.rotation.z = sx * -0.18;
    wing.rotation.y = sx * -0.25;
    body.add(wing);
  }

  // Tinted racing bubble windscreen
  const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.38, 10, 1, true, -Math.PI * 0.42, Math.PI * 0.84), glassMat);
  screen.rotation.x = -0.96;
  screen.position.set(0, 0.95, -0.58);
  body.add(screen);

  // Sculpted rounded fuel tank
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), paintMat);
  tank.scale.set(0.92, 0.62, 1.48);
  tank.position.set(0, 0.85, -0.08);
  body.add(tank);
  const tankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.52), accentMat);
  tankStripe.position.set(0, 0.90, -0.08);
  body.add(tankStripe);

  // Sharp MotoGP racing tail unit
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.075, 0.38), tireMat);
  seatBase.position.set(0, 0.79, 0.34);
  body.add(seatBase);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.56, 6), paintMat);
  tail.rotation.x = Math.PI / 2 - 0.24;
  tail.scale.set(0.95, 1.0, 0.68);
  tail.position.set(0, 0.86, 0.69);
  body.add(tail);

  // Titanium side exhaust + animated flame cone
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.56, 8), discMat);
  pipe.rotation.x = Math.PI / 2 - 0.32;
  pipe.position.set(0.22, 0.44, 0.56);
  body.add(pipe);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38d0ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.65, 8), flameMat);
  flame.rotation.x = Math.PI / 2 - 0.32;
  flame.position.set(0.22, 0.53, 1.06);
  body.add(flame);

  // Twin LED Headlights + projector glow
  let headBeam = null;
  if (!isGhost) {
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
    for (const sx of [-0.12, 0.12]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.04), hlMat);
      hl.position.set(sx, 0.72, -0.94);
      hl.rotation.z = sx * -0.8;
      body.add(hl);
    }

    // Smooth soft-faded ground headlight pool (zero harsh cone polygon edges!)
    if (!isLite) {
      const poolGeo = new THREE.PlaneGeometry(7.2, 26);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(0xffe9b8) } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            // vUv.y: 0 near bike, 1 far ahead
            float widthAt = mix(0.14, 0.50, vUv.y);
            float dx = abs(vUv.x - 0.5) / widthAt;
            float side = smoothstep(1.0, 0.12, dx);
            float along = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
            float a = side * along * 0.24;
            gl_FragColor = vec4(uColor, a);
          }
        `
      });
      headBeam = new THREE.Mesh(poolGeo, poolMat);
      headBeam.position.set(0, 0.045, -13.9);
      body.add(headBeam);
    }
  }

  // Rear LED Brake Light Bar + Additive Glow Sprite
  const tailMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0x62ecff : 0xff281c });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.04), tailMat);
  tailBar.position.set(0, 0.94, 0.91);
  body.add(tailBar);

  let tailGlow = null;
  if (!isGhost) {
    tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: _sharedTailGlowTex,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    tailGlow.scale.set(0.65, 0.45, 1);
    tailGlow.position.set(0, 0.94, 0.98);
    body.add(tailGlow);
  }

  // --- Articulated MotoGP Rider ---
  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.84, 0.25);
  body.add(riderPivot);

  const suitMat = makeMat(spec.suitPrimary ?? 0x1a1e24, 0.65, 0.08);
  const suitAccMat = makeMat(spec.suitAccent ?? spec.color, 0.45, 0.12);
  const helmetMat = makeMat(spec.helmetColor ?? spec.accent, 0.12, 0.35);
  const visorMat = makeMat(spec.helmetVisor ?? 0x111824, 0.06, 0.9);

  const torso = new THREE.Group();
  riderPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.22), suitMat);
  chest.position.set(0, 0.22, -0.06);
  chest.rotation.x = 0.68; // aggressive MotoGP forward lean
  torso.add(chest);

  const stripeChest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.23), suitAccMat);
  stripeChest.position.copy(chest.position);
  stripeChest.rotation.copy(chest.rotation);
  torso.add(stripeChest);

  // Aerodynamic speed hump on back of leathers
  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.11), suitAccMat);
  hump.position.set(0, 0.33, 0.07);
  hump.rotation.x = 0.82;
  torso.add(hump);

  // Helmet + tinted visor
  const head = new THREE.Group();
  head.position.set(0, 0.41, -0.26);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.145, isLite ? 8 : 12, isLite ? 8 : 10), helmetMat);
  shell.scale.set(0.92, 0.96, 1.15);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 0.12), visorMat);
  visor.position.set(0, 0.01, -0.11);
  head.add(shell, visor);
  torso.add(head);

  // Arms reaching toward clip-ons
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.44, 6), suitAccMat);
    arm.position.set(sx * 0.19, 0.22, -0.28);
    arm.rotation.x = 1.05;
    arm.rotation.z = sx * -0.18;
    torso.add(arm);
  }

  // Legs with knee sliders that pivot out on hard cornering!
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.02, -0.02);
  const legGeo = new THREE.CylinderGeometry(0.072, 0.055, 0.42, 6);
  const thighL = new THREE.Mesh(legGeo, suitMat);
  thighL.rotation.x = 1.15;
  thighL.position.set(0, -0.11, -0.14);
  const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.08), suitAccMat);
  kneeL.position.set(-0.04, -0.17, -0.28);
  leftLeg.add(thighL, kneeL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.02, -0.02);
  const thighR = new THREE.Mesh(legGeo, suitMat);
  thighR.rotation.x = 1.15;
  thighR.position.set(0, -0.11, -0.14);
  const kneeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.08), suitAccMat);
  kneeR.position.set(0.04, -0.17, -0.28);
  rightLeg.add(thighR, kneeR);

  riderPivot.add(leftLeg, rightLeg);

  return {
    root,
    leanPivot,
    pitchPivot,
    body,
    steerPivot,
    frontWheel,
    rearWheel,
    riderPivot,
    torso,
    head,
    leftLeg,
    rightLeg,
    shadowMesh,
    tailMat,
    tailGlow,
    flame,
    flameMat,
    dashMat,
    headBeam,

    /** Update bike & rider pose each frame */
    updatePose({ wheelSpin = 0, lean = 0, steer = 0, pitch = 0, brake = 0, speedNorm = 0, boost = 0, pop = 0 }) {
      // Bike lean around Z (positive lean = right turn = tilt right)
      leanPivot.rotation.z = -lean;
      // Wheelie lifts nose (+X), stoppie/braking dives nose (-X)
      pitchPivot.rotation.x = pitch;
      steerPivot.rotation.y = steer * 0.24;

      frontWheel.rotation.x = -wheelSpin;
      rearWheel.rotation.x = -wheelSpin;

      // Articulated MotoGP rider hangs off inside the turn & tucks flat at high speed!
      const hang = lean * 0.42;
      riderPivot.position.x = Math.sin(lean) * 0.16;
      torso.rotation.z = -hang;
      torso.rotation.x = 0.06 + speedNorm * 0.36; // tuck behind windscreen!
      head.rotation.y = -lean * 0.45; // look toward corner apex

      // Knee-down lean out when carving hard
      const leftOut = lean < -0.22 ? Math.min(1, (-lean - 0.22) * 1.9) : 0;
      const rightOut = lean > 0.22 ? Math.min(1, (lean - 0.22) * 1.9) : 0;
      leftLeg.rotation.z = -leftOut * 0.58;
      rightLeg.rotation.z = rightOut * 0.58;

      if (shadowMesh) {
        shadowMesh.position.x = Math.sin(lean) * 0.22;
        shadowMesh.material.opacity = Math.max(0.28, 0.65 - Math.abs(pitch) * 0.7);
      }

      if (!isGhost && tailGlow) {
        const bright = 0.36 + brake * 0.64;
        tailGlow.material.opacity = bright;
        tailGlow.scale.set(0.55 + brake * 0.65, 0.38 + brake * 0.42, 1);
        tailMat.color.setHex(brake > 0.15 ? 0xff4230 : 0xcc1f18);
      }

      // Blue boost flame or amber quickshift pop!
      const flameStrength = Math.max(boost, pop);
      if (flameStrength > 0.04 && !isGhost) {
        flameMat.opacity = Math.min(0.95, flameStrength);
        flameMat.color.setHex(boost > pop ? 0x38d0ff : 0xffaa44);
        const s = 0.6 + flameStrength * (0.9 + Math.random() * 0.45);
        flame.scale.set(1, s, 1);
        flame.visible = true;
      } else {
        flame.visible = false;
      }
    }
  };
}
