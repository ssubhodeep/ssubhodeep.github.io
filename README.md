# subhodeep.dev — v3 "Inside the phone"

An immersive 3D portfolio. You power on a phone, dive through its screen and steer a
charged particle around a realistic teardown of its interior — logic board, battery,
flex cables, shield cans and all. Every component is a section:

| Component | Ref | Section |
|---|---|---|
| SoC | U1 | Intro — who I am, what I do |
| Battery | BT1 | Impact numbers |
| Memory chips | U4–U7 | Work history (one chip per job) |
| BLE coil + truck | ANT1 | Fleet systems (ELD / dashcam apps) |
| App towers | U9 | Fintech and other shipped apps |
| Skill blocks (physics) | C1–C36 | Toolkit — knock them around |
| Camera module | CAM1 | About, education, road-trip vlogs |
| USB-C port | J1 | Contact |

A **classic view** (fast, accessible, pre-rendered into `index.html`) is one click away,
and is used automatically when WebGL2 is unavailable, when JS is off, or with `?view=classic`.

## Controls
`WASD` / arrows move · `Space` jump · `Shift` boost · `E` open · `M` app drawer (fast travel) ·
`Esc` close · mouse wheel zoom. Touch: on-screen joystick + jump button.

## Stack
Vite 6 · TypeScript (strict) · Three.js r187 · Rapier 3D (WASM physics) · pmndrs postprocessing
(bloom, AgX tone mapping) · procedural Web Audio (no sound files) · self-hosted variable fonts.

## Architecture
Dependencies point inward only:

```
src/
  domain/          Pure entities and rules (Portfolio, Zone, zoneAt). No DOM, no Three.
  data/            Content — the single source of truth for both views.
  application/     Use cases: observable store, experience state machine, zone tracker.
  presentation/    DOM: HUD, panel, drawer, classic view, pure HTML templates, CSS.
  infrastructure/  Adapters: Three.js world, Rapier physics, input, audio, capability detection.
  main.ts          Composition root — the only file that wires the layers together.
```

- Templates are pure functions, so `vite.config.ts` pre-renders the classic page at build time (SEO, no-JS).
- Three.js, Rapier and the post stack are code-split and load only for the immersive view.
- The production build gets a strict Content-Security-Policy (`'wasm-unsafe-eval'` is needed by Rapier).

## Develop
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (node:test via esbuild)
npm run build      # typecheck + production build into dist/
```
Works on Node 18.16+; CI uses Node 22.

## Deploy
`.github/workflows/deploy.yml` builds and publishes `dist/` on every push to `main`.
One-time setup: **GitHub → Settings → Pages → Build and deployment → Source: GitHub Actions.**

The old `/about/`, `/work/`, `/projects/`, `/contact/` URLs redirect to the matching classic sections.
