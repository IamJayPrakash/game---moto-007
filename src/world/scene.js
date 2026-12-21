import * as THREE from 'three';
import { SKY_PRESETS, QUALITY_PRESETS, ROAD_HALF_WIDTH, STAGES } from '../config.js';
import {
  createRoadTextures,
  createTerrainTexture,
  createTerrainBumpTexture,
  createGlowTexture,
  createChevronTexture,
  createBannerTexture,
  createCheckerTexture,
  createVillaWallTexture,
  createPineFoliageTexture,
  createCypressFoliageTexture,
  createGuardrailTexture
} from './textures.js';

function seeded(n) {
  const x = Math.sin(n * 91.3458 + 47.123) * 43758.5453;
  return x - Math.floor(x);
}

const CHUNK_LEN = 250; // meters per road/terrain chunk (frustum + distance culled)

export class WorldScene {
  constructor(renderer, route, settings) {
    this.renderer = renderer;
    this.route = route;
    this.settings = settings;
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(SKY_PRESETS.dusk.fogColor, SKY_PRESETS.dusk.fogDensity);
    this.scene.fog = this.fog;

    this.chunks = [];
    this.sceneryObjects = [];
    this.lampSprites = [];
    this.lighthouseBeam = null;

    this._initLights();
    this._initSky();
    this._initMountains();
    this._initWaterAndLandmarks();
    this._initRoadChunks();
    this._initArches();
    this._initBridges();
    this._initInstancedScenery();
    this._initSkidPool();
    this._initParticlePool();

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = null;

    this.applySky(settings.sky);
    this.applyQuality(settings.quality);
  }

  /** Bake our exact twilight sky dome into a lightweight IBL envMap (Strada / Forza Horizon secret!) */
  _bakeEnvironment(preset) {
    const envScene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(20, 16, 12);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(preset.top) },
        uMid: { value: new THREE.Color(preset.mid) },
        uHorizon: { value: new THREE.Color(preset.horizon) },
        uGround: { value: new THREE.Color(preset.ground) },
        uSunColor: { value: new THREE.Color(preset.sunColor) },
        uSunDir: { value: new THREE.Vector3(...preset.sunDir).normalize() }
      },
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop,uMid,uHorizon,uGround,uSunColor,uSunDir;
        varying vec3 vD;
        void main(){
          float h = vD.y;
          vec3 col = h >= 0.0
            ? mix(mix(uHorizon, uMid, smoothstep(0.0,0.28,h)), uTop, smoothstep(0.22,0.85,h))
            : mix(uHorizon*0.55, uGround, smoothstep(0.0,-0.4,h));
          float sd = max(dot(vD, uSunDir), 0.0);
          col += uSunColor * (pow(sd, 6.0)*0.6 + pow(sd, 32.0)*1.3);
          gl_FragColor = vec4(col * 1.15, 1.0);
        }
      `
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(envScene, 0.03);
    this.scene.environment = this.envRT.texture;
    skyGeo.dispose();
    skyMat.dispose();
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0x8899d6, 0x6c4c3e, 1.55);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffbe82, 2.25);
    this.sun.castShadow = false;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 180;
    const d = 40;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Subtle cool twilight rim light so sculpted bike fairings & rider pop on the shaded side!
    this.rim = new THREE.DirectionalLight(0x88b0ff, 0.72);
    this.rim.position.set(50, 28, 60);
    this.scene.add(this.rim);
    this.scene.add(this.rim.target);
  }

  _initSky() {
    const geo = new THREE.SphereGeometry(950, 24, 16);
    this.skyUniforms = {
      uTop: { value: new THREE.Color(SKY_PRESETS.dusk.top) },
      uMid: { value: new THREE.Color(SKY_PRESETS.dusk.mid) },
      uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizon) },
      uGround: { value: new THREE.Color(SKY_PRESETS.dusk.ground) },
      uSunColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.145, -0.77).normalize() },
      uStarStrength: { value: SKY_PRESETS.dusk.starStrength },
      uTime: { value: 0 }
    };

    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uStarStrength;
        uniform float uTime;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col;
          if (h >= 0.0) {
            float t1 = smoothstep(0.0, 0.24, h);
            float t2 = smoothstep(0.18, 0.78, h);
            col = mix(uHorizon, uMid, t1);
            col = mix(col, uTop, t2);
          } else {
            col = mix(uHorizon * 0.75, uGround, smoothstep(0.0, -0.35, h));
          }

          // Sun disk + warm Mie dusk halo
          float sunDot = max(dot(d, uSunDir), 0.0);
          col += uSunColor * pow(sunDot, 7.0) * 0.36;
          col += uSunColor * pow(sunDot, 48.0) * 0.55;
          col += vec3(1.0, 0.94, 0.84) * smoothstep(0.9986, 0.9994, sunDot) * 1.4;

          // Rich GTA-6-style dusk cloud deck lit fiery amber/rose underneath near the sun!
          if (h > 0.025) {
            vec2 cp = d.xz / (h + 0.14) * 2.2 + vec2(uTime * 0.0028, 0.0);
            float c1 = sin(cp.x * 1.6 + sin(cp.y * 2.3)) * cos(cp.y * 1.3 + cp.x * 0.5);
            float c2 = sin(cp.x * 3.7 - cp.y * 2.2) * 0.52;
            float c3 = cos(cp.x * 7.1 + cp.y * 4.4) * 0.24;
            float cloudRaw = (c1 + c2 + c3) * 0.48 + 0.30;
            float cloud = smoothstep(0.28, 0.84, cloudRaw) * smoothstep(0.025, 0.16, h) * (1.0 - smoothstep(0.58, 0.92, h));
            float rimLight = pow(sunDot, 2.2) * 0.92 + 0.12;
            vec3 cloudDark = mix(uMid * 0.82, uTop * 0.95, 0.35);
            vec3 cloudLit = mix(vec3(0.95, 0.52, 0.46), uSunColor * 1.28, pow(sunDot, 3.0));
            vec3 cloudCol = mix(cloudDark, cloudLit, clamp(rimLight * (1.1 - cloudRaw * 0.45), 0.0, 1.0));
            col = mix(col, cloudCol, cloud * 0.62);
          }

          // Crisp pinpoint starfield in upper sky (circular anti-aliased stars!)
          if (uStarStrength > 0.01 && h > 0.14) {
            vec2 sp = d.xz / (h + 0.35) * 115.0;
            vec2 cell = floor(sp);
            vec2 f = fract(sp) - 0.5;
            float s = hash21(cell);
            if (s > 0.986) {
              float dist = length(f - vec2(hash21(cell + 1.7) - 0.5, hash21(cell + 3.1) - 0.5) * 0.45);
              float pin = smoothstep(0.18, 0.02, dist);
              float twinkle = 0.6 + 0.4 * sin(uTime * 2.2 + s * 900.0);
              col += vec3(0.92, 0.95, 1.0) * pin * twinkle * uStarStrength * smoothstep(0.14, 0.42, h);
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  // Real 3D multi-ring heightfield alpine mountains (GTA 5 / PUBG Mobile slope-splatted terrain!)
  _initMountains() {
    this.mountainGroup = new THREE.Group();
    this.ridgeUniforms = {
      uFog: { value: new THREE.Color(SKY_PRESETS.dusk.fogColor) },
      uRim: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() }
    };

    // Deterministic 2D value noise + ridged multifractal heightfield (true concave valleys & sharp spurs!)
    const hash2 = (x, y) => {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return n - Math.floor(n);
    };
    const noise2 = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const a = hash2(ix, iy), b = hash2(ix + 1, iy);
      const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const ridgedFbm = (x, y) => {
      let sum = 0, amp = 0.55, freq = 1.0, weight = 1.0;
      for (let i = 0; i < 5; i++) {
        let n = 1.0 - Math.abs(noise2(x * freq, y * freq) * 2.0 - 1.0);
        n = n * n * weight;
        weight = Math.max(0.25, Math.min(1.0, n * 1.6));
        sum += n * amp;
        freq *= 2.08;
        amp *= 0.48;
      }
      return sum;
    };

    // Polar 3D mountain ring: gentle foothills starting 170m out rising to dramatic 320m peaks at 800-1150m!
    const segA = 160;
    const segR = 26;
    const rMin = 175;
    const rMax = 1120;
    const pos = [];
    const uvs = [];
    const idx = [];

    for (let ir = 0; ir <= segR; ir++) {
      const rt = ir / segR;
      // Non-linear radial spacing gives extra vertex detail on closer rolling hills
      const radius = rMin + (rMax - rMin) * (rt * 0.45 + rt * rt * 0.55);
      // Rise naturally from foothills near the road up into sweeping alpine ranges, tapering softly at far rim
      const envelope = Math.pow(Math.min(1, rt * 1.35), 1.45) * (1.0 - 0.16 * Math.pow(Math.max(0, (rt - 0.82) / 0.18), 2));
      for (let ia = 0; ia <= segA; ia++) {
        const a = (ia / segA) * Math.PI * 2;
        const x = Math.cos(a) * radius;
        const z = Math.sin(a) * radius;

        // Ridged multifractal + gentle rolling foothill undulation (seamless 3D coords!)
        const rid = ridgedFbm(x * 0.0024 + 4.2, z * 0.0024 - 1.8);
        const hill = noise2(x * 0.0046 - 2.1, z * 0.0046 + 6.4);
        const baseY = -36 + envelope * (62 + rid * 245 + hill * 74);
        // Subtle spur variation so silhouettes have distinct Mt. Chiliad-style peaks & passes
        const peaks = Math.max(0, rid - 0.42) * envelope * 135;
        const y = ir === 0 ? -48 : baseY + peaks;

        pos.push(x, y, z);
        uvs.push(x * 0.006, z * 0.006);
      }
    }

    const row = segA + 1;
    for (let ir = 0; ir < segR; ir++) {
      for (let ia = 0; ia < segA; ia++) {
        const a = ir * row + ia;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        // (b - a) x (c - a) = T_a x T_r = +Y upward normal, front faces visible from road!
        idx.push(a, b, c);
        idx.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals(); // True 3D lighting normals for real directional sunlight & shadow faces!

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uFog: this.ridgeUniforms.uFog,
        uRim: this.ridgeUniforms.uRim,
        uSunDir: this.ridgeUniforms.uSunDir
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vWorld;
        void main() {
          vWorld = position;
          vNormalW = normalize(normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFog, uRim, uSunDir;
        varying vec3 vNormalW;
        varying vec3 vWorld;

        float h2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float n2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
            mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm3(vec2 p) {
          return n2(p) * 0.55 + n2(p * 2.13 + vec2(7.1, 3.4)) * 0.30 + n2(p * 4.41 - vec2(2.7, 9.2)) * 0.15;
        }

        void main() {
          vec3 N = normalize(vNormalW);
          // True slope angle from real 3D normal (exact technique GTA 5 & PUBG Mobile use!)
          float slope = 1.0 - clamp(N.y, 0.0, 1.0);
          float h = vWorld.y;
          float dist = length(vWorld.xz);

          // Organic macro + fine terrain detail (zero repetitive stripes!)
          float macro = fbm3(vWorld.xz * 0.0085);
          float detail = fbm3(vWorld.xz * 0.042);

          // Natural dusk foothills palette: olive-sage grass, dry golden pasture & dark pine slopes
          vec3 grassLush = vec3(0.20, 0.25, 0.16);
          vec3 grassDry  = vec3(0.32, 0.29, 0.20);
          vec3 pineDark  = vec3(0.11, 0.16, 0.12);
          vec3 grassCol  = mix(grassLush, grassDry, smoothstep(0.32, 0.72, macro));
          grassCol = mix(grassCol, pineDark, smoothstep(0.45, 0.85, detail) * smoothstep(20.0, 120.0, h) * 0.55);

          // Exposed weathered granite / sandstone cliff rock on steeper slopes
          vec3 rockDark  = vec3(0.22, 0.21, 0.22);
          vec3 rockLight = vec3(0.38, 0.35, 0.33);
          vec3 rockCol   = mix(rockDark, rockLight, detail * 0.78 + macro * 0.22);

          // Slope-driven grass-to-rock blending (steep faces expose real rock cliffs!)
          float rockMask = smoothstep(0.22, 0.48, slope + (detail - 0.5) * 0.16)
                         + smoothstep(145.0, 235.0, h) * 0.55;
          vec3 albedo = mix(grassCol, rockCol, clamp(rockMask, 0.0, 1.0));

          // Soft alpine snow caps only on the highest ledges where snow can settle
          float snowMask = smoothstep(210.0, 275.0, h + (macro - 0.5) * 45.0)
                         * smoothstep(0.58, 0.24, slope);
          albedo = mix(albedo, vec3(0.76, 0.74, 0.76), snowMask * 0.78);

          // Real directional golden-hour lighting + cool alpine sky ambient fill!
          float ndl = max(dot(N, normalize(uSunDir)), 0.0);
          float wrapLight = max(0.0, (dot(N, normalize(uSunDir)) + 0.28) / 1.28);
          float skyFill = 0.5 + 0.5 * N.y;
          vec3 sunTint = mix(vec3(0.24, 0.26, 0.38), uRim * 1.18, wrapLight);
          vec3 lit = albedo * (sunTint * (0.48 + 0.88 * wrapLight) + vec3(0.18, 0.22, 0.34) * skyFill);

          // Subtle warm rim glow on sun-facing crests
          vec3 viewDir = normalize(-vWorld);
          float rim = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0) * max(dot(-viewDir, normalize(uSunDir)), 0.0);
          lit += uRim * rim * 0.14;

          // Smooth realistic aerial perspective haze matching horizon sky & fog!
          float hazeT = 1.0 - exp(-pow(max(0.0, dist - 140.0) * 0.00145, 1.35));
          vec3 col = mix(lit, uFog, clamp(hazeT * 0.86, 0.0, 0.90));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.frustumCulled = false;
    this.mountainGroup.add(terrainMesh);

    // Continuous valley floor beneath the mountain ring so there is NEVER empty air
    const floorGeo = new THREE.PlaneGeometry(2600, 2600);
    floorGeo.rotateX(-Math.PI / 2);
    this.valleyFloor = new THREE.Mesh(
      floorGeo,
      new THREE.MeshBasicMaterial({ color: 0x262922, fog: true })
    );
    this.valleyFloor.frustumCulled = false;
    this.scene.add(this.valleyFloor);

    this.scene.add(this.mountainGroup);
  }

  _initWaterAndLandmarks() {
    const startPt = this.route.sample(0);
    const endPt = this.route.sample(this.route.length);

    // Animated GLSL Sunset Water Shader (gentle ripples, Fresnel sky & golden sun-path reflections!)
    this.waterUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uSunColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizon) },
      uFog: { value: new THREE.Color(SKY_PRESETS.dusk.fogColor) }
    };
    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir, uSunColor, uHorizon, uFog;
        varying vec3 vWorldPos;
        void main(){
          vec2 p = vWorldPos.xz * 0.095;
          float w1 = sin(p.x * 1.4 + uTime * 1.1 + cos(p.y * 0.9 - uTime * 0.6));
          float w2 = cos(p.y * 2.1 - uTime * 1.4 + sin(p.x * 1.3 + uTime * 0.5));
          vec3 N = normalize(vec3((w1 + w2) * 0.045, 1.0, (w2 - w1) * 0.045));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          vec3 deepCol = vec3(0.06, 0.14, 0.24);
          vec3 col = mix(deepCol, uHorizon * 0.85, fresnel * 0.72 + 0.12);
          // Crisp golden sunset glitter path dancing across ripples!
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 64.0) * 1.35 + pow(max(dot(N, H), 0.0), 12.0) * 0.28;
          col += uSunColor * spec;
          float d = length(cameraPosition - vWorldPos);
          col = mix(col, uFog, clamp(1.0 - exp(-d * 0.00085), 0.0, 0.88));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    // Alpine lake Mirror Lake — nestled safely BELOW & BESIDE the right scenic valley overlook!
    const lakeGeo = new THREE.CircleGeometry(210, 40);
    lakeGeo.rotateX(-Math.PI / 2);
    const lake = new THREE.Mesh(lakeGeo, waterMat);
    lake.position.set(startPt.x + 245, startPt.y - 34, startPt.z - 220);
    this.scene.add(lake);

    // Coastal sea near finish (Starlight Point — strictly below sea-level road!)
    const seaGeo = new THREE.PlaneGeometry(5200, 5200);
    seaGeo.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(seaGeo, waterMat);
    sea.position.set(endPt.x, this.route.seaY - 2.0, endPt.z - 1200);
    this.scene.add(sea);

    // Iconic Punta Stella Lighthouse at the finish
    const lhGroup = new THREE.Group();
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xedeae0, roughness: 0.75 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xc93b2a, roughness: 0.65 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 12, 12), towerMat);
    base.position.y = 6;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 9, 12), stripeMat);
    mid.position.y = 16.5;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 7, 12), towerMat);
    top.position.y = 24.5;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 3.2, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe4a1 })
    );
    lantern.position.y = 29.6;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.0, 10), stripeMat);
    roof.position.y = 32.5;
    lhGroup.add(base, mid, top, lantern, roof);

    // Rotating volumetric light beam cones
    const beamGeo = new THREE.ConeGeometry(16, 160, 12, 1, true);
    beamGeo.translate(0, -80, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd58a,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 29.6;
    const b1 = new THREE.Mesh(beamGeo, beamMat);
    const b2 = new THREE.Mesh(beamGeo, beamMat);
    b2.rotation.y = Math.PI;
    beamPivot.add(b1, b2);
    lhGroup.add(beamPivot);
    this.lighthouseBeam = beamPivot;

    // Place lighthouse on coastal headland beside finish straight
    lhGroup.position.set(
      endPt.x + endPt.rx * 36 + endPt.tx * 70,
      endPt.y - 2,
      endPt.z + endPt.rz * 36 + endPt.tz * 70
    );
    this.scene.add(lhGroup);
  }

  /**
   * SINGLE SOURCE OF TRUTH for terrain geometry height AND every tree/rock/villa placement!
   * Guarantees zero floating trees and zero terrain-over-road clipping anywhere on the 12 km pass.
   */
  _terrainMetrics(i, off) {
    const hw = ROAD_HALF_WIDTH;
    const s = i * this.route.step;
    const stageIdx = this.route.stageIndexAt(s);
    const py = this.route.py[i];
    const bk = Math.sin(this.route.bank[i]);
    const curv = this.route.curv[i];
    const curvAbs = Math.abs(curv);
    const safeMax = Math.max(14, Math.min(95, 0.58 / Math.max(0.004, curvAbs)));
    const insideSide = curv > 0 ? -1 : 1;

    let effOff = off;
    if (Math.sign(effOff) === insideSide && Math.abs(effOff) > safeMax) {
      effOff = insideSide * safeMax;
    } else if (Math.abs(effOff) > 48 && curvAbs > 0.0032) {
      effOff = Math.sign(effOff) * Math.min(Math.abs(effOff), Math.max(24, safeMax));
    }

    let wy = py + Math.min(Math.max(effOff, -hw), hw) * bk;
    const dist = Math.abs(effOff) - hw;
    if (dist > 0.2) {
      const side = Math.sign(effOff);
      const ridge = Math.sin(s * 0.011 + side * 0.8) * Math.cos(s * 0.0043);
      const riseCap = curvAbs > 0.0032 ? 12 : 42;
      if (stageIdx === 3) {
        wy += Math.min(riseCap, Math.pow(dist * 0.11, 1.3) * 6.2);
      } else if (stageIdx === 5) {
        wy += side < 0
          ? Math.min(riseCap, Math.pow(dist * 0.075, 1.18) * 4.6)
          : -Math.min(dist * 0.48, Math.max(0, py - this.route.seaY - 1.5));
      } else if (side < 0) {
        wy += Math.min(riseCap, Math.pow(dist * 0.09, 1.25) * (5.5 + ridge * 2.0));
      } else {
        wy -= Math.pow(dist * 0.08, 1.2) * (4.6 - ridge * 1.6);
      }
      // Smoothly clamp shoulder strip right next to asphalt
      if (Math.abs(off) <= hw + 0.35) wy = py - 0.10;
      else if (Math.abs(off) <= 10.6) wy = py - 0.22;
    }
    return { effOff, wy, safeMax };
  }

  _initRoadChunks() {
    const roadTex = createRoadTextures();
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      roughnessMap: roadTex.roughnessMap,
      bumpMap: roadTex.bumpMap,
      bumpScale: 0.048,
      roughness: 0.54,
      metalness: 0.28,
      envMapIntensity: 1.32
    });

    const terrainTex = createTerrainTexture();
    const terrainBump = createTerrainBumpTexture();
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      bumpMap: terrainBump,
      bumpScale: 0.65,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.60
    });

    const railTex = createGuardrailTexture();
    this.railMat = new THREE.MeshStandardMaterial({
      map: railTex,
      bumpMap: railTex,
      bumpScale: 0.03,
      color: 0xd8dee6,
      roughness: 0.34,
      metalness: 0.72,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide
    });

    const step = this.route.step;
    const stepsPerChunk = Math.floor(CHUNK_LEN / step);
    const numChunks = Math.ceil((this.route.count - 1) / stepsPerChunk);

    for (let c = 0; c < numChunks; c++) {
      const iStart = c * stepsPerChunk;
      const iEnd = Math.min(this.route.count - 1, iStart + stepsPerChunk);
      const midI = Math.floor((iStart + iEnd) * 0.5);
      const sMid = midI * step;

      const group = new THREE.Group();

      // --- Road ribbon ---
      const rPos = [];
      const rUV = [];
      const rIdx = [];
      const hw = ROAD_HALF_WIDTH;
      let v = 0;
      for (let i = iStart; i <= iEnd; i++) {
        const px = this.route.px[i], py = this.route.py[i], pz = this.route.pz[i];
        const rx = this.route.rx[i], rz = this.route.rz[i];
        const bk = Math.sin(this.route.bank[i]);
        const dy = hw * bk;
        rPos.push(px - rx * hw, py - dy, pz - rz * hw);
        rPos.push(px + rx * hw, py + dy, pz + rz * hw);
        rUV.push(0, v * 0.08, 1, v * 0.08);
        if (i < iEnd) {
          const base = (i - iStart) * 2;
          rIdx.push(base, base + 1, base + 2);
          rIdx.push(base + 1, base + 3, base + 2);
        }
        v += step;
      }
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUV, 2));
      roadGeo.setIndex(rIdx);
      roadGeo.computeVertexNormals();
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
      roadMesh.receiveShadow = true;
      group.add(roadMesh);

      // --- Terrain flanking shoulders & dramatic alpine slopes ---
      const tPos = [];
      const tCol = [];
      const tUV = [];
      const tIdx = [];
      const offsets = [-95, -52, -24, -10.5, -hw - 0.15, hw + 0.15, 10.5, 24, 52, 95];
      const cols = offsets.length;
      const color = new THREE.Color();

      for (let i = iStart; i <= iEnd; i++) {
        const s = i * step;
        const stageIdx = this.route.stageIndexAt(s);
        const px = this.route.px[i], pz = this.route.pz[i];
        const rx = this.route.rx[i], rz = this.route.rz[i];

        for (let k = 0; k < cols; k++) {
          const rawOff = offsets[k];
          const { effOff, wy: baseWy } = this._terrainMetrics(i, rawOff);
          const dist = Math.abs(effOff) - hw;
          // Small deterministic micro-noise only well away from road shoulder
          const noise = dist > 5.5 ? (seeded(i * 1.37 + k * 7.1) - 0.5) * 1.1 : 0;
          const wy = baseWy + noise;
          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          const off = effOff;

          tPos.push(wx, wy, wz);
          tUV.push(off * 0.05, s * 0.04);

          // Biome-tinted vertex colors (lifted slightly so alpine dusk slopes show rich depth instead of black!)
          if (k === 3 || k === 4 || k === 5 || k === 6) {
            color.setHex(0x887969); // warm gravel shoulder
          } else if (stageIdx === 3) {
            color.setHex(dist > 18 ? 0x90868a : 0x766d68); // granite canyon
          } else if (stageIdx === 1) {
            color.setHex(0x4b6a48); // Bosco Verde deep pine
          } else if (stageIdx === 5) {
            color.setHex(off > 0 ? 0x8f7f69 : 0x677650); // coastal ochre & olive
          } else {
            color.setHex(dist > 30 ? 0x7b7882 : 0x5c6e50); // alpine meadow -> twilight slate
          }
          tCol.push(color.r, color.g, color.b);
        }

        if (i < iEnd) {
          const row0 = (i - iStart) * cols;
          const row1 = row0 + cols;
          for (let k = 0; k < cols - 1; k++) {
            // Skip road middle quad (k=4 -> k=5)
            if (k === 4) continue;
            tIdx.push(row0 + k, row0 + k + 1, row1 + k);
            tIdx.push(row0 + k + 1, row1 + k + 1, row1 + k);
          }
        }
      }
      const terrGeo = new THREE.BufferGeometry();
      terrGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
      terrGeo.setAttribute('color', new THREE.Float32BufferAttribute(tCol, 3));
      terrGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUV, 2));
      terrGeo.setIndex(tIdx);
      terrGeo.computeVertexNormals();
      const terrMesh = new THREE.Mesh(terrGeo, this.terrainMat);
      terrMesh.receiveShadow = true;
      group.add(terrMesh);

      // --- Guardrail steel ribbon (W-beam textured with proper UVs on BOTH sides!) ---
      const gPos = [];
      const gUV = [];
      const gIdx = [];
      const railOff = hw + 0.85;
      for (const side of [-1, 1]) {
        const baseOff = gPos.length / 3;
        for (let i = iStart; i <= iEnd; i++) {
          const px = this.route.px[i], py = this.route.py[i], pz = this.route.pz[i];
          const rx = this.route.rx[i], rz = this.route.rz[i];
          const wx = px + rx * railOff * side;
          const wz = pz + rz * railOff * side;
          const u = ((i - iStart) * step) / 8;
          gPos.push(wx, py + 0.40, wz);
          gPos.push(wx, py + 0.82, wz);
          gUV.push(u, 0, u, 1);
          if (i < iEnd) {
            const b = baseOff + (i - iStart) * 2;
            if (side < 0) {
              gIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
            } else {
              gIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
            }
          }
        }
      }
      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
      railGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gUV, 2));
      railGeo.setIndex(gIdx);
      railGeo.computeVertexNormals();
      const railMesh = new THREE.Mesh(railGeo, this.railMat);
      group.add(railMesh);

      this.scene.add(group);
      this.chunks.push({
        group,
        sStart: iStart * step,
        sEnd: iEnd * step,
        sMid
      });
    }
  }

  _initArches() {
    const checkerTex = createCheckerTexture();
    const buildArch = (s, label, isFinish = false) => {
      const pt = this.route.sample(s);
      const group = new THREE.Group();
      group.position.set(pt.x, pt.y, pt.z);
      group.rotation.y = pt.heading;

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.45, metalness: 0.6 });
      const span = ROAD_HALF_WIDTH * 2 + 2.2;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.8, 0.85), pillarMat);
      pL.position.set(-span / 2, 3.4, 0);
      const pR = pL.clone();
      pR.position.x = span / 2;

      const bannerTex = createBannerTexture(label);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(span + 0.8, 1.55, 0.55),
        new THREE.MeshBasicMaterial({ map: bannerTex })
      );
      board.position.set(0, 6.3, 0);

      // Subtle glowing accent strip
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(span, 0.14, 0.6),
        new THREE.MeshBasicMaterial({ color: isFinish ? 0xf4a34c : 0xe0522b })
      );
      strip.position.set(0, 5.45, 0);

      // Checkered stripe painted flush on asphalt
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2 - 0.5, 1.8),
        new THREE.MeshBasicMaterial({ map: checkerTex, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.y = 0.03;

      group.add(pL, pR, board, strip, line);
      this.scene.add(group);
    };

    buildArch(14, 'SUNSET PASS · START', false);
    buildArch(this.route.length - 18, 'STARLIGHT POINT · FINISH', true);

    // Stage marker arches (lightweight slender truss)
    for (let i = 1; i < STAGES.length; i++) {
      const pt = this.route.sample(STAGES[i].start);
      const g = new THREE.Group();
      g.position.set(pt.x, pt.y, pt.z);
      g.rotation.y = pt.heading;
      const mat = new THREE.MeshBasicMaterial({ map: createBannerTexture(STAGES[i].name.toUpperCase()) });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.05, 0.25), mat);
      sign.position.set(0, 5.8, 0);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: 0.7, roughness: 0.4 });
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6), poleMat);
      l.position.set(-ROAD_HALF_WIDTH - 1.1, 3.1, 0);
      const r = l.clone();
      r.position.x = ROAD_HALF_WIDTH + 1.1;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 2.4, 0.18, 0.18), poleMat);
      bar.position.set(0, 5.8, 0);
      g.add(l, r, bar, sign);
      this.scene.add(g);
    }
  }

  /** Iconic Cable-Stayed Highway Bridges — spline-aligned to the exact curve & slope of the road! */
  _initBridges() {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb4b0a8, roughness: 0.78, metalness: 0.12 });
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.62, metalness: 0.18 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0xdce4ee, transparent: true, opacity: 0.78 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const hw = ROAD_HALF_WIDTH;

    const buildCableBridge = (sCenter, halfSpan = 72) => {
      const pt = this.route.sample(sCenter);
      const group = new THREE.Group();
      const towerH = 34;
      const sideX = hw + 1.55; // safely OUTSIDE guardrail (+0.85 m) & shoulder!
      const anchorX = hw + 0.88; // EXACT outer guardrail line!

      // Twin tall sculptural H-pylons flanking highway deck in exact world coordinates
      const pylonL = new THREE.Vector3(pt.x - pt.rx * sideX, pt.y, pt.z - pt.rz * sideX);
      const pylonR = new THREE.Vector3(pt.x + pt.rx * sideX, pt.y, pt.z + pt.rz * sideX);
      const cPts = [];

      for (const [side, base] of [[-1, pylonL], [1, pylonR]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, towerH + 26, 1.85), pylonMat);
        leg.position.set(base.x, base.y + towerH * 0.5 - 13, base.z);
        leg.rotation.y = pt.heading;
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), beaconMat);
        beacon.position.set(base.x, base.y + towerH + 0.5, base.z);
        group.add(leg, beacon);

        // Every cable bottom anchor samples the EXACT curved & sloped road guardrail edge!
        for (let k = 1; k <= 6; k++) {
          const dist = (k / 6) * halfSpan * 0.88;
          const yTop = base.y + towerH - (k - 1) * 1.65;
          for (const dir of [-1, 1]) {
            const ap = this.route.sample(Math.max(0, Math.min(this.route.length, sCenter + dir * dist)));
            const bankDy = anchorX * Math.sin(ap.bank || 0) * side;
            cPts.push(
              new THREE.Vector3(base.x, yTop, base.z),
              new THREE.Vector3(ap.x + ap.rx * anchorX * side, ap.y + bankDy + 0.82, ap.z + ap.rz * anchorX * side)
            );
          }
        }
      }

      // Crisp diagonal cable fan geometry
      group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cPts), cableMat));

      // Overhead cross-beams spanning strictly between left & right pylon legs (11.5 m+ clearance!)
      const crossSpan = sideX * 2 + 1.15;
      const crossTop = new THREE.Mesh(new THREE.BoxGeometry(crossSpan, 1.4, 1.6), pylonMat);
      crossTop.position.set(pt.x, pt.y + towerH - 2.2, pt.z);
      crossTop.rotation.y = pt.heading;
      const crossMid = new THREE.Mesh(new THREE.BoxGeometry(crossSpan, 1.1, 1.4), concreteMat);
      crossMid.position.set(pt.x, pt.y + 11.5, pt.z);
      crossMid.rotation.y = pt.heading;
      group.add(crossTop, crossMid);

      // Side-edge concrete support piers strictly BELOW the sloping asphalt (top = pp.y - 1.6 m -> ZERO road clipping!)
      for (const dir of [-1, 1]) {
        const pp = this.route.sample(Math.max(0, Math.min(this.route.length, sCenter + dir * halfSpan * 0.62)));
        const pierH = 28;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.2, pierH, 2.2), concreteMat);
        pier.position.set(pp.x, pp.y - 1.6 - pierH * 0.5, pp.z);
        pier.rotation.y = pp.heading;
        group.add(pier);
      }
      this.scene.add(group);
    };

    // Straightest scenic spans: visible ahead from start line, Lake Overlook, and Stone Canyon!
    buildCableBridge(560, 72);
    buildCableBridge(1200, 84);
    buildCableBridge(6150, 88);
  }

  _initInstancedScenery() {
    const dummy = new THREE.Object3D();
    const glowTex = createGlowTexture('rgba(255,222,168,1)', 'rgba(255,152,65,0.48)');

    // 1. Crossed alpha-cutout botanical Pine & Cypress foliage cards + Villas + Tunnel + Delineators
    const pineCardMatrices = [];
    const pineTreeMatrices = [];
    const cypressCardMatrices = [];
    const rockMatrices = [];
    const postMatrices = [];
    const reflectorMatrices = [];
    const lampMatrices = [];
    const lampGlowPositions = [];
    const lampPoolMatrices = [];
    const chevronLeftMatrices = [];
    const chevronRightMatrices = [];
    const chevronPostMatrices = [];
    const houseWallMatrices = [];
    const houseRoofMatrices = [];
    const houseModelMatrices = [];
    const tunnelGlowPositions = [];
    const distantLightPositions = [];

    const hw = ROAD_HALF_WIDTH;
    for (let i = 0; i < this.route.count; i += 2) {
      const s = i * this.route.step;
      const stageIdx = this.route.stageIndexAt(s);
      const px = this.route.px[i], py = this.route.py[i], pz = this.route.pz[i];
      const rx = this.route.rx[i], rz = this.route.rz[i];
      const heading = this.route.heading[i];
      const curv = this.route.curv[i];

      // Guardrail posts + reflective cat-eye tabs every 8m
      for (const side of [-1, 1]) {
        const wx = px + rx * (hw + 0.88) * side;
        const wz = pz + rz * (hw + 0.88) * side;
        dummy.position.set(wx, py + 0.36, wz);
        dummy.rotation.set(0, heading, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());

        if (i % 4 === 0) {
          dummy.position.set(px + rx * (hw + 0.82) * side, py + 0.82, pz + rz * (hw + 0.82) * side);
          dummy.updateMatrix();
          reflectorMatrices.push(dummy.matrix.clone());
        }
      }

      // Curve warning chevrons aligned directly on the guardrail line facing oncoming rider!
      if (Math.abs(curv) > 0.0030 && i % 4 === 0) {
        const bendingLeft = curv > 0; // +curv bends LEFT (CCW), outside is RIGHT (+1)
        const outside = bendingLeft ? 1 : -1;
        const cx = px + rx * (hw + 0.90) * outside;
        const cz = pz + rz * (hw + 0.90) * outside;
        dummy.position.set(cx, py + 1.22, cz);
        dummy.rotation.set(0, heading, 0); // +Z face points squarely toward approaching rider!
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (bendingLeft) chevronLeftMatrices.push(dummy.matrix.clone());
        else chevronRightMatrices.push(dummy.matrix.clone());

        dummy.position.set(cx, py + 0.64, cz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chevronPostMatrices.push(dummy.matrix.clone());
      }

      // Val di Rocca stone tunnel gallery warm ceiling light points
      if (s >= 6850 && s <= 7250 && i % 6 === 0) {
        tunnelGlowPositions.push(new THREE.Vector3(px, py + 6.4, pz));
      }

      // Roadside dusk streetlamps (denser in San Luca & Punta Stella)
      const lampEvery = stageIdx === 2 || stageIdx === 5 ? 8 : 14;
      if (i % lampEvery === 0 && s > 60 && s < this.route.length - 60 && (s < 6840 || s > 7260)) {
        const side = (i / lampEvery) % 2 === 0 ? -1 : 1;
        const lx = px + rx * (hw + 1.35) * side;
        const lz = pz + rz * (hw + 1.35) * side;
        dummy.position.set(lx, py + 3.2, lz);
        dummy.rotation.set(0, heading + (side > 0 ? Math.PI : 0), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampMatrices.push(dummy.matrix.clone());
        lampGlowPositions.push(new THREE.Vector3(lx - rx * 1.1 * side, py + 6.1, lz - rz * 1.1 * side));
        // Soft warm amber light pool cast directly onto asphalt beneath each streetlamp!
        dummy.position.set(px + rx * 0.6 * side, py + 0.032, pz + rz * 0.6 * side);
        dummy.rotation.set(-Math.PI / 2, 0, heading);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoolMatrices.push(dummy.matrix.clone());
      }

      // Italian hillside villas grounded with exact _terrainMetrics() height!
      if ((stageIdx === 2 || stageIdx === 5) && i % 10 === 0) {
        const side = seeded(i * 4.7) > 0.4 ? 1 : -1;
        const rawDist = hw + 15 + seeded(i * 7.3) * 16;
        const { effOff, wy: gY, safeMax } = this._terrainMetrics(i, rawDist * side);
        if (Math.abs(rawDist) < safeMax - 4 && Math.abs(effOff) > hw + 10) {
          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          const wScale = 1.0 + seeded(i * 9.3) * 0.55;
          const hScale = 0.85 + seeded(i * 2.9) * 0.65;
          // Embed foundation 1.5m into slope so villa never floats on steep hills!
          const hy = gY + 3.2 * hScale - 1.5;
          dummy.position.set(wx, hy, wz);
          dummy.rotation.set(0, heading + (seeded(i * 1.9) - 0.5) * 0.4, 0);
          dummy.scale.set(wScale, hScale, wScale);
          dummy.updateMatrix();
          houseWallMatrices.push(dummy.matrix.clone());

          dummy.position.set(wx, hy + 3.8 * hScale, wz);
          dummy.scale.set(wScale * 1.08, hScale * 0.65, wScale * 1.08);
          dummy.updateMatrix();
          houseRoofMatrices.push(dummy.matrix.clone());

          // Exact grounded base transform for Blender house.glb InstancedMesh upgrade!
          dummy.position.set(wx, gY - 1.4, wz);
          dummy.scale.set(wScale * 1.05, hScale * 1.05, wScale * 1.05);
          dummy.updateMatrix();
          houseModelMatrices.push(dummy.matrix.clone());
        }
      }

      // Distant warm twinkling town lights in valley & coastline
      if (i % 6 === 0 && (stageIdx === 2 || stageIdx === 4 || stageIdx === 5)) {
        const dist = 65 + seeded(i * 3.9) * 110;
        const wx = px + rx * dist;
        const wz = pz + rz * dist;
        distantLightPositions.push(new THREE.Vector3(wx, Math.max(this.route.seaY + 4, py - 24 - seeded(i * 8.1) * 35), wz));
      }

      // Trees & Cypresses grounded EXACTLY onto the terrain mesh (ZERO floating trees!)
      if (s < 6840 || s > 7260) {
        const treeDensity = stageIdx === 1 ? 0.92 : stageIdx === 3 ? 0.25 : stageIdx === 5 ? 0.55 : 0.65;
        for (const side of [-1, 1]) {
          const r = seeded(i * 3.1 + side * 19.7);
          if (r > treeDensity) continue;
          const rawDist = hw + 9.0 + seeded(i * 5.7 + side * 7.3) * 28;
          const { effOff, wy: gY, safeMax } = this._terrainMetrics(i, rawDist * side);
          // Skip trees beyond trimmed hairpin terrain skirt!
          if (Math.abs(rawDist) > safeMax - 2.5 || Math.abs(effOff) < hw + 6.5) continue;
          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          // Embed roots deeply (-1.65m) into slope so even steep chords NEVER show gaps or floating trunks!
          const wy = gY - 1.65;
          const sc = 0.85 + seeded(i * 8.3 + side * 3.1) * 0.95;
          const cardH = stageIdx === 2 || stageIdx === 5 ? 11.2 * sc : 10.6 * sc;
          const baseYaw = r * Math.PI * 2;
          // 2 crossed perpendicular planes per tree = lush 3D volume from EVERY angle at tiny GPU cost!
          for (let p = 0; p < 2; p++) {
            dummy.position.set(wx, wy + cardH * 0.5, wz);
            dummy.rotation.set(0, baseYaw + p * (Math.PI / 2), 0);
            dummy.scale.set(sc, sc, sc);
            dummy.updateMatrix();
            if (stageIdx === 2 || stageIdx === 5) cypressCardMatrices.push(dummy.matrix.clone());
            else pineCardMatrices.push(dummy.matrix.clone());
          }
          // One single real 3D Blender conifer instance per tree position (keep s < 12000 tagged for chunk culling!)
          if (stageIdx !== 2 && stageIdx !== 5) {
            dummy.position.set(wx, wy, wz);
            dummy.rotation.set(0, baseYaw, 0);
            dummy.scale.set(sc, sc * (0.94 + seeded(i * 6.1) * 0.24), sc);
            dummy.updateMatrix();
            pineTreeMatrices.push({ s, mat: dummy.matrix.clone() });
          }
        }
      }

      // Rocks & boulders embedded EXACTLY into slope using _terrainMetrics() (keep garage hero zone s < 140 m clean!)
      if (i % 4 === 0 && s > 140 && (s < 6840 || s > 7260)) {
        const r = seeded(i * 11.7);
        if (r < (stageIdx === 3 ? 0.9 : 0.48)) {
          const side = stageIdx === 3 ? (seeded(i * 13.1) > 0.5 ? 1 : -1) : -1;
          const rawDist = hw + 6.2 + seeded(i * 6.9) * 14;
          const { effOff, wy: gY, safeMax } = this._terrainMetrics(i, rawDist * side);
          if (Math.abs(rawDist) > safeMax - 2.0) continue;
          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          const sx = 1.6 + seeded(i * 2.7) * 3.4;
          const sy = 1.1 + seeded(i * 4.3) * 2.4;
          const sz = 1.6 + seeded(i * 9.1) * 3.0;
          dummy.position.set(wx, gY - sy * 0.42 - 1.15, wz);
          dummy.rotation.set(seeded(i) * 0.5, seeded(i * 2) * 3.1, seeded(i * 3) * 0.4);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          rockMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const makeInst = (geo, mat, mats) => {
      const m = new THREE.InstancedMesh(geo, mat, mats.length);
      for (let i = 0; i < mats.length; i++) m.setMatrixAt(i, mats[i]);
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false;
      this.scene.add(m);
      this.sceneryObjects.push(m);
      return m;
    };

    // Guardrail posts + glowing amber/red delineator tabs + blinking cliff hazard beacons!
    const beaconPositions = [];
    for (let i = 0; i < this.route.count; i += 8) {
      const s = i * this.route.step;
      const px = this.route.px[i], py = this.route.py[i], pz = this.route.pz[i];
      const rx = this.route.rx[i], rz = this.route.rz[i];
      // Right-side cliff edge ALWAYS gets glowing blinking yellow boundary markers; left gets them on curves!
      beaconPositions.push(px + rx * (hw + 0.85), py + 0.90, pz + rz * (hw + 0.85));
      if (Math.abs(this.route.curv[i]) > 0.0022 || i % 16 === 0) {
        beaconPositions.push(px - rx * (hw + 0.85), py + 0.90, pz - rz * (hw + 0.85));
      }
      void s;
    }

    makeInst(
      new THREE.BoxGeometry(0.11, 0.84, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x6c7580, roughness: 0.62, metalness: 0.5 }),
      postMatrices
    );
    makeInst(
      new THREE.BoxGeometry(0.16, 0.12, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xffb838 }),
      reflectorMatrices
    );
    if (beaconPositions.length) {
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(beaconPositions, 3));
      const bTex = createGlowTexture('rgba(255,232,110,1)', 'rgba(255,176,32,0.58)');
      this.beaconMat = new THREE.PointsMaterial({
        map: bTex,
        size: 1.9,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const bPts = new THREE.Points(bGeo, this.beaconMat);
      bPts.frustumCulled = false;
      this.scene.add(bPts);
    }

    // Photorealistic botanical Alpine Pines (alpha-cutout crossed foliage cards — 2 triangles per card!)
    const tintTree = (mesh, hexBase, spread = 0.24) => {
      const c = new THREE.Color();
      for (let i = 0; i < mesh.count; i++) {
        c.setHex(hexBase);
        c.multiplyScalar(0.84 + seeded(i * 4.71 + hexBase) * spread);
        mesh.setColorAt(i, c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    const pineTex = createPineFoliageTexture();
    const pineMat = new THREE.MeshStandardMaterial({
      map: pineTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0
    });
    let pineFallbackMesh = null;
    if (pineCardMatrices.length) {
      pineFallbackMesh = makeInst(new THREE.PlaneGeometry(8.5, 10.6), pineMat, pineCardMatrices);
      tintTree(pineFallbackMesh, 0xdbe6d8, 0.28);
    }

    // Photorealistic Mediterranean Tuscan Cypresses
    if (cypressCardMatrices.length) {
      const cyTex = createCypressFoliageTexture();
      const cyMat = new THREE.MeshStandardMaterial({
        map: cyTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.88,
        metalness: 0.0
      });
      tintTree(makeInst(new THREE.PlaneGeometry(5.6, 11.2), cyMat, cypressCardMatrices), 0xe2e4d0, 0.28);
    }

    // Italian hillside villas (warm tinted stucco facades + glowing windows + terracotta tiled roofs!)
    let houseFallbackWall = null;
    let houseFallbackRoof = null;
    if (houseWallMatrices.length) {
      const villaTex = createVillaWallTexture();
      const villaMesh = makeInst(
        new THREE.BoxGeometry(6.8, 6.4, 6.2),
        new THREE.MeshStandardMaterial({ map: villaTex, roughness: 0.86 }),
        houseWallMatrices
      );
      const roofMesh = makeInst(
        new THREE.ConeGeometry(5.8, 3.4, 4),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.80 }),
        houseRoofMatrices
      );
      houseFallbackWall = villaMesh;
      houseFallbackRoof = roofMesh;
      const wallPalette = [0xf2e4cc, 0xe8cfb0, 0xdfb99c, 0xead8c8, 0xd8c8b6];
      const roofPalette = [0xa44b30, 0x8e3f2a, 0xb25c36, 0x7c3e2c];
      const wc = new THREE.Color();
      for (let i = 0; i < houseWallMatrices.length; i++) {
        wc.setHex(wallPalette[i % wallPalette.length]);
        villaMesh.setColorAt(i, wc);
        wc.setHex(roofPalette[(i * 3) % roofPalette.length]);
        roofMesh.setColorAt(i, wc);
      }
      if (villaMesh.instanceColor) villaMesh.instanceColor.needsUpdate = true;
      if (roofMesh.instanceColor) roofMesh.instanceColor.needsUpdate = true;
    }

    // Lazy-upgrade pines & hillside villas to real Blender Draco .glb InstancedMeshes!
    if (pineTreeMatrices.length || houseModelMatrices.length) {
      Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js')
      ]).then(([{ GLTFLoader }, { DRACOLoader }]) => {
        const draco = new DRACOLoader();
        draco.setDecoderPath('./draco/');
        const loader = new GLTFLoader();
        loader.setDRACOLoader(draco);

        if (pineTreeMatrices.length) {
          loader.load('./models/conifer.glb', (gltf) => {
            gltf.scene.updateMatrixWorld(true);
            const parts = [];
            gltf.scene.traverse((n) => {
              if (!n.isMesh) return;
              const geo = n.geometry.clone();
              geo.applyMatrix4(n.matrixWorld);
              const mat = n.material.clone();
              if (mat.name === 'ConiferNeedles') {
                mat.alphaTest = 0.18;
                mat.transparent = false;
                mat.side = THREE.DoubleSide;
                mat.roughness = 0.88;
              }
              parts.push({ geo, mat });
            });
            if (parts.length) {
              // Group conifer instances into 500 m distance-culled chunks so GPU only renders nearby trees (~90% faster!)
              const buckets = new Map();
              for (const entry of pineTreeMatrices) {
                const bid = Math.floor(entry.s / 500);
                if (!buckets.has(bid)) buckets.set(bid, []);
                buckets.get(bid).push(entry.mat);
              }
              for (const [bid, mats] of buckets.entries()) {
                const sMid = (bid + 0.5) * 500;
                const grp = new THREE.Group();
                for (const { geo, mat } of parts) {
                  const inst = new THREE.InstancedMesh(geo, mat, mats.length);
                  for (let k = 0; k < mats.length; k++) inst.setMatrixAt(k, mats[k]);
                  inst.instanceMatrix.needsUpdate = true;
                  inst.frustumCulled = false;
                  if (mat.name === 'ConiferNeedles') tintTree(inst, 0xd8ead2, 0.28);
                  grp.add(inst);
                }
                this.scene.add(grp);
                this.chunks.push({ group: grp, sStart: bid * 500, sEnd: (bid + 1) * 500, sMid });
              }
              if (pineFallbackMesh) pineFallbackMesh.visible = false;
            }
          }, undefined, () => {});
        }

        if (houseModelMatrices.length) {
          loader.load('./models/house.glb', (gltf) => {
            gltf.scene.updateMatrixWorld(true);
            const parts = [];
            gltf.scene.traverse((n) => {
              if (!n.isMesh) return;
              const geo = n.geometry.clone();
              geo.applyMatrix4(n.matrixWorld);
              const mat = n.material.clone();
              const mn = (mat.name || '').toLowerCase();
              if (mn.includes('glass') || mn.includes('window')) {
                mat.emissive = new THREE.Color(0xffb85c);
                mat.emissiveIntensity = 1.65;
              }
              parts.push({ geo, mat });
            });
            if (parts.length) {
              for (const { geo, mat } of parts) makeInst(geo, mat, houseModelMatrices);
              if (houseFallbackWall) houseFallbackWall.visible = false;
              if (houseFallbackRoof) houseFallbackRoof.visible = false;
            }
          }, undefined, () => {});
        }
      }).catch(() => {});
    }

    // Val di Rocca lit stone tunnel gallery (warm ambient interior so NEVER dark/blocked!)
    const tPos = [];
    const tIdx = [];
    const tR = ROAD_HALF_WIDTH + 2.15;
    const segs = 12;
    const iT0 = Math.floor(6850 / this.route.step);
    const iT1 = Math.floor(7250 / this.route.step);
    for (let i = iT0; i <= iT1; i += 2) {
      const px = this.route.px[i], py = this.route.py[i], pz = this.route.pz[i];
      const rx = this.route.rx[i], rz = this.route.rz[i];
      for (let k = 0; k <= segs; k++) {
        const ang = (k / segs) * Math.PI;
        const offX = -Math.cos(ang) * tR;
        const offY = Math.sin(ang) * 7.8;
        tPos.push(px + rx * offX, py + offY, pz + rz * offX);
      }
      if (i + 2 <= iT1) {
        const row0 = ((i - iT0) / 2) * (segs + 1);
        const row1 = row0 + (segs + 1);
        for (let k = 0; k < segs; k++) {
          tIdx.push(row0 + k, row1 + k, row0 + k + 1);
          tIdx.push(row0 + k + 1, row1 + k, row1 + k + 1);
        }
      }
    }
    const tunGeo = new THREE.BufferGeometry();
    tunGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    tunGeo.setIndex(tIdx);
    tunGeo.computeVertexNormals();
    const tunMesh = new THREE.Mesh(
      tunGeo,
      new THREE.MeshStandardMaterial({
        color: 0x6c6564,
        emissive: 0x2c2219,
        roughness: 0.88,
        side: THREE.DoubleSide
      })
    );
    this.scene.add(tunMesh);

    // Smooth organically sculpted granite boulders w/ subtle sunset moss-top & dark crevice shading!
    const rockGeo = new THREE.IcosahedronGeometry(1.0, 2);
    const rPos = rockGeo.attributes.position;
    const rCol = new Float32Array(rPos.count * 3);
    const cTmp = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
      const n = 0.85 + 0.19 * Math.sin(vx * 3.1 + vy * 2.3) * Math.cos(vz * 2.7 + vx);
      rPos.setXYZ(i, vx * n, vy * (n * 0.82), vz * n);
      const topT = Math.max(0, Math.min(1, vy * 0.65 + 0.45));
      cTmp.setRGB(
        0.10 + topT * 0.11,
        0.105 + topT * 0.105,
        0.095 + topT * 0.085
      );
      rCol[i * 3] = cTmp.r;
      rCol[i * 3 + 1] = cTmp.g;
      rCol[i * 3 + 2] = cTmp.b;
    }
    rockGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
    rockGeo.computeVertexNormals();
    makeInst(
      rockGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.03 }),
      rockMatrices
    );

    // Single draw-call warm streetlamp asphalt pools (GTA / Forza dusk realism at zero mobile FPS cost!)
    if (lampPoolMatrices.length) {
      const lpGeo = new THREE.PlaneGeometry(13.5, 13.5);
      const lpTex = createGlowTexture('rgba(255,204,122,0.85)', 'rgba(255,142,48,0.22)');
      this.lampPoolMat = new THREE.MeshBasicMaterial({
        map: lpTex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      makeInst(lpGeo, this.lampPoolMat, lampPoolMatrices);
    }

    // Guardrail-aligned curve chevrons (left & right arrows always face oncoming rider!)
    if (chevronLeftMatrices.length) {
      makeInst(
        new THREE.BoxGeometry(0.92, 0.78, 0.06),
        new THREE.MeshBasicMaterial({ map: createChevronTexture('left') }),
        chevronLeftMatrices
      );
    }
    if (chevronRightMatrices.length) {
      makeInst(
        new THREE.BoxGeometry(0.92, 0.78, 0.06),
        new THREE.MeshBasicMaterial({ map: createChevronTexture('right') }),
        chevronRightMatrices
      );
    }
    if (chevronPostMatrices.length) {
      makeInst(
        new THREE.BoxGeometry(0.08, 1.05, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x67707a, roughness: 0.65, metalness: 0.5 }),
        chevronPostMatrices
      );
    }

    // Streetlamp poles
    if (lampMatrices.length) {
      makeInst(
        new THREE.CylinderGeometry(0.08, 0.13, 6.4, 5),
        new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.55, metalness: 0.6 }),
        lampMatrices
      );
    }

    // Combined warm halo lights (streetlamps + tunnel ceiling + distant valley/coast village lights)
    const allGlows = [...lampGlowPositions, ...tunnelGlowPositions];
    if (allGlows.length) {
      const gPos = new Float32Array(allGlows.length * 3);
      for (let i = 0; i < allGlows.length; i++) {
        gPos[i * 3] = allGlows[i].x;
        gPos[i * 3 + 1] = allGlows[i].y;
        gPos[i * 3 + 2] = allGlows[i].z;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
      this.lampGlowMat = new THREE.PointsMaterial({
        map: glowTex,
        size: 7.5,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.lampPoints = new THREE.Points(pGeo, this.lampGlowMat);
      this.lampPoints.frustumCulled = false;
      this.scene.add(this.lampPoints);
    }
    if (distantLightPositions.length) {
      const dPos = new Float32Array(distantLightPositions.length * 3);
      for (let i = 0; i < distantLightPositions.length; i++) {
        dPos[i * 3] = distantLightPositions[i].x;
        dPos[i * 3 + 1] = distantLightPositions[i].y;
        dPos[i * 3 + 2] = distantLightPositions[i].z;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      const dPts = new THREE.Points(
        dGeo,
        new THREE.PointsMaterial({
          map: glowTex,
          size: 5.5,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      dPts.frustumCulled = false;
      this.scene.add(dPts);
    }
  }

  _initSkidPool() {
    this.skidMax = 160;
    this.skidCursor = 0;
    const geo = new THREE.PlaneGeometry(0.28, 1.35);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0b0d10,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, this.skidMax);
    this.skidMesh.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.skidMax; i++) this.skidMesh.setMatrixAt(i, zero);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidMesh);
    this._skidDummy = new THREE.Object3D();
  }

  addSkid(x, y, z, yaw, bank) {
    const d = this._skidDummy;
    d.position.set(x, y + 0.035, z);
    d.rotation.set(0, yaw, bank);
    d.scale.set(1, 1, 1);
    d.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, d.matrix);
    this.skidCursor = (this.skidCursor + 1) % this.skidMax;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  _initParticlePool() {
    this.pMax = 80;
    this.pData = [];
    this.pPos = new Float32Array(this.pMax * 3);
    for (let i = 0; i < this.pMax; i++) {
      this.pData.push({ life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
      this.pPos[i * 3 + 1] = -9999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    const tex = createGlowTexture('rgba(235,235,240,0.85)', 'rgba(180,185,195,0.28)');
    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 1.5,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.particles = new THREE.Points(geo, mat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    this.pCursor = 0;
  }

  emitSmoke(x, y, z, vx, vy, vz, life = 0.65) {
    const i = this.pCursor;
    this.pCursor = (this.pCursor + 1) % this.pMax;
    const p = this.pData[i];
    p.life = life;
    p.maxLife = life;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    this.pPos[i * 3] = x;
    this.pPos[i * 3 + 1] = y;
    this.pPos[i * 3 + 2] = z;
  }

  applySky(skyKey) {
    const preset = SKY_PRESETS[skyKey] || SKY_PRESETS.dusk;
    this.skyUniforms.uTop.value.set(preset.top);
    this.skyUniforms.uMid.value.set(preset.mid);
    this.skyUniforms.uHorizon.value.set(preset.horizon);
    this.skyUniforms.uGround.value.set(preset.ground);
    this.skyUniforms.uSunColor.value.set(preset.sunColor);
    this.skyUniforms.uSunDir.value.set(...preset.sunDir).normalize();
    this.skyUniforms.uStarStrength.value = preset.starStrength;

    this.fog.color.set(preset.fogColor);
    this.fog.density = preset.fogDensity;

    this.sun.color.set(preset.sunColor);
    this.sun.intensity = preset.sunIntensity * 1.18;
    this.hemi.color.set(preset.hemiSky);
    this.hemi.groundColor.set(preset.hemiGround);
    this.hemi.intensity = preset.hemiIntensity * 1.38;

    if (this.lampGlowMat) {
      this.lampGlowMat.opacity = Math.min(1, preset.lampGlow * 0.92);
    }
    if (this.lampPoolMat) {
      this.lampPoolMat.opacity = Math.min(0.42, preset.lampGlow * 0.28);
    }
    if (this.ridgeUniforms) {
      this.ridgeUniforms.uFog.value.set(preset.fogColor);
      this.ridgeUniforms.uRim.value.set(preset.sunColor);
      this.ridgeUniforms.uSunDir.value.set(...preset.sunDir).normalize();
    }
    if (this.waterUniforms) {
      this.waterUniforms.uSunDir.value.set(...preset.sunDir).normalize();
      this.waterUniforms.uSunColor.value.set(preset.sunColor);
      this.waterUniforms.uHorizon.value.set(preset.horizon);
      this.waterUniforms.uFog.value.set(preset.fogColor);
    }
    this._bakeEnvironment(preset);
    this.skyPreset = preset;
  }

  applyQuality(qualityKey) {
    this.qualityPreset = QUALITY_PRESETS[qualityKey] || QUALITY_PRESETS.balanced;
    this.sun.castShadow = this.qualityPreset.shadows;
    this.renderer.shadowMap.enabled = this.qualityPreset.shadows;
    if (this.qualityPreset.shadows && this.sun.shadow) {
      const sz = this.qualityPreset.shadowSize || 1024;
      if (this.sun.shadow.mapSize.x !== sz) {
        this.sun.shadow.mapSize.set(sz, sz);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    }
    if (typeof this.qualityPreset.exposure === 'number') {
      this.renderer.toneMappingExposure = this.qualityPreset.exposure;
    }
  }

  update(dt, time, camera, playerPos, playerS) {
    this.skyUniforms.uTime.value = time;
    if (this.waterUniforms) this.waterUniforms.uTime.value = time;
    this.sky.position.copy(camera.position);
    this.mountainGroup.position.set(camera.position.x, playerPos.y - 12, camera.position.z);
    if (this.valleyFloor) {
      this.valleyFloor.position.set(camera.position.x, playerPos.y - 38, camera.position.z);
    }

    // Follow player with directional key + cool rim light
    const sd = this.skyUniforms.uSunDir.value;
    this.sun.position.set(playerPos.x + sd.x * 90, playerPos.y + sd.y * 90 + 25, playerPos.z + sd.z * 90);
    this.sun.target.position.copy(playerPos);
    this.rim.position.set(playerPos.x - sd.x * 45, playerPos.y + 18, playerPos.z - sd.z * 45);
    this.rim.target.position.copy(playerPos);

    // Lighthouse sweep + pulsing amber guardrail boundary beacons
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y += dt * 0.68;
    }
    if (this.beaconMat) {
      const pulse = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(time * 4.4), 2.2);
      this.beaconMat.opacity = pulse;
    }

    // Generous road/terrain chunk window so ZERO distant trees ever float over hidden land!
    const ahead = this.qualityPreset.viewAhead + 480;
    const behind = this.qualityPreset.viewBehind + 160;
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      ch.group.visible = ch.sEnd >= playerS - behind && ch.sStart <= playerS + ahead;
    }

    // Update smoke particle pool
    let dirty = false;
    for (let i = 0; i < this.pMax; i++) {
      const p = this.pData[i];
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          this.pPos[i * 3 + 1] = -9999;
        } else {
          this.pPos[i * 3] += p.vx * dt;
          this.pPos[i * 3 + 1] += p.vy * dt;
          this.pPos[i * 3 + 2] += p.vz * dt;
        }
        dirty = true;
      }
    }
    if (dirty) this.particles.geometry.attributes.position.needsUpdate = true;
  }
}
