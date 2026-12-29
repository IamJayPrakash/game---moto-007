import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Lazy-loaded Film Finish pipeline (zero cost on Low/Balanced unless enabled):
 *  1. RenderPass (main scene)
 *  2. Half-res high-threshold selective UnrealBloomPass (threshold 0.92 -> sky never clips!)
 *  3. Combined single-pass Film Finish ShaderPass:
 *     - Velocity-scaled radial Motion Blur (6-tap gather, 0 extra render pass)
 *     - Subtle optical edge lens fringing (chromatic aberration)
 *     - Filmic shoulder tone curve (protects dusk sky highlights from clipping to white)
 *     - Warm highlights / cool blue shadows split-tone color grading
 *     - Soft vignette + fine animated film grain
 *  4. OutputPass (sRGB output)
 */
const FilmFinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.10 },
    uWarmth: { value: 0.055 },
    uVignette: { value: 0.22 },
    uChroma: { value: 0.0022 },
    uGrain: { value: 0.022 },
    uRainTint: { value: 0.0 },
    uMotionBlur: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uContrast, uSaturation, uWarmth, uVignette, uChroma, uGrain, uRainTint, uMotionBlur;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 sampleChroma(vec2 uv, vec2 offset) {
      float r = texture2D(tDiffuse, uv + offset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - offset).b;
      return vec3(r, g, b);
    }

    // Filmic ACES-inspired soft shoulder curve (keeps bright dusk sky rich, never clips to white!)
    vec3 filmicTone(vec3 x) {
      x = max(vec3(0.0), x);
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 0.985);
    }

    void main() {
      vec2 radial = vUv - 0.5;
      float edgeDist = dot(radial, radial);
      vec2 chromaOff = radial * (uChroma * smoothstep(0.04, 0.45, edgeDist));

      vec3 col;
      if (uMotionBlur > 0.002) {
        vec2 dir = radial * uMotionBlur;
        col = sampleChroma(vUv, chromaOff) * 0.28;
        col += texture2D(tDiffuse, vUv - dir * 0.35).rgb * 0.20;
        col += texture2D(tDiffuse, vUv - dir * 0.70).rgb * 0.15;
        col += texture2D(tDiffuse, vUv - dir).rgb * 0.12;
        col += texture2D(tDiffuse, vUv + dir * 0.35).rgb * 0.14;
        col += texture2D(tDiffuse, vUv + dir * 0.70).rgb * 0.11;
      } else {
        col = sampleChroma(vUv, chromaOff);
      }

      // Soft highlight roll-off + gentle filmic contrast
      col = filmicTone(col * 1.18);
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 0.99);

      // Warm golden highlights / cool slate-blue shadows split toning
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = mix(vec3(0.92, 0.96, 1.07), vec3(0.84, 0.92, 1.09), uRainTint);
      vec3 highTint   = mix(vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.32, 1.0 - uWarmth * 0.55), vec3(0.95, 0.99, 1.04), uRainTint);
      col *= mix(shadowTint, highTint, smoothstep(0.16, 0.80, luma));

      // Restrained saturation
      col = mix(vec3(luma), col, uSaturation * (1.0 - uRainTint * 0.12));

      // Light optical vignette
      float vig = 1.0 - smoothstep(0.32, 0.98, edgeDist * 2.15) * uVignette;
      col *= vig;

      // Fine animated film grain
      float grain = (hash12(vUv * 512.0 + fract(uTime * 1.37) * 64.0) - 0.5) * uGrain;
      col = clamp(col + grain * (0.65 + 0.35 * (1.0 - luma)), 0.0, 0.99);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export function createPostPipeline(renderer, scene, camera, width, height) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  // Half-res selective bloom: high threshold 0.92 protects sky from blowing out!
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.24,
    0.38,
    0.92
  );
  const filmPass = new ShaderPass(FilmFinishShader);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(filmPass);
  composer.addPass(outputPass);

  const timings = {
    frameMs: 0,
    passes: {
      sceneAndReflections: 'full-res (Reflector 512x512 on High/Ultra)',
      bloom: 'half-res selective (threshold 0.92)',
      filmFinish: 'single-pass (blur + chroma + grade + vignette + grain)'
    }
  };

  return {
    composer,
    bloomPass,
    filmPass,
    timings,
    setSize(w, h) {
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    },
    configure({ bloomStrength = 0.24, isRain = false, skyKey = 'dusk' }) {
      bloomPass.strength = bloomStrength;
      bloomPass.enabled = bloomStrength > 0.01;
      filmPass.uniforms.uRainTint.value = isRain ? 1.0 : 0.0;
      filmPass.uniforms.uWarmth.value = skyKey === 'night' ? -0.02 : skyKey === 'golden' ? 0.075 : 0.055;
      filmPass.uniforms.uContrast.value = skyKey === 'night' ? 1.10 : 1.06;
    },
    setMotionBlur(amount, time = 0) {
      filmPass.uniforms.uMotionBlur.value = Math.max(0, Math.min(0.032, amount));
      filmPass.uniforms.uTime.value = time;
    },
    render() {
      const t0 = performance.now();
      composer.render();
      timings.frameMs = timings.frameMs * 0.9 + (performance.now() - t0) * 0.1;
    },
    dispose() {
      bloomPass.dispose?.();
      composer.dispose?.();
    }
  };
}
