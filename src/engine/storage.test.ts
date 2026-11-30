import { describe, it, expect } from 'vitest';
import { createGameForMode } from './modes';
import { update } from './sim';
import {
  BEST_KEY, LEADERBOARD_KEY, MAX_LEADERBOARD,
  scoreRun, recordFromState, loadBest, saveBest, loadLeaderboard, addLeaderboardEntry, recordRun,
  type RunRecord,
} from './storage';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    _map: map,
  };
}

function finishedState(seed = 42) {
  const s = createGameForMode('standard', seed);
  // force loss by zeroing integrity
  s.integrity = 0.01;
  update(s, { dx: 0, dy: 0 }, 0.1);
  return s;
}

describe('storage', () => {
  it('scoreRun rewards wins and integrity', () => {
    const s = createGameForMode('standard', 1);
    s.status = 'won';
    s.integrity = 50;
    s.stats.pickupsCollected = 3;
    expect(scoreRun(s)).toBe(3 * 10 + 100 + 50);
  });

  it('recordFromState builds a record', () => {
    const s = finishedState();
    const r = recordFromState(s, 'standard', '2026-11-30', 123);
    expect(r.seed).toBe(42);
    expect(r.mode).toBe('standard');
    expect(r.status).toBe('lost');
    expect(r.date).toBe('2026-11-30');
    expect(r.timestamp).toBe(123);
    expect(r.score).toBe(scoreRun(s));
  });

  it('saveBest keeps the higher score', () => {
    const st = memStorage();
    const r1: RunRecord = { ...recordFromState(finishedState(1), 'standard', '2026-11-30', 1), score: 10 };
    const r2: RunRecord = { ...recordFromState(finishedState(2), 'standard', '2026-11-30', 2), score: 20 };
    const r3: RunRecord = { ...recordFromState(finishedState(3), 'standard', '2026-11-30', 3), score: 5 };
    saveBest(r1, st);
    saveBest(r2, st);
    saveBest(r3, st);
    expect(loadBest(st)?.score).toBe(20);
  });

  it('leaderboard sorts desc and trims to MAX', () => {
    const st = memStorage();
    for (let i = 0; i < MAX_LEADERBOARD + 5; i++) {
      const r = recordFromState(finishedState(i), 'standard', '2026-11-30', i);
      r.score = i;
      addLeaderboardEntry(r, st);
    }
    const list = loadLeaderboard(st);
    expect(list.length).toBe(MAX_LEADERBOARD);
    for (let i = 1; i < list.length; i++) expect(list[i - 1].score).toBeGreaterThanOrEqual(list[i].score);
    expect(list[0].score).toBe(MAX_LEADERBOARD + 4);
  });

  it('graceful failure: null storage and throwing storage', () => {
    expect(loadBest(null)).toBeNull();
    expect(loadLeaderboard(null)).toEqual([]);
    expect(saveBest(recordFromState(finishedState(), 'standard', '2026-11-30'), null)).toBe(false);
    const throwing = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
    };
    expect(loadBest(throwing)).toBeNull();
    expect(loadLeaderboard(throwing)).toEqual([]);
    expect(saveBest(recordFromState(finishedState(), 'standard', '2026-11-30'), throwing)).toBe(false);
    expect(addLeaderboardEntry(recordFromState(finishedState(), 'standard', '2026-11-30'), throwing).length).toBe(1);
  });

  it('graceful failure: corrupt JSON', () => {
    const st = memStorage();
    st._map.set(BEST_KEY, 'not json');
    st._map.set(LEADERBOARD_KEY, '{"nope":true}');
    expect(loadBest(st)).toBeNull();
    expect(loadLeaderboard(st)).toEqual([]);
  });

  it('recordRun saves best and leaderboard', () => {
    const st = memStorage();
    const s = finishedState(7);
    const { best, leaderboard } = recordRun(s, 'standard', '2026-11-30', st);
    expect(best?.seed).toBe(7);
    expect(leaderboard.length).toBe(1);
    expect(leaderboard[0].score).toBe(scoreRun(s));
  });
});
