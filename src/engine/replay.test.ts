import { describe, it, expect } from 'vitest';
import { createGame, update, type GameState } from './sim';
import { createRunLog, recordDiff, createReplay, serializeReplay, deserializeReplay, shareSummary, encodeShareCode, decodeShareCode, parseSeedInput } from './replay';
import { recordFromState, type RunRecord } from './storage';

function finishedState(): GameState {
  const s = createGame(42);
  // run until end
  let guard = 0;
  while (s.status === 'playing' && guard++ < 10000) update(s, { dx: 0, dy: -1 }, 0.05);
  return s;
}

describe('run log', () => {
  it('records events across a run', () => {
    const s = createGame(7);
    const log = createRunLog(7, 'standard');
    let prev = { ...s, stats: { ...s.stats }, status: s.status, time: s.time, endReason: s.endReason } as GameState;
    let guard = 0;
    while (s.status === 'playing' && guard++ < 5000) {
      update(s, { dx: 0.3, dy: -0.9 }, 0.05);
      recordDiff(log, prev, s);
      prev = { ...s, stats: { ...s.stats }, status: s.status, time: s.time, endReason: s.endReason } as GameState;
    }
    expect(log.events.length).toBeGreaterThan(0);
    expect(log.events.some((e) => e.type === 'end')).toBe(true);
  });

  it('is deterministic for the same seed', () => {
    const run = () => {
      const s = createGame(99);
      const log = createRunLog(99, 'standard');
      let prev = { ...s, stats: { ...s.stats }, status: s.status, time: s.time, endReason: s.endReason } as GameState;
      let guard = 0;
      while (s.status === 'playing' && guard++ < 5000) {
        update(s, { dx: 0.2, dy: -0.8 }, 0.05);
        recordDiff(log, prev, s);
        prev = { ...s, stats: { ...s.stats }, status: s.status, time: s.time, endReason: s.endReason } as GameState;
      }
      return log.events;
    };
    expect(run()).toEqual(run());
  });
});

describe('replay snapshot', () => {
  it('round-trips through JSON', () => {
    const s = finishedState();
    const log = createRunLog(s.seed, 'standard');
    const r = createReplay(s, 'standard', log);
    const back = deserializeReplay(serializeReplay(r));
    expect(back).not.toBeNull();
    expect(back!.seed).toBe(s.seed);
    expect(back!.mode).toBe('standard');
    expect(back!.state).toEqual(r.state);
    expect(back!.log).toEqual(r.log);
  });

  it('rejects invalid JSON and wrong version', () => {
    expect(deserializeReplay('not json')).toBeNull();
    expect(deserializeReplay('{"version":2,"seed":1,"state":{},"log":[]}')).toBeNull();
    expect(deserializeReplay('{"version":1,"seed":"x","state":{},"log":[]}')).toBeNull();
  });
});

describe('share summary', () => {
  const rec: RunRecord = {
    seed: 12345, mode: 'standard', status: 'won', endReason: 'receiver',
    time: 42, integrity: 55.4, multiplier: 2, pickupsCollected: 7, noiseHits: 1, burstHits: 2,
    score: 177, date: '2026-11-30', timestamp: 0,
  };

  it('formats a readable summary', () => {
    const s = shareSummary(rec);
    expect(s).toContain('WON');
    expect(s).toContain('seed 12345');
    expect(s).toContain('score 177');
  });

  it('encodes and decodes share code', () => {
    const code = encodeShareCode(rec);
    const back = decodeShareCode(code);
    expect(back).not.toBeNull();
    expect(back!.seed).toBe(12345);
    expect(back!.status).toBe('won');
    expect(back!.score).toBe(177);
  });

  it('rejects malformed share codes', () => {
    expect(decodeShareCode('garbage')).toBeNull();
    expect(decodeShareCode('SD1-!!-std-W-10')).toBeNull();
  });

  it('recordFromState feeds share summary', () => {
    const s = finishedState();
    const r = recordFromState(s, 'standard', '2026-11-30', 0);
    expect(shareSummary(r)).toContain(r.seed.toString());
  });
});

describe('parseSeedInput', () => {
  it('parses a bare numeric seed', () => {
    expect(parseSeedInput('12345')).toEqual({ seed: 12345 });
  });
  it('parses a share code and maps mode', () => {
    const code = encodeShareCode({ seed: 12345, mode: 'overload', status: 'won', endReason: null, time: 1, integrity: 50, multiplier: 1, pickupsCollected: 1, noiseHits: 0, burstHits: 0, score: 10, date: '2026-11-30', timestamp: 0 });
    const parsed = parseSeedInput(code);
    expect(parsed?.seed).toBe(12345);
    expect(parsed?.mode).toBe('overload');
  });
  it('rejects garbage', () => {
    expect(parseSeedInput('nope')).toBeNull();
    expect(parseSeedInput('')).toBeNull();
  });
});
