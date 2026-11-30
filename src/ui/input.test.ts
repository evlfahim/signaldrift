import { describe, it, expect } from 'vitest';
import { keyVector, pointerVector, mergeInput } from './input';

describe('keyVector', () => {
  it('maps WASD and arrows', () => {
    expect(keyVector(new Set(['w']))).toEqual({ dx: 0, dy: -1 });
    expect(keyVector(new Set(['arrowright']))).toEqual({ dx: 1, dy: 0 });
    expect(keyVector(new Set(['a', 's']))).toEqual({ dx: -1, dy: 1 });
  });
  it('returns zero for empty set', () => {
    expect(keyVector(new Set())).toEqual({ dx: 0, dy: 0 });
  });
});

describe('pointerVector', () => {
  it('returns zero inside deadzone', () => {
    expect(pointerVector({ x: 5, y: 5 }, { x: 0, y: 0 }, 10)).toEqual({ dx: 0, dy: 0 });
  });
  it('points toward pointer', () => {
    const v = pointerVector({ x: 30, y: 40 }, { x: 0, y: 0 });
    expect(v.dx).toBe(30); expect(v.dy).toBe(40);
  });
  it('returns zero when no pointer', () => {
    expect(pointerVector(null, { x: 0, y: 0 })).toEqual({ dx: 0, dy: 0 });
  });
});

describe('mergeInput', () => {
  it('keyboard wins when non-zero', () => {
    expect(mergeInput({ dx: 1, dy: 0 }, { dx: 0, dy: 1 })).toEqual({ dx: 1, dy: 0 });
  });
  it('falls back to pointer', () => {
    expect(mergeInput({ dx: 0, dy: 0 }, { dx: 0, dy: 1 })).toEqual({ dx: 0, dy: 1 });
  });
});
