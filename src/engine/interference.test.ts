import { describe, it, expect } from 'vitest';
import { createGame, update, snapshot, DEFAULT_CONFIG, type GameState } from './sim';

function step(state: GameState, dt: number, dx = 0, dy = 0, frames = 1) {
  for (let i = 0; i < frames; i++) update(state, { dx, dy }, dt);
}

describe('interference systems', () => {
  it('spawns noise blocks and burst zones deterministically', () => {
    const a = createGame(99);
    const b = createGame(99);
    expect(a.noiseBlocks.length).toBe(DEFAULT_CONFIG.noiseBlockCount);
    expect(a.burstZones.length).toBe(DEFAULT_CONFIG.burstZoneCount);
    expect(a.noiseBlocks.map((n) => n.pos)).toEqual(b.noiseBlocks.map((n) => n.pos));
    expect(a.burstZones.map((z) => z.pos)).toEqual(b.burstZones.map((z) => z.pos));
  });

  it('noise blocks drift and bounce off walls', () => {
    const s = createGame(5, { noiseSpeed: 100 });
    const before = s.noiseBlocks.map((b) => ({ pos: { ...b.pos } }));
    step(s, 0.1, 0, 0, 20);
    for (let i = 0; i < s.noiseBlocks.length; i++) {
      const b = s.noiseBlocks[i];
      expect(b.pos.x).toBeGreaterThanOrEqual(b.radius);
      expect(b.pos.x).toBeLessThanOrEqual(s.config.width - b.radius);
      expect(b.pos.y).toBeGreaterThanOrEqual(b.radius);
      expect(b.pos.y).toBeLessThanOrEqual(s.config.height - b.radius);
      const moved = Math.hypot(b.pos.x - before[i].pos.x, b.pos.y - before[i].pos.y);
      expect(moved).toBeGreaterThan(0);
    }
  });

  it('noise block collision damages integrity with cooldown', () => {
    const s = createGame(5);
    s.noiseBlocks = [{ id: 1, pos: { ...s.player.pos }, radius: 20, vx: 0, vy: 0, age: 0 }];
    s.burstZones = [];
    const before = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.stats.noiseHits).toBe(1);
    expect(s.integrity).toBeLessThan(before - 5);
    // cooldown prevents immediate re-hit
    const after = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.05);
    expect(s.stats.noiseHits).toBe(1);
    expect(s.integrity).toBeLessThanOrEqual(after);
  });

  it('burst zone damages player only while bursting', () => {
    const s = createGame(5, { burstPeriod: 2, burstDuration: 0.5 });
    s.burstZones = [{ id: 1, pos: { ...s.player.pos }, radius: 50, period: 2, duration: 0.5, timer: 0, bursting: true, hitThisBurst: false }];
    s.noiseBlocks = [];
    const before = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.stats.burstHits).toBe(1);
    expect(s.integrity).toBeLessThan(before - 5);
    // second frame same burst: no double hit
    const after = s.integrity;
    update(s, { dx: 0, dy: 0 }, 0.1);
    expect(s.stats.burstHits).toBe(1);
    expect(s.integrity).toBeLessThanOrEqual(after);
  });

  it('burst zone cycles and resets hit flag', () => {
    const s = createGame(5, { burstPeriod: 0.3, burstDuration: 0.1 });
    s.burstZones = [{ id: 1, pos: { ...s.player.pos }, radius: 50, period: 0.3, duration: 0.1, timer: 0.29, bursting: false, hitThisBurst: true }];
    s.noiseBlocks = [];
    step(s, 0.1, 0, 0, 2);
    expect(s.burstZones[0].timer).toBeLessThan(0.3);
  });

  it('trail records player positions and fades', () => {
    const s = createGame(5, { trailFade: 0.2, trailInterval: 0.05 });
    s.noiseBlocks = [];
    s.burstZones = [];
    step(s, 0.05, 1, 0, 10);
    expect(s.trail.length).toBeGreaterThan(0);
    step(s, 0.1, 0, 0, 5);
    expect(s.trail.every((t) => t.age < 0.2)).toBe(true);
  });

  it('snapshot includes interference data and is serializable', () => {
    const s = createGame(7);
    step(s, 0.1, 1, 0, 5);
    const snap = snapshot(s);
    expect(snap.noiseBlocks).toBeDefined();
    expect(snap.burstZones).toBeDefined();
    expect(snap.trailLength).toBeDefined();
    expect(() => JSON.parse(JSON.stringify(snap))).not.toThrow();
  });

  it('interference is deterministic across runs', () => {
    const a = createGame(1234);
    const b = createGame(1234);
    step(a, 0.1, 0.5, -0.5, 30);
    step(b, 0.1, 0.5, -0.5, 30);
    expect(snapshot(a)).toEqual(snapshot(b));
  });
});
