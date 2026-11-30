# Changelog

## 0.1.0

Initial release.

- Daily seeded run (local-date seed, mulberry32 RNG) with shareable seed/share code and seed re-entry in the UI
- Interference layers: drifting noise blocks, static burst zones, fading signal trails
- Receiver goal with integrity decay, multiplier, and timer; Calm / Standard / Overload modes
- Green multiplier pickups, gold recovery rings, pink noise blocks
- Keyboard (WASD/arrows) and pointer steering, pause/restart, responsive canvas
- Local leaderboard and best-run persistence in localStorage
- Deterministic run log, replay snapshot, and shareable result summary
- Framework-free engine core separated from the Canvas UI shell (plugin-ready)
- Reduced-motion support
