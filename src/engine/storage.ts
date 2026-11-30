/** Local persistence: best run + local leaderboard. Framework-free, graceful on failure. */
import type { Mode } from './modes';
import type { GameState } from './sim';

export interface RunRecord {
  seed: number;
  mode: Mode;
  status: 'won' | 'lost';
  endReason: string | null;
  time: number;
  integrity: number;
  multiplier: number;
  pickupsCollected: number;
  noiseHits: number;
  burstHits: number;
  score: number;
  date: string;      // local YYYY-MM-DD
  timestamp: number; // ms epoch
}

export interface LeaderboardEntry extends RunRecord {}

export const BEST_KEY = 'signaldrift.best.v1';
export const LEADERBOARD_KEY = 'signaldrift.leaderboard.v1';
export const MAX_LEADERBOARD = 10;

/** Score: pickups + win bonus + remaining integrity. */
export function scoreRun(state: GameState): number {
  const win = state.status === 'won' ? 100 : 0;
  return state.stats.pickupsCollected * 10 + win + Math.round(Math.max(0, state.integrity));
}

export function recordFromState(state: GameState, mode: Mode, date: string, timestamp = Date.now()): RunRecord {
  return {
    seed: state.seed,
    mode,
    status: state.status === 'won' ? 'won' : 'lost',
    endReason: state.endReason,
    time: state.time,
    integrity: state.integrity,
    multiplier: state.multiplier,
    pickupsCollected: state.stats.pickupsCollected,
    noiseHits: state.stats.noiseHits,
    burstHits: state.stats.burstHits,
    score: scoreRun(state),
    date,
    timestamp,
  };
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* ignore */ }
  return null;
}

function isRecord(x: unknown): x is RunRecord {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  return typeof r.seed === 'number' && typeof r.score === 'number' && typeof r.status === 'string';
}

export function loadBest(storage: StorageLike | null = defaultStorage()): RunRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveBest(record: RunRecord, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    const prev = loadBest(storage);
    if (prev && prev.score >= record.score) return true; // keep existing best
    storage.setItem(BEST_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function loadLeaderboard(storage: StorageLike | null = defaultStorage()): LeaderboardEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecord).slice(0, MAX_LEADERBOARD);
  } catch {
    return [];
  }
}

export function addLeaderboardEntry(entry: RunRecord, storage: StorageLike | null = defaultStorage()): LeaderboardEntry[] {
  if (!storage) return [entry];
  try {
    const list = loadLeaderboard(storage);
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, MAX_LEADERBOARD);
    storage.setItem(LEADERBOARD_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch {
    return [entry];
  }
}

/** Record a finished run: save best (if better) and add to leaderboard. Returns updated leaderboard. */
export function recordRun(state: GameState, mode: Mode, date: string, storage: StorageLike | null = defaultStorage()): { record: RunRecord; best: RunRecord | null; leaderboard: LeaderboardEntry[] } {
  const record = recordFromState(state, mode, date);
  saveBest(record, storage);
  const leaderboard = addLeaderboardEntry(record, storage);
  return { record, best: loadBest(storage), leaderboard };
}
