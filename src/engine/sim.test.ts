import { describe, it, expect } from 'vitest';
import { createGame, update, snapshot, DEFAULT_CONFIG, type GameState } from './sim';

function step(state: GameState, dt: number, dx = 0, dy = 0, frames = 1) {
  for (let i = 0; i < frames; i++) update(state, { dx, dy }, dt);
}

describe('core simulation', () => {
  it('is deterministic for the same seed', () => {
    const a = createGame(123);
    const b = createGame(123);
    step(a, 0.1, 1, -1, 50);
    step(b, 0.1, 1, -1, 50);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it('decays integrity over time', () => {
    const s = createGame(1);
    const before = s.integrity;
    step(s, 0.5, 0, 0, 10);
    expect(s.integrity).toBeLessThan(before);
  });

  it('decays faster at higher multiplier', () => {
    const s = createGame(1);
    s.multiplier = 3;
    const before = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.1);
    const decay = before - s.integrity;
    const expected = (DEFAULT_CONFIG.baseDecay + 2 * DEFAULT_CONFIG.decayPerMultiplier) * 0.1;
    expect(decay).toBeCloseTo(expected, 5);
  });

  it('loses when integrity hits zero', () => {
    const s = createGame(1, { baseDecay: 100 });
    step(s, 0.5, 0, 0, 10);
    expect(s.status).toBe('lost');
    expect(s.endReason).toBe('integrity');
  });

  it('loses when time runs out', () => {
    const s = createGame(1, { duration: 1, baseDecay: 0.01 });
    step(s, 0.1, 0, 0, 15);
    expect(s.status).toBe('lost');
    expect(s.endReason).toBe('time');
  });

  it('wins when player reaches receiver', () => {
    const s = createGame(1);
    s.player.pos = { ...s.receiver.pos };
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.status).toBe('won');
    expect(s.endReason).toBe('receiver');
  });

  it('clamps player inside bounds', () => {
    const s = createGame(1);
    step(s, 0.1, -1, -1, 200);
    expect(s.player.pos.x).toBeGreaterThanOrEqual(s.player.radius);
    expect(s.player.pos.y).toBeGreaterThanOrEqual(s.player.radius);
  });

  it('green pickup increases multiplier', () => {
    const s = createGame(1);
    s.pickups = [{ id: 999, kind: 'green', pos: { ...s.player.pos }, radius: 9, age: 0 }];
    const before = s.multiplier;
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.multiplier).toBeGreaterThan(before);
    expect(s.stats.greens).toBe(1);
  });

  it('gold pickup restores integrity', () => {
    const s = createGame(1);
    s.integrity = 50;
    s.pickups = [{ id: 999, kind: 'gold', pos: { ...s.player.pos }, radius: 9, age: 0 }];
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.integrity).toBeGreaterThan(50);
    expect(s.stats.golds).toBe(1);
  });

  it('pink pickup damages integrity', () => {
    const s = createGame(1);
    s.integrity = 80;
    s.pickups = [{ id: 999, kind: 'pink', pos: { ...s.player.pos }, radius: 9, age: 0 }];
    const before = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.integrity).toBeLessThan(before - 10);
    expect(s.stats.pinks).toBe(1);
  });

  it('spawns pickups deterministically', () => {
    const a = createGame(42);
    const b = createGame(42);
    step(a, 0.5, 0, 0, 10);
    step(b, 0.5, 0, 0, 10);
    expect(a.pickups.map((p) => p.kind)).toEqual(b.pickups.map((p) => p.kind));
    expect(a.pickups.map((p) => p.pos)).toEqual(b.pickups.map((p) => p.pos));
  });

  it('snapshot is JSON-serializable', () => {
    const s = createGame(7);
    step(s, 0.1, 1, 0, 5);
    const json = JSON.stringify(snapshot(s));
    expect(() => JSON.parse(json)).not.toThrow();
  });
});

describe('receiver distance', () => {
  it('enforces minimum receiver distance across seeds', () => {
    const diagonal = Math.hypot(DEFAULT_CONFIG.width, DEFAULT_CONFIG.height);
    const minDist = Math.min(0.6 * diagonal, Math.max(...[[60,60],[DEFAULT_CONFIG.width-60,60],[60,DEFAULT_CONFIG.height-60],[DEFAULT_CONFIG.width-60,DEFAULT_CONFIG.height-60]].map(([x,y]) => Math.hypot(x - DEFAULT_CONFIG.width/2, y - (DEFAULT_CONFIG.height-70)))));
    for (let seed = 1; seed <= 50; seed++) {
      const s = createGame(seed);
      const d = Math.hypot(s.receiver.pos.x - s.player.pos.x, s.receiver.pos.y - s.player.pos.y);
      expect(d).toBeGreaterThanOrEqual(minDist - 1e-6);
    }
  });
});
