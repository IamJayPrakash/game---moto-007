# Contributing to MOTO — Sunset Pass

Thanks for helping improve **MOTO — Sunset Pass**! Our core goals are **instant loading, tiny bundle size, zero external asset bloat, and smooth 60 FPS on mobile & low-end hardware**.

## Quick Start

1. Fork the repository and create a branch:
   ```bash
   git checkout -b feat/your-feature
   ```
2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Before opening a pull request, make sure the production build succeeds cleanly:
   ```bash
   npm run build
   ```

## Guidelines

- **Keep it lightweight:** Prefer procedural Three.js geometry, canvas textures, and Web Audio synthesis over large external 3D models, images, fonts, or MP3s.
- **Keep user-facing copy in clean English.**
- **Respect mobile & low-end GPUs:** Use `InstancedMesh` for repeated props and avoid heavy post-processing passes (`EffectComposer`, bloom, SSAO).
- **No copyrighted assets:** Only contribute original code, textures, and music.

## Great Places to Contribute

- **New vehicles:** Add a spec entry in `src/config.js`, a builder in `src/game/bikeMesh.js`, and an acoustic voice in `src/audio/synth.js`.
- **New routes / biomes:** Extend `src/world/route.js` and `src/world/scene.js` with coastal, desert, or neon highway passes.
- **New procedural tracks:** Add an entry to `MUSIC_TRACKS` in `src/audio/synth.js` (be sure every track works cleanly with `unlock()` and `_tickMusic()`).
- **Bug fixes & mobile polish:** Improve touch ergonomics, accessibility, or rendering efficiency.
