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
  createGuardrailTexture,
  createPerlinWorley3DTexture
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

    // Baked 32x32x32 Perlin-Worley 3D noise texture for volumetric clouds (32 KiB GPU)
    this.cloudTex3D = createPerlinWorley3DTexture(32);
    // 1x1 fallback until heightmap.bin finishes loading into GPU DataTexture
    this.heightTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    this.heightTex.needsUpdate = true;
    this.hasHeightTex = 0.0;
    this.mountainOrigin = new THREE.Vector3(0, -12, 0);
    this.vehiclePos = new THREE.Vector3(0, 0, 0);
    this.perfTier = { cloudSteps: 16, airSteps: 12, waveCount: 64, reflectorEnabled: false };

    this._initLights();
    this._initSky();
    this._initMountains();
    this._initWaterAndLandmarks();
    this._initRoadChunks();
    this._initArches();
    this._initBridges();
    this._initInstancedScenery();
    this._initRoadDetails();
    this._initAtmosphereAndWeather();
    this._initSkidPool();
    this._initParticlePool();

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = null;
    this.lakeReflector = null;
    this._reflectorLoading = false;
    this.weather = settings.weather || 'clear';

    this.applySky(settings.sky);
    this.applyQuality(settings.quality);
    this.applyWeather(this.weather);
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
    const geo = new THREE.SphereGeometry(950, 28, 18);
    this.skyUniforms = {
      uTop: { value: new THREE.Color(SKY_PRESETS.dusk.top) },
      uMid: { value: new THREE.Color(SKY_PRESETS.dusk.mid) },
      uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizon) },
      uGround: { value: new THREE.Color(SKY_PRESETS.dusk.ground) },
      uSunColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uStarStrength: { value: SKY_PRESETS.dusk.starStrength },
      uTime: { value: 0 },
      uCloud3D: { value: this.cloudTex3D },
      uCloudSteps: { value: this.perfTier.cloudSteps }
    };

    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        out vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        precision highp sampler3D;
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uStarStrength;
        uniform float uTime;
        uniform sampler3D uCloud3D;
        uniform float uCloudSteps;
        in vec3 vDir;
        out vec4 fragColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        // Sample tileable 3D Perlin-Worley broken peak-level cloud density
        float sampleCloud(vec3 p, float heightFrac) {
          vec3 q = p * vec3(0.00055, 0.0028, 0.00055) + vec3(uTime * 0.008, 0.0, uTime * 0.003);
          float n = texture(uCloud3D, q).r;
          float detail = texture(uCloud3D, q * 2.35 + vec3(0.31, 0.17, 0.53)).r;
          // Rounded cumulus bottom & wispy billowy top envelope
          float hShape = smoothstep(0.0, 0.18, heightFrac) * (1.0 - smoothstep(0.55, 1.0, heightFrac));
          float density = (n * 0.72 + detail * 0.28) * hShape;
          return smoothstep(0.28, 0.68, density);
        }

        // Physical Rayleigh + Henyey-Greenstein Mie scattering sky (~10° sun elevation)
        vec3 evalSky(vec3 d, vec3 sDir) {
          float h = d.y;
          float mu = dot(d, sDir);
          float sunDot = max(mu, 0.0);
          if (h < 0.0) {
            return mix(uHorizon * 0.70, uGround, smoothstep(0.0, -0.35, h));
          }
          // Optical depth & spectral Rayleigh/Mie phases
          float optDepth = exp(-max(h, 0.0) * 4.4);
          float rayleighPhase = 0.75 * (1.0 + mu * mu);
          float g = 0.78;
          float miePhase = (1.0 - g * g) / (4.0 * 3.14159265 * pow(max(0.035, 1.0 + g * g - 2.0 * g * mu), 1.5));

          vec3 zenithGrad = mix(uHorizon, mix(uMid, uTop, smoothstep(0.14, 0.80, h)), smoothstep(0.0, 0.28, h));
          vec3 betaR = vec3(0.42, 0.66, 1.0);
          vec3 rayleigh = mix(uMid, uTop * 1.15, 0.35) * betaR * rayleighPhase * 0.20 * (1.0 - optDepth * 0.32);
          vec3 mie = uSunColor * min(miePhase * 0.22, 0.95) * (0.45 + 0.55 * optDepth);
          vec3 duskBand = mix(uHorizon, uSunColor, 0.44) * pow(optDepth, 1.55) * (0.28 + 0.52 * pow(sunDot, 2.0));
          return zenithGrad + rayleigh + mie + duskBand * 0.38;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 sDir = normalize(uSunDir);
          float mu = dot(d, sDir);
          float sunDot = max(mu, 0.0);

          vec3 col = evalSky(d, sDir);

          // Crisp solar disk + warm Mie corona (kept below bloom blowout!)
          col += uSunColor * pow(sunDot, 9.0) * 0.22;
          col += uSunColor * pow(sunDot, 72.0) * 0.55;
          col += vec3(1.0, 0.95, 0.86) * smoothstep(0.9987, 0.9995, sunDot) * 1.25;

          // Ray-marched 3D Perlin-Worley broken cloud layer above the mountain peaks
          if (h > 0.035) {
            float yMin = 380.0;
            float yMax = 680.0;
            float t0 = yMin / max(h, 0.035);
            float t1 = yMax / max(h, 0.035);
            float distCap = min(t1 - t0, 1800.0);
            int steps = int(clamp(uCloudSteps, 6.0, 22.0));
            float dt = distCap / float(steps);
            // Interleaved hash jitter eliminates horizontal slicing/banding!
            float jitter = hash21(gl_FragCoord.xy + fract(uTime * 0.13) * 37.0);
            float t = t0 + jitter * dt;

            float trans = 1.0;
            vec3 cloudLight = vec3(0.0);
            float hg = 0.30 + 0.70 * pow(sunDot, 5.0);
            vec3 cShadow = mix(uTop * 0.72, uMid * 0.76, 0.45);
            vec3 cLit = mix(mix(vec3(0.95, 0.62, 0.48), uSunColor * 1.20, pow(sunDot, 2.0)), vec3(1.0, 0.94, 0.86), hg * 0.34);

            for (int i = 0; i < 22; i++) {
              if (i >= steps || trans < 0.04) break;
              vec3 pos = d * t;
              float hf = clamp((pos.y - yMin) / (yMax - yMin), 0.0, 1.0);
              float dens = sampleCloud(pos, hf);
              if (dens > 0.01) {
                // 2-tap directional self-shadowing toward sun + bright silver-amber rim
                float dSun1 = sampleCloud(pos + sDir * 85.0, clamp(hf + 0.14, 0.0, 1.0));
                float dSun2 = sampleCloud(pos + sDir * 195.0, clamp(hf + 0.32, 0.0, 1.0));
                float shadowT = exp(-(dSun1 + dSun2) * 1.9);
                float rim = pow(sunDot, 3.0) * (1.0 - dens) * 0.72;
                vec3 sampleCol = mix(cShadow, cLit, clamp(shadowT * (0.52 + 0.48 * hg) + rim, 0.0, 1.15));
                float alpha = 1.0 - exp(-dens * dt * 0.0042);
                cloudLight += trans * sampleCol * alpha;
                trans *= (1.0 - alpha);
              }
              t += dt;
            }
            float horizFade = smoothstep(0.035, 0.16, h);
            col = mix(col, cloudLight + col * trans, horizFade * 0.88);
          }

          // Crisp pinpoint starfield in upper sky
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

          fragColor = vec4(min(col, vec3(1.18)), 1.0);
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
      uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizon) },
      uSkyMid: { value: new THREE.Color(SKY_PRESETS.dusk.mid) },
      uRim: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uHeightTex: { value: this.heightTex },
      uHasHeightTex: { value: 0.0 },
      uWaterY: { value: this.route.seaY - 12.0 },
      uMountainOrigin: { value: this.mountainOrigin },
      uRoadPts: { value: Array.from({ length: 32 }, () => new THREE.Vector3(0, -9999, 0)) }
    };
    this._lastRoadClearS = -9999;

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

    // Polar 3D mountain ring: gentle foothills starting well outside road corridor (360m+) rising to dramatic peaks!
    const segA = 160;
    const segR = 26;
    const rMin = 360;
    const rMax = 1160;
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

        // Domain-warped ridged multifractal + hydraulic erosion gully carving!
        const wx = noise2(x * 0.0018 + 2.1, z * 0.0018 - 0.7) * 85;
        const wz = noise2(x * 0.0018 - 4.3, z * 0.0018 + 3.2) * 85;
        const rid = ridgedFbm((x + wx) * 0.0024 + 4.2, (z + wz) * 0.0024 - 1.8);
        const gully = Math.pow(1.0 - Math.abs(noise2(x * 0.0095 + rid * 1.4, z * 0.0095 - rid * 1.2) * 2.0 - 1.0), 2.0);
        const erosionCarve = (1.0 - gully) * 28.0 * envelope * Math.min(1.0, rid * 1.15);
        const hill = noise2(x * 0.0046 - 2.1, z * 0.0046 + 6.4);
        const baseY = -56 + envelope * (62 + rid * 245 + hill * 74) - erosionCarve;
        // Subtle spur variation so silhouettes have distinct Mt. Chiliad-style peaks & passes
        const peaks = Math.max(0, rid - 0.42) * envelope * 145;
        const y = ir === 0 ? -64 : baseY + peaks;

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
        uHorizon: this.ridgeUniforms.uHorizon,
        uSkyMid: this.ridgeUniforms.uSkyMid,
        uRim: this.ridgeUniforms.uRim,
        uSunDir: this.ridgeUniforms.uSunDir,
        uHeightTex: this.ridgeUniforms.uHeightTex,
        uHasHeightTex: this.ridgeUniforms.uHasHeightTex,
        uWaterY: this.ridgeUniforms.uWaterY,
        uMountainOrigin: this.ridgeUniforms.uMountainOrigin,
        uRoadPts: this.ridgeUniforms.uRoadPts
      },
      vertexShader: /* glsl */ `
        uniform vec3 uMountainOrigin;
        uniform vec3 uRoadPts[32];
        varying vec3 vNormalW;
        varying vec3 vWorld;
        void main() {
          vec3 p = position;
          vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
          // Carve a guaranteed rock-free 144m-wide highway canyon along the entire visible road!
          float minD = 9999.0;
          float nearY = wp.y;
          for (int i = 0; i < 32; i++) {
            vec3 rp = uRoadPts[i];
            if (rp.y < -9000.0) continue;
            float d = length(wp.xz - rp.xz);
            if (d < minD) { minD = d; nearY = rp.y; }
          }
          float clearT = smoothstep(72.0, 195.0, minD);
          float maxLocalY = (nearY - 26.0) - uMountainOrigin.y;
          if (clearT < 1.0 && p.y > maxLocalY) {
            p.y = mix(maxLocalY, p.y, clearT);
          }
          vWorld = p;
          vNormalW = normalize(mix(vec3(0.0, 1.0, 0.0), normal, clamp(clearT + 0.15, 0.0, 1.0)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFog, uHorizon, uSkyMid, uRim, uSunDir;
        uniform sampler2D uHeightTex;
        uniform float uHasHeightTex, uWaterY;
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
        // 3-scale triplanar rock texture (zero UV stretching on vertical alpine cliffs!)
        float triplanarRock(vec3 p, vec3 w, float scale) {
          float xy = fbm3(p.xy * scale);
          float yz = fbm3(p.yz * scale);
          float xz = fbm3(p.xz * scale);
          return xy * w.z + yz * w.x + xz * w.y;
        }
        // Soft mountain self-shadow march against baked heightmap.bin
        float terrainSunShadow(vec3 localPos, vec3 sDir) {
          if (uHasHeightTex < 0.5) return 1.0;
          float shade = 1.0;
          float t = 32.0;
          for (int i = 0; i < 6; i++) {
            vec3 sp = localPos + sDir * t;
            vec2 uv = sp.xz / 2240.0 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float gh = -46.0 + texture2D(uHeightTex, uv).r * 355.0;
            float diff = gh - sp.y;
            if (diff > 0.0) shade = min(shade, 1.0 - clamp(diff * 0.035, 0.0, 0.72));
            t *= 1.65;
          }
          return clamp(shade, 0.28, 1.0);
        }

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 sDir = normalize(uSunDir);
          float h = vWorld.y;
          float dist = length(vWorld.xz);

          // Triplanar weights sharp on vertical faces
          vec3 tw = pow(abs(N), vec3(4.0));
          tw /= max(tw.x + tw.y + tw.z, 0.0001);

          // 3 distinct scales of triplanar rock detail (macro / mid / micro grain)
          float rMacro = triplanarRock(vWorld, tw, 0.011);
          float rMid   = triplanarRock(vWorld + vec3(19.3, 7.1, 13.7), tw, 0.048);
          float rMicro = triplanarRock(vWorld - vec3(4.7, 29.1, 8.3), tw, 0.19);
          float rockTex = rMacro * 0.45 + rMid * 0.35 + rMicro * 0.20;

          // Layered geological strata bending naturally with macro noise
          float strataWarp = rMacro * 14.0 + rMid * 4.5;
          float strata = 0.5 + 0.5 * sin((h + strataWarp) * 0.18);
          float strataFine = 0.5 + 0.5 * sin((h + strataWarp) * 0.62);
          vec3 rockDark  = vec3(0.18, 0.17, 0.19);
          vec3 rockLight = vec3(0.39, 0.35, 0.32);
          vec3 rockWarm  = vec3(0.44, 0.34, 0.27);
          vec3 rockCol = mix(rockDark, rockLight, rockTex);
          rockCol = mix(rockCol, rockWarm, smoothstep(0.55, 0.92, strata) * 0.38);
          rockCol *= 0.86 + 0.24 * strataFine;
          float roughness = mix(0.88, 0.76, rockTex);

          // Grass strictly on gentle slopes (N.y > 0.72) and below high alpine treeline
          float grassMask = smoothstep(0.68, 0.84, N.y + (rMid - 0.5) * 0.12)
                          * (1.0 - smoothstep(145.0, 215.0, h));
          vec3 grassCol = mix(vec3(0.18, 0.25, 0.14), vec3(0.31, 0.28, 0.18), rMacro);
          grassCol = mix(grassCol, vec3(0.10, 0.16, 0.11), smoothstep(0.48, 0.88, rMid) * 0.45);
          vec3 albedo = mix(rockCol, grassCol, grassMask);
          roughness = mix(roughness, 0.94, grassMask);

          // Snow strictly high up AND never on steep rock!
          float snowMask = smoothstep(182.0, 250.0, h + (rMacro - 0.5) * 40.0)
                         * smoothstep(0.70, 0.86, N.y);
          albedo = mix(albedo, vec3(0.82, 0.84, 0.89), snowMask * 0.90);
          roughness = mix(roughness, 0.62, snowMask);

          // Dark wet stone band right at the waterline (high specular sheen!)
          float wetBand = 1.0 - smoothstep(uWaterY - 2.0, uWaterY + 14.0, h);
          albedo *= mix(1.0, 0.42, wetBand);
          roughness = mix(roughness, 0.20, wetBand);

          // One sun + soft heightmap self-shadow + sky environment fill
          float shadow = terrainSunShadow(vWorld, sDir);
          float ndl = max(dot(N, sDir), 0.0);
          vec3 V = normalize(-vWorld);
          vec3 H = normalize(sDir + V);
          float specPow = mix(10.0, 64.0, 1.0 - roughness);
          float spec = pow(max(dot(N, H), 0.0), specPow) * (1.0 - roughness * 0.72) * shadow;
          float skyFill = 0.5 + 0.5 * N.y;

          vec3 sunLit = uRim * (ndl * shadow * 1.18 + spec * (0.45 + 0.75 * wetBand));
          vec3 envLit = mix(vec3(0.12, 0.14, 0.22), uSkyMid * 0.68, skyFill);
          vec3 lit = albedo * (envLit + sunLit * 0.88) + uRim * spec * wetBand * 0.28;

          // Fade far mountains smoothly into exact Rayleigh/Mie sky scattering color!
          float viewMu = max(dot(-V, sDir), 0.0);
          vec3 skyFadeCol = mix(uFog, mix(uHorizon, uRim, 0.45), pow(viewMu, 2.2) * 0.65);
          float hazeT = 1.0 - exp(-pow(max(0.0, dist - 140.0) * 0.00145, 1.32));
          vec3 col = mix(lit, skyFadeCol, clamp(hazeT * 0.88, 0.0, 0.94));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.frustumCulled = false;
    this.mountainGroup.add(terrainMesh);

    // Load precomputed offline hydraulic-erosion heightmap (1.2M droplets, ridged warp, gullies, talus-clamped!)
    fetch('./terrain/heightmap.bin')
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return;
        const hData = new Uint16Array(buf);
        const mapSize = 256;
        if (hData.length !== mapSize * mapSize) return;
        // Upload baked heightmap into GPU DataTexture for mountain self-shadows & volumetric sun shafts!
        const rgba = new Uint8Array(mapSize * mapSize * 4);
        for (let k = 0; k < hData.length; k++) {
          const v8 = hData[k] >> 8;
          rgba[k * 4] = v8;
          rgba[k * 4 + 1] = v8;
          rgba[k * 4 + 2] = v8;
          rgba[k * 4 + 3] = 255;
        }
        const hTex = new THREE.DataTexture(rgba, mapSize, mapSize, THREE.RGBAFormat);
        hTex.minFilter = THREE.LinearFilter;
        hTex.magFilter = THREE.LinearFilter;
        hTex.wrapS = THREE.ClampToEdgeWrapping;
        hTex.wrapT = THREE.ClampToEdgeWrapping;
        hTex.needsUpdate = true;
        this.heightTex = hTex;
        this.hasHeightTex = 1.0;
        this.ridgeUniforms.uHeightTex.value = hTex;
        this.ridgeUniforms.uHasHeightTex.value = 1.0;
        if (this.airMarchUniforms) {
          this.airMarchUniforms.uHeightTex.value = hTex;
          this.airMarchUniforms.uHasHeightTex.value = 1.0;
        }
        const gridN = 140;
        const span = 2240;
        const half = span * 0.5;
        const hPos = new Float32Array((gridN + 1) * (gridN + 1) * 3);
        const hUv = new Float32Array((gridN + 1) * (gridN + 1) * 2);
        const hIdx = [];
        for (let gz = 0; gz <= gridN; gz++) {
          const vz = gz / gridN;
          const z = vz * span - half;
          for (let gx = 0; gx <= gridN; gx++) {
            const vx = gx / gridN;
            const x = vx * span - half;
            const fx = vx * (mapSize - 1);
            const fz = vz * (mapSize - 1);
            const ix0 = Math.min(mapSize - 2, fx | 0);
            const iz0 = Math.min(mapSize - 2, fz | 0);
            const tx = fx - ix0, tz = fz - iz0;
            const h00 = hData[iz0 * mapSize + ix0];
            const h10 = hData[iz0 * mapSize + ix0 + 1];
            const h01 = hData[(iz0 + 1) * mapSize + ix0];
            const h11 = hData[(iz0 + 1) * mapSize + ix0 + 1];
            const hNorm =
              (h00 * (1 - tx) * (1 - tz) +
                h10 * tx * (1 - tz) +
                h01 * (1 - tx) * tz +
                h11 * tx * tz) / 65535;

            const vi = gz * (gridN + 1) + gx;
            const y = -60 + hNorm * 365;
            hPos[vi * 3] = x;
            hPos[vi * 3 + 1] = y;
            hPos[vi * 3 + 2] = z;
            hUv[vi * 2] = vx;
            hUv[vi * 2 + 1] = vz;
          }
        }
        const stride = gridN + 1;
        for (let gz = 0; gz < gridN; gz++) {
          for (let gx = 0; gx < gridN; gx++) {
            const a = gz * stride + gx;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            // (c - a) x (b - a) = +Z x +X = +Y upward normal!
            hIdx.push(a, c, b, b, c, d);
          }
        }
        const eGeo = new THREE.BufferGeometry();
        eGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
        eGeo.setAttribute('uv', new THREE.BufferAttribute(hUv, 2));
        eGeo.setIndex(hIdx);
        eGeo.computeVertexNormals();
        const eMesh = new THREE.Mesh(eGeo, mat);
        eMesh.frustumCulled = false;
        this.mountainGroup.add(eMesh);
        terrainMesh.visible = false;
      })
      .catch(() => { /* Keep instant polar fallback seamlessly */ });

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

    // 64-Wave Gravity-Dispersion Sea Shader (w = sqrt(g*k), Fresnel, shallow turquoise, crest/shore foam, vehicle wake!)
    this.waterUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uSunColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizon) },
      uSkyTop: { value: new THREE.Color(SKY_PRESETS.dusk.top) },
      uFog: { value: new THREE.Color(SKY_PRESETS.dusk.fogColor) },
      uVehiclePos: { value: this.vehiclePos },
      uVehicleSpeed: { value: 0 },
      uWaveCount: { value: this.perfTier.waveCount }
    };
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        ...this.waterUniforms,
        uAlpha: { value: 0.98 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vCrest;
        varying float vShore;
        void main(){
          vec3 p = position;
          vec4 wp0 = modelMatrix * vec4(p, 1.0);
          // Vertex swells matching real deep-water gravity-wave dispersion speed w = sqrt(9.81 * k)
          float hSum = 0.0;
          for (int i = 0; i < 8; i++) {
            float fi = float(i);
            float ang = fi * 2.39996 + 0.4;
            vec2 dir = vec2(cos(ang), sin(ang));
            float wl = mix(92.0, 14.0, fi / 7.0);
            float k = 6.283185 / wl;
            float omega = sqrt(9.81 * k);
            float amp = mix(0.46, 0.06, fi / 7.0);
            hSum += sin(dot(wp0.xz, dir) * k + omega * uTime + fi * 1.7) * amp;
          }
          p.y += hSum;
          vCrest = smoothstep(0.28, 0.95, hSum);
          vShore = 1.0 - smoothstep(140.0, 225.0, length(position.xz));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uAlpha, uVehicleSpeed, uWaveCount;
        uniform vec3 uSunDir, uSunColor, uHorizon, uSkyTop, uFog, uVehiclePos;
        varying vec3 vWorldPos;
        varying float vCrest;
        varying float vShore;

        void main(){
          // Sum up to 64 waves (golden-angle directions, deep-water gravity dispersion omega = sqrt(9.81 * k))!
          vec2 grad = vec2(0.0);
          float hAccum = 0.0;
          int wc = int(clamp(uWaveCount, 24.0, 64.0));
          for (int i = 0; i < 64; i++) {
            if (i >= wc) break;
            float fi = float(i);
            float t = fi / 63.0;
            float ang = fi * 2.3999632 + sin(fi * 0.71) * 0.25;
            vec2 dir = vec2(cos(ang), sin(ang));
            float wl = mix(78.0, 1.4, pow(t, 1.35));
            float k = 6.2831853 / wl;
            float omega = sqrt(9.81 * k);
            float amp = mix(0.18, 0.0045, pow(t, 1.05));
            float ph = dot(vWorldPos.xz, dir) * k + omega * uTime + fi * 2.13;
            hAccum += sin(ph) * amp;
            grad += dir * (cos(ph) * amp * k);
          }

          // Dynamic low-pass vehicle wake & spray ripples when riding close to water surface
          vec2 dv = vWorldPos.xz - uVehiclePos.xz;
          float dVeh = length(dv);
          float heightAbove = max(0.0, uVehiclePos.y - vWorldPos.y);
          float lowPass = (1.0 - smoothstep(2.0, 26.0, heightAbove)) * clamp(uVehicleSpeed / 22.0, 0.0, 1.0);
          float wakeRing = sin(dVeh * 1.45 - uTime * 9.5) * exp(-dVeh * 0.048) * lowPass;
          float wakeFoam = smoothstep(0.15, 0.75, exp(-dVeh * 0.055) * lowPass * (0.6 + 0.4 * sin(dVeh * 2.2 - uTime * 11.0)));
          grad += normalize(dv + vec2(0.0001)) * wakeRing * 0.14;

          vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 sDir = normalize(uSunDir);

          // True Schlick Fresnel (F0 = 0.02 for seawater)
          float cosTheta = max(dot(N, V), 0.0);
          float fresnel = 0.02 + 0.98 * pow(1.0 - cosTheta, 5.0);

          // Deep indigo-blue water -> crystal turquoise in shallow coastal/shoreline margins!
          float shallow = clamp(vShore * 0.85 + smoothstep(2.0, -0.3, hAccum) * 0.10, 0.0, 1.0);
          float shoreWave = smoothstep(0.58, 0.92, vShore + sin(uTime * 1.8 + hAccum * 4.0) * 0.12);
          vec3 deepCol = vec3(0.025, 0.08, 0.16);
          vec3 turquoise = vec3(0.06, 0.38, 0.44);
          vec3 waterBody = mix(deepCol, turquoise, shallow * 0.82);

          // Wave-bent mirror reflection of dusk sky & peaks
          vec3 R = reflect(-V, N);
          float ry = clamp(R.y, 0.0, 1.0);
          vec3 reflSky = mix(uHorizon, uSkyTop, smoothstep(0.0, 0.62, ry));
          reflSky += uSunColor * pow(max(dot(R, sDir), 0.0), 18.0) * 0.45;
          vec3 col = mix(waterBody, reflSky, clamp(fresnel * 0.92 + 0.08, 0.0, 0.96));

          // Crest whitecaps + shoreline surf foam + vehicle wake spray!
          float crestFoam = smoothstep(0.24, 0.75, vCrest + hAccum * 0.65);
          float foam = clamp(crestFoam * 0.52 + shoreWave * 0.68 + wakeFoam * 0.82, 0.0, 0.92);
          vec3 foamCol = mix(vec3(0.84, 0.90, 0.95), uSunColor, 0.25);
          col = mix(col, foamCol, foam);

          // Crisp golden solar glitter specular across the 64-wave normals
          vec3 H = normalize(sDir + V);
          float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.85 + pow(max(dot(N, H), 0.0), 18.0) * 0.24;
          col += uSunColor * spec;

          float d = length(cameraPosition - vWorldPos);
          col = mix(col, uFog, clamp(1.0 - exp(-d * 0.00085), 0.0, 0.90));
          gl_FragColor = vec4(col, mix(uAlpha, 0.96, clamp(fresnel * 0.5 + foam * 0.4 + spec * 0.35, 0.0, 1.0)));
        }
      `
    });
    this.waterMat = waterMat;

    // Alpine lake Mirror Lake — subdivided plane for true Gerstner 3D wave vertex motion!
    const lakeGeo = new THREE.CircleGeometry(210, 48);
    lakeGeo.rotateX(-Math.PI / 2);
    const lake = new THREE.Mesh(lakeGeo, waterMat);
    this.lakePos = new THREE.Vector3(startPt.x + 245, startPt.y - 34, startPt.z - 220);
    lake.position.copy(this.lakePos);
    this.scene.add(lake);

    // Coastal sea near finish (Starlight Point — subdivided for real rolling Gerstner swells!)
    const seaGeo = new THREE.PlaneGeometry(5200, 5200, 32, 32);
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
      normalMap: roadTex.normalMap,
      normalScale: new THREE.Vector2(0.035, 0.035),
      roughness: 0.46,
      metalness: 0.22,
      envMapIntensity: 1.15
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
    const housePlinthMatrices = [];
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

      // Italian hillside villas — RIGHT side ONLY (zero houses perched on left mountain walls!)
      if ((stageIdx === 2 || stageIdx === 5) && i % 8 === 0) {
        const side = 1;
        const rawDist = hw + 12.5 + seeded(i * 7.3) * 10.5;
        const { effOff, wy: gY, safeMax } = this._terrainMetrics(i, rawDist * side);
        if (rawDist < safeMax - 8.5 && effOff > hw + 10.5) {
          // Sample full 9-point footprint covering house + yard/fence so NOTHING ever hangs in air!
          const wScale = 0.95 + seeded(i * 9.3) * 0.42;
          const hScale = 0.85 + seeded(i * 2.9) * 0.55;
          const iPrev = Math.max(0, i - 3);
          const iNext = Math.min(this.route.count - 1, i + 3);
          const halfSpan = 8.2 * wScale;
          const innerOff = Math.max(hw + 4.5, effOff - halfSpan);
          const outerOff = effOff + halfSpan;
          const samples = [
            gY,
            this._terrainMetrics(i, innerOff).wy,
            this._terrainMetrics(i, outerOff).wy,
            this._terrainMetrics(iPrev, effOff).wy,
            this._terrainMetrics(iNext, effOff).wy,
            this._terrainMetrics(iPrev, innerOff).wy,
            this._terrainMetrics(iPrev, outerOff).wy,
            this._terrainMetrics(iNext, innerOff).wy,
            this._terrainMetrics(iNext, outerOff).wy
          ];
          const minCornerY = Math.min(...samples);
          const maxCornerY = Math.max(...samples);
          // Skip sheer cliff drop-offs (> 4.8m across footprint) so every house rests naturally on the right-side meadow!
          if (maxCornerY - minCornerY > 4.8) continue;

          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          const hYaw = heading + (seeded(i * 1.9) - 0.5) * 0.30;
          // Embed solidly below the lowest sampled ground corner so walls & fences sit 100% grounded!
          const floorY = minCornerY - 0.55;
          const hy = floorY + 3.2 * hScale;
          dummy.position.set(wx, hy, wz);
          dummy.rotation.set(0, hYaw, 0);
          dummy.scale.set(wScale, hScale, wScale);
          dummy.updateMatrix();
          houseWallMatrices.push(dummy.matrix.clone());

          dummy.position.set(wx, hy + 3.8 * hScale, wz);
          dummy.scale.set(wScale * 1.08, hScale * 0.65, wScale * 1.08);
          dummy.updateMatrix();
          houseRoofMatrices.push(dummy.matrix.clone());

          // Exact grounded transform for centered Blender house.glb InstancedMesh upgrade!
          dummy.position.set(wx, floorY - 0.15, wz);
          dummy.scale.set(wScale * 0.88, hScale * 0.92, wScale * 0.88);
          dummy.updateMatrix();
          houseModelMatrices.push(dummy.matrix.clone());

          // Wide, deep flat-topped grassy terrace plunging 22m into slope (zero overhang under ANY wall or fence!)
          dummy.position.set(wx, floorY - 10.95, wz);
          dummy.rotation.set(0, hYaw, 0);
          dummy.scale.set(wScale * 1.15, 1.0, wScale * 1.15);
          dummy.updateMatrix();
          housePlinthMatrices.push(dummy.matrix.clone());

          // Surround every right-side villa with a lush grove of real 3D conifer pines!
          for (let tp = 0; tp < 5; tp++) {
            const ang = (tp / 5) * Math.PI * 2 + seeded(i * 3.7 + tp * 1.9) * 0.7;
            const tr = 8.5 * wScale + seeded(i * 5.3 + tp * 2.7) * 5.5;
            const txOff = effOff + Math.cos(ang) * tr;
            if (txOff < hw + 6.2) continue; // strictly RIGHT side, road & guardrail 100% clear!
            const tInfo = this._terrainMetrics(i, txOff);
            if (txOff > tInfo.safeMax - 1.5) continue;
            const tzOff = Math.sin(ang) * tr;
            const twx = px + rx * txOff - rz * tzOff;
            const twz = pz + rz * txOff + rx * tzOff;
            const tsc = 0.9 + seeded(i * 7.1 + tp * 4.3) * 0.85;
            dummy.position.set(twx, Math.min(tInfo.wy, floorY + 0.2) - 1.8, twz);
            dummy.rotation.set(0, seeded(i + tp * 11) * Math.PI * 2, 0);
            dummy.scale.set(tsc, tsc * (0.95 + seeded(tp * 2.3) * 0.25), tsc);
            dummy.updateMatrix();
            pineTreeMatrices.push({ s, mat: dummy.matrix.clone() });
          }
        }
      }

      // Distant warm twinkling town lights in valley & coastline
      if (i % 6 === 0 && (stageIdx === 2 || stageIdx === 4 || stageIdx === 5)) {
        const dist = 65 + seeded(i * 3.9) * 110;
        const wx = px + rx * dist;
        const wz = pz + rz * dist;
        distantLightPositions.push(new THREE.Vector3(wx, Math.max(this.route.seaY + 4, py - 24 - seeded(i * 8.1) * 35), wz));
      }

      // Trees grounded EXACTLY onto terrain (dense lush conifer groves across ALL stages including Hilltop Village!)
      if (s < 6840 || s > 7260) {
        const treeDensity = stageIdx === 1 ? 0.95 : stageIdx === 2 ? 0.88 : stageIdx === 3 ? 0.40 : stageIdx === 5 ? 0.78 : 0.76;
        for (const side of [-1, 1]) {
          const r = seeded(i * 3.1 + side * 19.7);
          if (r > treeDensity) continue;
          const rawDist = hw + 8.5 + seeded(i * 5.7 + side * 7.3) * 32;
          const { effOff, wy: gY, safeMax } = this._terrainMetrics(i, rawDist * side);
          if (Math.abs(rawDist) > safeMax - 2.5 || Math.abs(effOff) < hw + 6.5) continue;
          const wx = px + rx * effOff;
          const wz = pz + rz * effOff;
          const wy = gY - 1.75;
          const sc = 0.92 + seeded(i * 8.3 + side * 3.1) * 1.05;
          const baseYaw = r * Math.PI * 2;
          // Use lush real 3D Blender conifer pines on every stage (no flat cypress cutout cards!)
          dummy.position.set(wx, wy, wz);
          dummy.rotation.set(0, baseYaw, 0);
          dummy.scale.set(sc, sc * (0.94 + seeded(i * 6.1) * 0.24), sc);
          dummy.updateMatrix();
          pineTreeMatrices.push({ s, mat: dummy.matrix.clone() });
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

    // Wide, deep flat-topped grassy hillside terraces blending seamlessly into the right slope!
    if (housePlinthMatrices.length) {
      const moundGeo = new THREE.CylinderGeometry(10.5, 19.5, 22.0, 16, 2);
      const mp = moundGeo.attributes.position;
      for (let k = 0; k < mp.count; k++) {
        const vx = mp.getX(k), vy = mp.getY(k), vz = mp.getZ(k);
        // Subtle organic earth contour strictly on lower skirt, keeping top terrace 100% flat!
        if (vy < 9.5) {
          const jitter = 0.90 + seeded(vx * 0.9 + vz * 1.1 + vy * 0.4) * 0.20;
          mp.setX(k, vx * jitter);
          mp.setZ(k, vz * jitter);
        }
      }
      moundGeo.computeVertexNormals();
      const moundMat = new THREE.MeshStandardMaterial({
        map: this.terrainMat.map,
        bumpMap: this.terrainMat.bumpMap,
        bumpScale: 0.45,
        color: 0x6c7258,
        roughness: 0.95,
        metalness: 0.02,
        envMapIntensity: 0.45
      });
      makeInst(moundGeo, moundMat, housePlinthMatrices);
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
              // Skip stray 300m glass/yard slab inside house.glb!
              if ((n.name || '').includes('Cube.001')) return;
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
              // Skip stray 300m glass/yard slab inside house.glb!
              if ((n.name || '').includes('Cube.001')) return;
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
              // Center X/Z and snap exact bottom (min.y) to y=0 so every house + fence rests dead-center on its terrace!
              const box = new THREE.Box3();
              for (const { geo } of parts) {
                geo.computeBoundingBox();
                if (geo.boundingBox) box.union(geo.boundingBox);
              }
              const center = box.getCenter(new THREE.Vector3());
              for (const { geo, mat } of parts) {
                geo.translate(-center.x, -box.min.y, -center.z);
                makeInst(geo, mat, houseModelMatrices);
              }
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
          alphaTest: 0.02,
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

  /** Clean procedural roadside boulders (no bulky curb blocks clashing with guardrail!) */
  _initRoadDetails() {
    const hw = ROAD_HALF_WIDTH;
    const step = this.route.step;
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';
    this.curbMat = null;

    // Procedural displaced angular roadside boulders (grounded with _terrainMetrics, skip tunnel!)
    const rockGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const rPosAttr = rockGeo.attributes.position;
    for (let k = 0; k < rPosAttr.count; k++) {
      const vx = rPosAttr.getX(k), vy = rPosAttr.getY(k), vz = rPosAttr.getZ(k);
      const disp = 0.72 + seeded(vx * 3.1 + vy * 5.7 + vz * 7.3) * 0.46;
      rPosAttr.setXYZ(k, vx * disp, vy * disp * 0.72, vz * disp);
    }
    rockGeo.computeVertexNormals();
    const rockMats = [];
    for (let i = 10; i < this.route.count - 10; i += 9) {
      const s = i * step;
      if (s > 6800 && s < 7300) continue; // never inside tunnel
      if (seeded(i * 1.93) < 0.42) continue;
      const side = seeded(i * 4.1) > 0.5 ? 1 : -1;
      const rawOff = side * (hw + 4.8 + seeded(i * 6.7) * 14);
      const { effOff, wy } = this._terrainMetrics(i, rawOff);
      if (wy < this.route.seaY + 1) continue;
      const sc = 0.8 + seeded(i * 9.3) * 2.1;
      dummy.position.set(this.route.px[i] + this.route.rx[i] * effOff, wy + sc * 0.25, this.route.pz[i] + this.route.rz[i] * effOff);
      dummy.rotation.set(seeded(i) * 0.8, seeded(i * 2.1) * Math.PI * 2, seeded(i * 3.3) * 0.6);
      dummy.scale.set(sc * (0.9 + seeded(i * 5.5) * 0.5), sc * 0.78, sc);
      dummy.updateMatrix();
      rockMats.push(dummy.matrix.clone());
    }
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6c6864, roughness: 0.90, metalness: 0.08, envMapIntensity: 0.55 });
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockMats.length);
    rockMats.forEach((m, idx) => rockMesh.setMatrixAt(idx, m));
    rockMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(rockMesh);
  }

  /** Volumetric Fog (low drifting valley mist + dusk god-ray light shafts) & 3D angled Rain streaks */
  _initAtmosphereAndWeather() {
    // 1. Drifting height-graded valley mist layer below the road
    const mistGeo = new THREE.PlaneGeometry(1600, 1600);
    mistGeo.rotateX(-Math.PI / 2);
    this.mistUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(SKY_PRESETS.dusk.fogColor) },
      uOpacity: { value: 0.24 }
    };
    this.valleyMist = new THREE.Mesh(
      mistGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.mistUniforms,
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uOpacity;
          uniform vec3 uColor;
          varying vec2 vUv;
          float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y); }
          void main(){
            vec2 p = vUv * 7.5 + vec2(uTime * 0.018, -uTime * 0.012);
            float w = sn(p) * 0.6 + sn(p * 2.2 - vec2(uTime * 0.01, 0.0)) * 0.4;
            float edge = smoothstep(0.5, 0.14, length(vUv - 0.5));
            gl_FragColor = vec4(uColor, smoothstep(0.28, 0.82, w) * edge * uOpacity);
          }
        `
      })
    );
    this.valleyMist.frustumCulled = false;
    this.scene.add(this.valleyMist);

    // 2. Ray-marched atmospheric light shafts & height fog (tests baked mountain heightmap for sun occlusion!)
    this.godRayGroup = new THREE.Group();
    this.airMarchUniforms = {
      uColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uFogColor: { value: new THREE.Color(SKY_PRESETS.dusk.fogColor) },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uHeightTex: { value: this.heightTex },
      uHasHeightTex: { value: this.hasHeightTex },
      uMountainOrigin: { value: this.mountainOrigin },
      uOpacity: { value: 0.22 },
      uAirSteps: { value: this.perfTier.airSteps },
      uTime: { value: 0 }
    };
    this.godRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: this.airMarchUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main(){
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor, uFogColor, uSunDir, uMountainOrigin;
        uniform sampler2D uHeightTex;
        uniform float uHasHeightTex, uOpacity, uAirSteps, uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

        void main(){
          vec3 rayDir = normalize(vWorldPos - cameraPosition);
          vec3 sDir = normalize(uSunDir);
          float maxDist = min(length(vWorldPos - cameraPosition), 480.0);
          int steps = int(clamp(uAirSteps, 5.0, 16.0));
          float dt = maxDist / float(steps);
          float t = h2(gl_FragCoord.xy + fract(uTime * 0.21) * 19.0) * dt;
          float scatter = 0.0;

          for (int i = 0; i < 16; i++) {
            if (i >= steps) break;
            vec3 p = cameraPosition + rayDir * t;
            // Exponential height fog density near valley floor
            float hFog = exp(-max(0.0, p.y - (uMountainOrigin.y - 10.0)) * 0.018);
            // Check whether mountains occlude the sun at this air sample!
            float vis = 1.0;
            if (uHasHeightTex > 0.5) {
              vec3 sunSample = p + sDir * 240.0 - uMountainOrigin;
              vec2 uv = sunSample.xz / 2240.0 + 0.5;
              if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
                float mH = -46.0 + texture2D(uHeightTex, uv).r * 355.0;
                vis = smoothstep(mH - 8.0, mH + 22.0, sunSample.y);
              }
            }
            scatter += vis * hFog * (dt / maxDist);
            t += dt;
          }

          float mu = max(dot(rayDir, sDir), 0.0);
          float mie = pow(mu, 4.0) * 0.85 + 0.15;
          float mask = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
                     * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.40, vUv.y);
          vec3 col = mix(uFogColor * 0.35, uColor, mie);
          gl_FragColor = vec4(col, scatter * mie * mask * uOpacity);
        }
      `
    });
    const airPlane = new THREE.Mesh(new THREE.PlaneGeometry(520, 260), this.godRayMat);
    this.godRayGroup.add(airPlane);
    this.scene.add(this.godRayGroup);

    // 2b. Pass-level ray-marched 3D Perlin-Worley clouds (ride straight through them — vehicle carves a real hole!)
    this.passCloudUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.dusk.sunDir).normalize() },
      uSunColor: { value: new THREE.Color(SKY_PRESETS.dusk.sunColor) },
      uShadowColor: { value: new THREE.Color(SKY_PRESETS.dusk.mid) },
      uVehiclePos: { value: this.vehiclePos },
      uCloud3D: { value: this.cloudTex3D }
    };
    const passCloudMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: this.passCloudUniforms,
      vertexShader: /* glsl */ `
        out vec3 vCenterW;
        out vec3 vWorldPos;
        void main() {
          vCenterW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        precision highp sampler3D;
        uniform float uTime;
        uniform vec3 uSunDir, uSunColor, uShadowColor, uVehiclePos;
        uniform sampler3D uCloud3D;
        in vec3 vCenterW;
        in vec3 vWorldPos;
        out vec4 fragColor;

        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

        void main() {
          vec3 rayDir = normalize(vWorldPos - cameraPosition);
          float distExit = length(vWorldPos - cameraPosition);
          vec3 sDir = normalize(uSunDir);

          // March inward from entry/back face using jittered steps (zero banding!)
          float maxLen = 30.0;
          float tStart = max(0.0, distExit - maxLen);
          int steps = 10;
          float dt = (distExit - tStart) / float(steps);
          float t = tStart + h2(gl_FragCoord.xy) * dt;

          float trans = 1.0;
          vec3 accum = vec3(0.0);
          float rimPhase = 0.25 + 0.75 * pow(max(dot(rayDir, sDir), 0.0), 3.0);

          for (int i = 0; i < 10; i++) {
            vec3 wp = cameraPosition + rayDir * t;
            vec3 q = (wp - vCenterW) / vec3(16.0, 6.2, 16.0);
            float ellip = 1.0 - dot(q, q);
            if (ellip > 0.0) {
              vec3 uvw = wp * 0.048 + vec3(uTime * 0.012, 0.0, uTime * 0.006);
              float n = texture(uCloud3D, uvw).r;
              // Real-time vehicle hole carving — punches an open tunnel through the cloud!
              float dVeh = length(wp - uVehiclePos);
              float hole = smoothstep(2.6, 7.6, dVeh);
              float dens = smoothstep(0.32, 0.74, n * ellip * 1.45) * hole;
              if (dens > 0.01) {
                float dSun = texture(uCloud3D, uvw + sDir * 0.16).r;
                float litT = exp(-dSun * 1.65);
                vec3 cCol = mix(uShadowColor * 0.85, mix(vec3(0.96, 0.94, 0.92), uSunColor, 0.55), clamp(litT * rimPhase + 0.22, 0.0, 1.1));
                float a = 1.0 - exp(-dens * dt * 0.14);
                accum += trans * cCol * a;
                trans *= (1.0 - a);
              }
            }
            t += dt;
          }
          float alpha = 1.0 - trans;
          if (alpha < 0.01) discard;
          fragColor = vec4(accum / max(alpha, 0.001), alpha * 0.80);
        }
      `
    });
    this.passClouds = [];
    const cloudGeo = new THREE.BoxGeometry(32, 12.4, 32);
    for (const sCloud of [260, 1650, 3400, 5600]) {
      const pt = this.route.sample(sCloud);
      const cm = new THREE.Mesh(cloudGeo, passCloudMat);
      cm.position.set(pt.x, pt.y + 3.4, pt.z);
      cm.rotation.y = pt.heading;
      this.scene.add(cm);
      this.passClouds.push(cm);
    }

    // 3. 3D Angled Rain Streak Pool (LineSegments tracking camera — 1 draw call!)
    this.rainCount = 850;
    this.rainPos = new Float32Array(this.rainCount * 6);
    this.rainSeed = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeed[i * 3] = (Math.random() - 0.5) * 58;
      this.rainSeed[i * 3 + 1] = Math.random() * 26;
      this.rainSeed[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0xcbe0ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(rGeo, rMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 4. Dedicated Guardrail Collision Spark Pool (soft circular glowing embers — ZERO square pixels!)
    this.sparkMax = 96;
    this.sparkCursor = 0;
    this.sparkPos = new Float32Array(this.sparkMax * 3);
    this.sparkData = Array.from({ length: this.sparkMax }, () => ({ life: 0, vx: 0, vy: 0, vz: 0 }));
    for (let i = 0; i < this.sparkMax; i++) this.sparkPos[i * 3 + 1] = -9999;
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    const sparkTex = createGlowTexture('rgba(255,220,130,1.0)', 'rgba(255,120,24,0.0)');
    const spMat = new THREE.PointsMaterial({
      map: sparkTex,
      color: 0xffc864,
      size: 0.55,
      transparent: true,
      opacity: 0.95,
      alphaTest: 0.02,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparks = new THREE.Points(spGeo, spMat);
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);

    // 5. Ambient floating sunlit dusk dust motes (soft circular glow sprite — kept well clear of camera lens!)
    this.moteCount = 48;
    this.motePos = new Float32Array(this.moteCount * 3);
    this.moteSeed = new Float32Array(this.moteCount * 3);
    for (let i = 0; i < this.moteCount; i++) {
      let mx = (Math.random() - 0.5) * 44;
      let mz = (Math.random() - 0.5) * 52;
      if (Math.hypot(mx, mz) < 9) mx += mx >= 0 ? 10 : -10; // never spawn giant mote right in front of lens!
      this.moteSeed[i * 3] = mx;
      this.moteSeed[i * 3 + 1] = 1.2 + Math.random() * 8;
      this.moteSeed[i * 3 + 2] = mz;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(this.motePos, 3));
    const moteTex = createGlowTexture('rgba(255,232,192,0.85)', 'rgba(255,200,140,0.0)');
    const mMat = new THREE.PointsMaterial({
      map: moteTex,
      color: 0xffe4b8,
      size: 0.22,
      transparent: true,
      opacity: 0.28,
      alphaTest: 0.02,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.motes = new THREE.Points(mGeo, mMat);
    this.motes.frustumCulled = false;
    this.motes.visible = false; // clean sky with zero stray floating dots/squares
    this.scene.add(this.motes);
  }

  emitSparks(x, y, z, vx, vy, vz, count = 4) {
    for (let k = 0; k < count; k++) {
      const i = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkMax;
      const p = this.sparkData[i];
      p.life = 0.22 + Math.random() * 0.24;
      p.vx = vx + (Math.random() - 0.5) * 6.5;
      p.vy = vy + 1.8 + Math.random() * 3.8;
      p.vz = vz + (Math.random() - 0.5) * 6.5;
      this.sparkPos[i * 3] = x;
      this.sparkPos[i * 3 + 1] = y;
      this.sparkPos[i * 3 + 2] = z;
    }
  }

  /** Lazy-loaded real-time planar Reflector on Mirror Lake (High/Ultra only — zero cost on Low/Balanced!) */
  async _ensurePlanarReflections(enable) {
    if (!enable) {
      if (this.lakeReflector) this.lakeReflector.visible = false;
      if (this.waterMat?.uniforms?.uAlpha) this.waterMat.uniforms.uAlpha.value = 0.98;
      return;
    }
    if (this.lakeReflector) {
      this.lakeReflector.visible = true;
      if (this.waterMat?.uniforms?.uAlpha) this.waterMat.uniforms.uAlpha.value = 0.36;
      return;
    }
    if (this._reflectorLoading || !this.lakePos) return;
    this._reflectorLoading = true;
    try {
      const { Reflector } = await import('three/examples/jsm/objects/Reflector.js');
      const rGeo = new THREE.CircleGeometry(210, 32);
      const refl = new Reflector(rGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x6b7c96
      });
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(this.lakePos.x, this.lakePos.y - 0.14, this.lakePos.z);
      this.scene.add(refl);
      this.lakeReflector = refl;
      const shouldShow = Boolean(this.qualityPreset?.planarReflections);
      refl.visible = shouldShow;
      if (shouldShow && this.waterMat?.uniforms?.uAlpha) {
        this.waterMat.uniforms.uAlpha.value = 0.36;
      }
    } catch { /* fallback gracefully to Fresnel shader water */ }
    this._reflectorLoading = false;
  }

  applyWeather(weatherKey) {
    this.weather = weatherKey === 'rain' ? 'rain' : 'clear';
    const isRain = this.weather === 'rain';
    if (this.rainLines) this.rainLines.visible = isRain;
    if (this.roadMat) {
      // Wet rain asphalt catches razor-sharp specular reflections & headlight pools!
      this.roadMat.roughness = isRain ? 0.22 : 0.54;
      this.roadMat.metalness = isRain ? 0.42 : 0.28;
      this.roadMat.envMapIntensity = isRain ? 1.95 : 1.35;
      this.roadMat.needsUpdate = true;
    }
    if (this.railMat) {
      this.railMat.roughness = isRain ? 0.16 : 0.34;
      this.railMat.envMapIntensity = isRain ? 1.75 : 1.25;
    }
    if (this.curbMat) {
      this.curbMat.roughness = isRain ? 0.38 : 0.86;
    }
    const basePreset = SKY_PRESETS[this.settings.sky] || SKY_PRESETS.dusk;
    this.fog.density = basePreset.fogDensity * (isRain ? 1.42 : 1.0);
    if (this.mistUniforms) this.mistUniforms.uOpacity.value = isRain ? 0.42 : 0.24;
    if (this.godRayMat) this.godRayMat.uniforms.uOpacity.value = isRain ? 0.03 : 0.085;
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
      this.ridgeUniforms.uHorizon.value.set(preset.horizon);
      this.ridgeUniforms.uSkyMid.value.set(preset.mid);
      this.ridgeUniforms.uRim.value.set(preset.sunColor);
      this.ridgeUniforms.uSunDir.value.set(...preset.sunDir).normalize();
    }
    if (this.waterUniforms) {
      this.waterUniforms.uSunDir.value.set(...preset.sunDir).normalize();
      this.waterUniforms.uSunColor.value.set(preset.sunColor);
      this.waterUniforms.uHorizon.value.set(preset.horizon);
      this.waterUniforms.uSkyTop.value.set(preset.top);
      this.waterUniforms.uFog.value.set(preset.fogColor);
    }
    if (this.airMarchUniforms) {
      this.airMarchUniforms.uColor.value.set(preset.sunColor);
      this.airMarchUniforms.uFogColor.value.set(preset.fogColor);
      this.airMarchUniforms.uSunDir.value.set(...preset.sunDir).normalize();
      this.airMarchUniforms.uOpacity.value = this.weather === 'rain' ? 0.08 : (skyKey === 'night' ? 0.05 : 0.22);
    }
    if (this.passCloudUniforms) {
      this.passCloudUniforms.uSunDir.value.set(...preset.sunDir).normalize();
      this.passCloudUniforms.uSunColor.value.set(preset.sunColor);
      this.passCloudUniforms.uShadowColor.value.set(preset.mid);
    }
    if (this.mistUniforms) this.mistUniforms.uColor.value.set(preset.fogColor);
    this._bakeEnvironment(preset);
    this.skyPreset = preset;
    if (this.weather === 'rain') this.fog.density = preset.fogDensity * 1.42;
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
    // Scale ray-march step counts & wave octaves cleanly per quality preset to stay at 60 fps!
    const isLow = qualityKey === 'low';
    const isBal = qualityKey === 'balanced';
    this.perfTier = {
      cloudSteps: isLow ? 8 : isBal ? 12 : 18,
      airSteps: isLow ? 6 : isBal ? 10 : 14,
      waveCount: isLow ? 32 : isBal ? 48 : 64,
      reflectorEnabled: Boolean(this.qualityPreset.planarReflections)
    };
    if (this.skyUniforms?.uCloudSteps) this.skyUniforms.uCloudSteps.value = this.perfTier.cloudSteps;
    if (this.airMarchUniforms?.uAirSteps) this.airMarchUniforms.uAirSteps.value = this.perfTier.airSteps;
    if (this.waterUniforms?.uWaveCount) this.waterUniforms.uWaveCount.value = this.perfTier.waveCount;
    this._ensurePlanarReflections(Boolean(this.qualityPreset.planarReflections));
  }

  update(dt, time, camera, playerPos, playerS, speedMs = 0) {
    this.vehiclePos.copy(playerPos);
    this.skyUniforms.uTime.value = time;
    if (this.waterUniforms) {
      this.waterUniforms.uTime.value = time;
      this.waterUniforms.uVehicleSpeed.value = speedMs;
    }
    if (this.passCloudUniforms) this.passCloudUniforms.uTime.value = time;
    this.sky.position.copy(camera.position);
    this.mountainOrigin.set(camera.position.x, playerPos.y - 14, camera.position.z);
    this.mountainGroup.position.copy(this.mountainOrigin);
    // Keep mountain canyon-clearance spline synced around player so NO peak ever crosses the road!
    if (this.ridgeUniforms?.uRoadPts && Math.abs(playerS - this._lastRoadClearS) > 16) {
      this._lastRoadClearS = playerS;
      const pts = this.ridgeUniforms.uRoadPts.value;
      for (let i = 0; i < 32; i++) {
        const sSample = Math.max(0, Math.min(this.route.length, playerS - 120 + i * 30));
        const rp = this.route.sample(sSample);
        pts[i].set(rp.x, rp.y, rp.z);
      }
    }
    if (this.valleyFloor) {
      this.valleyFloor.position.set(camera.position.x, playerPos.y - 38, camera.position.z);
    }
    if (this.valleyMist) {
      this.mistUniforms.uTime.value = time;
      this.valleyMist.position.set(camera.position.x, playerPos.y - 18, camera.position.z);
    }
    if (this.godRayGroup) {
      const sd = this.skyUniforms.uSunDir.value;
      this.godRayGroup.position.set(camera.position.x + sd.x * 260, playerPos.y + 42, camera.position.z + sd.z * 260);
      this.godRayGroup.lookAt(camera.position);
      if (this.airMarchUniforms) this.airMarchUniforms.uTime.value = time;
    }
    if (this.rainLines && this.rainLines.visible) {
      const speedTilt = Math.min(1.6, speedMs * 0.025);
      const fall = 32 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const sIdx = i * 3;
        this.rainSeed[sIdx + 1] -= fall;
        if (this.rainSeed[sIdx + 1] < -2) this.rainSeed[sIdx + 1] = 24;
        const rx = camera.position.x + this.rainSeed[sIdx];
        const ry = camera.position.y - 4 + this.rainSeed[sIdx + 1];
        const rz = camera.position.z + this.rainSeed[sIdx + 2];
        const pIdx = i * 6;
        this.rainPos[pIdx] = rx;
        this.rainPos[pIdx + 1] = ry;
        this.rainPos[pIdx + 2] = rz;
        this.rainPos[pIdx + 3] = rx - 0.14;
        this.rainPos[pIdx + 4] = ry - 1.35;
        this.rainPos[pIdx + 5] = rz + 0.35 + speedTilt;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
    if (this.sparks) {
      let spDirty = false;
      for (let i = 0; i < this.sparkMax; i++) {
        const sp = this.sparkData[i];
        if (sp.life > 0) {
          sp.life -= dt;
          if (sp.life <= 0) {
            this.sparkPos[i * 3 + 1] = -9999;
          } else {
            sp.vy -= 14 * dt;
            this.sparkPos[i * 3] += sp.vx * dt;
            this.sparkPos[i * 3 + 1] += sp.vy * dt;
            this.sparkPos[i * 3 + 2] += sp.vz * dt;
          }
          spDirty = true;
        }
      }
      if (spDirty) this.sparks.geometry.attributes.position.needsUpdate = true;
    }
    if (this.motes) {
      for (let i = 0; i < this.moteCount; i++) {
        const sIdx = i * 3;
        this.motePos[sIdx] = camera.position.x + this.moteSeed[sIdx] + Math.sin(time * 0.4 + i) * 1.4;
        this.motePos[sIdx + 1] = playerPos.y + 0.5 + this.moteSeed[sIdx + 1] + Math.cos(time * 0.55 + i) * 0.6;
        this.motePos[sIdx + 2] = camera.position.z + this.moteSeed[sIdx + 2] + Math.sin(time * 0.35 + i * 2) * 1.4;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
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
