# SignalDrift

> Guide a fragile signal through shifting static to reach the receiver before integrity collapses, with a daily seed, interference fields, and a local leaderboard that make every run a fresh, replayable puzzle.

Task: SignalDrift: browser arcade where you guide a signal through static to reach a receiver; better than generic arcade by adding interference and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Lautarom28/signal-drift
- tbzhang-org/signal-sprint
- cldgsu8-max/agent-arcade-signal-garden
- talgatv/no-signal-lan-arcade
- J-rache/signal-keepalive
- Ayinbono12/signal-sprint

## Features
- Daily seeded run: same layout/hazards for everyone on a date, with seed shown and shareable
- Interference layers: drifting noise blocks, static burst zones, and fading signal trails that change over time
- Receiver goal: reach the receiver before the two-minute transmission ends; integrity decays faster as pressure rises
- Green signal pickups build a multiplier; gold recovery rings restore integrity; pink noise blocks damage
- Calm / Standard / Overload modes with clear difficulty tradeoffs
- Deterministic seeded RNG and replayable run log for testing and sharing
- Keyboard (WASD/arrows), pointer steering, pause, restart, and responsive canvas
- Local leaderboard and best-run persistence in localStorage, no account or backend
- Core simulation separated from rendering so it can be wrapped as a plugin
- Short readable loop: rules clear in seconds, full run about two minutes

## Stack
TypeScript + Vite + Canvas 2D, Vitest for unit tests, static frontend-only deployment; no paid services or API keys

## Becoming a plugin
Keep the game core in a framework-free module (engine/sim.ts: state, seeded RNG, update/step, spawn rules) with a thin Canvas/React-free UI shell; expose it as a plugin by importing the core and passing a canvas plus input adapter, or wrapping the core in a Web Component/npm package for other arcade shells

## Steps
- [x] 1. Set up Vite + TypeScript project and add Vitest; run npm install and npm test to confirm a green baseline
- [x] 2. Implement seeded RNG (mulberry32) and daily seed derivation from the local date; add unit tests for determinism and seed stability
- [x] 3. Build the core simulation: player signal, receiver, integrity, multiplier, timer, spawn rules, and collision/pickup logic; add unit tests for decay, damage, and receiver win condition
- [x] 4. Add interference systems: drifting noise blocks, static burst zones, and fading trails; add tests for deterministic spawns and zone effects
- [x] 5. Implement difficulty modes (Calm/Standard/Overload) as data-driven config; add tests that Overload is strictly harder than Calm
- [x] 6. Create the Canvas UI shell: responsive canvas, HUD, pause/restart, keyboard and pointer controls, and daily seed display
- [x] 7. Add localStorage persistence for best run and local leaderboard; add tests for save/load and graceful failure
- [x] 8. Add run log/replay snapshot and a shareable seed/result summary; add tests for serialization round-trip
- [x] 9. Polish visuals and readability: signal-network palette, receiver glow, noise/static readability, responsive layout, and reduced-motion support
- [x] 10. Run smoke checks: npm test, npm run build, and manual playthrough of Calm/Standard/Overload with keyboard and pointer
- [x] 11. Write README with how to run locally, how to play, daily seed behavior, and how to turn the core into a plugin
- [ ] 12. Enforce a minimum receiver distance from the player start (e.g. >= 60% of canvas diagonal) or scale speed/duration so a run lasts ~2 minutes
- [ ] 13. Add a seed input field in the UI so a pasted seed/share code reproduces the exact layout
- [ ] 14. Fix recordFinishedRun to show the just-finished run's record (not the stored best) in the share line
- [ ] 15. Replace the trivial smoke test with a real end-to-end sim check (spawn, step, win/loss)
