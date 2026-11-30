/** Input helpers for the SignalDrift UI shell (pure, testable). */
import type { InputState } from '../engine/sim';

export type KeySet = ReadonlySet<string>;

const KEY_MAP: Record<string, [number, number]> = {
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
};

/** Convert a set of pressed keys (lowercase) into a normalized-ish input vector. */
export function keyVector(keys: KeySet): InputState {
  let dx = 0;
  let dy = 0;
  for (const k of keys) {
    const v = KEY_MAP[k];
    if (v) {
      dx += v[0];
      dy += v[1];
    }
  }
  return { dx, dy };
}

/** Vector from player toward a pointer position (in logical canvas coords). */
export function pointerVector(
  pointer: { x: number; y: number } | null,
  player: { x: number; y: number },
  deadzone = 6,
): InputState {
  if (!pointer) return { dx: 0, dy: 0 };
  const dx = pointer.x - player.x;
  const dy = pointer.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < deadzone) return { dx: 0, dy: 0 };
  return { dx, dy };
}

/** Merge keyboard and pointer input (keyboard wins if non-zero). */
export function mergeInput(kb: InputState, ptr: InputState): InputState {
  if (Math.hypot(kb.dx, kb.dy) > 0) return kb;
  return ptr;
}
