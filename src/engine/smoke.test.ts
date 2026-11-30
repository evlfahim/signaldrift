import { describe, it, expect } from 'vitest';
import { createGame, update, snapshot, type GameState } from './sim';

function stepToward(state: GameState, dt = 1 / 60, maxSteps = 60 * 130): GameState {
  const dx = state.receiver.pos.x - state.player.pos.x;
  const dy = state.receiver.pos.y - state.player.pos.y;
  for (let i = 0; i < maxSteps && state.status === 'playing'; i++) {
    const d = Math.hypot(state.receiver.pos.x - state.player.pos.x, state.receiver.pos.y - state.player.pos.y);
    update(state, d > 0 ? { dx: dx / d, dy: dy / d } : { dx: 0, dy: 0 }, dt);
  }
  return state;
}

describe('end-to-end sim smoke', () => {
  it('spawns a valid initial state', () => {
    const s = createGame(12345);
    expect(s.status).toBe('playing');
    expect(s.integrity).toBe(s.config.integrityMax);
    expect(s.player.pos.x).toBeGreaterThan(0);
    expect(s.receiver.pos.x).toBeGreaterThan(0);
    expect(s.noiseBlocks.length).toBe(s.config.noiseBlockCount);
    expect(s.burstZones.length).toBe(s.config.burstZoneCount);
    const d = Math.hypot(s.receiver.pos.x - s.player.pos.x, s.receiver.pos.y - s.player.pos.y);
    expect(d).toBeGreaterThan(0);
  });

  it('steps deterministically and reaches the receiver (win)', () => {
    const a = createGame(777);
    const b = createGame(777);
    stepToward(a);
    stepToward(b);
    expect(a.status).toBe('won');
    expect(a.endReason).toBe('receiver');
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(a.time).toBeGreaterThan(0);
    expect(a.time).toBeLessThanOrEqual(a.config.duration);
  });

  it('loses by integrity when idle (decay without movement)', () => {
    const s = createGame(42);
    for (let i = 0; i < 60 * 130 && s.status === 'playing'; i++) {
      update(s, { dx: 0, dy: 0 }, 1 / 60);
    }
    expect(s.status).toBe('lost');
    expect(['integrity', 'time']).toContain(s.endReason);
  });

  it('snapshot is serializable and stable across steps', () => {
    const s = createGame(99);
    update(s, { dx: 1, dy: -1 }, 1 / 60);
    const snap = snapshot(s);
    const json = JSON.parse(JSON.stringify(snap));
    expect(json.seed).toBe(99);
    expect(json.status).toBe('playing');
    expect(typeof json.time).toBe('number');
  });
});
