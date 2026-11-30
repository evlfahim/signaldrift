import { describe, it, expect } from 'vitest';
import { mulberry32, hashString, formatLocalDate, dailySeed, rngForDate, randInt, randFloat, pick } from './rng';

describe('mulberry32', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('produces values in [0, 1)', () => {
    const rng = mulberry32(1234);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('differs across seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('matches known mulberry32 sequence for seed 0', () => {
    const rng = mulberry32(0);
    expect(rng()).toBeCloseTo(0.26642920868471265, 12);
    expect(rng()).toBeCloseTo(0.0003297457005828619, 12);
  });
});

describe('hashString', () => {
  it('is deterministic and 32-bit', () => {
    expect(hashString('signaldrift:2026-11-30')).toBe(hashString('signaldrift:2026-11-30'));
    const h = hashString('test');
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(0xffffffff);
  });

  it('differs for different strings', () => {
    expect(hashString('a')).not.toBe(hashString('b'));
  });
});

describe('daily seed', () => {
  it('formats local date as YYYY-MM-DD', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatLocalDate(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('is stable for a given date', () => {
    const d = new Date(2026, 10, 30, 15, 30);
    expect(dailySeed(d)).toBe(dailySeed(new Date(2026, 10, 30, 0, 0)));
    expect(dailySeed(d)).toBe(dailySeed(new Date(2026, 10, 30, 23, 59)));
  });

  it('changes across days', () => {
    expect(dailySeed(new Date(2026, 10, 30))).not.toBe(dailySeed(new Date(2026, 10, 31)));
  });

  it('rngForDate is deterministic', () => {
    const d = new Date(2026, 10, 30);
    const a = rngForDate(d);
    const b = rngForDate(d);
    expect(a()).toBe(b());
  });
});

describe('helpers', () => {
  it('randInt stays in range', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const v = randInt(rng, 3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('randFloat stays in range', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const v = randFloat(rng, 1.5, 2.5);
      expect(v).toBeGreaterThanOrEqual(1.5);
      expect(v).toBeLessThan(2.5);
    }
  });

  it('pick returns an element of the array', () => {
    const rng = mulberry32(7);
    const arr = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) expect(arr).toContain(pick(rng, arr));
  });
});
