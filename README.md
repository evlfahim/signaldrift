# SignalDrift

Guide a fragile signal through shifting static to reach the receiver before integrity collapses — a daily-seeded, replayable arcade puzzle with no account and no backend.

![SignalDrift desktop](docs/screenshots/desktop.png)
![SignalDrift mobile](docs/screenshots/mobile.png)

## Why SignalDrift

SignalDrift is built around a daily seed, interference layers, and a replayable run log — not just a dodge-and-collect loop.

| | SignalDrift | Lautarom28/signal-drift | tbzhang-org/signal-sprint | cldgsu8-max/agent-arcade-signal-garden | talgatv/no-signal-lan-arcade | J-rache/signal-keepalive | Ayinbono12/signal-sprint |
|---|---|---|---|---|---|---|---|
| Daily seeded run | ✅ | — | — | — | — | — | — |
| Interference layers (drifting blocks, burst zones, fading trails) | ✅ | — | — | — | — | — | — |
| Calm / Standard / Overload modes | ✅ | — | — | — | — | — | — |
| Local leaderboard + best-run persistence | ✅ | — | — | — | — | — | — |
| Deterministic replay log / shareable summary | ✅ | — | — | — | — | — | — |
| Framework-free core (plugin-ready) | ✅ | — | — | — | — | — | — |

## Features

- **Daily seeded run** — same layout/hazards for everyone on a date; seed shown and shareable, and paste a seed/share code back in to reproduce the exact layout.
- **Interference layers** — drifting noise blocks, static burst zones, and fading signal trails that change over time.
- **Receiver goal** — reach the receiver before the transmission ends; integrity decays faster as pressure rises.
- **Pickups** — 🟢 green builds a multiplier, 🟡 gold restores integrity, 🔴 pink noise blocks damage.
- **Difficulty modes** — Calm / Standard / Overload with clear tradeoffs (Overload is strictly harder than Calm).
- **Deterministic RNG + replay** — mulberry32 seeded RNG, replayable run log, shareable summary.
- **Controls** — WASD/arrows, pointer steering, pause, restart, responsive canvas.
- **Local leaderboard** — best run and leaderboard persist in localStorage; no account.
- **Plugin-ready core** — framework-free `src/engine/` separated from the Canvas UI shell.

## Install and run

Requires Node.js (Vite 8 / TypeScript 7).

```bash
npm install
npm run dev      # local dev server (Vite)
npm run build    # typecheck + production build into dist/
npm run preview  # preview the production build
```

The app is a static frontend; `dist/` can be hosted anywhere.

## How to play

- **Goal:** reach the glowing receiver before the transmission timer ends or integrity hits zero.
- **Controls:** WASD / arrow keys, or pointer steering (mouse/touch). `P`/`Esc` pauses, `R` restarts.
- **Pickups:** green = multiplier, gold = integrity restore, pink = damage.
- **Hazards:** drifting noise blocks and static burst zones damage on contact.
- **Modes:** Calm / Standard / Overload — data-driven configs trading decay rate, hazard density, and transmission length.
- **End of run:** a run log, replay snapshot, and shareable summary (seed + mode + score) are produced.

## Daily seed behavior

- The seed is derived from the **local date** (`signaldrift:YYYY-MM-DD`, hashed with mulberry32), so everyone on the same day gets the same layout, hazards, and pickups.
- The seed is shown in the HUD and is shareable — paste it (or a `SD1-...` share code) into the seed field to reproduce the exact layout.
- `dailySeed(date)`, `rngForDate(date)`, and `formatLocalDate(date)` in `src/engine/rng.ts` are the source of truth.

## Tests

```bash
npm test
```

Vitest over `src/**/*.test.ts` — determinism, decay/damage, modes, interference, storage, replay round-trips, input, render, and an end-to-end sim check (spawn → step → win/loss).

## Project layout

```
src/engine/   framework-free core: sim, rng, modes, interference, storage, replay
src/ui/       thin Canvas shell: app, input, render
```

## Turning the core into a plugin

The engine has no DOM or rendering dependencies. To embed it:

```ts
import { createGameForMode } from './src/engine/modes';
import { update, type InputState } from './src/engine/sim';

const state = createGameForMode('standard', dailySeed());
// each frame:
update(state, { dx, dy }, dt);   // mutates and returns state
```

- Pass your own canvas + input adapter (keyboard/pointer) and call `drawGame(ctx, state, opts)` from `src/ui/render.ts`, or write your own renderer.
- `src/engine/storage.ts` and `src/engine/replay.ts` are also framework-free (inject a `StorageLike` for persistence).
- To ship as a package, expose `src/engine/*` as the public API (e.g. an npm package or a Web Component wrapping the core).

## Notes

- Reduced-motion support via `prefers-reduced-motion`.
- Best run and local leaderboard persist in `localStorage` (no account).
