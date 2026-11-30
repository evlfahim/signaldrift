/** Canvas 2D renderer for SignalDrift. Pure drawing, no game logic. */
import type { GameState } from '../engine/sim';

export interface RenderOptions {
  reducedMotion: boolean;
  time: number; // wall-clock seconds for ambient animation
}

export function drawGame(ctx: CanvasRenderingContext2D, state: GameState, opts: RenderOptions): void {
  const { width, height } = state.config;
  // Background
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, width, height);
  // Grid
  ctx.strokeStyle = 'rgba(120,160,255,0.06)';
  ctx.lineWidth = 1;
  const grid = 48;
  for (let x = grid; x < width; x += grid) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = grid; y < height; y += grid) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }

  // Burst zones
  for (const z of state.burstZones) {
    const pulse = z.bursting ? 0.28 + 0.12 * Math.sin(opts.time * 10) : 0.08;
    ctx.beginPath();
    ctx.arc(z.pos.x, z.pos.y, z.radius, 0, Math.PI * 2);
    ctx.fillStyle = z.bursting ? `rgba(255,90,200,${pulse})` : `rgba(255,90,200,${pulse})`;
    ctx.fill();
    ctx.strokeStyle = z.bursting ? 'rgba(255,120,220,0.8)' : 'rgba(255,120,220,0.25)';
    ctx.lineWidth = z.bursting ? 2 : 1;
    ctx.stroke();
  }

  // Trail
  for (const t of state.trail) {
    const a = Math.max(0, 1 - t.age / state.config.trailFade);
    ctx.beginPath();
    ctx.arc(t.pos.x, t.pos.y, 4 * a + 1, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(80,255,170,${0.35 * a})`;
    ctx.fill();
  }

  // Receiver
  const r = state.receiver;
  const glow = opts.reducedMotion ? 1 : 1 + 0.12 * Math.sin(opts.time * 4);
  const grad = ctx.createRadialGradient(r.pos.x, r.pos.y, 2, r.pos.x, r.pos.y, r.radius * 2.4 * glow);
  grad.addColorStop(0, 'rgba(120,255,190,0.85)');
  grad.addColorStop(0.4, 'rgba(80,220,160,0.35)');
  grad.addColorStop(1, 'rgba(80,220,160,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, r.radius * 2.4 * glow, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, r.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#123a2a'; ctx.fill();
  ctx.strokeStyle = '#5fffb0'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#a7ffd0'; ctx.fill();

  // Pickups
  for (const p of state.pickups) {
    const bob = opts.reducedMotion ? 0 : Math.sin(opts.time * 3 + p.id) * 2;
    const color = p.kind === 'green' ? '#4dff9d' : p.kind === 'gold' ? '#ffd75e' : '#ff6ad5';
    ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y + bob, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // Noise blocks
  for (const b of state.noiseBlocks) {
    ctx.save();
    ctx.translate(b.pos.x, b.pos.y);
    ctx.rotate(b.age * 0.8);
    ctx.fillStyle = 'rgba(255,120,90,0.85)';
    ctx.fillRect(-b.radius * 0.7, -b.radius * 0.7, b.radius * 1.4, b.radius * 1.4);
    ctx.strokeStyle = 'rgba(255,180,150,0.9)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(-b.radius * 0.7, -b.radius * 0.7, b.radius * 1.4, b.radius * 1.4);
    ctx.restore();
  }

  // Player
  const p = state.player;
  ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, p.radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(90,200,255,0.18)'; ctx.fill();
  ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#5fd0ff'; ctx.fill();
  ctx.strokeStyle = '#d6f3ff'; ctx.lineWidth = 2; ctx.stroke();
}

export function drawHud(ctx: CanvasRenderingContext2D, state: GameState, modeLabel: string, seed: number): void {
  const { width } = state.config;
  ctx.fillStyle = 'rgba(8,12,26,0.85)';
  ctx.fillRect(0, 0, width, 44);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`SIGNALDRIFT · ${modeLabel} · seed ${seed}`, 12, 22);

  const integrity = Math.max(0, state.integrity);
  const barW = 220;
  const barX = width - barW - 170;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(barX, 12, barW, 20);
  const pct = integrity / state.config.integrityMax;
  ctx.fillStyle = pct > 0.5 ? '#4dff9d' : pct > 0.25 ? '#ffd75e' : '#ff6a6a';
  ctx.fillRect(barX, 12, barW * pct, 20);
  ctx.fillStyle = '#0b1020';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(integrity)}%`, barX + barW / 2, 22);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`×${state.multiplier.toFixed(2)}`, width - 100, 22);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '600 13px system-ui, sans-serif';
  const remain = Math.max(0, state.config.duration - state.time);
  ctx.fillText(`${Math.floor(remain / 60)}:${String(Math.floor(remain % 60)).padStart(2, '0')}`, width - 12, 22);
}

export function drawOverlay(ctx: CanvasRenderingContext2D, state: GameState, paused: boolean): void {
  const { width, height } = state.config;
  if (!paused && state.status === 'playing') return;
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '700 42px system-ui, sans-serif';
  let title = 'PAUSED';
  let sub = 'Press P or tap to resume';
  if (state.status === 'won') { title = 'SIGNAL RECEIVED'; sub = 'Press R to restart'; }
  else if (state.status === 'lost') {
    title = state.endReason === 'time' ? 'TRANSMISSION ENDED' : 'SIGNAL LOST';
    sub = 'Press R to restart';
  }
  ctx.fillText(title, width / 2, height / 2 - 20);
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(sub, width / 2, height / 2 + 22);
}
