import { describe, it, expect } from 'vitest';
import { MODES, MODE_ORDER, resolveConfig, createGameForMode, isMode } from './modes';
import { DEFAULT_CONFIG } from './sim';

describe('difficulty modes', () => {
  it('has calm/standard/overload in order', () => {
    expect(MODE_ORDER).toEqual(['calm', 'standard', 'overload']);
    for (const m of MODE_ORDER) expect(MODES[m].id).toBe(m);
  });

  it('standard resolves to defaults', () => {
    expect(resolveConfig('standard')).toEqual(DEFAULT_CONFIG);
  });

  it('calm is strictly easier than overload on every difficulty axis', () => {
    const calm = resolveConfig('calm');
    const over = resolveConfig('overload');
    expect(calm.duration).toBeGreaterThan(over.duration);
    expect(calm.baseDecay).toBeLessThan(over.baseDecay);
    expect(calm.decayPerMultiplier).toBeLessThan(over.decayPerMultiplier);
    expect(calm.noiseBlockCount).toBeLessThan(over.noiseBlockCount);
    expect(calm.noiseSpeed).toBeLessThan(over.noiseSpeed);
    expect(calm.noiseDamage).toBeLessThan(over.noiseDamage);
    expect(calm.burstZoneCount).toBeLessThan(over.burstZoneCount);
    expect(calm.burstPeriod).toBeGreaterThan(over.burstPeriod);
    expect(calm.burstDuration).toBeLessThan(over.burstDuration);
    expect(calm.burstDamage).toBeLessThan(over.burstDamage);
    expect(calm.spawnInterval).toBeGreaterThan(over.spawnInterval);
    expect(calm.maxPickups).toBeGreaterThan(over.maxPickups);
  });

  it('standard sits between calm and overload', () => {
    const calm = resolveConfig('calm');
    const std = resolveConfig('standard');
    const over = resolveConfig('overload');
    expect(std.baseDecay).toBeGreaterThan(calm.baseDecay);
    expect(std.baseDecay).toBeLessThan(over.baseDecay);
    expect(std.noiseBlockCount).toBeGreaterThan(calm.noiseBlockCount);
    expect(std.noiseBlockCount).toBeLessThan(over.noiseBlockCount);
    expect(std.duration).toBeLessThan(calm.duration);
    expect(std.duration).toBeGreaterThan(over.duration);
  });

  it('createGameForMode produces a playing game with mode config', () => {
    const g = createGameForMode('overload', 1234);
    expect(g.status).toBe('playing');
    expect(g.config.noiseBlockCount).toBe(MODES.overload.overrides.noiseBlockCount);
    expect(g.noiseBlocks.length).toBe(g.config.noiseBlockCount);
    expect(g.burstZones.length).toBe(g.config.burstZoneCount);
  });

  it('isMode guards unknown values', () => {
    expect(isMode('calm')).toBe(true);
    expect(isMode('nope')).toBe(false);
    expect(isMode(undefined)).toBe(false);
  });

  it('resolveConfig throws on unknown mode', () => {
    // @ts-expect-error testing runtime guard
    expect(() => resolveConfig('bogus')).toThrow();
  });
});
