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
  stats: {
    greens: number;
    golds: number;
    pinks: number;
    pickupsCollected: number;
  };
}

export function createGame(seed: number, config: Partial<SimConfig> = {}): GameState {
  const cfg: SimConfig = { ...DEFAULT_CONFIG, ...config };
  const rng = mulberry32(seed);
  const margin = 60;
  // Receiver placed away from player start
  const receiverPos: Vec = {
    x: margin + rng() * (cfg.width - margin * 2),
    y: margin + rng() * (cfg.height - margin * 2),
  };
  const playerPos: Vec = { x: cfg.width / 2, y: cfg.height - 70 };
  // Ensure receiver is not too close to player start
  const d = Math.hypot(receiverPos.x - playerPos.x, receiverPos.y - playerPos.y);
  if (d < 220) {
    receiverPos.x = cfg.width - margin - rng() * 120;
    receiverPos.y = margin + rng() * 120;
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
    stats: { greens: 0, golds: 0, pinks: 0, pickupsCollected: 0 },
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
    stats: { ...state.stats },
  };
}
