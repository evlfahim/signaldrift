# SignalDrift

Guide a fragile signal through shifting static to reach the receiver before integrity collapses. A daily-seeded, replayable arcade puzzle — no account, no backend, fully local.

## Quick start

```bash
npm install
npm run dev      # local dev server (Vite)
npm test         # Vitest unit tests
npm run build    # typecheck + production build into dist/
npm run preview  # preview the production build
```

Requires Node.js (Vite 8 / TypeScript 7). The app is a static frontend; `dist/` can be hosted anywhere.

## How to play

- **Goal:** reach the glowing receiver before the transmission timer ends or integrity hits zero.
- **Controls:** WASD / arrow keys, or pointer steering (mouse/touch — the signal drifts toward your pointer, with a deadzone).
- **Pause / restart:** `P` or `Esc` pauses, `R` restarts. Buttons are also available in the HUD.
- **Pickups:**
  - 🟢 **Green** — builds the multiplier (score bonus, but integrity decays faster).
  - 🟡 **Gold** — recovery ring; restores integrity.
  - 🔴 **Pink** — noise block; damages integrity.
- **Hazards:** drifting noise blocks and static burst zones (dashed circles that pulse on a timer) damage the signal on contact.
- **Modes:** Calm / Standard / Overload — data-driven configs trading decay rate, hazard density, and transmission length. Overload is strictly harder than Calm.
- **Win/loss:** reaching the receiver wins; timer expiry or integrity collapse loses. A run log, replay snapshot, and shareable summary (seed + mode + score) are produced at the end.

## Daily seed behavior

- The seed is derived from the **local date** (`signaldrift:YYYY-MM-DD`, hashed with mulberry32), so everyone on the same day gets the same layout, hazards, and pickups.
- The seed is shown in the HUD and is shareable — paste it into a run to reproduce the exact layout.
- `dailySeed(date)`, `rngForDate(date)`, and `formatLocalDate(date)` in `src/engine/rng.ts` are the source of truth.

## Project layout

```
src/engine/   framework-free core: sim, rng, modes, interference, storage, replay
src/ui/       thin Canvas shell: app, input, render
```

## Turning the core into a plugin

The engine has no DOM or rendering dependencies. To embed it:

```ts
import { createGameForMode, MODES } from './src/engine/modes';
import { update, type InputState } from './src/engine/sim';

const state = createGameForMode('standard', dailySeed());
// each frame:
update(state, { dx, dy }, dt);   // mutates and returns state
```

- Pass your own canvas + input adapter (keyboard/pointer) and call `drawGame(ctx, state, opts)` from `src/ui/render.ts`, or write your own renderer.
- `src/engine/storage.ts` and `src/engine/replay.ts` are also framework-free (inject a `StorageLike` for persistence).
- To ship as a package, expose `src/engine/*` as the public API (e.g. an npm package or a Web Component wrapping the core).

## Testing

`npm test` runs Vitest over `src/**/*.test.ts` — determinism, decay/damage, modes, interference, storage, replay round-trips, input, and render smoke tests.

## Notes

- Reduced-motion support via `prefers-reduced-motion`.
- Best run and local leaderboard persist in `localStorage` (no account).
