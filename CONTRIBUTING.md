# Contributing to MOTO — Sunset Pass

Thanks for helping improve **MOTO — Sunset Pass**! Our core goals are **fast loading, compact bundle size, crisp racing visuals, and smooth 60 FPS on mobile & low-end hardware**.

## Quick Start

1. Fork [IamJayPrakash/game---moto-007](https://github.com/IamJayPrakash/game---moto-007) and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/game---moto-007.git
   cd game---moto-007
   git checkout -b feat/your-feature
   ```
2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Before opening a pull request, make sure the production build succeeds cleanly with zero errors:
   ```bash
   npm run build
   npm run preview
   ```

## Contributor Guidelines

- **Keep it lightweight:** Prefer procedural Three.js geometry, canvas textures, and Web Audio synthesis. If adding a 3D model, convert and Draco-compress it with Blender (see `art/` scripts), cap textures at `512 px`, and keep each `.glb` well under `1 MB`.
- **Credit & license every external asset:** Record creator name, source URL, and license status in `LICENSE` (`Third-Party Credits & Asset Notices`) and `README.md`. Do not commit uncredited copyrighted assets.
- **Keep user-facing copy in clean English.**
- **Respect mobile & low-end GPUs:** Use `InstancedMesh` for repeated props, keep lazy-loading intact, avoid heavy post-processing passes (`EffectComposer`, bloom, SSAO), and test phone/small-window layouts (`<= 720px` and short landscape `<= 480px`).
- **Keep the repo clean:** Never commit `node_modules/`, `dist/`, `__pycache__/`, or raw multi-MB Blender/FBX source dumps.

## Great Places to Contribute

- **New vehicles:** Add a spec entry in `src/config.js`, a rig builder in `src/game/bikeMesh.js`, and a matching engine voice in `src/audio/synth.js`.
- **New routes / biomes:** Extend `src/world/route.js` and `src/world/scene.js` with coastal, desert, or neon highway passes.
- **Original music tracks:** Add an entry to `MUSIC_TRACKS` in `src/audio/synth.js` (ensure it works cleanly with `unlock()` and `_tickMusic()`).
- **Bug fixes & mobile polish:** Improve touch ergonomics, accessibility, camera angles, or rendering efficiency.

## Maintainer & Admin Guide

This project is open source and welcomes trusted co-maintainers to help triage issues, review pull requests, and ship releases.

### Becoming a Maintainer / Admin
- Consistent contributors with merged PRs, solid code reviews, or helpful issue triage may be invited as **Collaborators / Maintainers** via GitHub (`Settings → Collaborators`).
- To protect `main`, admins should enable branch rules requiring:
  - Pull request review (at least 1 maintainer approval for non-trivial changes)
  - Passing `npm run build` check before merge
  - Up-to-date branch / clean git history (squash or rebase merge preferred)

### PR Review Checklist (Maintainers)
- [ ] `npm run build` passes cleanly with zero errors/warnings
- [ ] Bundle & model sizes checked (`dist/assets/*.js`, `public/models/*.glb`)
- [ ] Any new third-party 3D model / audio / font is credited in `LICENSE` and `README.md`
- [ ] Tested on desktop **and** narrow/mobile viewports (touch steering, `BOOST`, `DRIFT`, `BACK`)
- [ ] No console errors, stuck keys, or unaligned rider hands/wheels/plates (`007`)
- [ ] `art/__pycache__/` or raw scratch assets are not committed

### Release & Deployment Checklist
1. Merge approved PRs into `main`.
2. Confirm GitHub Pages (`.github/workflows/deploy.yml`) or Vercel (`vercel.json`) deploys cleanly.
3. Verify the live site loads past the checkered finish-flag loader into the Garage, switches vehicles cleanly, and plays audio on user interaction.
4. Tag releases with semantic versioning (e.g., `v1.2.0`) and summarize changes and new credits in the release notes.

## Code of Conduct

Be welcoming, constructive, and respectful in issues, pull requests, and reviews. Credit others' work clearly and help new contributors succeed.
