/** Canvas 2D renderer for SignalDrift. Pure drawing, no game logic. */
import type { GameState } from '../engine/sim';

export interface RenderOptions {
  reducedMotion: boolean;
  time: number; // wall-clock seconds for ambient animation
}

// Signal-network palette
const PALETTE = {
  bg: '#070b16',
  grid: 'rgba(110,150,255,0.07)',
  gridMajor: 'rgba(110,150,255,0.12)',
  receiverCore: '#a7ffd0',
  receiverRing: '#5fffb0',
  player: '#5fd0ff',
  playerCore: '#d6f3ff',
  green: '#4dff9d',
  gold: '#ffd75e',
  pink: '#ff6ad5',
  noise: '#ff7a5a',
  burst: '#ff5ac8',
  trail: '#50ffaa',
  hudBg: 'rgba(8,12,26,0.88)',
  hudText: '#9fd8ff',
  hudGold: '#ffd75e',
};

export function drawGame(ctx: CanvasRenderingContext2D, state: GameState, opts: RenderOptions): void {
  const { width, height } = state.config;
  // Background with subtle radial vignette
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);
  const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.75);
  vig.addColorStop(0, 'rgba(30,50,110,0.10)');
  vig.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Grid (minor + major)
  const grid = 48;
  ctx.lineWidth = 1;
  for (let x = grid; x < width; x += grid) {
    ctx.strokeStyle = x % (grid * 4) === 0 ? PALETTE.gridMajor : PALETTE.grid;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = grid; y < height; y += grid) {
    ctx.strokeStyle = y % (grid * 4) === 0 ? PALETTE.gridMajor : PALETTE.grid;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }

  // Burst zones — static noise rings
  for (const z of state.burstZones) {
    const pulse = z.bursting
      ? (opts.reducedMotion ? 0.3 : 0.26 + 0.12 * Math.sin(opts.time * 10))
      : 0.07;
    ctx.beginPath();
    ctx.arc(z.pos.x, z.pos.y, z.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,90,200,${pulse})`;
    ctx.fill();
    ctx.strokeStyle = z.bursting ? 'rgba(255,140,225,0.85)' : 'rgba(255,140,225,0.28)';
    ctx.lineWidth = z.bursting ? 2.5 : 1.5;
    ctx.setLineDash(z.bursting ? [] : [6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (z.bursting) {
      // static tick marks
      ctx.strokeStyle = 'rgba(255,180,235,0.7)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + opts.time * 2;
        const r0 = z.radius * 0.55;
        const r1 = z.radius * 0.85;
        ctx.beginPath();
        ctx.moveTo(z.pos.x + Math.cos(a) * r0, z.pos.y + Math.sin(a) * r0);
        ctx.lineTo(z.pos.x + Math.cos(a) * r1, z.pos.y + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  }

  // Trail — fading signal path
  for (const t of state.trail) {
    const a = Math.max(0, 1 - t.age / state.config.trailFade);
    ctx.beginPath();
    ctx.arc(t.pos.x, t.pos.y, 1 + 4 * a, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(80,255,170,${0.38 * a})`;
    ctx.fill();
  }

  // Receiver — glowing node
  const r = state.receiver;
  const glow = opts.reducedMotion ? 1 : 1 + 0.12 * Math.sin(opts.time * 4);
  const grad = ctx.createRadialGradient(r.pos.x, r.pos.y, 2, r.pos.x, r.pos.y, r.radius * 2.6 * glow);
  grad.addColorStop(0, 'rgba(120,255,190,0.85)');
  grad.addColorStop(0.4, 'rgba(80,220,160,0.32)');
  grad.addColorStop(1, 'rgba(80,220,160,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, r.radius * 2.6 * glow, 0, Math.PI * 2); ctx.fill();
  // radiating rings
  if (!opts.reducedMotion) {
    const ringPhase = (opts.time * 0.8) % 1;
    ctx.strokeStyle = `rgba(120,255,190,${0.35 * (1 - ringPhase)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, r.radius + ringPhase * 26, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, r.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#123a2a'; ctx.fill();
  ctx.strokeStyle = PALETTE.receiverRing; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.receiverCore; ctx.fill();

  // Pickups — network nodes with kind-specific glyphs
  for (const p of state.pickups) {
    const bob = opts.reducedMotion ? 0 : Math.sin(opts.time * 3 + p.id) * 2;
    const color = p.kind === 'green' ? PALETTE.green : p.kind === 'gold' ? PALETTE.gold : PALETTE.pink;
    const y = p.pos.y + bob;
    ctx.beginPath(); ctx.arc(p.pos.x, y, p.radius * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = p.kind === 'green' ? 'rgba(77,255,157,0.18)' : p.kind === 'gold' ? 'rgba(255,215,94,0.18)' : 'rgba(255,106,213,0.18)';
    ctx.fill();
    ctx.beginPath(); ctx.arc(p.pos.x, y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
    // glyph
    ctx.fillStyle = '#0b1020';
    ctx.font = `700 ${Math.round(p.radius * 1.1)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'green' ? '+' : p.kind === 'gold' ? '♥' : '!', p.pos.x, y + 0.5);
  }

  // Noise blocks — drifting static shards
  for (const b of state.noiseBlocks) {
    ctx.save();
    ctx.translate(b.pos.x, b.pos.y);
    ctx.rotate(opts.reducedMotion ? 0 : b.age * 0.8);
    ctx.fillStyle = 'rgba(255,122,90,0.9)';
    ctx.fillRect(-b.radius * 0.7, -b.radius * 0.7, b.radius * 1.4, b.radius * 1.4);
    ctx.strokeStyle = 'rgba(255,190,160,0.95)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(-b.radius * 0.7, -b.radius * 0.7, b.radius * 1.4, b.radius * 1.4);
    // static ticks
    ctx.strokeStyle = 'rgba(255,220,200,0.8)';
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.35, 0); ctx.lineTo(b.radius * 0.35, 0);
    ctx.moveTo(0, -b.radius * 0.35); ctx.lineTo(0, b.radius * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Player — signal pulse
  const p = state.player;
  const pulse = opts.reducedMotion ? 1 : 1 + 0.15 * Math.sin(opts.time * 6);
  ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, (p.radius + 8) * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(95,208,255,0.16)'; ctx.fill();
  ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.player; ctx.fill();
  ctx.strokeStyle = PALETTE.playerCore; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
}

export function drawHud(ctx: CanvasRenderingContext2D, state: GameState, modeLabel: string, seed: number): void {
  const { width } = state.config;
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, width, 46);
  ctx.strokeStyle = 'rgba(110,150,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 46.5); ctx.lineTo(width, 46.5); ctx.stroke();

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`SIGNALDRIFT · ${modeLabel} · seed ${seed}`, 12, 23);

  const integrity = Math.max(0, state.integrity);
  const barW = Math.min(220, width * 0.28);
  const barX = width - barW - 170;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(barX, 12, barW, 22);
  const pct = integrity / state.config.integrityMax;
  ctx.fillStyle = pct > 0.5 ? PALETTE.green : pct > 0.25 ? PALETTE.gold : '#ff6a6a';
  ctx.fillRect(barX, 12, barW * pct, 22);
  ctx.fillStyle = '#0b1020';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(integrity)}%`, barX + barW / 2, 23);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`×${state.multiplier.toFixed(2)}`, width - 100, 23);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 13px system-ui, sans-serif';
  const remain = Math.max(0, state.config.duration - state.time);
  ctx.fillText(`${Math.floor(remain / 60)}:${String(Math.floor(remain % 60)).padStart(2, '0')}`, width - 12, 23);
}

export function drawOverlay(ctx: CanvasRenderingContext2D, state: GameState, paused: boolean): void {
  const { width, height } = state.config;
  if (!paused && state.status === 'playing') return;
  ctx.fillStyle = 'rgba(5,8,18,0.74)';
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
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(sub, width / 2, height / 2 + 22);
}
