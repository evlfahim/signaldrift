/** Run log, replay snapshot, and shareable summary for SignalDrift. */
import { snapshot, type GameState } from './sim';
import type { Mode } from './modes';
import type { RunRecord } from './storage';

export type LogEventType = 'pickup' | 'noise' | 'burst' | 'end';

export interface LogEvent {
  t: number;
  type: LogEventType;
  kind?: string;      // pickup kind
  reason?: string;    // end reason
  status?: 'won' | 'lost';
}

export interface RunLog {
  seed: number;
  mode: Mode;
  events: LogEvent[];
}

export function createRunLog(seed: number, mode: Mode): RunLog {
  return { seed, mode, events: [] };
}

/** Diff two consecutive states and append events to the log. */
export function recordDiff(log: RunLog, prev: GameState, next: GameState): RunLog {
  const dt = next.time - prev.time;
  if (dt < 0) return log;
  const t = next.time;
  const d = next.stats;
  const p = prev.stats;
  if (d.greens > p.greens) {
    for (let i = 0; i < d.greens - p.greens; i++) log.events.push({ t, type: 'pickup', kind: 'green' });
  }
  if (d.golds > p.golds) {
    for (let i = 0; i < d.golds - p.golds; i++) log.events.push({ t, type: 'pickup', kind: 'gold' });
  }
  if (d.pinks > p.pinks) {
    for (let i = 0; i < d.pinks - p.pinks; i++) log.events.push({ t, type: 'pickup', kind: 'pink' });
  }
  if (d.noiseHits > p.noiseHits) {
    for (let i = 0; i < d.noiseHits - p.noiseHits; i++) log.events.push({ t, type: 'noise' });
  }
  if (d.burstHits > p.burstHits) {
    for (let i = 0; i < d.burstHits - p.burstHits; i++) log.events.push({ t, type: 'burst' });
  }
  if (prev.status === 'playing' && next.status !== 'playing') {
    log.events.push({ t, type: 'end', status: next.status, reason: next.endReason ?? undefined });
  }
  return log;
}

/** Full replay snapshot: everything needed to restore/verify a run. */
export interface ReplaySnapshot {
  version: 1;
  seed: number;
  mode: Mode;
  state: Record<string, unknown>;
  log: LogEvent[];
}

export function createReplay(state: GameState, mode: Mode, log: RunLog): ReplaySnapshot {
  return { version: 1, seed: state.seed, mode, state: snapshot(state), log: log.events.map((e) => ({ ...e })) };
}

export function serializeReplay(r: ReplaySnapshot): string {
  return JSON.stringify(r);
}

export function deserializeReplay(json: string): ReplaySnapshot | null {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    const r = parsed as ReplaySnapshot;
    if (r.version !== 1) return null;
    if (typeof r.seed !== 'number') return null;
    if (!r.state || typeof r.state !== 'object') return null;
    if (!Array.isArray(r.log)) return null;
    return r;
  } catch {
    return null;
  }
}

/** Human-readable shareable summary of a finished run. */
export function shareSummary(record: RunRecord): string {
  const outcome = record.status === 'won' ? 'WON' : 'LOST';
  const reason = record.endReason ? ` (${record.endReason})` : '';
  return `SignalDrift ${record.date} · ${record.mode} · seed ${record.seed} · ${outcome}${reason} · score ${record.score} · ${record.pickupsCollected} pickups · ${Math.round(record.integrity)} integrity`;
}

/** Compact one-line replay code: seed + mode + status + score. */
export function encodeShareCode(record: RunRecord): string {
  const outcome = record.status === 'won' ? 'W' : 'L';
  return `SD1-${record.seed.toString(36)}-${record.mode.slice(0, 3)}-${outcome}-${record.score}`;
}

export function decodeShareCode(code: string): { seed: number; mode: string; status: 'won' | 'lost'; score: number } | null {
  const m = /^SD1-([0-9a-z]+)-([a-z]{3})-([WL])-(\d+)$/.exec(code.trim());
  if (!m) return null;
  const seed = parseInt(m[1], 36);
  if (!Number.isFinite(seed)) return null;
  return { seed, mode: m[2], status: m[3] === 'W' ? 'won' : 'lost', score: parseInt(m[4], 10) };
}

/** Parse a pasted seed or share code into a seed (and optional mode). */
export function parseSeedInput(text: string): { seed: number; mode?: Mode } | null {
  const t = text.trim();
  if (!t) return null;
  const code = decodeShareCode(t);
  if (code) {
    const modeMap: Record<string, Mode> = { cal: 'calm', sta: 'standard', ove: 'overload' };
    const mode = modeMap[code.mode];
    return { seed: code.seed, ...(mode ? { mode } : {}) };
  }
  if (/^\d+$/.test(t)) {
    const n = parseInt(t, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 0xffffffff) return { seed: n };
  }
  return null;
}
