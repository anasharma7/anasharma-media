// Runtime for the Dusk Atlas pieces: one shared animation clock, one shared
// grain tile, lazy first paints. Kept apart from VisualGallery.tsx so the
// daily runs that add pieces there never have to touch it.

import { rng, Rand } from './dusk';

export type Pointer = { x: number; y: number; active: boolean };
export type Piece = {
  id: string;
  label: string;
  layout: 'hero' | 'portrait' | 'wide';
  /** Still pieces render once (and again on cursor move if interactive). */
  still?: boolean;
  interactive?: boolean;
  /** Python-rendered stills (scripts/art/dusk_atlas.py) are plain images. */
  src?: string;
  /** Lighter copy of `src` for the grid; the full print loads when you step inside. */
  tile?: string;
  /** Set on pictures a visitor hung themselves (kept in their own browser). */
  visitor?: boolean;
  setup?: (w: number, h: number, r: Rand) => any;
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, s: any, p: Pointer) => void;
};

/* ───────── grain: one small tile, painted once, repeated everywhere ───────── */

let grainTile: HTMLCanvasElement | null = null;
function getGrain() {
  if (grainTile) return grainTile;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const g = c.getContext('2d');
  if (g) {
    const img = g.createImageData(c.width, c.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 18;
    }
    g.putImageData(img, 0, 0);
  }
  grainTile = c;
  return c;
}

/* ───────── one clock for every live canvas ───────── */

type Ticker = { fps: number; last: number; tick: (dt: number) => void };
const tickers = new Set<Ticker>();
let clockRaf = 0;

function loop(now: number) {
  tickers.forEach((k) => {
    const gap = now - k.last;
    // Small slack so a 30fps piece doesn't drop to 20 on a 60Hz screen.
    if (gap < 1000 / k.fps - 4) return;
    const dt = k.last ? Math.min(gap / 1000, 0.05) : 0.016;
    k.last = now;
    k.tick(dt);
  });
  // clockRaf stays set while ticking, so a piece that joins mid-loop
  // doesn't start a second loop.
  clockRaf = tickers.size ? requestAnimationFrame(loop) : 0;
}

function addTicker(k: Ticker) {
  tickers.add(k);
  if (!clockRaf) clockRaf = requestAnimationFrame(loop);
}
function removeTicker(k: Ticker) {
  tickers.delete(k);
  if (!tickers.size && clockRaf) {
    cancelAnimationFrame(clockRaf);
    clockRaf = 0;
  }
}

/* ───────── first paints wait for idle time, one at a time ───────── */

const idleQueue: (() => void)[] = [];
let idleBusy = false;
const ric: (cb: () => void) => void =
  typeof window !== 'undefined' && 'requestIdleCallback' in window
    ? (cb) => (window as any).requestIdleCallback(cb, { timeout: 400 })
    : (cb) => setTimeout(cb, 16);

function drainIdle() {
  const job = idleQueue.shift();
  if (!job) {
    idleBusy = false;
    return;
  }
  job();
  ric(drainIdle);
}
function whenIdle(job: () => void) {
  idleQueue.push(job);
  if (!idleBusy) {
    idleBusy = true;
    ric(drainIdle);
  }
}

/* ───────── mount a piece onto a canvas ───────── */

export type StageOptions = {
  seed: number;
  /** Frame cap while visible. Grid tiles breathe at 30, the walk-in view at 60. */
  fps?: number;
  /** Max device pixel ratio. Lower keeps big animated canvases cheap. */
  maxDpr?: number;
  /** Paint straight away instead of waiting for idle time. */
  eager?: boolean;
};

export function mountPiece(canvas: HTMLCanvasElement, piece: Piece, opts: StageOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !piece.draw || !piece.setup) return () => {};
  const draw = piece.draw;
  const setup = piece.setup;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animated = !piece.still && !reduceMotion;
  const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr ?? 1.5);
  const pointer: Pointer = { x: 0, y: 0, active: false };

  let w = 0;
  let h = 0;
  let state: any = null;
  let pattern: CanvasPattern | null = null;
  let t = 0;
  let near = false;
  let visible = false;
  let started = false;
  let dead = false;
  let pending = 0;

  function paint() {
    if (!ctx || !state || w === 0 || h === 0) return;
    ctx.save();
    draw(ctx, w, h, t, state, pointer);
    ctx.restore();
    if (!pattern) pattern = ctx.createPattern(getGrain(), 'repeat');
    if (pattern) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function size() {
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === w && rect.height === h) return;
    w = rect.width;
    h = rect.height;
    if (w === 0 || h === 0) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state = setup(w, h, rng(opts.seed));
    paint();
  }

  const ticker: Ticker = {
    fps: opts.fps ?? 30,
    last: 0,
    tick: (dt) => {
      t += dt;
      paint();
    },
  };

  function syncClock() {
    if (dead) return;
    const run = started && visible && animated;
    if (run && !tickers.has(ticker)) {
      ticker.last = 0;
      addTicker(ticker);
    } else if (!run && tickers.has(ticker)) {
      removeTicker(ticker);
    }
  }

  function start() {
    if (started || dead) return;
    started = true;
    size();
    syncClock();
  }

  const ro = new ResizeObserver(() => started && size());
  ro.observe(canvas);

  // Two rings: "near" (a screen away) queues the first paint for idle time,
  // "visible" runs the clock.
  const ioNear = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting && !near) {
        near = true;
        if (opts.eager) start();
        else whenIdle(start);
      }
    },
    { rootMargin: '600px 0px' }
  );
  const ioSeen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started) start();
    syncClock();
  });
  ioNear.observe(canvas);
  ioSeen.observe(canvas);

  const repaintStill = () => {
    if (animated || tickers.has(ticker) || !piece.interactive || pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      paint();
    });
  };
  const onMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
    repaintStill();
  };
  const onLeave = () => {
    pointer.active = false;
    repaintStill();
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);

  return () => {
    dead = true;
    removeTicker(ticker);
    cancelAnimationFrame(pending);
    ro.disconnect();
    ioNear.disconnect();
    ioSeen.disconnect();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
  };
}

export const newSeed = () => Math.floor(Math.random() * 1e9);

/** Run `tick` on the shared clock. Returns a stop function. */
export function onFrame(tick: (dt: number) => void, fps = 60) {
  const k: Ticker = { fps, last: 0, tick };
  addTicker(k);
  return () => removeTicker(k);
}
