/** Difficulty modes as data-driven config overrides. */
import type { SimConfig } from './sim';
import { DEFAULT_CONFIG } from './sim';

export type Mode = 'calm' | 'standard' | 'overload';

export interface ModeInfo {
  id: Mode;
  label: string;
  description: string;
  overrides: Partial<SimConfig>;
}

export const MODES: Record<Mode, ModeInfo> = {
  calm: {
    id: 'calm',
    label: 'Calm',
    description: 'Gentle decay, fewer hazards, longer transmission.',
    overrides: {
      duration: 150,
      baseDecay: 1.1,
      decayPerMultiplier: 0.22,
      noiseBlockCount: 2,
      noiseSpeed: 24,
      noiseDamage: 6,
      burstZoneCount: 2,
      burstPeriod: 6.5,
      burstDuration: 1.1,
      burstDamage: 7,
      spawnInterval: 1.9,
      maxPickups: 7,
    },
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    description: 'Balanced decay and hazard density.',
    overrides: {},
  },
  overload: {
    id: 'overload',
    label: 'Overload',
    description: 'Heavy decay, dense hazards, shorter transmission.',
    overrides: {
      duration: 90,
      baseDecay: 2.2,
      decayPerMultiplier: 0.5,
      noiseBlockCount: 6,
      noiseSpeed: 46,
      noiseDamage: 11,
      burstZoneCount: 5,
      burstPeriod: 4,
      burstDuration: 1.8,
      burstDamage: 13,
      spawnInterval: 1.3,
      maxPickups: 5,
    },
  },
};

export const MODE_ORDER: Mode[] = ['calm', 'standard', 'overload'];

export function isMode(x: unknown): x is Mode {
  return x === 'calm' || x === 'standard' || x === 'overload';
}

/** Resolve a mode into a full SimConfig (defaults + overrides). */
export function resolveConfig(mode: Mode, overrides: Partial<SimConfig> = {}): SimConfig {
  const info = MODES[mode];
  if (!info) throw new Error(`Unknown mode: ${mode}`);
  return { ...DEFAULT_CONFIG, ...info.overrides, ...overrides };
}

import { createGame, type GameState } from './sim';

/** Create a game for a difficulty mode. */
export function createGameForMode(mode: Mode, seed: number, overrides: Partial<SimConfig> = {}): GameState {
  return createGame(seed, resolveConfig(mode, overrides));
}
