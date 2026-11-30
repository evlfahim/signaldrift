/** SignalDrift UI shell: responsive canvas, HUD, pause/restart, keyboard + pointer. */
import { createGameForMode, MODE_ORDER, MODES, isMode, type Mode } from '../engine/modes';
import { dailySeed, formatLocalDate } from '../engine/rng';
import { update, type GameState } from '../engine/sim';
import { recordRun, loadBest, loadLeaderboard } from '../engine/storage';
import { createRunLog, recordDiff, createReplay, shareSummary, encodeShareCode, parseSeedInput, type RunLog } from '../engine/replay';
import { keyVector, mergeInput, pointerVector } from './input';
import { drawGame, drawHud, drawOverlay } from './render';

export interface UiOptions {
  root: HTMLElement;
  seed?: number;
  mode?: Mode;
}

export class SignalDriftApp {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private mode: Mode;
  private seed: number;
  private paused = false;
  private keys = new Set<string>();
  private pointer: { x: number; y: number } | null = null;
  private raf = 0;
  private lastTs = 0;
  private reducedMotion = false;
  private modeButtons: HTMLButtonElement[] = [];
  private seedLabel: HTMLElement;
  private seedInput!: HTMLInputElement;
  private seedError!: HTMLElement;
  private statusLabel: HTMLElement;
  private onModeChange?: (mode: Mode) => void;
  private bestLabel: HTMLElement;
  private boardLabel: HTMLElement;
  private recordedForRun = false;
  private log: RunLog = createRunLog(0, 'standard');
  private shareLine = '';

  constructor(opts: UiOptions) {
    this.root = opts.root;
    this.mode = opts.mode && isMode(opts.mode) ? opts.mode : 'standard';
    this.seed = opts.seed ?? dailySeed();
    this.state = createGameForMode(this.mode, this.seed);
    this.log = createRunLog(this.seed, this.mode);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.root.innerHTML = '';
    this.root.className = 'sd-root';

    const header = document.createElement('header');
    header.className = 'sd-header';
    const title = document.createElement('h1');
    title.className = 'sd-title';
    title.textContent = 'SignalDrift';
    header.appendChild(title);

    const seedBox = document.createElement('div');
    seedBox.className = 'sd-seed';
    this.seedLabel = document.createElement('span');
    this.seedLabel.className = 'sd-seed-text';
    seedBox.appendChild(this.seedLabel);
    const seedForm = document.createElement('form');
    seedForm.className = 'sd-seed-form';
    seedForm.setAttribute('aria-label', 'Load a seed or share code');
    this.seedInput = document.createElement('input');
    this.seedInput.type = 'text';
    this.seedInput.className = 'sd-seed-input';
    this.seedInput.placeholder = 'Paste seed or share code…';
    this.seedInput.setAttribute('aria-label', 'Seed or share code');
    this.seedInput.autocomplete = 'off';
    this.seedInput.spellcheck = false;
    const applyBtn = document.createElement('button');
    applyBtn.type = 'submit';
    applyBtn.className = 'sd-btn sd-seed-apply';
    applyBtn.textContent = 'Load';
    seedForm.appendChild(this.seedInput);
    seedForm.appendChild(applyBtn);
    seedForm.addEventListener('submit', (e) => { e.preventDefault(); this.applySeedInput(); });
    seedBox.appendChild(seedForm);
    this.seedError = document.createElement('div');
    this.seedError.className = 'sd-seed-error';
    this.seedError.setAttribute('role', 'alert');
    seedBox.appendChild(this.seedError);
    header.appendChild(seedBox);

    const modeRow = document.createElement('div');
    modeRow.className = 'sd-modes';
    for (const m of MODE_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sd-mode-btn';
      btn.textContent = MODES[m].label;
      btn.dataset.mode = m;
      btn.addEventListener('click', () => this.setMode(m));
      this.modeButtons.push(btn);
      modeRow.appendChild(btn);
    }
    header.appendChild(modeRow);

    const controls = document.createElement('div');
    controls.className = 'sd-controls';
    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'sd-btn';
    pauseBtn.textContent = 'Pause';
    pauseBtn.addEventListener('click', () => this.togglePause());
    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'sd-btn';
    restartBtn.textContent = 'Restart';
    restartBtn.addEventListener('click', () => this.restart());
    controls.appendChild(pauseBtn);
    controls.appendChild(restartBtn);
    header.appendChild(controls);

    this.statusLabel = document.createElement('div');
    this.statusLabel.className = 'sd-status';

    const board = document.createElement('div');
    board.className = 'sd-board';
    this.bestLabel = document.createElement('div');
    this.bestLabel.className = 'sd-best';
    this.boardLabel = document.createElement('div');
    this.boardLabel.className = 'sd-board-list';
    board.appendChild(this.bestLabel);
    board.appendChild(this.boardLabel);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sd-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'SignalDrift game canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not supported');
    this.ctx = ctx;

    this.root.appendChild(header);
    this.root.appendChild(this.canvas);
    this.root.appendChild(this.statusLabel);
    this.root.appendChild(board);

    this.bindEvents();
    this.resize();
    this.refreshChrome();
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', (e) => { this.reducedMotion = e.matches; });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === 'p' || k === 'escape') { this.togglePause(); return; }
    if (k === 'r') { this.restart(); return; }
    this.keys.add(k);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onResize = (): void => this.resize();

  private canvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = this.state.config.width / rect.width;
    const sy = this.state.config.height / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointer = this.canvasPoint(e);
    if (this.paused) this.togglePause();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.buttons > 0 || e.pointerType === 'mouse') this.pointer = this.canvasPoint(e);
  };

  private onPointerUp = (): void => {
    this.pointer = null;
  };

  private resize(): void {
    const cfg = this.state.config;
    const parent = this.canvas.parentElement;
    const maxW = parent ? parent.clientWidth : window.innerWidth;
    const maxH = Math.max(320, window.innerHeight - 160);
    const aspect = cfg.width / cfg.height;
    let cssW = Math.min(maxW, 1100);
    let cssH = cssW / aspect;
    if (cssH > maxH) { cssH = maxH; cssW = cssH * aspect; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cfg.width * dpr);
    this.canvas.height = Math.round(cfg.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private setMode(mode: Mode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.restart();
    this.onModeChange?.(mode);
  }

  private togglePause(): void {
    if (this.state.status !== 'playing') return;
    this.paused = !this.paused;
    this.refreshChrome();
  }

  private restart(): void {
    this.state = createGameForMode(this.mode, this.seed);
    this.paused = false;
    this.keys.clear();
    this.pointer = null;
    this.recordedForRun = false;
    this.log = createRunLog(this.seed, this.mode);
    this.shareLine = '';
    this.resize();
    this.refreshChrome();
  }

  private recordFinishedRun(): void {
    if (this.recordedForRun) return;
    if (this.state.status === 'playing') return;
    this.recordedForRun = true;
    const date = formatLocalDate(new Date());
    const { best } = recordRun(this.state, this.mode, date);
    const replay = createReplay(this.state, this.mode, this.log);
    void replay;
    if (best) {
      this.shareLine = `${shareSummary(best)} · ${encodeShareCode(best)}`;
    }
  }

  private refreshBoard(): void {
    const best = loadBest();
    const board = loadLeaderboard();
    this.bestLabel.textContent = best ? `Best: ${best.score} pts · ${best.mode} · ${best.status} (seed ${best.seed})` : 'Best: —';
    this.boardLabel.textContent = board.length
      ? 'Leaderboard: ' + board.slice(0, 5).map((e, i) => `${i + 1}. ${e.score} (${e.mode})`).join('  ')
      : 'Leaderboard: —';
  }

  private applySeedInput(): void {
    const parsed = parseSeedInput(this.seedInput.value);
    if (!parsed) {
      this.seedError.textContent = 'Invalid seed or share code.';
      return;
    }
    this.seedError.textContent = '';
    if (parsed.mode && parsed.mode !== this.mode) {
      this.mode = parsed.mode;
      this.onModeChange?.(this.mode);
    }
    this.seed = parsed.seed;
    this.seedInput.value = '';
    this.restart();
  }

  private refreshChrome(): void {
    const date = formatLocalDate(new Date());
    this.seedLabel.textContent = `Seed ${this.seed} · ${date}`;
    for (const btn of this.modeButtons) {
      btn.classList.toggle('is-active', btn.dataset.mode === this.mode);
    }
    const s = this.state;
    if (s.status === 'won') this.statusLabel.textContent = 'Signal received! Press R to play again.';
    else if (s.status === 'lost') this.statusLabel.textContent = `Transmission ended (${s.endReason ?? 'unknown'}). Press R to retry.`;
    else if (this.paused) this.statusLabel.textContent = 'Paused.';
    else this.statusLabel.textContent = 'Guide the signal to the receiver.';
    this.refreshBoard();
    if (this.shareLine) {
      this.boardLabel.textContent += `\nShare: ${this.shareLine}`;
    }
  }

  private tick = (ts: number): void => {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000 || 0);
    this.lastTs = ts;
    if (!this.paused && this.state.status === 'playing') {
      const kb = keyVector(this.keys);
      const ptr = pointerVector(this.pointer, this.state.player.pos);
      const prev = { ...this.state, stats: { ...this.state.stats }, status: this.state.status, time: this.state.time, endReason: this.state.endReason } as GameState;
      update(this.state, mergeInput(kb, ptr), dt);
      recordDiff(this.log, prev, this.state);
      if (this.state.status !== 'playing') { this.recordFinishedRun(); this.refreshChrome(); }
    }
    drawGame(this.ctx, this.state, { reducedMotion: this.reducedMotion, time: ts / 1000 });
    drawHud(this.ctx, this.state, MODES[this.mode].label, this.seed);
    drawOverlay(this.ctx, this.state, this.paused);
    this.raf = requestAnimationFrame(this.tick);
  };

  getState(): GameState { return this.state; }
  getSeed(): number { return this.seed; }
  getMode(): Mode { return this.mode; }
  setOnModeChange(cb: (mode: Mode) => void): void { this.onModeChange = cb; }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
  }
}

export function mountSignalDrift(root: HTMLElement, opts: { seed?: number; mode?: Mode } = {}): SignalDriftApp {
  return new SignalDriftApp({ root, ...opts });
}
