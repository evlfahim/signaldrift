import { describe, it, expect } from 'vitest';
import { createGame } from '../engine/sim';
import { drawGame, drawHud, drawOverlay } from './render';

function stubCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => {} };
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
    fillRect: () => {}, strokeRect: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {},
    arc: () => {}, fill: () => {}, stroke: () => {}, save: () => {}, restore: () => {},
    translate: () => {}, rotate: () => {}, setLineDash: () => {},
    createRadialGradient: () => grad,
    fillText: () => {},
  } as unknown as CanvasRenderingContext2D;
}

describe('render smoke', () => {
  it('draws game, hud and overlay without throwing', () => {
    const state = createGame(12345);
    const ctx = stubCtx();
    drawGame(ctx, state, { reducedMotion: false, time: 1.2 });
    drawGame(ctx, state, { reducedMotion: true, time: 1.2 });
    drawHud(ctx, state, 'Standard', 12345);
    drawOverlay(ctx, state, false);
    state.status = 'won';
    drawOverlay(ctx, state, false);
    state.status = 'lost';
    drawOverlay(ctx, state, true);
  });
});
