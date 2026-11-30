/** Core simulation for SignalDrift: framework-free, seeded, deterministic. */
import { mulberry32, type Rng } from './rng';

export interface Vec { x: number; y: number }

export type PickupKind = 'green' | 'gold' | 'pink';

export interface Pickup {
  id: number;
  kind: PickupKind;
  pos: Vec;
  radius: number;
  age: number;
}

export interface NoiseBlock {
  id: number;
  pos: Vec;
  radius: number;
  vx: number;
  vy: number;
  age: number;
}

export interface BurstZone {
  id: number;
  pos: Vec;
  radius: number;
  period: number;
  duration: number;
  timer: number;   // time since cycle start
  bursting: boolean;
  hitThisBurst: boolean;
}

export interface TrailPoint {
  pos: Vec;
  age: number;
}

export interface SimConfig {
  width: number;
  height: number;
  duration: number;          // seconds until transmission ends
  integrityMax: number;
  baseDecay: number;         // integrity per second at multiplier 1
  decayPerMultiplier: number; // extra decay per multiplier level
  playerSpeed: number;       // px/sec
  playerRadius: number;
  receiverRadius: number;
  pickupRadius: number;
  spawnInterval: number;     // seconds between pickup spawns
  maxPickups: number;
  greenValue: number;        // multiplier increment
  goldHeal: number;          // integrity restored
  pinkDamage: number;        // integrity lost
  winRadius: number;         // receiver capture radius
  noiseBlockCount: number;
  noiseRadius: number;
  noiseSpeed: number;        // px/sec
  noiseDamage: number;
  noiseCooldown: number;     // seconds between noise hits
  burstZoneCount: number;
  burstRadius: number;
  burstPeriod: number;       // seconds per cycle
  burstDuration: number;     // seconds bursting per cycle
  burstDamage: number;       // damage per burst if inside
  trailFade: number;         // seconds a trail point lives
  trailInterval: number;     // seconds between trail points
}

export const DEFAULT_CONFIG: SimConfig = {
  width: 960,
  height: 600,
  duration: 120,
  integrityMax: 100,
  baseDecay: 1.6,
  decayPerMultiplier: 0.35,
  playerSpeed: 220,
  playerRadius: 10,
  receiverRadius: 22,
  pickupRadius: 9,
  spawnInterval: 1.6,
  maxPickups: 6,
  greenValue: 0.25,
  goldHeal: 18,
  pinkDamage: 14,
  winRadius: 26,
  noiseBlockCount: 4,
  noiseRadius: 16,
  noiseSpeed: 34,
  noiseDamage: 8,
  noiseCooldown: 0.9,
  burstZoneCount: 3,
  burstRadius: 70,
  burstPeriod: 5,
  burstDuration: 1.4,
  burstDamage: 10,
  trailFade: 0.9,
  trailInterval: 0.05,
};

export interface InputState { dx: number; dy: number }

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameState {
  seed: number;
  config: SimConfig;
  rng: Rng;
  time: number;
  status: GameStatus;
  endReason: 'receiver' | 'time' | 'integrity' | null;
  player: { pos: Vec; radius: number };
  receiver: { pos: Vec; radius: number };
  integrity: number;
  multiplier: number;
  pickups: Pickup[];
  nextPickupId: number;
  spawnTimer: number;
  noiseBlocks: NoiseBlock[];
  nextNoiseId: number;
  burstZones: BurstZone[];
  nextZoneId: number;
  trail: TrailPoint[];
  trailTimer: number;
  noiseCooldown: number;
  stats: {
    greens: number;
    golds: number;
    pinks: number;
    pickupsCollected: number;
    noiseHits: number;
    burstHits: number;
  };
}

export function createGame(seed: number, config: Partial<SimConfig> = {}): GameState {
  const cfg: SimConfig = { ...DEFAULT_CONFIG, ...config };
  const rng = mulberry32(seed);
  const margin = 60;
  const playerPos: Vec = { x: cfg.width / 2, y: cfg.height - 70 };
  // Enforce a minimum receiver distance: >= 60% of the canvas diagonal
  const diagonal = Math.hypot(cfg.width, cfg.height);
  // 60% of diagonal, capped at the farthest achievable corner distance
  const corners: Vec[] = [
    { x: margin, y: margin },
    { x: cfg.width - margin, y: margin },
    { x: margin, y: cfg.height - margin },
    { x: cfg.width - margin, y: cfg.height - margin },
  ];
  const maxAchievable = Math.max(...corners.map((c) => Math.hypot(c.x - playerPos.x, c.y - playerPos.y)));
  const minDist = Math.min(0.6 * diagonal, maxAchievable);
  let receiverPos: Vec = {
    x: margin + rng() * (cfg.width - margin * 2),
    y: margin + rng() * (cfg.height - margin * 2),
  };
  for (let attempt = 0; attempt < 64; attempt++) {
    const d = Math.hypot(receiverPos.x - playerPos.x, receiverPos.y - playerPos.y);
    if (d >= minDist) break;
    receiverPos = {
      x: margin + rng() * (cfg.width - margin * 2),
      y: margin + rng() * (cfg.height - margin * 2),
    };
  }
  // Deterministic fallback: farthest corner-ish point
  const d = Math.hypot(receiverPos.x - playerPos.x, receiverPos.y - playerPos.y);
  if (d < minDist) {
    let best = corners[0];
    let bestD = -1;
    for (const c of corners) {
      const cd = Math.hypot(c.x - playerPos.x, c.y - playerPos.y);
      if (cd > bestD) { bestD = cd; best = c; }
    }
    receiverPos = best;
  }
  const noiseBlocks: NoiseBlock[] = [];
  for (let i = 0; i < cfg.noiseBlockCount; i++) {
    const pos: Vec = {
      x: margin + rng() * (cfg.width - margin * 2),
      y: margin + rng() * (cfg.height - margin * 2),
    };
    const ang = rng() * Math.PI * 2;
    noiseBlocks.push({
      id: i + 1,
      pos,
      radius: cfg.noiseRadius,
      vx: Math.cos(ang) * cfg.noiseSpeed,
      vy: Math.sin(ang) * cfg.noiseSpeed,
      age: 0,
    });
  }
  const burstZones: BurstZone[] = [];
  for (let i = 0; i < cfg.burstZoneCount; i++) {
    const pos: Vec = {
      x: margin + rng() * (cfg.width - margin * 2),
      y: margin + rng() * (cfg.height - margin * 2),
    };
    burstZones.push({
      id: i + 1,
      pos,
      radius: cfg.burstRadius,
      period: cfg.burstPeriod,
      duration: cfg.burstDuration,
      timer: rng() * cfg.burstPeriod,
      bursting: false,
      hitThisBurst: false,
    });
  }
  return {
    seed,
    config: cfg,
    rng,
    time: 0,
    status: 'playing',
    endReason: null,
    player: { pos: playerPos, radius: cfg.playerRadius },
    receiver: { pos: receiverPos, radius: cfg.receiverRadius },
    integrity: cfg.integrityMax,
    multiplier: 1,
    pickups: [],
    nextPickupId: 1,
    spawnTimer: cfg.spawnInterval,
    noiseBlocks,
    nextNoiseId: cfg.noiseBlockCount + 1,
    burstZones,
    nextZoneId: cfg.burstZoneCount + 1,
    trail: [],
    trailTimer: 0,
    noiseCooldown: 0,
    stats: { greens: 0, golds: 0, pinks: 0, pickupsCollected: 0, noiseHits: 0, burstHits: 0 },
  };
}

function spawnPickup(state: GameState): void {
  const cfg = state.config;
  const rng = state.rng;
  const margin = 40;
  for (let attempt = 0; attempt < 12; attempt++) {
    const pos: Vec = {
      x: margin + rng() * (cfg.width - margin * 2),
      y: margin + rng() * (cfg.height - margin * 2),
    };
    const dp = Math.hypot(pos.x - state.player.pos.x, pos.y - state.player.pos.y);
    const dr = Math.hypot(pos.x - state.receiver.pos.x, pos.y - state.receiver.pos.y);
    if (dp < 70 || dr < 60) continue;
    const roll = rng();
    const kind: PickupKind = roll < 0.55 ? 'green' : roll < 0.8 ? 'gold' : 'pink';
    state.pickups.push({ id: state.nextPickupId++, kind, pos, radius: cfg.pickupRadius, age: 0 });
    return;
  }
}

function applyPickup(state: GameState, p: Pickup): void {
  const cfg = state.config;
  if (p.kind === 'green') {
    state.multiplier = Math.min(8, state.multiplier + cfg.greenValue);
    state.stats.greens++;
  } else if (p.kind === 'gold') {
    state.integrity = Math.min(cfg.integrityMax, state.integrity + cfg.goldHeal);
    state.stats.golds++;
  } else {
    state.integrity -= cfg.pinkDamage;
    state.stats.pinks++;
  }
  state.stats.pickupsCollected++;
}

export function update(state: GameState, input: InputState, dt: number): GameState {
  if (state.status !== 'playing') return state;
  const cfg = state.config;
  const dtClamped = Math.min(dt, 0.1);
  state.time += dtClamped;

  // Movement
  const len = Math.hypot(input.dx, input.dy);
  if (len > 0) {
    const nx = input.dx / len;
    const ny = input.dy / len;
    state.player.pos.x += nx * cfg.playerSpeed * dtClamped;
    state.player.pos.y += ny * cfg.playerSpeed * dtClamped;
    const r = state.player.radius;
    state.player.pos.x = Math.max(r, Math.min(cfg.width - r, state.player.pos.x));
    state.player.pos.y = Math.max(r, Math.min(cfg.height - r, state.player.pos.y));
  }

  // Integrity decay (faster with multiplier)
  const decay = (cfg.baseDecay + (state.multiplier - 1) * cfg.decayPerMultiplier) * dtClamped;
  state.integrity -= decay;

  // Spawning
  state.spawnTimer -= dtClamped;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = cfg.spawnInterval;
    if (state.pickups.length < cfg.maxPickups) spawnPickup(state);
  }
  for (const p of state.pickups) p.age += dtClamped;

  // Pickup collisions
  const remaining: Pickup[] = [];
  for (const p of state.pickups) {
    const d = Math.hypot(p.pos.x - state.player.pos.x, p.pos.y - state.player.pos.y);
    if (d < p.radius + state.player.radius) {
      applyPickup(state, p);
    } else {
      remaining.push(p);
    }
  }
  state.pickups = remaining;

  // Trail recording
  state.trailTimer -= dtClamped;
  if (state.trailTimer <= 0) {
    state.trailTimer = cfg.trailInterval;
    state.trail.push({ pos: { ...state.player.pos }, age: 0 });
  }
  for (const t of state.trail) t.age += dtClamped;
  state.trail = state.trail.filter((t) => t.age < cfg.trailFade);

  // Noise blocks drift
  if (state.noiseCooldown > 0) state.noiseCooldown -= dtClamped;
  for (const b of state.noiseBlocks) {
    b.age += dtClamped;
    b.pos.x += b.vx * dtClamped;
    b.pos.y += b.vy * dtClamped;
    if (b.pos.x < b.radius || b.pos.x > cfg.width - b.radius) {
      b.vx = -b.vx;
      b.pos.x = Math.max(b.radius, Math.min(cfg.width - b.radius, b.pos.x));
    }
    if (b.pos.y < b.radius || b.pos.y > cfg.height - b.radius) {
      b.vy = -b.vy;
      b.pos.y = Math.max(b.radius, Math.min(cfg.height - b.radius, b.pos.y));
    }
    const d = Math.hypot(b.pos.x - state.player.pos.x, b.pos.y - state.player.pos.y);
    if (d < b.radius + state.player.radius && state.noiseCooldown <= 0) {
      state.integrity -= cfg.noiseDamage;
      state.noiseCooldown = cfg.noiseCooldown;
      state.stats.noiseHits++;
    }
  }

  // Burst zones cycle
  for (const z of state.burstZones) {
    z.timer += dtClamped;
    if (z.timer >= z.period) {
      z.timer -= z.period;
      z.hitThisBurst = false;
    }
    const wasBursting = z.bursting;
    z.bursting = z.timer < z.duration;
    if (z.bursting && !wasBursting) z.hitThisBurst = false;
    if (z.bursting && !z.hitThisBurst) {
      const d = Math.hypot(z.pos.x - state.player.pos.x, z.pos.y - state.player.pos.y);
      if (d < z.radius + state.player.radius) {
        state.integrity -= cfg.burstDamage;
        z.hitThisBurst = true;
        state.stats.burstHits++;
      }
    }
  }

  // Receiver win
  const dr = Math.hypot(state.receiver.pos.x - state.player.pos.x, state.receiver.pos.y - state.player.pos.y);
  if (dr < cfg.winRadius + state.player.radius) {
    state.status = 'won';
    state.endReason = 'receiver';
    return state;
  }

  // Loss conditions
  if (state.integrity <= 0) {
    state.integrity = 0;
    state.status = 'lost';
    state.endReason = 'integrity';
    return state;
  }
  if (state.time >= cfg.duration) {
    state.status = 'lost';
    state.endReason = 'time';
    return state;
  }
  return state;
}

/** Deterministic snapshot for replay/testing. */
export function snapshot(state: GameState): Record<string, unknown> {
  return {
    seed: state.seed,
    time: state.time,
    status: state.status,
    endReason: state.endReason,
    player: { ...state.player.pos },
    receiver: { ...state.receiver.pos },
    integrity: state.integrity,
    multiplier: state.multiplier,
    pickups: state.pickups.map((p) => ({ id: p.id, kind: p.kind, pos: { ...p.pos }, age: p.age })),
    noiseBlocks: state.noiseBlocks.map((b) => ({ id: b.id, pos: { ...b.pos }, radius: b.radius, vx: b.vx, vy: b.vy, age: b.age })),
    burstZones: state.burstZones.map((z) => ({ id: z.id, pos: { ...z.pos }, radius: z.radius, timer: z.timer, bursting: z.bursting })),
    trailLength: state.trail.length,
    stats: { ...state.stats },
  };
}
