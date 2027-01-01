'use client';

import { useEffect, useRef, useState } from 'react';
import { DUSK, rng, Rand } from './dusk';

// Mixmedia Studio · "Dusk Atlas"
// A surrealist series: impossible horizons at the hour between day and night.
// Visual only. Some pieces are stills, some breathe. Click any piece to
// re-dream it with a new seed. Labels live in aria-label only.

type Pointer = { x: number; y: number; active: boolean };
type Piece = {
  id: string;
  label: string;
  layout: 'hero' | 'portrait' | 'wide';
  /** Still pieces render once (and again on cursor move if interactive). */
  still?: boolean;
  interactive?: boolean;
  /** Python-rendered stills (scripts/art/dusk_atlas.py) are plain images. */
  src?: string;
  setup?: (w: number, h: number, r: Rand) => any;
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, s: any, p: Pointer) => void;
};

/* ───────── shared painting helpers ───────── */

function vgrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function duskSky(ctx: CanvasRenderingContext2D, w: number, horizon: number) {
  ctx.fillStyle = vgrad(ctx, 0, horizon, [
    [0, DUSK.night],
    [0.45, DUSK.violet],
    [0.8, DUSK.rose],
    [1, DUSK.apricot],
  ]);
  ctx.fillRect(0, 0, w, horizon);
}

function stars(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, r: Rand) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.25 + r() * 0.6;
    ctx.fillStyle = DUSK.moon;
    const s = r() < 0.92 ? 1 : 2;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

function ridge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  freq: number,
  phase: number,
  fill: string | CanvasGradient
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 4; x += 4) {
    const y =
      baseY +
      Math.sin(x * freq + phase) * amp +
      Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha = 0.9) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const puffs: [number, number, number][] = [
    [0, 0, 1],
    [0.9, 0.15, 0.75],
    [-0.85, 0.2, 0.7],
    [0.4, -0.35, 0.65],
    [-0.35, -0.3, 0.6],
  ];
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(x - s * 1.35, y + s * 0.15, s * 2.7, s * 0.4);
  ctx.globalAlpha = 1;
}

function stone(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, tilt: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.45, rx * 0.1, 0, 0, rx * 1.1);
  g.addColorStop(0, DUSK.sand);
  g.addColorStop(0.55, DUSK.clay);
  g.addColorStop(1, DUSK.ink);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function checkerFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hz: number,
  vpx: number,
  a: string = DUSK.sand,
  b: string = DUSK.clay,
  rows = 14,
  cols = 16
) {
  for (let i = 0; i < rows; i++) {
    const y0 = hz + (h - hz) * Math.pow(i / rows, 2);
    const y1 = hz + (h - hz) * Math.pow((i + 1) / rows, 2);
    const k0 = (y0 - hz) / (h - hz);
    const k1 = (y1 - hz) / (h - hz);
    for (let j = -cols; j < cols; j++) {
      const u0 = (j / cols) * w * 2.2;
      const u1 = ((j + 1) / cols) * w * 2.2;
      ctx.fillStyle = Math.abs(i + j) % 2 === 0 ? a : b;
      ctx.beginPath();
      ctx.moveTo(vpx + u0 * k0, y0);
      ctx.lineTo(vpx + u1 * k0, y0);
      ctx.lineTo(vpx + u1 * k1, y1);
      ctx.lineTo(vpx + u0 * k1, y1);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/* ───────── the series ───────── */

const PIECES: Piece[] = [
  {
    id: 'melting-sun',
    label: 'Melting sun: a dusk sun slowly dripping into a violet sea, a stone island floating above the horizon',
    layout: 'hero',
    setup: (w, h, r) => ({
      drips: Array.from({ length: 9 }, () => ({ off: (r() - 0.5) * 1.4, len: r(), speed: 0.15 + r() * 0.25, drop: -1 })),
      isle: { x: 0.15 + r() * 0.2, y: 0.28 + r() * 0.12, s: 0.6 + r() * 0.5 },
      shimmer: Array.from({ length: 70 }, () => ({ y: r(), x: r(), w: 0.02 + r() * 0.1, ph: r() * 6 })),
      clouds: Array.from({ length: 4 }, () => ({ x: r(), y: 0.08 + r() * 0.3, s: 18 + r() * 30, v: 0.004 + r() * 0.008 })),
      st: Array.from({ length: 80 }, () => [r() * w, r() * h * 0.35, r()]),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const hz = h * 0.6;
      duskSky(ctx, w, hz);
      for (const [x, y, a] of s.st) {
        ctx.globalAlpha = a * 0.5 * (0.6 + 0.4 * Math.sin(t * 2 + a * 10));
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(x, y, 1.2, 1.2);
      }
      ctx.globalAlpha = 1;
      for (const c of s.clouds) {
        const cx = (((c.x + t * c.v) % 1.3) - 0.15) * w;
        cloud(ctx, cx, c.y * h, c.s, DUSK.rose, 0.35);
      }
      // sun
      const sx = w * 0.5 + (p.active ? (p.x - w / 2) * 0.08 : 0);
      const sr = Math.min(w, h) * 0.22;
      const halo = ctx.createRadialGradient(sx, hz, sr * 0.6, sx, hz, sr * 2.6);
      halo.addColorStop(0, 'rgba(242,166,90,0.45)');
      halo.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, hz - sr, 0, hz);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(0.5, DUSK.apricot);
      sg.addColorStop(1, DUSK.rose);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, hz, sr, Math.PI, 0);
      ctx.fill();
      ctx.restore();
      // sea
      ctx.fillStyle = vgrad(ctx, hz, h, [
        [0, DUSK.violet],
        [1, DUSK.night],
      ]);
      ctx.fillRect(0, hz, w, h - hz);
      // drips: the sun melts straight down into the water
      for (const d of s.drips) {
        const dx = sx + d.off * sr;
        const grow = ((t * d.speed + d.len) % 1);
        const L = grow * (h - hz) * 0.55;
        const g = ctx.createLinearGradient(0, hz, 0, hz + L);
        g.addColorStop(0, DUSK.apricot);
        g.addColorStop(1, 'rgba(217,108,117,0)');
        ctx.fillStyle = g;
        const wdt = 3 + (1 - Math.abs(d.off)) * 5;
        ctx.fillRect(dx - wdt / 2, hz, wdt, L);
        ctx.fillStyle = DUSK.apricot;
        ctx.globalAlpha = 1 - grow;
        ctx.beginPath();
        ctx.ellipse(dx, hz + L, wdt * 0.7, wdt, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // reflection shimmer
      for (const m of s.shimmer) {
        const yy = hz + m.y * (h - hz);
        const spread = 0.12 + m.y * 0.35;
        const xx = sx + (m.x - 0.5) * w * spread * 2 + Math.sin(t * 1.5 + m.ph) * 6;
        ctx.globalAlpha = (1 - m.y) * 0.5;
        ctx.fillStyle = m.ph > 3 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(xx, yy, m.w * w * (1 - m.y * 0.5), 1.5);
      }
      ctx.globalAlpha = 1;
      // floating island
      const ix = s.isle.x * w;
      const iy = s.isle.y * h + Math.sin(t * 0.6) * 6;
      const is = s.isle.s * Math.min(w, h) * 0.12;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(ix - is, iy);
      ctx.quadraticCurveTo(ix, iy - is * 0.35, ix + is, iy);
      ctx.lineTo(ix + is * 0.2, iy + is * 1.3);
      ctx.lineTo(ix - is * 0.15, iy + is * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(ix + is * 0.25, iy - is * 0.9, 2, is * 0.75);
      ctx.beginPath();
      ctx.arc(ix + is * 0.26, iy - is * 0.95, is * 0.28, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'door',
    label: 'Night door: a free-standing door in the dusk desert opens onto a different, starlit sky',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({ r, starSeed: Math.floor(r() * 1e9), dx: 0.3 + r() * 0.25, spheres: Array.from({ length: 3 }, () => [r(), r(), r()]) }),
    draw: (ctx, w, h, _t, s, p) => {
      const hz = h * 0.62;
      duskSky(ctx, w, hz);
      ctx.fillStyle = vgrad(ctx, hz, h, [
        [0, DUSK.clay],
        [1, DUSK.sand],
      ]);
      ctx.fillRect(0, hz, w, h - hz);
      const dw = w * 0.26;
      const dh = h * 0.42;
      const x0 = s.dx * w;
      const yb = hz + (h - hz) * 0.45;
      // long shadow raking to the right
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.moveTo(x0, yb);
      ctx.lineTo(x0 + dw, yb);
      ctx.lineTo(x0 + dw + w * 0.55, yb + h * 0.1);
      ctx.lineTo(x0 + w * 0.55, yb + h * 0.1);
      ctx.closePath();
      ctx.fill();
      // the other sky
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, yb - dh, dw, dh);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, yb - dh, yb, [
        [0, DUSK.ink],
        [1, DUSK.night],
      ]);
      ctx.fillRect(x0, yb - dh, dw, dh);
      // the other sky sits deeper than the frame: it slides with the cursor
      const px = p.active ? (p.x - w / 2) * -0.12 : 0;
      const py = p.active ? (p.y - h / 2) * -0.08 : 0;
      ctx.translate(px, py);
      stars(ctx, w, h, 160, rng(s.starSeed));
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(x0 + dw * 0.62, yb - dh * 0.72, dw * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(x0 + dw * 0.7, yb - dh * 0.76, dw * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // frame
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 6;
      ctx.strokeRect(x0, yb - dh, dw, dh);
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(x0 + 3, yb - dh + 3, 3, dh - 3);
      // spheres resting on the sand
      for (const [a, b, c] of s.spheres) {
        const sx = w * (0.1 + a * 0.8);
        const sy = hz + (h - hz) * (0.6 + b * 0.35);
        const sr = 6 + c * 16;
        ctx.fillStyle = 'rgba(18,11,25,0.35)';
        ctx.beginPath();
        ctx.ellipse(sx + sr * 1.8, sy + sr * 0.85, sr * 2.2, sr * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        const g = ctx.createRadialGradient(sx - sr * 0.4, sy - sr * 0.4, 1, sx, sy, sr);
        g.addColorStop(0, DUSK.moon);
        g.addColorStop(1, DUSK.rose);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    id: 'stones',
    label: 'Levitation: stones hovering above a mirror-still sea, each perfectly reflected',
    layout: 'portrait',
    still: true,
    setup: (w, h, r) => ({
      stones: Array.from({ length: 4 + Math.floor(r() * 3) }, () => ({
        x: 0.12 + r() * 0.76,
        y: 0.12 + r() * 0.4,
        rx: 14 + r() * 38,
        k: 0.55 + r() * 0.25,
        tilt: (r() - 0.5) * 0.5,
      })),
      clouds: Array.from({ length: 3 }, () => [r() * w, h * (0.08 + r() * 0.25), 16 + r() * 26]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.66;
      ctx.fillStyle = vgrad(ctx, 0, hz, [
        [0, DUSK.sky],
        [0.7, DUSK.moon],
        [1, DUSK.sand],
      ]);
      ctx.fillRect(0, 0, w, hz);
      for (const [x, y, sz] of s.clouds) cloud(ctx, x, y, sz, DUSK.moon, 0.85);
      const paint = () => {
        for (const st of s.stones) stone(ctx, st.x * w, st.y * h, st.rx, st.rx * st.k, st.tilt);
      };
      paint();
      // mirror sea: flip everything above the horizon
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hz, w, h - hz);
      ctx.clip();
      ctx.translate(0, hz * 2);
      ctx.scale(1, -1);
      ctx.fillStyle = vgrad(ctx, 0, hz, [
        [0, DUSK.violet],
        [0.7, DUSK.sky],
        [1, DUSK.sand],
      ]);
      ctx.fillRect(0, 0, w, hz);
      for (const [x, y, sz] of s.clouds) cloud(ctx, x, y, sz, DUSK.moon, 0.5);
      paint();
      ctx.restore();
      ctx.fillStyle = 'rgba(61,42,92,0.25)';
      ctx.fillRect(0, hz, w, h - hz);
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(0, hz - 0.5, w, 1);
    },
  },
  {
    id: 'ladder',
    label: 'Moon ladder: a lone figure at the foot of a ladder leaning on an enormous moon',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({ r, mx: 0.5 + r() * 0.12, ph: [r() * 6, r() * 6, r() * 6] }),
    draw: (ctx, w, h, _t, s) => {
      const r: Rand = s.r;
      ctx.fillStyle = vgrad(ctx, 0, h, [
        [0, DUSK.ink],
        [0.6, DUSK.night],
        [1, DUSK.violet],
      ]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.7, 220, r);
      const mx = s.mx * w;
      const my = h * 0.26;
      const mr = w * 0.27;
      const glow = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 1.9);
      glow.addColorStop(0, 'rgba(255,244,220,0.25)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(1, DUSK.sand);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(217,108,117,0.18)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(mx + (r() - 0.5) * mr * 1.3, my + (r() - 0.5) * mr * 1.3, mr * (0.05 + r() * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
      ridge(ctx, w, h, h * 0.74, 14, 0.012, s.ph[0], DUSK.violet);
      ridge(ctx, w, h, h * 0.82, 10, 0.018, s.ph[1], DUSK.night);
      ridge(ctx, w, h, h * 0.9, 8, 0.025, s.ph[2], DUSK.ink);
      // ladder from the dune to the rim of the moon
      const bx = w * 0.3;
      const by = h * 0.9;
      const tx = mx - mr * 0.75;
      const ty = my + mr * 0.55;
      const nx = (ty - by) / Math.hypot(tx - bx, ty - by);
      const ny = -(tx - bx) / Math.hypot(tx - bx, ty - by);
      const gap = 7;
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx - nx * gap, by - ny * gap);
      ctx.lineTo(tx - nx * gap, ty - ny * gap);
      ctx.moveTo(bx + nx * gap, by + ny * gap);
      ctx.lineTo(tx + nx * gap, ty + ny * gap);
      for (let i = 1; i < 18; i++) {
        const k = i / 18;
        const x = bx + (tx - bx) * k;
        const y = by + (ty - by) * k;
        ctx.moveTo(x - nx * gap, y - ny * gap);
        ctx.lineTo(x + nx * gap, y + ny * gap);
      }
      ctx.stroke();
      // tiny figure
      ctx.fillStyle = DUSK.moon;
      const fx = bx - 22;
      const fy = by - 2;
      ctx.fillRect(fx - 2, fy - 14, 4, 12);
      ctx.beginPath();
      ctx.arc(fx, fy - 17, 3, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'cloud-room',
    label: 'Weather indoors: clouds drifting slowly through an empty room with a window onto the sea',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      clouds: Array.from({ length: 6 }, () => ({ x: r(), y: 0.2 + r() * 0.45, s: 14 + r() * 26, v: 0.006 + r() * 0.012 })),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const vx = w * 0.5 + (p.active ? (p.x - w / 2) * 0.1 : 0);
      const vy = h * 0.48 + (p.active ? (p.y - h / 2) * 0.1 : 0);
      const bw = w * 0.42;
      const bh = h * 0.46;
      const L = vx - bw / 2;
      const R = vx + bw / 2;
      const T = vy - bh / 2;
      const B = vy + bh / 2;
      const quad = (pts: number[][], fill: string | CanvasGradient) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fill();
      };
      quad([[0, 0], [w, 0], [R, T], [L, T]], DUSK.night); // ceiling
      quad([[0, h], [w, h], [R, B], [L, B]], vgrad(ctx, B, h, [[0, DUSK.clay], [1, DUSK.rose]])); // floor
      quad([[0, 0], [L, T], [L, B], [0, h]], DUSK.violet); // left wall
      quad([[w, 0], [R, T], [R, B], [w, h]], '#4a3270'); // right wall
      ctx.fillStyle = vgrad(ctx, T, B, [[0, DUSK.violet], [1, '#5a3f7e']]);
      ctx.fillRect(L, T, bw, bh); // back wall
      // window onto the sea
      const ww = bw * 0.42;
      const wh = bh * 0.5;
      const wx = vx - ww / 2;
      const wy = T + bh * 0.2;
      ctx.fillStyle = vgrad(ctx, wy, wy + wh, [[0, DUSK.sky], [0.6, DUSK.moon], [0.61, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      // sunlight patch cast on the floor
      ctx.fillStyle = 'rgba(242,166,90,0.28)';
      ctx.beginPath();
      ctx.moveTo(wx, B);
      ctx.lineTo(wx + ww, B);
      ctx.lineTo(wx + ww * 1.6, h * 0.95);
      ctx.lineTo(wx + ww * 0.3, h * 0.95);
      ctx.closePath();
      ctx.fill();
      for (const c of s.clouds) {
        const cx = (((c.x + t * c.v) % 1.4) - 0.2) * w;
        cloud(ctx, cx, c.y * h, c.s, DUSK.moon, 0.92);
      }
    },
  },
  {
    id: 'eye-sun',
    label: 'Watcher: a checkerboard plain stretching to the horizon under a sun that is an open eye',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({ ax: 0.15 + r() * 0.2, look: (r() - 0.5) * 0.5 }),
    draw: (ctx, w, h, _t, s, p) => {
      const hz = h * 0.56;
      ctx.fillStyle = vgrad(ctx, 0, hz, [
        [0, DUSK.rose],
        [0.7, DUSK.apricot],
        [1, DUSK.moon],
      ]);
      ctx.fillRect(0, 0, w, hz);
      // checkerboard in one-point perspective
      checkerFloor(ctx, w, h, hz, w / 2);
      ctx.fillStyle = 'rgba(255,244,220,0.35)';
      ctx.fillRect(0, hz, w, (h - hz) * 0.06);
      // the eye
      const ex = w / 2;
      const ey = hz * 0.42;
      const ew = w * 0.3;
      const eh = ew * 0.48;
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.moveTo(ex - ew, ey);
      ctx.quadraticCurveTo(ex, ey - eh * 1.6, ex + ew, ey);
      ctx.quadraticCurveTo(ex, ey + eh * 1.6, ex - ew, ey);
      ctx.fill();
      ctx.save();
      ctx.clip();
      // the eye follows the cursor
      const lookX = p.active ? Math.max(-1, Math.min(1, (p.x - ex) / (w / 2))) * 0.55 : s.look;
      const lookY = p.active ? Math.max(-1, Math.min(1, (p.y - ey) / (h / 2))) * 0.25 : 0;
      const ix = ex + lookX * ew;
      const iyy = ey + lookY * eh;
      const ig = ctx.createRadialGradient(ix, iyy, 2, ix, iyy, eh * 0.95);
      ig.addColorStop(0, DUSK.night);
      ig.addColorStop(0.35, DUSK.sky);
      ig.addColorStop(1, '#3f7a86');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(ix, iyy, eh * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(ix, iyy, eh * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(ix - eh * 0.25, iyy - eh * 0.28, eh * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // rays like lashes
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 2;
      for (let i = 0; i < 11; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        const r0 = ew * 1.08;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0 * 0.62);
        ctx.lineTo(ex + Math.cos(a) * r0 * 1.25, ey + Math.sin(a) * r0 * 0.8);
        ctx.stroke();
      }
      // a lone arch and its long shadow
      const ax = s.ax * w;
      const ab = hz + (h - hz) * 0.42;
      const aw = w * 0.12;
      const ah = h * 0.2;
      ctx.fillStyle = 'rgba(18,11,25,0.35)';
      ctx.beginPath();
      ctx.moveTo(ax, ab);
      ctx.lineTo(ax + aw, ab);
      ctx.lineTo(ax + aw + w * 0.4, ab + h * 0.06);
      ctx.lineTo(ax + w * 0.4, ab + h * 0.06);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.fillRect(ax, ab - ah, aw, ah);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(ax + aw * 0.25, ab);
      ctx.lineTo(ax + aw * 0.25, ab - ah * 0.55);
      ctx.arc(ax + aw / 2, ab - ah * 0.55, aw * 0.25, Math.PI, 0);
      ctx.lineTo(ax + aw * 0.75, ab);
      ctx.fill();
    },
  },
  {
    id: 'sky-fish',
    label: 'Low tide in the sky: a school of fish swimming through the dusk above the dunes',
    layout: 'hero',
    setup: (w, h, r) => ({
      ph: [r() * 6, r() * 6, r() * 6],
      fish: Array.from({ length: 14 }, () => ({
        x: r() * w,
        y: h * (0.12 + r() * 0.5),
        s: 8 + r() * 16,
        v: 0.4 + r() * 0.9,
        ph: r() * 6,
        c: r() < 0.3 ? DUSK.apricot : r() < 0.6 ? DUSK.moon : DUSK.sky,
      })),
      bubbles: Array.from({ length: 40 }, () => ({ x: r() * w, y: r() * h, v: 0.2 + r() * 0.5, s: 1 + r() * 2.5 })),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const hz = h * 0.8;
      duskSky(ctx, w, h);
      for (const b of s.bubbles) {
        b.y -= b.v;
        if (b.y < -5) {
          b.y = h;
          b.x = Math.random() * w;
        }
        ctx.strokeStyle = 'rgba(255,244,220,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(t + b.y * 0.05) * 3, b.y, b.s, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const f of s.fish) {
        f.x += f.v;
        if (p.active) {
          const dx = f.x - p.x;
          const dy = f.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0) {
            f.x += (dx / d) * 2.5;
            f.y += (dy / d) * 2.5;
          }
        }
        if (f.x > w + 40) {
          f.x = -40;
          f.y = h * (0.12 + Math.random() * 0.5);
        }
        const y = f.y + Math.sin(t * 2 + f.ph) * 6;
        const wag = Math.sin(t * 8 + f.ph) * 0.35;
        ctx.save();
        ctx.translate(f.x, y);
        ctx.fillStyle = f.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.s, f.s * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(wag);
        ctx.beginPath();
        ctx.moveTo(-f.s * 0.85, 0);
        ctx.lineTo(-f.s * 1.6, -f.s * 0.5);
        ctx.lineTo(-f.s * 1.6, f.s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(f.x + f.s * 0.55, y - f.s * 0.08, Math.max(1.2, f.s * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
      ridge(ctx, w, h, hz, 10, 0.006, s.ph[0], DUSK.clay);
      ridge(ctx, w, h, hz + h * 0.06, 8, 0.01, s.ph[1], DUSK.violet);
      ridge(ctx, w, h, hz + h * 0.12, 6, 0.016, s.ph[2], DUSK.night);
    },
  },
];


const NEW_PIECES: Piece[] = [
  {
    id: 'corridor',
    label: 'Endless corridor: a checkerboard hallway of doorways gliding toward a sunset; steer it with your cursor',
    layout: 'wide',
    setup: () => ({ vx: 0.5, vy: 0.5 }),
    draw: (ctx, w, h, t, s, p) => {
      // camera eases toward the cursor, so the vanishing point swings
      const tx = p.active ? p.x / w : 0.5;
      const ty = p.active ? p.y / h : 0.5;
      s.vx += (tx - s.vx) * 0.06;
      s.vy += (ty - s.vy) * 0.06;
      const vpx = w * (0.5 - (s.vx - 0.5) * 0.35);
      const vpy = h * (0.5 - (s.vy - 0.5) * 0.3);
      const f = Math.min(w, h) * 0.9;
      const W = 1.25;
      const H = 0.8;
      const N = 16;
      const speed = 0.6;
      const travel = t * speed;
      const cycle = travel % 1;
      const base = Math.floor(travel);
      const P = (X: number, Y: number, z: number): [number, number] => [vpx + (X * f) / z, vpy + (Y * f) / z];
      const quad = (pts: [number, number][], fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(0, 0, w, h);
      // the sunset at the far end
      const zf = N + 1 - cycle;
      const [fx0, fy0] = P(-W, -H, zf);
      const [fx1, fy1] = P(W, H, zf);
      const sg = ctx.createLinearGradient(0, fy0, 0, fy1);
      sg.addColorStop(0, DUSK.violet);
      sg.addColorStop(0.55, DUSK.rose);
      sg.addColorStop(0.6, DUSK.apricot);
      sg.addColorStop(0.61, DUSK.night);
      sg.addColorStop(1, DUSK.ink);
      ctx.fillStyle = sg;
      ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc((fx0 + fx1) / 2, fy0 + (fy1 - fy0) * 0.6, (fx1 - fx0) * 0.16, Math.PI, 0);
      ctx.fill();
      const tiles = 6;
      for (let i = N; i >= 0; i--) {
        const z0 = i + 1 - cycle;
        const z1 = z0 + 1;
        if (z0 < 0.15) continue;
        const g = i + base;
        const fog = Math.min(0.85, (z0 / N) * 0.9);
        // floor tiles
        for (let k = 0; k < tiles; k++) {
          const xa = -W + (2 * W * k) / tiles;
          const xb = -W + (2 * W * (k + 1)) / tiles;
          quad([P(xa, H, z0), P(xb, H, z0), P(xb, H, z1), P(xa, H, z1)], (k + g) % 2 === 0 ? DUSK.sand : DUSK.clay);
        }
        quad([P(-W, -H, z0), P(-W, H, z0), P(-W, H, z1), P(-W, -H, z1)], g % 2 ? DUSK.violet : '#46306a');
        quad([P(W, -H, z0), P(W, H, z0), P(W, H, z1), P(W, -H, z1)], g % 2 ? '#4a3270' : '#563a7e');
        quad([P(-W, -H, z0), P(W, -H, z0), P(W, -H, z1), P(-W, -H, z1)], DUSK.night);
        // fog toward the far end
        quad([P(-W, -H, z1), P(W, -H, z1), P(W, H, z1), P(-W, H, z1)], 'rgba(0,0,0,0)');
        ctx.fillStyle = `rgba(18,11,25,${fog})`;
        const [a0, b0] = P(-W, -H, z0);
        const [a1, b1] = P(W, H, z0);
        const [c0, d0] = P(-W, -H, z1);
        const [c1, d1] = P(W, H, z1);
        ctx.beginPath();
        ctx.rect(a0, b0, a1 - a0, b1 - b0);
        ctx.rect(c0, d0, c1 - c0, d1 - d0);
        ctx.fill('evenodd');
        // a doorframe every other slice
        if (g % 2 === 0) {
          const [o0, p0] = P(-W, -H, z0);
          const [o1, p1] = P(W, H, z0);
          const [i0, q0] = P(-W * 0.72, -H * 0.62, z0);
          const [i1, q1] = P(W * 0.72, H, z0);
          ctx.fillStyle = g % 4 === 0 ? DUSK.rose : DUSK.moon;
          ctx.globalAlpha = 1 - fog;
          ctx.beginPath();
          ctx.rect(o0, p0, o1 - o0, p1 - p0);
          ctx.rect(i0, q0, i1 - i0, q1 - q0);
          ctx.fill('evenodd');
          ctx.globalAlpha = 1;
        }
      }
    },
  },
  {
    id: 'pool',
    label: 'Desert pool: a swimming pool in the dunes that reflects a moon the sky does not have; ripples follow your cursor',
    layout: 'portrait',
    setup: (_w, _h, r) => ({ ph: [r() * 6, r() * 6], ripples: [] as { x: number; y: number; r: number }[], last: 0 }),
    draw: (ctx, w, h, t, s, p) => {
      const hz = h * 0.42;
      duskSky(ctx, w, hz);
      ridge(ctx, w, h, hz, 6, 0.01, s.ph[0], DUSK.clay);
      ctx.fillStyle = vgrad(ctx, hz + 6, h, [
        [0, DUSK.clay],
        [1, DUSK.sand],
      ]);
      ctx.fillRect(0, hz + 6, w, h - hz - 6);
      // pool as a trapezoid in perspective
      const top = hz + (h - hz) * 0.22;
      const bot = h * 0.9;
      const tl = w * 0.3;
      const tr = w * 0.7;
      const bl = w * 0.08;
      const br = w * 0.92;
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(tl, top);
        ctx.lineTo(tr, top);
        ctx.lineTo(br, bot);
        ctx.lineTo(bl, bot);
        ctx.closePath();
      };
      // coping stone
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.moveTo(tl - 8, top - 5);
      ctx.lineTo(tr + 8, top - 5);
      ctx.lineTo(br + 14, bot + 10);
      ctx.lineTo(bl - 14, bot + 10);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      path();
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, top, bot, [
        [0, '#2f6f7a'],
        [0.5, DUSK.sky],
        [1, '#a9d4d6'],
      ]);
      ctx.fillRect(0, top, w, bot - top);
      // the moon that isn't in the sky
      const mx = w * 0.56 + Math.sin(t * 0.7) * 3;
      const my = top + (bot - top) * 0.45;
      ctx.fillStyle = 'rgba(255,244,220,0.9)';
      ctx.beginPath();
      ctx.ellipse(mx, my, w * 0.1, w * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
      // caustic lines
      ctx.strokeStyle = 'rgba(255,244,220,0.22)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        const y = top + ((i + 0.5) / 9) * (bot - top);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const yy = y + Math.sin(x * 0.05 + t * 1.6 + i) * 2.5;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      // ripples from the cursor (or the wind)
      if (p.active && t - s.last > 0.25) {
        s.ripples.push({ x: p.x, y: p.y, r: 0 });
        s.last = t;
      } else if (!p.active && t - s.last > 1.4) {
        s.ripples.push({ x: w * (0.3 + Math.random() * 0.4), y: top + (bot - top) * (0.2 + Math.random() * 0.7), r: 0 });
        s.last = t;
      }
      s.ripples = s.ripples.filter((rp: { r: number }) => rp.r < 90);
      for (const rp of s.ripples) {
        rp.r += 0.9;
        ctx.strokeStyle = `rgba(255,244,220,${0.55 * (1 - rp.r / 90)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      // ladder rails
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 3;
      const lx = w * 0.62;
      for (const off of [0, 18]) {
        ctx.beginPath();
        ctx.moveTo(lx + off, top + 6);
        ctx.lineTo(lx + off, top - 26);
        ctx.quadraticCurveTo(lx + off, top - 36, lx + off - 10, top - 36);
        ctx.stroke();
      }
    },
  },
  {
    id: 'arches',
    label: 'Colonnade: two rows of arches marching to a low moon; the perspective shifts with your cursor',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({ n: 7 + Math.floor(r() * 3), moonR: 0.1 + r() * 0.05 }),
    draw: (ctx, w, h, _t, s, p) => {
      const hz = h * 0.5;
      const vpx = p.active ? w * 0.5 + (p.x - w / 2) * 0.6 : w * 0.5;
      ctx.fillStyle = vgrad(ctx, 0, hz, [
        [0, DUSK.night],
        [0.55, DUSK.violet],
        [1, DUSK.rose],
      ]);
      ctx.fillRect(0, 0, w, hz);
      const mr = w * s.moonR;
      const glow = ctx.createRadialGradient(vpx, hz, mr, vpx, hz, mr * 4);
      glow.addColorStop(0, 'rgba(255,244,220,0.35)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(vpx, hz, mr, Math.PI, 0);
      ctx.fill();
      checkerFloor(ctx, w, h, hz, vpx, DUSK.violet, DUSK.night, 16, 14);
      // arches from far to near on both sides
      for (let i = s.n; i >= 1; i--) {
        const scale = 1 / i;
        const baseY = hz + (h - hz) * scale;
        const archW = w * 0.32 * scale;
        const archH = h * 0.7 * scale;
        const offset = w * 0.72 * scale;
        for (const side of [-1, 1]) {
          const cx = vpx + side * offset;
          const x0 = cx - archW / 2;
          const shade = Math.min(1, scale * 1.6 + 0.15);
          // pillar block
          ctx.globalAlpha = 0.45 + shade * 0.55;
          ctx.fillStyle = side < 0 ? DUSK.rose : DUSK.clay;
          ctx.fillRect(x0, baseY - archH, archW, archH);
          // opening
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          const ow = archW * 0.56;
          const ox = cx - ow / 2;
          ctx.moveTo(ox, baseY);
          ctx.lineTo(ox, baseY - archH * 0.55);
          ctx.arc(cx, baseY - archH * 0.55, ow / 2, Math.PI, 0);
          ctx.lineTo(ox + ow, baseY);
          ctx.closePath();
          ctx.fill();
          // long shadow toward the viewer
          ctx.fillStyle = 'rgba(18,11,25,0.35)';
          ctx.beginPath();
          ctx.moveTo(x0, baseY);
          ctx.lineTo(x0 + archW, baseY);
          ctx.lineTo(x0 + archW + side * archW * 0.6, baseY + archH * 0.12);
          ctx.lineTo(x0 + side * archW * 0.6, baseY + archH * 0.12);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    id: 'py-topography',
    label: 'Dream topography, coded in Python: a contour map of a landscape that only exists while you sleep',
    layout: 'portrait',
    src: '/studio/dream-topography.jpg',
  },
  {
    id: 'py-attractor',
    label: 'Attractor print, coded in Python: twenty million steps of a chaotic map exposed like a long photograph',
    layout: 'portrait',
    src: '/studio/attractor-print.jpg',
  },
  {
    id: 'py-halftone',
    label: 'Halftone horizon, coded in Python: a dusk seascape printed as a field of dots',
    layout: 'hero',
    src: '/studio/halftone-horizon.jpg',
  },
];

// Row: a lighthouse that sweeps daylight across the night, and a tree
// whose canopy is the night sky.
const BEACON_PIECES: Piece[] = [
  {
    id: 'day-beacon',
    label: 'Daylight beacon: a lighthouse on a night sea whose sweeping beam reveals a sunny afternoon sky',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      lx: 0.24 + r() * 0.1,
      sunX: 0.62 + r() * 0.2,
      clouds: Array.from({ length: 4 }, () => ({ x: r(), y: 0.12 + r() * 0.3, s: 12 + r() * 18, v: 0.004 + r() * 0.006 })),
      ripples: Array.from({ length: 26 }, () => [r(), r(), 0.3 + r() * 0.7]),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.66;
      const lx = s.lx * w;
      const baseY = hz + h * 0.07;
      const towerH = h * 0.34;
      const ly = baseY - towerH - h * 0.03;
      // night sky and sea
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.7, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.9, 140, rng(s.starSeed));
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      for (const [a, b, c] of s.ripples) {
        const y = hz + (h - hz) * (0.06 + b * 0.9);
        const len = w * 0.04 * c * (0.5 + (y - hz) / (h - hz));
        const x = ((a * w + Math.sin(t * 0.6 + b * 9) * 8) % w + w) % w;
        ctx.fillStyle = 'rgba(61,42,92,0.9)';
        ctx.fillRect(x, y, len, 1.5);
      }
      // the beam sweeps like a slow pendulum across the upper sky
      const ang = -Math.PI / 2 + Math.sin(t * 0.32) * 1.22;
      const spread = 0.15;
      const L = w * 2.2;
      const cone = (apY: number, flip: number) => {
        ctx.beginPath();
        ctx.moveTo(lx, apY);
        ctx.lineTo(lx + Math.cos(ang - spread) * L, apY + flip * Math.sin(ang - spread) * L);
        ctx.lineTo(lx + Math.cos(ang + spread) * L, apY + flip * Math.sin(ang + spread) * L);
        ctx.closePath();
      };
      const daySky = () => {
        ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.sky], [0.75, DUSK.moon], [1, DUSK.sand]]);
        ctx.fillRect(0, 0, w, hz);
        const sx = s.sunX * w;
        const sy = h * 0.22;
        const sr = h * 0.08;
        ctx.fillStyle = 'rgba(242,166,90,0.35)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = DUSK.apricot;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        for (const c of s.clouds) {
          const cx = (((c.x + t * c.v) % 1.3) - 0.15) * w;
          cloud(ctx, cx, c.y * h, c.s, DUSK.moon, 0.95);
        }
      };
      // daylight inside the beam
      ctx.save();
      cone(ly, 1);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz);
      ctx.clip();
      daySky();
      ctx.restore();
      // the lantern's broken reflection on the water
      for (let y = baseY + h * 0.035, i = 0; y < h; y += 6 + i * 1.5, i++) {
        const half = w * (0.006 + i * 0.0025) * (0.7 + 0.3 * Math.sin(t * 1.3 + i));
        ctx.fillStyle = `rgba(242,166,90,${Math.max(0.12, 0.6 - i * 0.04)})`;
        ctx.fillRect(lx - half + Math.sin(t * 0.9 + i * 2) * 3, y, half * 2, 1.6);
      }
      // soft beam edges
      ctx.strokeStyle = 'rgba(255,244,220,0.35)';
      ctx.lineWidth = 1.5;
      cone(ly, 1);
      ctx.stroke();
      // islet
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.ellipse(lx, baseY + h * 0.01, w * 0.11, h * 0.035, 0, Math.PI, 0);
      ctx.lineTo(lx + w * 0.11, baseY + h * 0.02);
      ctx.lineTo(lx - w * 0.11, baseY + h * 0.02);
      ctx.fill();
      // striped tower
      const bw = w * 0.026;
      const tw = w * 0.016;
      const topY = baseY - towerH;
      const bands = 5;
      for (let i = 0; i < bands; i++) {
        const y0 = baseY - (towerH * i) / bands;
        const y1 = baseY - (towerH * (i + 1)) / bands;
        const k0 = bw + (tw - bw) * (i / bands);
        const k1 = bw + (tw - bw) * ((i + 1) / bands);
        ctx.fillStyle = i % 2 === 0 ? DUSK.rose : DUSK.sand;
        ctx.beginPath();
        ctx.moveTo(lx - k0, y0);
        ctx.lineTo(lx + k0, y0);
        ctx.lineTo(lx + k1, y1);
        ctx.lineTo(lx - k1, y1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(18,11,25,0.35)';
      ctx.fillRect(lx + tw * 0.2, topY, bw * 0.8, towerH);
      // gallery, lantern room and roof
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(lx - tw * 1.6, topY - 3, tw * 3.2, 4);
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, h * 0.12);
      glow.addColorStop(0, 'rgba(255,244,220,0.9)');
      glow.addColorStop(0.3, 'rgba(242,166,90,0.35)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, h * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(lx - tw, topY - 3 - h * 0.045, tw * 2, h * 0.045);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(lx - tw * 1.35, topY - 3 - h * 0.045);
      ctx.lineTo(lx + tw * 1.35, topY - 3 - h * 0.045);
      ctx.lineTo(lx, topY - 3 - h * 0.08);
      ctx.closePath();
      ctx.fill();
    },
  },
  {
    id: 'night-tree',
    label: 'Night canopy: a lone tree in the dusk desert whose leaves are a starry night sky; fallen stars glow in the sand',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      puffs: Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + r() * 0.3;
        return [Math.cos(a) * (0.55 + r() * 0.2), Math.sin(a) * (0.45 + r() * 0.15), 0.45 + r() * 0.2];
      }),
      fallen: Array.from({ length: 9 }, () => [r(), r(), r()]),
      lean: (r() - 0.5) * 0.12,
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.68;
      duskSky(ctx, w, hz);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.clay], [1, DUSK.sand]]);
      ctx.fillRect(0, hz, w, h - hz);
      ridge(ctx, w, h, hz, 5, 0.02, 1.3, 'rgba(61,42,92,0.55)');
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.clay], [1, DUSK.sand]]);
      ctx.fillRect(0, hz + 4, w, h - hz - 4);
      const cx = w * 0.5;
      const cy = h * 0.34;
      const R = w * 0.3;
      const footY = hz + (h - hz) * 0.42;
      // long shadow raking to the right
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.02, footY);
      ctx.lineTo(cx + w * 0.02, footY);
      ctx.lineTo(w * 1.05, footY + h * 0.05);
      ctx.lineTo(w * 1.05, footY + h * 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.98, footY + h * 0.08, w * 0.22, h * 0.035, 0.08, 0, Math.PI * 2);
      ctx.fill();
      // trunk and two limbs
      const topX = cx + s.lean * w;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.035, footY);
      ctx.quadraticCurveTo(cx - w * 0.01, (footY + cy) / 2, topX - w * 0.012, cy + R * 0.2);
      ctx.lineTo(topX + w * 0.012, cy + R * 0.2);
      ctx.quadraticCurveTo(cx + w * 0.02, (footY + cy) / 2, cx + w * 0.035, footY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineCap = 'round';
      ctx.lineWidth = w * 0.012;
      ctx.beginPath();
      ctx.moveTo(topX, cy + R * 0.45);
      ctx.quadraticCurveTo(topX - R * 0.3, cy + R * 0.3, topX - R * 0.55, cy + R * 0.05);
      ctx.moveTo(topX, cy + R * 0.55);
      ctx.quadraticCurveTo(topX + R * 0.3, cy + R * 0.42, topX + R * 0.6, cy + R * 0.12);
      ctx.stroke();
      // canopy: a cloud of circles cut into the night
      const canopy = () => {
        ctx.beginPath();
        ctx.moveTo(topX + R * 0.75, cy);
        ctx.arc(topX, cy, R * 0.75, 0, Math.PI * 2);
        for (const [dx, dy, k] of s.puffs) {
          ctx.moveTo(topX + dx * R + k * R, cy + dy * R);
          ctx.arc(topX + dx * R, cy + dy * R, k * R, 0, Math.PI * 2);
        }
      };
      // a cool rim of light on the canopy's upper-left edge
      ctx.save();
      ctx.translate(-2, -2);
      ctx.fillStyle = 'rgba(127,183,190,0.55)';
      canopy();
      ctx.fill('nonzero');
      ctx.restore();
      ctx.save();
      canopy();
      ctx.clip('nonzero');
      ctx.fillStyle = vgrad(ctx, cy - R * 1.3, cy + R * 1.2, [[0, DUSK.ink], [0.7, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.7, 260, rng(s.starSeed));
      // crescent moon among the leaves
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(topX + R * 0.4, cy - R * 0.35, R * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(topX + R * 0.47, cy - R * 0.41, R * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // fallen stars glowing in the sand
      for (const [a, b, c] of s.fallen) {
        const fx = w * (0.12 + a * 0.76);
        const fy = hz + (h - hz) * (0.25 + b * 0.7);
        const fr = 1.5 + c * 2.5;
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr * 5);
        g.addColorStop(0, 'rgba(255,244,220,0.8)');
        g.addColorStop(1, 'rgba(242,166,90,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, fr * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      // one star still falling from the branches
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(topX - R * 0.5, cy + R * 0.85);
      ctx.lineTo(topX - R * 0.62, cy + R * 1.25);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(topX - R * 0.62, cy + R * 1.25, 2.2, 0, Math.PI * 2);
      ctx.fill();
    },
  },
];

// Row: a moon flown like a balloon, and a staircase that climbs out of the
// sea into a hole in the clouds where it is still afternoon.
const STAIR_PIECES: Piece[] = [
  {
    id: 'moon-balloon',
    label: 'Moon on a string: a small figure on a dune holds the moon like a balloon; an empty ring marks where it used to hang',
    layout: 'portrait',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      fx: 0.28 + r() * 0.1,
      mx: 0.6 + r() * 0.1,
      ring: [0.78 + r() * 0.08, 0.1 + r() * 0.05],
      ph: r() * 6,
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.7;
      // night falling into dusk
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.4, DUSK.night], [0.75, DUSK.violet], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.75, 170, rng(s.starSeed));
      // the empty place in the sky where the moon belongs
      const [rx, ry] = s.ring;
      const R = w * 0.075;
      ctx.strokeStyle = 'rgba(255,244,220,0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(rx * w, ry * h + R, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // dunes
      ridge(ctx, w, h, hz - h * 0.02, h * 0.02, 0.011, 0.6, DUSK.clay);
      const crest = (x: number) => hz + h * 0.05 - Math.sin((x / w) * Math.PI * 0.9 + 0.2) * h * 0.06;
      ctx.fillStyle = vgrad(ctx, hz - h * 0.05, h, [[0, DUSK.apricot], [0.25, DUSK.clay], [1, DUSK.violet]]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, crest(x));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // the moon sways on its string
      const fx = s.fx * w;
      const fy = crest(fx);
      const sway = Math.sin(t * 0.5 + s.ph) * w * 0.035;
      const bob = Math.sin(t * 0.8 + s.ph) * h * 0.012;
      const mx = s.mx * w + sway;
      const my = h * 0.3 + bob;
      const handX = fx + w * 0.022;
      const handY = fy - h * 0.065;
      // its light falls on the sand
      const pool = ctx.createRadialGradient(mx, fy + h * 0.06, 0, mx, fy + h * 0.06, w * 0.4);
      pool.addColorStop(0, 'rgba(255,244,220,0.22)');
      pool.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, crest(x));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pool;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      const halo = ctx.createRadialGradient(mx, my, R * 0.8, mx, my, R * 3.2);
      halo.addColorStop(0, 'rgba(255,244,220,0.35)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, R * 3.2, 0, Math.PI * 2);
      ctx.fill();
      // string, sagging a little
      ctx.strokeStyle = 'rgba(233,216,180,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.quadraticCurveTo((handX + mx) / 2 + sway * 0.6, (handY + my) / 2 + h * 0.05, mx, my + R);
      ctx.stroke();
      // moon with a cool shaded side
      const mg = ctx.createRadialGradient(mx - R * 0.35, my - R * 0.35, R * 0.1, mx, my, R);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(0.75, DUSK.sand);
      mg.addColorStop(1, DUSK.sky);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(181,101,79,0.25)';
      for (const [ox, oy, k] of [[-0.3, 0.1, 0.22], [0.25, -0.25, 0.14], [0.2, 0.35, 0.1]]) {
        ctx.beginPath();
        ctx.arc(mx + ox * R, my + oy * R, k * R, 0, Math.PI * 2);
        ctx.fill();
      }
      // knot
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.moveTo(mx - 3, my + R + 4);
      ctx.lineTo(mx + 3, my + R + 4);
      ctx.lineTo(mx, my + R - 1);
      ctx.closePath();
      ctx.fill();
      // figure: a small silhouette, one arm up
      const u = h * 0.012;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(fx, fy - u * 5.4, u * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - u * 1.1, fy - u * 4.2);
      ctx.lineTo(fx + u * 1.1, fy - u * 4.2);
      ctx.lineTo(fx + u * 1.6, fy);
      ctx.lineTo(fx - u * 1.6, fy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = u * 0.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx + u * 0.7, fy - u * 3.9);
      ctx.lineTo(handX, handY);
      ctx.stroke();
      // long moon-shadow away from the light
      ctx.fillStyle = 'rgba(18,11,25,0.35)';
      ctx.beginPath();
      ctx.moveTo(fx - u * 1.4, fy);
      ctx.lineTo(fx + u * 1.4, fy);
      ctx.lineTo(fx - w * 0.3, fy + h * 0.07);
      ctx.lineTo(fx - w * 0.36, fy + h * 0.055);
      ctx.closePath();
      ctx.fill();
    },
  },
  {
    id: 'sky-stair',
    label: 'Stair to the afternoon: floating steps climb out of a violet sea into a hole in the clouds where it is still day',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      hole: [0.68 + r() * 0.1, 0.2 + r() * 0.04],
      bank: Array.from({ length: 16 }, (_, i) => ({ x: i / 15, y: r(), s: 0.6 + r() * 0.6 })),
      drift: Array.from({ length: 4 }, () => ({ x: r(), y: 0.32 + r() * 0.12, s: 10 + r() * 14, v: 0.003 + r() * 0.005 })),
      ripples: Array.from({ length: 34 }, () => [r(), r(), 0.3 + r() * 0.7]),
      steps: 20,
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.64;
      duskSky(ctx, w, hz);
      stars(ctx, w, hz * 0.45, 90, rng(s.starSeed));
      const hx = s.hole[0] * w;
      const hy = s.hole[1] * h;
      const hrx = w * 0.085;
      const hry = h * 0.11;
      // the cloud bank and the opening in it
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.ellipse(hx, hy, hrx, hry, 0, 0, Math.PI * 2);
      ctx.clip('evenodd');
      for (const b of s.bank) {
        cloud(ctx, b.x * w * 1.1 - w * 0.05, hy + (b.y - 0.5) * h * 0.12, h * 0.09 * b.s, DUSK.violet, 0.95);
      }
      for (const b of s.bank) {
        cloud(ctx, b.x * w * 1.1 - w * 0.02, hy - h * 0.03 + (b.y - 0.5) * h * 0.08, h * 0.06 * b.s, DUSK.rose, 0.5);
      }
      ctx.restore();
      // afternoon on the other side
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(hx, hy, hrx, hry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, hy - hry, hy + hry, [[0, DUSK.sky], [0.8, DUSK.moon], [1, DUSK.sand]]);
      ctx.fillRect(hx - hrx, hy - hry, hrx * 2, hry * 2);
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.arc(hx + hrx * 0.35, hy - hry * 0.3, hry * 0.28, 0, Math.PI * 2);
      ctx.fill();
      cloud(ctx, hx - hrx * 0.35 + Math.sin(t * 0.2) * hrx * 0.15, hy + hry * 0.1, hry * 0.22, DUSK.moon, 0.95);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(hx, hy, hrx, hry, 0, 0, Math.PI * 2);
      ctx.stroke();
      const glow = ctx.createRadialGradient(hx, hy, hry * 0.5, hx, hy, hry * 3);
      glow.addColorStop(0, 'rgba(255,244,220,0.25)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      for (const c of s.drift) {
        const cx = (((c.x + t * c.v) % 1.3) - 0.15) * w;
        cloud(ctx, cx, c.y * h, c.s, DUSK.rose, 0.4);
      }
      // sea
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.violet], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      for (const [a, b, c] of s.ripples) {
        const y = hz + (h - hz) * (0.04 + b * 0.92);
        const len = w * 0.035 * c * (0.5 + (y - hz) / (h - hz));
        const x = ((a * w + Math.sin(t * 0.5 + b * 9) * 8) % w + w) % w;
        ctx.fillStyle = b < 0.5 ? 'rgba(242,166,90,0.35)' : 'rgba(27,16,40,0.9)';
        ctx.fillRect(x, y, len, 1.5);
      }
      // the stair: steps rise out of the water, shrinking with distance,
      // each one hanging on nothing and swaying a little out of time
      const x0 = w * 0.16;
      const y0 = h * 0.93;
      const x1 = hx - hrx * 0.1;
      const y1 = hy + hry * 0.55;
      const n = s.steps;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const e = 1 - Math.pow(1 - k, 1.6);
        const sx = x0 + (x1 - x0) * k + Math.sin(k * Math.PI) * w * 0.04;
        const sy = y0 + (y1 - y0) * e + Math.sin(t * 0.9 - i * 0.45) * h * 0.004 * (1 - k * 0.5);
        const sw = w * (0.075 - 0.058 * k);
        const sh = h * (0.022 - 0.014 * k);
        const lit = 0.35 + 0.65 * k;
        // reflection for the steps near the water
        if (sy > hz - h * 0.12) {
          const ry = hz + (hz - sy) * 0.15 + (sy > hz ? sy - hz : 0) + sh * 2;
          ctx.fillStyle = 'rgba(181,101,79,0.35)';
          ctx.fillRect(sx - sw / 2, Math.max(ry, sy + sh * 1.5), sw, sh * 0.6);
        }
        // riser then tread
        ctx.fillStyle = DUSK.clay;
        ctx.fillRect(sx - sw / 2, sy, sw, sh);
        ctx.fillStyle = 'rgba(18,11,25,0.35)';
        ctx.fillRect(sx - sw / 2, sy + sh * 0.6, sw, sh * 0.4);
        ctx.globalAlpha = lit;
        ctx.fillStyle = DUSK.sand;
        ctx.fillRect(sx - sw / 2, sy - sh * 0.35, sw, sh * 0.4);
        ctx.globalAlpha = 1;
        // the lowest steps are still wet: a ring where they leave the sea
        if (sy > hz) {
          ctx.strokeStyle = 'rgba(255,244,220,0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(sx, sy + sh, sw * 0.7, sh * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // a thin shaft of afternoon falling down the stair onto the water
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(242,166,90,0.08)';
      ctx.beginPath();
      ctx.moveTo(hx - hrx * 0.5, hy + hry * 0.6);
      ctx.lineTo(hx + hrx * 0.3, hy + hry * 0.7);
      ctx.lineTo(x0 + w * 0.06, h);
      ctx.lineTo(x0 - w * 0.08, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
  },
];

// Hero: a clothesline strung across the dunes, hung with squares of other
// skies drying in the dusk wind. Their shadows on the sand are lit by
// whatever hour each one holds, and one has come loose.
type SkyKind = 'day' | 'night' | 'sunset' | 'rain' | 'dawn';

function paintSwatch(ctx: CanvasRenderingContext2D, kind: SkyKind, x: number, y: number, cw: number, ch: number, t: number, seed: number) {
  const r = rng(seed);
  if (kind === 'day') {
    ctx.fillStyle = vgrad(ctx, y, y + ch, [[0, DUSK.sky], [1, DUSK.moon]]);
    ctx.fillRect(x, y, cw, ch);
    const drift = ((t * 4 + r() * cw) % (cw * 1.6)) - cw * 0.3;
    cloud(ctx, x + drift, y + ch * (0.35 + r() * 0.2), cw * 0.16, DUSK.moon, 0.95);
    cloud(ctx, x + ((drift + cw * 0.7) % (cw * 1.6)) - cw * 0.3, y + ch * 0.7, cw * 0.1, DUSK.moon, 0.8);
  } else if (kind === 'night') {
    ctx.fillStyle = vgrad(ctx, y, y + ch, [[0, DUSK.ink], [1, DUSK.night]]);
    ctx.fillRect(x, y, cw, ch);
    for (let i = 0; i < 40; i++) {
      ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * 1.5 + i * 1.7));
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(x + r() * cw, y + r() * ch, 1.2, 1.2);
    }
    ctx.globalAlpha = 1;
    const mx = x + cw * 0.62;
    const my = y + ch * 0.35;
    const R = cw * 0.16;
    ctx.fillStyle = DUSK.moon;
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DUSK.ink;
    ctx.beginPath();
    ctx.arc(mx + R * 0.45, my - R * 0.2, R * 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'sunset') {
    const sea = y + ch * 0.62;
    ctx.fillStyle = vgrad(ctx, y, sea, [[0, DUSK.violet], [0.55, DUSK.rose], [1, DUSK.apricot]]);
    ctx.fillRect(x, y, cw, sea - y);
    ctx.fillStyle = DUSK.apricot;
    ctx.beginPath();
    ctx.arc(x + cw * 0.5, sea, cw * 0.2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, sea, y + ch, [[0, DUSK.violet], [1, DUSK.night]]);
    ctx.fillRect(x, sea, cw, y + ch - sea);
    ctx.fillStyle = DUSK.apricot;
    for (let i = 0; i < 6; i++) {
      const k = (i + 1) / 7;
      const half = cw * 0.2 * (1 - k * 0.8) * (0.8 + 0.2 * Math.sin(t * 2 + i));
      ctx.globalAlpha = 0.85 - k * 0.6;
      ctx.fillRect(x + cw * 0.5 - half, sea + (y + ch - sea) * k * 0.9, half * 2, 1.5);
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'rain') {
    ctx.fillStyle = vgrad(ctx, y, y + ch, [[0, DUSK.night], [1, DUSK.violet]]);
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = 'rgba(127,183,190,0.7)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const sx = x + r() * cw * 1.2;
      const sy = y + ((r() * ch + t * ch * 0.9) % ch);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - ch * 0.03, sy + ch * 0.09);
      ctx.stroke();
    }
    cloud(ctx, x + cw * 0.5, y + ch * 0.12, cw * 0.28, DUSK.violet, 1);
  } else {
    ctx.fillStyle = vgrad(ctx, y, y + ch, [[0, DUSK.rose], [0.6, DUSK.apricot], [1, DUSK.sand]]);
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = DUSK.night;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = x + ((r() * cw + t * 6 * (0.6 + r() * 0.4)) % (cw * 1.2)) - cw * 0.1;
      const by = y + ch * (0.25 + r() * 0.5);
      const s = cw * (0.04 + r() * 0.03);
      const flap = Math.sin(t * 5 + i * 2) * s * 0.4;
      ctx.beginPath();
      ctx.moveTo(bx - s, by - flap);
      ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.2, bx, by);
      ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.2, bx + s, by - flap);
      ctx.stroke();
    }
  }
}

const SWATCH_LIGHT: Record<SkyKind, string> = {
  day: 'rgba(127,183,190,0.45)',
  night: 'rgba(18,11,25,0.55)',
  sunset: 'rgba(242,166,90,0.5)',
  rain: 'rgba(61,42,92,0.55)',
  dawn: 'rgba(217,108,117,0.45)',
};

const LINE_PIECES: Piece[] = [
  {
    id: 'sky-line',
    label: 'Washing line of skies: squares of day, night, rain and sunset hang drying over the dunes, each casting its own light on the sand, and one has blown loose',
    layout: 'hero',
    setup: (_w, _h, r) => {
      const kinds: SkyKind[] = ['day', 'night', 'sunset', 'rain', 'dawn'];
      for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
      }
      return {
        kinds,
        seeds: kinds.map(() => Math.floor(r() * 1e9)),
        starSeed: Math.floor(r() * 1e9),
        ph: r() * 6,
        loose: kinds[Math.floor(r() * kinds.length)],
      };
    },
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.66;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.35, DUSK.night], [0.7, DUSK.violet], [0.92, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      // the sky runs on under the dune line so no seam shows where it dips
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(0, hz - 1, w, h * 0.04);
      stars(ctx, w, hz * 0.5, 160, rng(s.starSeed));
      // far mesas, then the dunes
      ridge(ctx, w, h, hz - h * 0.015, h * 0.018, 0.006, 1.2, DUSK.violet);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.clay], [0.35, DUSK.apricot], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, hz + Math.sin(x * 0.004 + 0.8) * h * 0.012);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(27,16,40,0.18)';
      ctx.fillRect(0, h * 0.9, w, h * 0.1);

      // the line between two posts
      const ground = h * 0.86;
      const px0 = w * 0.08;
      const px1 = w * 0.92;
      const top = h * 0.2;
      const sag = h * 0.07;
      const wind = Math.sin(t * 0.6 + s.ph);
      const ropeY = (x: number) => {
        const u = (x - px0) / (px1 - px0);
        return top + sag * 4 * u * (1 - u) + Math.sin(u * Math.PI) * wind * h * 0.006;
      };
      const kinds: SkyKind[] = w / h > 1.9 ? s.kinds : s.kinds.slice(0, 4);
      const n = kinds.length;
      const slot = (px1 - px0) / n;
      const cw = Math.min(slot * 0.68, h * 0.34);
      const ch = Math.min(cw * 1.2, h * 0.38);

      // each sky throws its own light on the sand
      kinds.forEach((k, i) => {
        if (k === s.loose) return;
        const cx = px0 + slot * (i + 0.5);
        const lean = w * 0.05;
        const y0 = ground - h * 0.01;
        const y1 = ground + h * 0.075;
        ctx.fillStyle = SWATCH_LIGHT[k];
        ctx.beginPath();
        ctx.moveTo(cx - cw / 2 + lean, y0);
        ctx.lineTo(cx + cw / 2 + lean, y0);
        ctx.lineTo(cx + cw / 2 + lean * 2.2, y1);
        ctx.lineTo(cx - cw / 2 + lean * 2.2, y1);
        ctx.closePath();
        ctx.fill();
      });

      // posts and their shadows
      for (const px of [px0, px1]) {
        ctx.fillStyle = 'rgba(18,11,25,0.35)';
        ctx.beginPath();
        ctx.moveTo(px - 3, ground);
        ctx.lineTo(px + 3, ground);
        ctx.lineTo(px + w * 0.12, ground + h * 0.08);
        ctx.lineTo(px + w * 0.11, ground + h * 0.085);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(px - 3, top - h * 0.03, 6, ground - top + h * 0.03);
        ctx.fillRect(px - w * 0.012, top - h * 0.03, w * 0.024, 4);
      }
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = px0; x <= px1; x += 4) {
        if (x === px0) ctx.moveTo(x, ropeY(x));
        else ctx.lineTo(x, ropeY(x));
      }
      ctx.lineTo(px1, ropeY(px1));
      ctx.stroke();

      // the hung skies, fluttering at the hem
      kinds.forEach((k, i) => {
        const cx = px0 + slot * (i + 0.5);
        const xl = cx - cw / 2;
        const xr = cx + cw / 2;
        const pin = (x: number) => {
          ctx.fillStyle = DUSK.clay;
          ctx.fillRect(x - 2.5, ropeY(x) - 6, 5, 12);
        };
        if (k === s.loose) {
          // only the pins are left; the sky drifts up and away, over and over
          pin(xl + 4);
          pin(xr - 4);
          const cyc = ((t * 0.05 + i * 0.13) % 1 + 1) % 1;
          const fx = cx + cyc * w * 0.22 + Math.sin(t * 0.9) * w * 0.01;
          const fy = ropeY(cx) - cyc * h * 0.35 + h * 0.02;
          const sc = 0.7 - cyc * 0.3;
          ctx.save();
          ctx.globalAlpha = Math.min(1, (1 - cyc) * 3);
          ctx.translate(fx, fy);
          ctx.rotate(Math.sin(t * 0.8 + s.ph) * 0.35 + cyc * 0.6);
          ctx.beginPath();
          ctx.rect((-cw / 2) * sc, (-ch / 2) * sc, cw * sc, ch * sc);
          ctx.clip();
          paintSwatch(ctx, k, (-cw / 2) * sc, (-ch / 2) * sc, cw * sc, ch * sc, t, s.seeds[i]);
          ctx.restore();
          return;
        }
        const yl = ropeY(xl);
        const yr = ropeY(xr);
        const swing = Math.sin(t * 1.1 + i * 0.9 + s.ph) * cw * 0.06 + wind * cw * 0.05;
        const hem = (u: number) =>
          Math.min(yl, yr) + ch + Math.sin(u * Math.PI * 2 + t * 2.2 + i) * ch * 0.025;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(xl, yl);
        for (let u = 0; u <= 1.001; u += 0.1) ctx.lineTo(xl + u * cw, ropeY(xl + u * cw));
        ctx.lineTo(xr + swing, hem(1));
        for (let u = 1; u >= -0.001; u -= 0.1) ctx.lineTo(xl + swing + u * cw, hem(u));
        ctx.closePath();
        ctx.clip();
        paintSwatch(ctx, k, xl - cw * 0.1, Math.min(yl, yr) - 4, cw * 1.2 + Math.abs(swing), ch * 1.1, t, s.seeds[i]);
        // a soft fold down the middle
        const fold = ctx.createLinearGradient(xl, 0, xr, 0);
        fold.addColorStop(0, 'rgba(18,11,25,0.18)');
        fold.addColorStop(0.5, 'rgba(255,244,220,0.06)');
        fold.addColorStop(1, 'rgba(18,11,25,0.22)');
        ctx.fillStyle = fold;
        ctx.fillRect(xl - cw, Math.min(yl, yr) - 10, cw * 3, ch * 1.3);
        ctx.restore();
        pin(xl + 4);
        pin(xr - 4);
      });
    },
  },
];

// Row: a lighthouse that sweeps a beam of night across a sunset sea, and a
// dry evening where it only rains under one umbrella.
const BEAM_PIECES: Piece[] = [
  {
    id: 'night-beam',
    label: 'Lighthouse of night: on a sunset coast a lighthouse sweeps a beam of darkness; wherever it passes the sky fills with stars and the sun turns into the moon',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      sunX: 0.2 + r() * 0.12,
      lx: 0.74 + r() * 0.06,
      ph: r() * 6,
      waves: Array.from({ length: 26 }, () => [r(), r(), 0.3 + r() * 0.7]),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.6;
      const sunX = s.sunX * w;
      const sunR = Math.min(w, h) * 0.16;
      const lx = s.lx * w;
      const lampY = h * 0.24;

      // one coast painted twice: once at sunset, once at night
      const scene = (night: boolean) => {
        ctx.fillStyle = night
          ? vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.7, DUSK.night], [1, DUSK.violet]])
          : vgrad(ctx, 0, hz, [[0, DUSK.violet], [0.45, DUSK.rose], [0.85, DUSK.apricot], [1, DUSK.sand]]);
        ctx.fillRect(0, 0, w, hz);
        if (night) stars(ctx, w, hz * 0.95, 260, rng(s.starSeed));
        // the sun, or the moon in its place, half under the sea
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, hz);
        ctx.clip();
        if (night) {
          const halo = ctx.createRadialGradient(sunX, hz, sunR * 0.9, sunX, hz, sunR * 2.4);
          halo.addColorStop(0, 'rgba(255,244,220,0.25)');
          halo.addColorStop(1, 'rgba(255,244,220,0)');
          ctx.fillStyle = halo;
          ctx.fillRect(0, 0, w, hz);
        }
        const g = ctx.createRadialGradient(sunX - sunR * 0.3, hz - sunR * 0.5, sunR * 0.1, sunX, hz, sunR);
        g.addColorStop(0, DUSK.moon);
        g.addColorStop(night ? 0.8 : 0.55, night ? DUSK.sand : DUSK.apricot);
        g.addColorStop(1, night ? DUSK.sky : DUSK.rose);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sunX, hz, sunR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // sea
        ctx.fillStyle = night
          ? vgrad(ctx, hz, h, [[0, DUSK.violet], [0.4, DUSK.night], [1, DUSK.ink]])
          : vgrad(ctx, hz, h, [[0, DUSK.rose], [0.35, DUSK.violet], [1, DUSK.night]]);
        ctx.fillRect(0, hz, w, h - hz);
        // light on the water: a column under the sun, scattered crests elsewhere
        ctx.fillStyle = night ? DUSK.moon : DUSK.apricot;
        for (let i = 0; i < 14; i++) {
          const k = i / 14;
          const y = hz + 4 + Math.pow(k, 1.5) * (h - hz - 8);
          const half = sunR * (0.9 - k * 0.5) * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 1.7));
          ctx.globalAlpha = (night ? 0.55 : 0.75) * (1 - k * 0.7);
          ctx.fillRect(sunX - half, y, half * 2, 1.5 + k * 2);
        }
        ctx.globalAlpha = night ? 0.25 : 0.35;
        ctx.fillStyle = night ? DUSK.sky : DUSK.sand;
        for (const [ux, uy, k] of s.waves) {
          const y = hz + 6 + uy * uy * (h - hz - 10);
          const x = ((ux * w + t * 6 * k) % (w + 60)) - 30;
          ctx.fillRect(x, y, 10 + k * 26 * (y / h), 1.2);
        }
        ctx.globalAlpha = 1;
      };

      scene(false);

      // the beam: a cone of night that sweeps slowly to and fro
      const a = Math.PI - 0.32 + Math.sin(t * 0.3 + s.ph) * 0.32;
      const D = w * 1.6;
      const cone = (spread: number) => {
        ctx.beginPath();
        ctx.moveTo(lx, lampY);
        ctx.lineTo(lx + Math.cos(a - spread) * D, lampY + Math.sin(a - spread) * D);
        ctx.lineTo(lx + Math.cos(a + spread) * D, lampY + Math.sin(a + spread) * D);
        ctx.closePath();
      };
      // a soft dimming fringe, then the beam itself
      ctx.save();
      cone(0.24);
      ctx.fillStyle = 'rgba(27,16,40,0.35)';
      ctx.fill();
      ctx.restore();
      ctx.save();
      cone(0.16);
      ctx.clip();
      scene(true);
      ctx.restore();

      // headland
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(lx - w * 0.16, h);
      ctx.quadraticCurveTo(lx - w * 0.1, h * 0.66, lx - w * 0.02, h * 0.62);
      ctx.lineTo(lx + w * 0.06, h * 0.6);
      ctx.quadraticCurveTo(lx + w * 0.16, h * 0.62, w, h * 0.7);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(181,101,79,0.45)';
      ctx.beginPath();
      ctx.moveTo(lx - w * 0.02, h * 0.62);
      ctx.lineTo(lx + w * 0.06, h * 0.6);
      ctx.quadraticCurveTo(lx + w * 0.16, h * 0.62, w, h * 0.7);
      ctx.lineTo(w, h * 0.72);
      ctx.quadraticCurveTo(lx + w * 0.14, h * 0.645, lx - w * 0.02, h * 0.635);
      ctx.closePath();
      ctx.fill();

      // the tower: tapering, banded, lit from the sunset side
      const baseY = h * 0.61;
      const topY = lampY + h * 0.035;
      const bw = w * 0.03;
      const tw = w * 0.019;
      const bands = 5;
      for (let i = 0; i < bands; i++) {
        const y0 = baseY - ((baseY - topY) * i) / bands;
        const y1 = baseY - ((baseY - topY) * (i + 1)) / bands;
        const h0 = bw - ((bw - tw) * i) / bands;
        const h1 = bw - ((bw - tw) * (i + 1)) / bands;
        ctx.fillStyle = i % 2 === 0 ? DUSK.sand : DUSK.rose;
        ctx.beginPath();
        ctx.moveTo(lx - h0, y0);
        ctx.lineTo(lx + h0, y0);
        ctx.lineTo(lx + h1, y1);
        ctx.lineTo(lx - h1, y1);
        ctx.closePath();
        ctx.fill();
      }
      // shade on the sea-ward side
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.moveTo(lx + bw * 0.15, baseY);
      ctx.lineTo(lx + bw, baseY);
      ctx.lineTo(lx + tw, topY);
      ctx.lineTo(lx + tw * 0.15, topY);
      ctx.closePath();
      ctx.fill();
      // gallery, lantern and cap
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(lx - tw * 1.5, topY - 3, tw * 3, 4);
      const lw = tw * 1.05;
      ctx.fillStyle = DUSK.night;
      ctx.fillRect(lx - lw, lampY - h * 0.03, lw * 2, topY - lampY + h * 0.03);
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - lw, lampY - h * 0.03, lw * 2, topY - lampY + h * 0.03);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(lx - lw * 1.25, lampY - h * 0.03);
      ctx.lineTo(lx + lw * 1.25, lampY - h * 0.03);
      ctx.lineTo(lx, lampY - h * 0.075);
      ctx.closePath();
      ctx.fill();
      // the lamp is a small black sun with a rose rim
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(lx, lampY - h * 0.008, lw * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217,108,117,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
    },
  },
  {
    id: 'umbrella-rain',
    label: 'Private weather: on a dry plaza at dusk a figure stands under an umbrella, and it is raining only beneath it, from a small cloud caught under the canopy',
    layout: 'portrait',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      sunX: 0.12 + r() * 0.16,
      tilt: (r() - 0.5) * 0.16,
      drops: Array.from({ length: 90 }, () => [r(), r(), 0.7 + r() * 0.6]),
      ph: r() * 6,
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.64;
      // a clear, dry evening
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.night], [0.55, DUSK.violet], [0.86, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.5, 110, rng(s.starSeed));
      const sunX = s.sunX * w;
      const sunR = w * 0.09;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz);
      ctx.clip();
      ctx.fillStyle = DUSK.moon;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(sunX, hz - sunR * 0.2, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
      // a long low wall at the far edge of the plaza
      ctx.fillStyle = DUSK.clay;
      ctx.fillRect(0, hz - h * 0.03, w, h * 0.03);
      ctx.fillStyle = 'rgba(18,11,25,0.35)';
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * (w / 9);
        ctx.fillRect(x - w * 0.012, hz - h * 0.022, w * 0.024, h * 0.022);
      }
      // dry paving, darkening toward us
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.apricot], [0.35, DUSK.clay], [1, DUSK.violet]]);
      ctx.fillRect(0, hz, w, h - hz);
      // paving seams running to the vanishing point, and a few courses
      const vpx = w * 0.55;
      ctx.strokeStyle = 'rgba(18,11,25,0.16)';
      ctx.lineWidth = 1;
      for (let i = -7; i <= 7; i++) {
        ctx.beginPath();
        ctx.moveTo(vpx + i * w * 0.012, hz);
        ctx.lineTo(vpx + i * w * 0.3, h);
        ctx.stroke();
      }
      for (let i = 1; i < 7; i++) {
        const y = hz + (h - hz) * Math.pow(i / 7, 1.8);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const fx = w * 0.54;
      const fy = h * 0.82;
      const u = h * 0.03;
      // long shadow away from the low sun
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.moveTo(fx - u * 1.4, fy);
      ctx.lineTo(fx + u * 1.4, fy);
      ctx.lineTo(w * 1.05, fy - h * 0.05);
      ctx.lineTo(w * 1.05, fy - h * 0.1);
      ctx.closePath();
      ctx.fill();

      // the one wet patch: a puddle that holds the sky
      const pr = w * 0.24;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(fx, fy + u * 0.6, pr, pr * 0.18, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, fy - pr * 0.18, fy + pr * 0.25, [[0, DUSK.sky], [1, DUSK.violet]]);
      ctx.fillRect(fx - pr, fy - pr, pr * 2, pr * 2);
      ctx.strokeStyle = 'rgba(255,244,220,0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const k = ((t * 0.6 + i * 0.25 + s.ph) % 1 + 1) % 1;
        const cx = fx + Math.sin(i * 2.4 + s.ph) * pr * 0.5;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath();
        ctx.ellipse(cx, fy + u * 0.6, k * pr * 0.35, k * pr * 0.06, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // the figure, one hand up on the handle
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(fx, fy - u * 5.4, u * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - u * 1.1, fy - u * 4.2);
      ctx.lineTo(fx + u * 1.1, fy - u * 4.2);
      ctx.lineTo(fx + u * 1.7, fy);
      ctx.lineTo(fx - u * 1.7, fy);
      ctx.closePath();
      ctx.fill();

      // umbrella geometry
      const cy = fy - u * 11;
      const cr = w * 0.21;
      const ch = h * 0.065;
      ctx.save();
      ctx.translate(fx, cy);
      ctx.rotate(s.tilt + Math.sin(t * 0.7 + s.ph) * 0.02);
      const shaftBottom = fy - cy - u * 3.6;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = u * 0.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -ch);
      ctx.lineTo(0, shaftBottom);
      ctx.stroke();
      // hand on the handle
      ctx.beginPath();
      ctx.moveTo(0, shaftBottom - u * 0.2);
      ctx.lineTo(u * 0.9, shaftBottom + u * 1.6);
      ctx.stroke();

      // the rain, only inside the canopy's footprint
      ctx.save();
      ctx.beginPath();
      ctx.rect(-cr * 0.9, 0, cr * 1.8, fy - cy);
      ctx.clip();
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = 1.5;
      const fall = fy - cy + u;
      for (const [ux, up, sp] of s.drops) {
        const y = ((t * 0.55 * sp + up) % 1) * fall + ch * 0.4;
        const x = (ux * 2 - 1) * cr * 0.82;
        const len = 6 + sp * 8;
        ctx.globalAlpha = 0.5 + sp * 0.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 1.5, y + len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // the small cloud caught under it
      const drift = Math.sin(t * 0.5 + s.ph) * cr * 0.05;
      cloud(ctx, drift - cr * 0.25, ch * 0.35, cr * 0.32, DUSK.sky, 0.95);
      cloud(ctx, drift + cr * 0.3, ch * 0.3, cr * 0.26, DUSK.sand, 0.9);

      // canopy with a scalloped hem
      const ribs = 7;
      ctx.beginPath();
      ctx.moveTo(-cr, 0);
      ctx.quadraticCurveTo(-cr * 0.9, -ch * 1.4, 0, -ch * 1.2);
      ctx.quadraticCurveTo(cr * 0.9, -ch * 1.4, cr, 0);
      for (let i = ribs; i > 0; i--) {
        const x0 = -cr + (2 * cr * i) / ribs;
        const x1 = -cr + (2 * cr * (i - 1)) / ribs;
        ctx.quadraticCurveTo((x0 + x1) / 2, -ch * 0.28, x1, 0);
      }
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, -ch * 1.2, 0, [[0, DUSK.apricot], [0.55, DUSK.rose], [1, DUSK.clay]]);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(18,11,25,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < ribs; i++) {
        const x = -cr + (2 * cr * i) / ribs;
        ctx.beginPath();
        ctx.moveTo(0, -ch * 1.2);
        ctx.quadraticCurveTo(x * 0.7, -ch * 1.05, x, 0);
        ctx.stroke();
      }
      // a sheen from the sun side
      ctx.fillStyle = 'rgba(255,244,220,0.18)';
      ctx.beginPath();
      ctx.moveTo(-cr * 0.85, -ch * 0.2);
      ctx.quadraticCurveTo(-cr * 0.7, -ch * 1.15, -cr * 0.1, -ch * 1.18);
      ctx.quadraticCurveTo(-cr * 0.5, -ch * 0.9, -cr * 0.55, -ch * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(-1.5, -ch * 1.2 - u * 0.8, 3, u * 0.8);
      ctx.restore();
    },
  },
];

const CAGE_PIECES: Piece[] = [
  {
    id: 'moon-cage',
    label: 'The kept moon: a birdcage hangs from nowhere over a dusk sea with the full moon inside it, its little door open, while a moon-shaped hole of deep night waits in the sky',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      holeSeed: Math.floor(r() * 1e9),
      holeX: 0.72 + r() * 0.1,
      sway: (r() - 0.5) * 0.06,
      craters: Array.from({ length: 6 }, () => [r() - 0.5, r() - 0.5, 0.08 + r() * 0.12]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.78;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.night], [0.5, DUSK.violet], [0.84, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.55, 120, rng(s.starSeed));

      const R = Math.min(w * 0.24, h * 0.19);
      // the empty place where the moon should be: a hole through to deeper night
      const hx = s.holeX * w;
      const hy = h * 0.13;
      const hr = R * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fillStyle = DUSK.ink;
      ctx.fill();
      ctx.clip();
      stars(ctx, w, h * 0.3, 260, rng(s.holeSeed));
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,244,220,0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // a calm sea
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.25, DUSK.violet], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      ctx.fillStyle = DUSK.sand;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, hz, w, 1);
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(w * 0.48, 0);
      ctx.rotate(s.sway);
      const cx = 0;
      const domeTop = h * 0.22;
      const bodyTop = domeTop + R * 0.85;
      const base = bodyTop + R * 1.75;
      const my = (bodyTop + base) / 2 + R * 0.08;

      // moonlight spilling out of the cage
      const glow = ctx.createRadialGradient(cx, my, R * 0.3, cx, my, R * 3.2);
      glow.addColorStop(0, 'rgba(255,244,220,0.38)');
      glow.addColorStop(0.4, 'rgba(242,166,90,0.12)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-w, 0, w * 2, h);

      const bars = 13;
      const barX = (i: number) => -Math.cos((Math.PI * i) / (bars - 1)) * R;
      const bar = (x: number, y0: number, y1: number, dome: boolean) => {
        ctx.beginPath();
        if (dome) {
          ctx.moveTo(cx, domeTop);
          ctx.quadraticCurveTo(x, domeTop, x, bodyTop);
        } else {
          ctx.moveTo(x, y0);
        }
        ctx.lineTo(x, y1);
        ctx.stroke();
      };
      // back half of the cage, faint
      ctx.strokeStyle = 'rgba(18,11,25,0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < bars; i++) bar(barX(i), bodyTop, base, true);
      ctx.beginPath();
      ctx.ellipse(cx, bodyTop, R, R * 0.16, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      // the moon, kept
      const mr = R * 0.56;
      const mg = ctx.createRadialGradient(cx - mr * 0.35, my - mr * 0.4, mr * 0.1, cx, my, mr);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(0.7, DUSK.sand);
      mg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(cx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(181,101,79,0.12)';
      for (const [dx, dy, k] of s.craters) {
        ctx.beginPath();
        ctx.arc(cx + dx * mr * 1.1, my + dy * mr * 1.1, mr * k, 0, Math.PI * 2);
        ctx.fill();
      }

      // the tray it sits on
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.ellipse(cx, base + R * 0.1, R * 1.04, R * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-R * 1.04, base - R * 0.02, R * 2.08, R * 0.12);
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.ellipse(cx, base, R * 1.04, R * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // front bars, with a gap where the little door stood
      const dTop = base - R * 0.95;
      const dBot = base - R * 0.08;
      const dL = -R * 0.3;
      const dR = R * 0.3;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 2;
      for (let i = 0; i < bars; i++) {
        const x = barX(i);
        if (x > dL && x < dR) {
          bar(x, bodyTop, dTop, true);
          bar(x, dBot, base, false);
        } else bar(x, bodyTop, base, true);
      }
      ctx.lineWidth = 2.4;
      for (const y of [bodyTop, bodyTop + (base - bodyTop) * 0.5, base]) {
        if (y === base) continue;
        ctx.beginPath();
        ctx.ellipse(cx, y, R, R * 0.16, 0, 0, Math.PI);
        ctx.stroke();
      }
      // door frame left behind, and the door swung open on its hinge
      ctx.lineWidth = 1.6;
      ctx.strokeRect(dL, dTop, dR - dL, dBot - dTop);
      const dw = dR - dL;
      ctx.beginPath();
      ctx.moveTo(dR, dTop);
      ctx.lineTo(dR + dw * 0.75, dTop + R * 0.12);
      ctx.lineTo(dR + dw * 0.75, dBot + R * 0.12);
      ctx.lineTo(dR, dBot);
      ctx.stroke();
      for (let i = 1; i < 4; i++) {
        const k = i / 4;
        ctx.beginPath();
        ctx.moveTo(dR + dw * 0.75 * k, dTop + R * 0.12 * k);
        ctx.lineTo(dR + dw * 0.75 * k, dBot + R * 0.12 * k);
        ctx.stroke();
      }
      // hook, then a chain that comes from somewhere above the picture
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, domeTop - R * 0.1, R * 0.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      const linkH = R * 0.16;
      for (let y = domeTop - R * 0.2 - linkH; y > -linkH * 2; y -= linkH * 0.8) {
        const flat = Math.round(y / (linkH * 0.8)) % 2 === 0;
        ctx.beginPath();
        ctx.ellipse(cx, y + linkH / 2, flat ? 1.2 : linkH * 0.22, linkH / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // its light on the water
      ctx.fillStyle = DUSK.moon;
      for (let i = 0; i < 12; i++) {
        const k = i / 12;
        const y = hz + 4 + Math.pow(k, 1.4) * (h - hz - 8);
        const half = R * (0.5 - k * 0.25) * (0.7 + 0.3 * Math.sin(i * 2.3));
        ctx.globalAlpha = 0.5 * (1 - k * 0.7);
        ctx.fillRect(w * 0.48 - half, y, half * 2, 1.5 + k * 1.5);
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    id: 'sand-up',
    label: 'Upward hours: a giant hourglass stands in the dunes at dusk and its sand runs the wrong way, rising through the neck and out of the top, where every grain becomes a star',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      cx: 0.56 + r() * 0.08,
      sunX: 0.12 + r() * 0.12,
      grains: Array.from({ length: 140 }, () => [r(), r(), r()]),
      ph: r() * 6,
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.7;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.35, DUSK.night], [0.62, DUSK.violet], [0.86, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, hz * 0.45, 140, rng(s.starSeed));
      // low sun, half behind the far dunes
      const sunX = s.sunX * w;
      const sunR = h * 0.11;
      ctx.fillStyle = DUSK.moon;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(sunX, hz - sunR * 0.1, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // dunes
      ridge(ctx, w, h, hz, h * 0.025, 0.006, s.ph, DUSK.clay);
      ridge(ctx, w, h, h * 0.78, h * 0.03, 0.004, s.ph + 2, vgrad(ctx, h * 0.74, h, [[0, DUSK.rose], [1, DUSK.violet]]));
      ridge(ctx, w, h, h * 0.88, h * 0.02, 0.003, s.ph + 4, vgrad(ctx, h * 0.85, h, [[0, DUSK.violet], [1, DUSK.night]]));

      const cx = s.cx * w;
      const H = h * 0.62;
      const floor = h * 0.9;
      const capH = H * 0.05;
      const topY = floor - H;
      const g0 = topY + capH; // glass top
      const g1 = floor - capH; // glass bottom
      const mid = (g0 + g1) / 2;
      const R = H * 0.26;
      const neck = H * 0.018;
      // half-width of a bulb, u = 0 at its cap, 1 at the neck
      const hw = (u: number) => neck + (R - neck) * (1 - Math.pow(u, 2.2)) * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, u * 2)));
      const glassPath = () => {
        ctx.beginPath();
        const N = 28;
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          ctx.lineTo(cx + hw(u), g0 + (mid - g0) * u);
        }
        for (let i = N; i >= 0; i--) {
          const u = i / N;
          ctx.lineTo(cx + hw(u), g1 - (g1 - mid) * u);
        }
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          ctx.lineTo(cx - hw(u), g1 - (g1 - mid) * u);
        }
        for (let i = N; i >= 0; i--) {
          const u = i / N;
          ctx.lineTo(cx - hw(u), g0 + (mid - g0) * u);
        }
        ctx.closePath();
      };

      // long shadow away from the sun
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.05, floor);
      ctx.lineTo(cx + R * 1.05, floor);
      ctx.lineTo(w * 1.1, floor - h * 0.02);
      ctx.lineTo(w * 1.1, floor - h * 0.1);
      ctx.closePath();
      ctx.fill();

      // the back post, seen through the glass
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.fillRect(cx + R * 0.3 - 2, topY + capH, 4, H - capH * 2);

      // glass
      glassPath();
      ctx.fillStyle = 'rgba(127,183,190,0.16)';
      ctx.fill();

      // the sand left below, hollowed at the centre where it drains upward
      const lvl = 0.5 + 0.06 * Math.sin(t * 0.08 + s.ph);
      const sy = g1 - (g1 - mid) * lvl;
      const shw = hw(lvl);
      ctx.save();
      glassPath();
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, sy - R * 0.2, g1, [[0, DUSK.moon], [0.25, DUSK.sand], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.moveTo(cx - R - 4, g1 + 2);
      ctx.lineTo(cx - R - 4, sy - R * 0.02);
      ctx.quadraticCurveTo(cx - shw * 0.3, sy, cx, sy + R * 0.22);
      ctx.quadraticCurveTo(cx + shw * 0.3, sy, cx + R + 4, sy - R * 0.02);
      ctx.lineTo(cx + R + 4, g1 + 2);
      ctx.closePath();
      ctx.fill();
      // a little drift of grains clinging to the ceiling of the upper bulb
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.5, g0 - 1);
      ctx.quadraticCurveTo(cx - R * 0.15, g0 + R * 0.05, cx, g0 + R * 0.12);
      ctx.quadraticCurveTo(cx + R * 0.15, g0 + R * 0.05, cx + R * 0.5, g0 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // the thread of sand running up through the neck
      ctx.strokeStyle = DUSK.apricot;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, sy + R * 0.2);
      ctx.lineTo(cx, topY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // glass highlights and outline
      glassPath();
      ctx.strokeStyle = 'rgba(255,244,220,0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,220,0.35)';
      ctx.lineWidth = 3;
      for (const [a, b] of [[g0, mid], [mid, g1]] as const) {
        ctx.beginPath();
        for (let i = 2; i <= 9; i++) {
          const u = i / 14;
          const y = a === g0 ? a + (b - a) * u : b - (b - a) * u;
          ctx.lineTo(cx - hw(u) * 0.72, y);
        }
        ctx.stroke();
      }

      // frame: two caps and three turned posts
      ctx.fillStyle = DUSK.ink;
      for (const px of [cx - R * 1.12, cx + R * 1.12]) {
        ctx.fillRect(px - 3, topY + capH, 6, H - capH * 2);
      }
      const cap = (y: number) => {
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(cx - R * 1.3, y, R * 2.6, capH);
        ctx.fillStyle = DUSK.clay;
        ctx.fillRect(cx - R * 1.3, y, R * 2.6, 2);
      };
      cap(topY);
      cap(floor - capH);
      // the hole in the top cap the sand escapes through
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(cx - 1.5, topY, 3, capH);

      // grains rising out of the top, cooling into stars
      for (const [p, dx, k] of s.grains) {
        const q = (p + t * (0.03 + k * 0.03)) % 1;
        const y = topY - q * topY * 1.05;
        const spread = Math.pow(q, 1.3) * w * 0.32 * (dx - 0.5) * 2;
        const x = cx + spread + Math.sin(t * 0.7 + p * 20) * q * 8;
        ctx.globalAlpha = q < 0.08 ? 0.9 : 0.35 + 0.55 * Math.abs(Math.sin(t * 1.5 + p * 30));
        ctx.fillStyle = q < 0.45 ? DUSK.apricot : q < 0.7 ? DUSK.sand : DUSK.moon;
        const sz = q > 0.75 && k > 0.8 ? 2 : 1.4;
        ctx.fillRect(x, y, sz, sz);
      }
      ctx.globalAlpha = 1;
    },
  },
];

const SEA_PIECES: Piece[] = [
  {
    id: 'sea-above',
    label: 'Sea overhead: at dusk the ocean hangs upside down above the dunes, a sailboat floats keel-up on its underside with its sail pointing at the ground, and a figure below reaches up as drops fall slowly onto the sand',
    layout: 'wide',
    setup: (_w, _h, r) => {
      const boatX = 0.3 + r() * 0.12;
      return {
        ph: r() * 6,
        boatX,
        figX: boatX + 0.05 + r() * 0.03,
        sunX: 0.68 + r() * 0.12,
        glints: Array.from({ length: 26 }, () => [r(), r(), r()]),
        drops: Array.from({ length: 9 }, () => [0.08 + r() * 0.84, r(), 0.7 + r() * 0.6]),
      };
    },
    draw: (ctx, w, h, t, s) => {
      const base = h * 0.34;
      const A = h * 0.018;
      const hz = h * 0.72;
      const k1 = (Math.PI * 2 * 1.4) / w;
      const k2 = (Math.PI * 2 * 3.7) / w;
      const surf = (x: number) =>
        base + Math.sin(x * k1 + t * 0.7 + s.ph) * A + Math.sin(x * k2 - t * 1.1) * A * 0.45;

      // the open dusk between the sea above and the sand below
      ctx.fillStyle = vgrad(ctx, base - A * 2, hz, [
        [0, DUSK.violet],
        [0.5, DUSK.rose],
        [0.9, DUSK.apricot],
        [1, DUSK.sand],
      ]);
      ctx.fillRect(0, 0, w, h);

      // a low sun sitting on the dunes
      const sx = s.sunX * w;
      const sr = h * 0.09;
      const glow = ctx.createRadialGradient(sx, hz, sr * 0.5, sx, hz, sr * 4.5);
      glow.addColorStop(0, 'rgba(255,244,220,0.5)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz + 2);
      const sg = ctx.createRadialGradient(sx, hz - sr * 0.3, sr * 0.1, sx, hz, sr);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, hz, sr, 0, Math.PI * 2);
      ctx.fill();

      // the sea, seen from underneath
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      for (let x = w; x >= -6; x -= 6) ctx.lineTo(x, surf(x));
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, 0, base + A, [
        [0, DUSK.ink],
        [0.55, DUSK.night],
        [0.86, DUSK.violet],
        [1, DUSK.rose],
      ]);
      ctx.fill();

      // sunset light wavering inside the water
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const yb = base - (i + 1) * h * 0.05;
        ctx.strokeStyle = `rgba(242,166,90,${(0.16 * (1 - i / 5)).toFixed(3)})`;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = yb + Math.sin(x * k1 * 1.6 + t * 0.4 * (i + 1) + i * 1.9) * A * 0.7;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // the waterline
      ctx.strokeStyle = 'rgba(233,216,180,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        if (x === 0) ctx.moveTo(x, surf(x));
        else ctx.lineTo(x, surf(x));
      }
      ctx.stroke();

      // the sun's glitter, upside down on the underside of the sea
      ctx.fillStyle = DUSK.moon;
      for (const [rx, ry, rl] of s.glints) {
        const x = sx + (rx - 0.5) * h * 0.7;
        const near = 1 - Math.abs(rx - 0.5) * 2;
        const y = surf(x) - 3 - ry * h * 0.07;
        ctx.globalAlpha = (0.25 + 0.5 * Math.abs(Math.sin(t * 1.8 + rx * 40))) * near;
        const len = (4 + rl * h * 0.05) * (0.4 + near * 0.6);
        ctx.fillRect(x - len / 2, y, len, 1.5);
      }
      ctx.globalAlpha = 1;

      // a sailboat floating keel-up, sail hanging toward the ground
      const bx = s.boatX * w;
      const by = surf(bx);
      const ang = Math.atan((surf(bx + 4) - surf(bx - 4)) / 8);
      const L = h * 0.16;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ang);
      const hull = ctx.createLinearGradient(0, 0, 0, -L * 0.26);
      hull.addColorStop(0, DUSK.apricot);
      hull.addColorStop(0.45, DUSK.clay);
      hull.addColorStop(1, DUSK.ink);
      ctx.fillStyle = hull;
      ctx.beginPath();
      ctx.moveTo(-L * 0.52, 0);
      ctx.lineTo(L * 0.62, 0);
      ctx.quadraticCurveTo(L * 0.42, -L * 0.24, L * 0.1, -L * 0.26);
      ctx.lineTo(-L * 0.36, -L * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(-L * 0.5, -1, L * 1.1, 2.5);
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, L * 1.05);
      ctx.stroke();
      const sail = ctx.createLinearGradient(0, 0, L * 0.6, 0);
      sail.addColorStop(0, DUSK.moon);
      sail.addColorStop(1, DUSK.sand);
      ctx.fillStyle = sail;
      ctx.beginPath();
      ctx.moveTo(2, L * 0.1);
      ctx.lineTo(2, L * 0.96);
      ctx.quadraticCurveTo(L * 0.3, L * 0.78, L * 0.56, L * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.moveTo(-2, L * 0.16);
      ctx.lineTo(-2, L * 0.84);
      ctx.lineTo(-L * 0.32, L * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(0, L * 1.05);
      ctx.lineTo(L * 0.14, L * 1.0 + Math.sin(t * 3) * L * 0.02);
      ctx.lineTo(0, L * 0.97);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // dunes
      const ridgeY = (x: number, b: number, amp: number, f: number, p: number) =>
        b + Math.sin(x * f + p) * amp + Math.sin(x * f * 2.3 + p * 1.7) * amp * 0.35;
      ridge(ctx, w, h, hz, h * 0.012, 5 / w, 1.3, vgrad(ctx, hz - h * 0.02, h, [[0, DUSK.clay], [1, DUSK.violet]]));
      const nf = 3.2 / w;
      ridge(ctx, w, h, h * 0.86, h * 0.035, nf, 0.4, vgrad(ctx, h * 0.8, h, [[0, DUSK.clay], [0.6, DUSK.night], [1, DUSK.ink]]));

      // drops falling from the sea onto the sand
      for (const [rx, ph, sp] of s.drops) {
        const x = rx * w;
        const y0 = surf(x) + 2;
        const y1 = ridgeY(x, h * 0.86, h * 0.035, nf, 0.4);
        const p = (t * 0.1 * sp + ph) % 1;
        const y = y0 + p * p * (y1 - y0);
        ctx.globalAlpha = 0.75 * (1 - p * 0.5);
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.ellipse(x, y, 1.3, 2.2 + p * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(x, surf(x) + 1.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // a figure on the near dune, reaching up toward the boat
      const fx = s.figX * w;
      const fy = ridgeY(fx, h * 0.86, h * 0.035, nf, 0.4) + 1;
      const fh = h * 0.08;
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy);
      ctx.lineTo(fx + 3, fy);
      ctx.lineTo(fx - fh * 1.8, fy + fh * 0.18);
      ctx.lineTo(fx - fh * 1.9, fy + fh * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(fx - fh * 0.1, fy);
      ctx.lineTo(fx + fh * 0.1, fy);
      ctx.lineTo(fx + fh * 0.12, fy - fh * 0.72);
      ctx.lineTo(fx - fh * 0.12, fy - fh * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + fh * 0.02, fy - fh * 0.84, fh * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = Math.max(1.5, fh * 0.06);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - fh * 0.08, fy - fh * 0.66);
      ctx.lineTo(fx - fh * 0.2, fy - fh * 1.15);
      ctx.moveTo(fx + fh * 0.08, fy - fh * 0.66);
      ctx.lineTo(fx + fh * 0.2, fy - fh * 0.3);
      ctx.stroke();
      ctx.lineCap = 'butt';
    },
  },
  {
    id: 'peeled-dusk',
    label: 'Peeled dusk: a calm sunset seascape with a rowboat on the glitter path, its corner curling up like a page to show deep night and a crescent moon underneath, while the back of the dusk is a bright daytime sky',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      nightSeed: Math.floor(r() * 1e9),
      a: 0.47 + r() * 0.06,
      b: 0.33 + r() * 0.05,
      sunX: 0.24 + r() * 0.08,
      boatX: 0.34 + r() * 0.05,
      clouds: Array.from({ length: 3 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.56;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.night], [0.45, DUSK.violet], [0.8, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, h * 0.28, 70, rng(s.starSeed));
      for (const [cx, cy, cs] of s.clouds) {
        cloud(ctx, w * (0.15 + cx * 0.7), h * (0.2 + cy * 0.2), w * (0.04 + cs * 0.03), DUSK.rose, 0.45);
      }

      // the sun on the horizon
      const sx = s.sunX * w;
      const sr = w * 0.1;
      const glow = ctx.createRadialGradient(sx, hz, sr * 0.6, sx, hz, sr * 4);
      glow.addColorStop(0, 'rgba(255,244,220,0.45)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz);
      const sg = ctx.createRadialGradient(sx, hz - sr * 0.3, sr * 0.1, sx, hz, sr);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, hz, sr, Math.PI, Math.PI * 2);
      ctx.fill();

      // a still sea with the sun's path on it
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.apricot], [0.08, DUSK.rose], [0.45, DUSK.violet], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      ctx.fillStyle = DUSK.sand;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, hz, w, 1);
      for (let i = 0; i < 16; i++) {
        const k = i / 16;
        const y = hz + 3 + Math.pow(k, 1.3) * (h - hz - 6);
        const half = sr * (1.05 - k * 0.45) * (0.6 + 0.4 * Math.sin(i * 2.1));
        ctx.globalAlpha = 0.55 * (1 - k * 0.65);
        ctx.fillStyle = i % 3 === 0 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(sx - half + Math.sin(i * 1.7) * sr * 0.2, y, half * 2, 1.5 + k * 2);
      }
      ctx.globalAlpha = 1;

      // a rowboat on the glitter
      const bx = s.boatX * w;
      const by = hz + h * 0.09;
      const L = w * 0.1;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(bx - L * 0.55, by - L * 0.08);
      ctx.lineTo(bx + L * 0.55, by - L * 0.12);
      ctx.quadraticCurveTo(bx + L * 0.3, by + L * 0.12, bx - L * 0.35, by + L * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx - L * 0.02, by - L * 0.36, L * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(bx - L * 0.08, by - L * 0.3, L * 0.13, L * 0.22);
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx - L * 0.1, by - L * 0.18);
      ctx.lineTo(bx - L * 0.55, by + L * 0.18);
      ctx.stroke();

      // the corner of the evening, peeled back
      const P1 = { x: w - s.a * w, y: h };
      const P2 = { x: w, y: h - s.b * h };
      const dx = P2.x - P1.x;
      const dy = P2.y - P1.y;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const vx = w - P1.x;
      const vy = h - P1.y;
      const dot = vx * ux + vy * uy;
      const Cp = { x: P1.x + 2 * dot * ux - vx, y: P1.y + 2 * dot * uy - vy };
      const M = { x: (P1.x + P2.x) / 2, y: (P1.y + P2.y) / 2 };

      // underneath: night
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w, h);
      ctx.lineTo(P1.x, P1.y);
      ctx.lineTo(P2.x, P2.y);
      ctx.closePath();
      ctx.fillStyle = DUSK.ink;
      ctx.fill();
      ctx.clip();
      const neb = ctx.createRadialGradient(w, h, 0, w, h, s.a * w);
      neb.addColorStop(0, 'rgba(61,42,92,0.7)');
      neb.addColorStop(1, 'rgba(61,42,92,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(P1.x, P2.y, w - P1.x, h - P2.y);
      stars(ctx, w, h, 900, rng(s.nightSeed));
      const cr = Math.min(s.a * w, s.b * h) * 0.12;
      const mx = w - s.a * w * 0.24;
      const my = h - s.b * h * 0.3;
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(mx, my, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(mx + cr * 0.4, my - cr * 0.18, cr * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // the flap: the back of the dusk is a daytime sky
      const bulge = (p: { x: number; y: number }, q: { x: number; y: number }) => {
        const cx = (p.x + q.x) / 2;
        const cy = (p.y + q.y) / 2;
        return { x: cx + (cx - M.x) * 0.08, y: cy + (cy - M.y) * 0.08 };
      };
      const c1 = bulge(P1, Cp);
      const c2 = bulge(Cp, P2);
      const flap = () => {
        ctx.beginPath();
        ctx.moveTo(P1.x, P1.y);
        ctx.quadraticCurveTo(c1.x, c1.y, Cp.x, Cp.y);
        ctx.quadraticCurveTo(c2.x, c2.y, P2.x, P2.y);
        ctx.closePath();
      };
      ctx.save();
      ctx.shadowColor = 'rgba(18,11,25,0.6)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = -6;
      ctx.shadowOffsetY = -4;
      flap();
      ctx.fillStyle = DUSK.sky;
      ctx.fill();
      ctx.restore();

      ctx.save();
      flap();
      ctx.clip();
      const day = ctx.createLinearGradient(M.x, M.y, Cp.x, Cp.y);
      day.addColorStop(0, DUSK.sky);
      day.addColorStop(0.75, DUSK.moon);
      day.addColorStop(1, DUSK.sand);
      ctx.fillStyle = day;
      ctx.fillRect(0, 0, w, h);
      const fu = Math.min(s.a * w, s.b * h);
      cloud(ctx, M.x + (Cp.x - M.x) * 0.45 + ux * fu * 0.2, M.y + (Cp.y - M.y) * 0.45 + uy * fu * 0.2, fu * 0.1, DUSK.moon, 0.95);
      cloud(ctx, M.x + (Cp.x - M.x) * 0.7 - ux * fu * 0.18, M.y + (Cp.y - M.y) * 0.7 - uy * fu * 0.18, fu * 0.07, DUSK.moon, 0.9);
      const crease = ctx.createLinearGradient(M.x, M.y, Cp.x, Cp.y);
      crease.addColorStop(0, 'rgba(18,11,25,0.38)');
      crease.addColorStop(0.22, 'rgba(18,11,25,0)');
      ctx.fillStyle = crease;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      flap();
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    },
  },
];

const JAR_PIECES: Piece[] = [
  {
    id: 'bottled-dusk',
    label: 'Bottled dusk: on a stone plinth in a night desert stands a glass bell jar holding a whole sunset inside it, a small sea and a low sun glowing under the glass while a crescent moon and stars hang in the dark outside',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      moonX: 0.16 + r() * 0.12,
      moonY: 0.12 + r() * 0.08,
      sunX: 0.38 + r() * 0.24,
      dunePh: r() * 6,
      clouds: Array.from({ length: 2 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.66;

      // the night outside the glass
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.7, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.9, 140, rng(s.starSeed));

      // a thin crescent moon
      const mx = s.moonX * w;
      const my = s.moonY * h;
      const mr = w * 0.045;
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(mx + mr * 0.42, my - mr * 0.2, mr * 0.9, 0, Math.PI * 2);
      ctx.fill();

      // dark dunes
      ridge(ctx, w, h, hz - h * 0.02, h * 0.018, 0.012, s.dunePh, DUSK.night);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz + h * 0.01, w, h);

      // the jar's light spilling onto the sand
      const cx = w * 0.5;
      const base = h * 0.78;
      const pool = ctx.createRadialGradient(cx, base + h * 0.03, 0, cx, base + h * 0.03, w * 0.55);
      pool.addColorStop(0, 'rgba(242,166,90,0.42)');
      pool.addColorStop(0.5, 'rgba(217,108,117,0.14)');
      pool.addColorStop(1, 'rgba(217,108,117,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, hz, w, h - hz);

      // the plinth
      const pw = w * 0.36;
      const ph = h * 0.16;
      const top = base;
      ctx.fillStyle = vgrad(ctx, top, top + ph, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.fillRect(cx - pw / 2, top, pw, ph);
      ctx.fillStyle = DUSK.sand;
      ctx.fillRect(cx - pw / 2 - w * 0.015, top - h * 0.012, pw + w * 0.03, h * 0.016);
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.fillRect(cx + pw * 0.18, top + h * 0.004, pw * 0.32, ph);
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(cx - pw / 2 - w * 0.02, top + ph, pw + w * 0.04, h * 0.012);

      // the bell jar
      const jw = w * 0.27;
      const jb = top - h * 0.012;
      const jt = h * 0.32;
      const jar = () => {
        ctx.beginPath();
        ctx.moveTo(cx - jw, jb);
        ctx.lineTo(cx - jw, jt + jw);
        ctx.arc(cx, jt + jw, jw, Math.PI, 0);
        ctx.lineTo(cx + jw, jb);
        ctx.closePath();
      };

      // inside: a whole sunset
      ctx.save();
      jar();
      ctx.clip();
      const ihz = jb - (jb - jt) * 0.3;
      ctx.fillStyle = vgrad(ctx, jt, ihz, [[0, DUSK.violet], [0.45, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(cx - jw, jt, jw * 2, ihz - jt);
      for (const [px, py, ps] of s.clouds) {
        cloud(ctx, cx - jw * 0.6 + px * jw * 1.2, jt + jw * (0.55 + py * 0.5), jw * (0.12 + ps * 0.06), DUSK.rose, 0.6);
      }
      const sx = cx - jw + s.sunX * jw * 2;
      const sr = jw * 0.3;
      const glow = ctx.createRadialGradient(sx, ihz, sr * 0.5, sx, ihz, sr * 3.4);
      glow.addColorStop(0, 'rgba(255,244,220,0.55)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - jw, jt, jw * 2, ihz - jt);
      const sg = ctx.createRadialGradient(sx, ihz - sr * 0.3, sr * 0.1, sx, ihz, sr);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, ihz, sr, Math.PI, Math.PI * 2);
      ctx.fill();
      // a little sea with the sun's path on it
      ctx.fillStyle = vgrad(ctx, ihz, jb, [[0, DUSK.rose], [0.5, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(cx - jw, ihz, jw * 2, jb - ihz);
      for (let i = 0; i < 9; i++) {
        const k = i / 9;
        const y = ihz + 2 + k * (jb - ihz - 4);
        const half = sr * (1 - k * 0.5) * (0.6 + 0.4 * Math.sin(i * 2.3));
        ctx.globalAlpha = 0.6 * (1 - k * 0.6);
        ctx.fillStyle = i % 3 === 0 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(sx - half + Math.sin(i * 1.9) * sr * 0.15, y, half * 2, 1.2 + k * 1.6);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // the glass: a soft halo, a rim and two highlights
      ctx.save();
      ctx.shadowColor = 'rgba(242,166,90,0.55)';
      ctx.shadowBlur = w * 0.08;
      jar();
      ctx.strokeStyle = 'rgba(255,244,220,0.5)';
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.stroke();
      ctx.restore();
      const sheen = ctx.createLinearGradient(cx - jw, 0, cx + jw, 0);
      sheen.addColorStop(0, 'rgba(255,244,220,0.18)');
      sheen.addColorStop(0.18, 'rgba(255,244,220,0)');
      sheen.addColorStop(0.85, 'rgba(255,244,220,0)');
      sheen.addColorStop(1, 'rgba(255,244,220,0.12)');
      ctx.fillStyle = sheen;
      jar();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,220,0.7)';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, w * 0.008);
      ctx.beginPath();
      ctx.arc(cx, jt + jw, jw * 0.8, Math.PI * 1.12, Math.PI * 1.38);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.beginPath();
      ctx.moveTo(cx - jw * 0.8, jt + jw * 1.15);
      ctx.lineTo(cx - jw * 0.8, jt + jw * 1.6);
      ctx.stroke();
      ctx.lineCap = 'butt';
      // the knob on top
      ctx.fillStyle = DUSK.moon;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(cx, jt - w * 0.016, w * 0.018, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    },
  },
  {
    id: 'window-flock',
    label: 'Window flock: over a still violet sea at dusk a flock of window frames migrates slowly across the sky in a loose V, beating their shutters like wings, each one showing a bright daytime sky with a cloud, their reflections trembling in the water below a small pier where a figure watches',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      sunX: 0.72 + r() * 0.12,
      lead: 0.55 + r() * 0.25,
      flockY: 0.3 + r() * 0.03,
      // a loose chevron: the leader first, then pairs trailing behind it
      windows: Array.from({ length: 5 }, (_, i) => {
        const rank = Math.ceil(i / 2);
        const side = i === 0 ? 0 : i % 2 ? -1 : 1;
        return {
          dx: -rank * (2.2 + r() * 0.3),
          dy: side * rank * (1.05 + r() * 0.1),
          s: 1 - rank * 0.12 + r() * 0.06,
          ph: r() * 6,
          cl: r(),
        };
      }),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.64;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.night], [0.45, DUSK.violet], [0.82, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.4, 90, rng(s.starSeed));

      // the sun half sunk in the sea
      const sx = s.sunX * w;
      const sr = h * 0.08;
      const glow = ctx.createRadialGradient(sx, hz, sr * 0.5, sx, hz, sr * 5);
      glow.addColorStop(0, 'rgba(255,244,220,0.45)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz);
      const sg = ctx.createRadialGradient(sx, hz - sr * 0.3, sr * 0.1, sx, hz, sr);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, hz, sr, Math.PI, Math.PI * 2);
      ctx.fill();

      // the sea
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.25, DUSK.violet], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = DUSK.sand;
      ctx.fillRect(0, hz, w, 1);
      for (let i = 0; i < 12; i++) {
        const k = i / 12;
        const y = hz + 3 + Math.pow(k, 1.3) * (h - hz - 6);
        const half = sr * (1.1 - k * 0.5) * (0.6 + 0.4 * Math.sin(i * 2.1 + t * 0.8));
        ctx.globalAlpha = 0.5 * (1 - k * 0.7);
        ctx.fillStyle = i % 3 === 0 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(sx - half + Math.sin(i * 1.7 + t * 0.5) * sr * 0.2, y, half * 2, 1.5 + k * 2);
      }
      ctx.globalAlpha = 1;

      // the flock: open windows full of daytime
      const unit = h * 0.1;
      const windowAt = (wd: any) => {
        // the whole V wraps together so the formation never breaks apart
        const tail = unit * 6;
        const span = w + tail + unit * 2;
        const x = ((s.lead * w + unit + t * w * 0.012) % span) - unit + wd.dx * unit;
        const y = s.flockY * h + wd.dy * unit + Math.sin(t * 0.6 + wd.ph) * h * 0.012;
        const ww = unit * wd.s;
        const wh = ww * 1.3;
        const tilt = Math.sin(t * 0.4 + wd.ph) * 0.05;
        return { x, y, ww, wh, tilt };
      };
      const paintWindow = (wd: any, x: number, y: number, ww: number, wh: number, tilt: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        const f = Math.max(1.5, ww * 0.07);
        // the shutters beat slowly, like wings
        const open = 0.5 + 0.5 * Math.sin(t * 2.2 + wd.ph);
        const sw = (ww / 2) * (0.3 + 0.7 * open);
        const lift = wh * 0.12 * (1 - open);
        for (const dir of [-1, 1]) {
          const ex = (dir * ww) / 2;
          ctx.beginPath();
          ctx.moveTo(ex, -wh / 2);
          ctx.lineTo(ex + dir * sw, -wh / 2 - lift);
          ctx.lineTo(ex + dir * sw, wh / 2 - lift * 0.4);
          ctx.lineTo(ex, wh / 2);
          ctx.closePath();
          ctx.fillStyle = vgrad(ctx, -wh / 2, wh / 2, [[0, DUSK.rose], [1, DUSK.clay]]);
          ctx.fill();
          ctx.strokeStyle = DUSK.ink;
          ctx.lineWidth = f * 0.5;
          ctx.stroke();
          ctx.beginPath();
          for (let k = 1; k < 4; k++) {
            const yy = -wh / 2 + (wh * k) / 4;
            ctx.moveTo(ex + dir * f, yy - lift * (1 - k / 4) * 0.3);
            ctx.lineTo(ex + dir * (sw - f), yy - lift * (1 - k / 4) * 0.8);
          }
          ctx.strokeStyle = 'rgba(18,11,25,0.45)';
          ctx.lineWidth = Math.max(1, f * 0.35);
          ctx.stroke();
        }
        ctx.fillStyle = vgrad(ctx, -wh / 2, wh / 2, [[0, DUSK.sky], [1, DUSK.moon]]);
        ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-ww / 2, -wh / 2, ww, wh);
        ctx.clip();
        cloud(ctx, -ww * 0.2 + wd.cl * ww * 0.4, -wh * 0.05 + wd.cl * wh * 0.2, ww * 0.18, DUSK.moon, 0.95);
        ctx.restore();
        ctx.strokeStyle = DUSK.ink;
        ctx.lineWidth = f;
        ctx.strokeRect(-ww / 2, -wh / 2, ww, wh);
        ctx.lineWidth = f * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, -wh / 2);
        ctx.lineTo(0, wh / 2);
        ctx.moveTo(-ww / 2, -wh * 0.05);
        ctx.lineTo(ww / 2, -wh * 0.05);
        ctx.stroke();
        // a sill catching the sunset
        ctx.fillStyle = DUSK.clay;
        ctx.fillRect(-ww / 2 - f, wh / 2, ww + f * 2, f * 1.2);
        ctx.restore();
      };

      for (const wd of s.windows) {
        const { x, y, ww, wh } = windowAt(wd);
        // reflection: a trembling column of daylight in the sea
        const ry = hz + (hz - y) * 0.55;
        ctx.globalAlpha = 0.22 * wd.s;
        for (let k = 0; k < 6; k++) {
          const yy = ry - wh * 0.35 + k * (wh * 0.14);
          const off = Math.sin(t * 1.6 + k * 1.3 + wd.ph) * ww * 0.08;
          ctx.fillStyle = k % 2 ? DUSK.sky : DUSK.moon;
          ctx.fillRect(x - ww * 0.4 + off, yy, ww * 0.8, Math.max(1, wh * 0.06));
        }
        ctx.globalAlpha = 1;
      }
      for (const wd of s.windows) {
        const { x, y, ww, wh, tilt } = windowAt(wd);
        ctx.save();
        ctx.shadowColor = 'rgba(18,11,25,0.45)';
        ctx.shadowBlur = ww * 0.4;
        ctx.shadowOffsetY = ww * 0.12;
        ctx.fillStyle = DUSK.ink;
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
        ctx.restore();
        paintWindow(wd, x, y, ww, wh, tilt);
      }

      // a small pier and someone watching from it
      const py = hz + h * 0.1;
      const pierEnd = w * 0.26;
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(0, py, pierEnd, h * 0.018);
      for (let i = 0; i < 5; i++) {
        const px = (pierEnd / 5) * (i + 0.6);
        ctx.fillRect(px, py, h * 0.01, h - py);
      }
      const fx = pierEnd - w * 0.03;
      const fh = h * 0.12;
      ctx.beginPath();
      ctx.moveTo(fx - fh * 0.11, py);
      ctx.lineTo(fx + fh * 0.11, py);
      ctx.lineTo(fx + fh * 0.13, py - fh * 0.72);
      ctx.lineTo(fx - fh * 0.13, py - fh * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + fh * 0.03, py - fh * 0.84, fh * 0.11, 0, Math.PI * 2);
      ctx.fill();
    },
  },
];

const DRAWER_PIECES: Piece[] = [
  {
    id: 'sky-drawers',
    label: 'Drawers of weather: a tall wooden chest of drawers stands alone on the dunes at dusk with its drawers pulled out, one holding a folded blue noon with a cloud, one a starry night with a crescent moon, one a small sunset, while above it a drawer-shaped piece is missing from the real sky and a single cloud drifts out of the top drawer',
    layout: 'wide',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      holeSeed: Math.floor(r() * 1e9),
      chestX: 0.36 + r() * 0.08,
      pulls: [0.75 + r() * 0.25, 0.55 + r() * 0.25, 0.8 + r() * 0.2],
      order: [0, 1, 2].sort(() => r() - 0.5),
      dunePh: r() * 6,
      sunX: 0.8 + r() * 0.08,
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.66;
      duskSky(ctx, w, hz);
      stars(ctx, w, hz * 0.45, 110, rng(s.starSeed));

      // a low sun far off to the right
      const sx = s.sunX * w;
      const sr = h * 0.07;
      const glow = ctx.createRadialGradient(sx, hz, sr * 0.4, sx, hz, sr * 5);
      glow.addColorStop(0, 'rgba(255,244,220,0.45)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(sx, hz, sr, Math.PI, Math.PI * 2);
      ctx.fill();

      // dunes, with long shadows thrown left
      ridge(ctx, w, h, hz - h * 0.015, h * 0.02, 0.006, s.dunePh, DUSK.clay);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.clay], [0.35, DUSK.rose], [1, DUSK.violet]]);
      ctx.fillRect(0, hz + h * 0.01, w, h);
      ridge(ctx, w, h, h * 0.86, h * 0.018, 0.009, s.dunePh + 2, 'rgba(61,42,92,0.55)');

      // the chest
      const cw = h * 0.4;
      const cx = s.chestX * w;
      const foot = h * 0.84;
      const ch = h * 0.5;
      const top = foot - ch;
      const depth = cw * 0.22; // the side face, lit by the sun

      // shadow along the sand, away from the sun
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2, foot);
      ctx.lineTo(cx + cw / 2 + depth, foot);
      ctx.lineTo(cx - cw * 2.4, foot + h * 0.08);
      ctx.lineTo(cx - cw * 3.1, foot + h * 0.05);
      ctx.closePath();
      ctx.fill();

      // a drawer-shaped gap in the real sky, as if it had been taken out
      const gw = cw * 0.86;
      const gh = ch / 4 - h * 0.02;
      const gx = cx - gw / 2 + cw * 0.35;
      const gy = h * 0.1;
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(gx, gy, gw, gh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(gx, gy, gw, gh);
      ctx.clip();
      ctx.translate(gx, gy);
      stars(ctx, gw, gh, 14, rng(s.holeSeed));
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,244,220,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

      // body: front and sunlit side
      ctx.fillStyle = vgrad(ctx, top, foot, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.fillRect(cx - cw / 2, top, cw, ch);
      ctx.fillStyle = vgrad(ctx, top, foot, [[0, DUSK.apricot], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(cx + cw / 2, top);
      ctx.lineTo(cx + cw / 2 + depth, top - depth * 0.45);
      ctx.lineTo(cx + cw / 2 + depth, foot - depth * 0.45);
      ctx.lineTo(cx + cw / 2, foot);
      ctx.closePath();
      ctx.fill();
      // the top
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2 - 3, top);
      ctx.lineTo(cx + cw / 2 + 3, top);
      ctx.lineTo(cx + cw / 2 + depth + 3, top - depth * 0.45);
      ctx.lineTo(cx - cw / 2 + depth - 3, top - depth * 0.45);
      ctx.closePath();
      ctx.fill();
      // little feet
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(cx - cw / 2 + 3, foot, cw * 0.08, h * 0.02);
      ctx.fillRect(cx + cw / 2 - 3 - cw * 0.08, foot, cw * 0.08, h * 0.02);

      // the four drawers; three are open and hold a different sky
      const dh = ch / 4;
      const inset = cw * 0.06;
      const skyFill = (kind: number, x: number, y: number, ww: number, hh: number) => {
        if (kind === 0) {
          ctx.fillStyle = vgrad(ctx, y, y + hh, [[0, DUSK.sky], [1, DUSK.moon]]);
          ctx.fillRect(x, y, ww, hh);
          cloud(ctx, x + ww * 0.55, y + hh * 0.55, hh * 0.32, DUSK.moon, 0.95);
        } else if (kind === 1) {
          ctx.fillStyle = vgrad(ctx, y, y + hh, [[0, DUSK.ink], [1, DUSK.violet]]);
          ctx.fillRect(x, y, ww, hh);
          ctx.save();
          ctx.translate(x, y);
          stars(ctx, ww, hh, 18, rng(s.starSeed + 7));
          ctx.restore();
          const mr = hh * 0.28;
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.arc(x + ww * 0.3, y + hh * 0.5, mr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.arc(x + ww * 0.3 + mr * 0.45, y + hh * 0.42, mr * 0.88, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = vgrad(ctx, y, y + hh, [[0, DUSK.violet], [0.5, DUSK.rose], [1, DUSK.apricot]]);
          ctx.fillRect(x, y, ww, hh);
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.arc(x + ww * 0.62, y + hh, hh * 0.38, Math.PI, Math.PI * 2);
          ctx.fill();
        }
      };

      // bottom to top, so each pulled drawer hangs over the one beneath it
      for (let i = 3; i >= 0; i--) {
        const dy = top + i * dh;
        const open = i === 3 ? 0 : s.pulls[i];
        const fx = cx - cw / 2 + inset;
        const fw = cw - inset * 2;
        const fy = dy + dh * 0.12;
        const fh = dh * 0.76;
        // empty socket behind the drawer
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(fx, fy, fw, fh);
        if (open > 0) {
          // pulled toward us: the drawer drops a little and shows its open top
          // a slim front, so each slice of sky stays in view above the next drawer
          const ffh = dh * 0.55;
          const oy = dh * 0.42 * open;
          const ox = -oy * 0.3;
          const pull = oy;
          const ix = fx + ox + inset * 0.4;
          const iw = fw - inset * 0.8;
          // the interior, seen from above, is a slice of sky
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(fx + inset * 0.4, fy + 2);
          ctx.lineTo(fx + fw - inset * 0.4, fy + 2);
          ctx.lineTo(ix + iw, fy + oy);
          ctx.lineTo(ix, fy + oy);
          ctx.closePath();
          ctx.clip();
          skyFill(s.order[i], ix - pull, fy, iw + pull * 2, oy + 2);
          ctx.restore();
          // drawer sides
          ctx.fillStyle = DUSK.clay;
          ctx.beginPath();
          ctx.moveTo(fx + fw - inset * 0.4, fy + 2);
          ctx.lineTo(fx + fw, fy + 2);
          ctx.lineTo(fx + fw + ox, fy + oy);
          ctx.lineTo(ix + iw, fy + oy);
          ctx.closePath();
          ctx.fill();
          // drawer front
          ctx.fillStyle = vgrad(ctx, fy + oy, fy + oy + ffh, [[0, DUSK.sand], [1, DUSK.clay]]);
          ctx.fillRect(fx + ox, fy + oy, fw, ffh);
          ctx.strokeStyle = 'rgba(18,11,25,0.5)';
          ctx.lineWidth = 1;
          ctx.strokeRect(fx + ox + 0.5, fy + oy + 0.5, fw - 1, ffh - 1);
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.arc(fx + ox + fw / 2, fy + oy + ffh / 2, Math.max(2, fh * 0.09), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = vgrad(ctx, fy, fy + fh, [[0, DUSK.clay], [1, DUSK.night]]);
          ctx.fillRect(fx, fy, fw, fh);
          ctx.strokeStyle = 'rgba(233,216,180,0.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fh - 1);
          ctx.fillStyle = DUSK.sand;
          ctx.beginPath();
          ctx.arc(fx + fw / 2, fy + fh / 2, Math.max(2, fh * 0.09), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // one cloud has slipped out of the top drawer and drifts toward the gap
      cloud(ctx, cx + cw * 0.55, top - h * 0.12, h * 0.045, DUSK.moon, 0.9);
      cloud(ctx, cx + cw * 0.95, top - h * 0.27, h * 0.03, DUSK.sand, 0.7);
    },
  },
  {
    id: 'star-glass',
    label: 'Star glass: a tall hourglass stands on the night dunes, its upper bulb holding a draining night sky full of stars and a crescent moon, the stars trickling one by one through the narrow neck and warming into a heap of glowing sunset sand in the lower bulb',
    layout: 'portrait',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      innerSeed: Math.floor(r() * 1e9),
      moonX: r() < 0.5 ? -0.38 : 0.38,
      dunePh: r() * 6,
      grains: Array.from({ length: 22 }, () => [r(), r()]),
      embers: Array.from({ length: 14 }, () => [r(), r(), r() * 6]),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.74;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.65, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz, 120, rng(s.starSeed));
      ridge(ctx, w, h, hz - h * 0.01, h * 0.02, 0.014, s.dunePh, DUSK.night);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz + h * 0.012, w, h);

      const cx = w * 0.5;
      const capW = w * 0.56;
      const capH = h * 0.03;
      const y0 = h * 0.12; // inner top of the glass
      const y1 = h * 0.82; // inner bottom
      const yn = (y0 + y1) / 2;
      const bw = w * 0.22; // bulb half-width
      const nw = w * 0.012; // neck half-width

      // warm light from the lower bulb on the sand
      const pool = ctx.createRadialGradient(cx, y1 + capH, 0, cx, y1 + capH, w * 0.5);
      pool.addColorStop(0, 'rgba(242,166,90,0.38)');
      pool.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, hz, w, h - hz);

      const glass = () => {
        const q = (yn - y0) * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - bw * 0.8, y0);
        ctx.bezierCurveTo(cx - bw * 1.15, y0 + q * 0.6, cx - bw * 1.05, yn - q * 0.9, cx - nw, yn);
        ctx.bezierCurveTo(cx - bw * 1.05, yn + q * 0.9, cx - bw * 1.15, y1 - q * 0.6, cx - bw * 0.8, y1);
        ctx.lineTo(cx + bw * 0.8, y1);
        ctx.bezierCurveTo(cx + bw * 1.15, y1 - q * 0.6, cx + bw * 1.05, yn + q * 0.9, cx + nw, yn);
        ctx.bezierCurveTo(cx + bw * 1.05, yn - q * 0.9, cx + bw * 1.15, y0 + q * 0.6, cx + bw * 0.8, y0);
        ctx.closePath();
      };

      ctx.save();
      glass();
      ctx.clip();
      // empty glass, faintly tinted
      ctx.fillStyle = 'rgba(61,42,92,0.35)';
      ctx.fillRect(cx - bw * 1.2, y0, bw * 2.4, y1 - y0);

      // upper bulb: what is left of the night, sinking toward the neck
      const level = y0 + (yn - y0) * 0.36;
      ctx.beginPath();
      ctx.moveTo(cx - bw * 1.2, level);
      ctx.quadraticCurveTo(cx, level + (yn - level) * 0.55, cx + bw * 1.2, level);
      ctx.lineTo(cx + bw * 1.2, yn);
      ctx.lineTo(cx - bw * 1.2, yn);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, level, yn, [[0, DUSK.violet], [1, DUSK.ink]]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.translate(cx - bw * 1.2, level);
      stars(ctx, bw * 2.4, yn - level, 40, rng(s.innerSeed));
      ctx.restore();
      const mx = cx + s.moonX * bw;
      const my = level + (yn - level) * 0.3;
      const mr = bw * 0.14;
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.night;
      ctx.beginPath();
      ctx.arc(mx + mr * 0.45, my - mr * 0.25, mr * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // lower bulb: the night has become a sunset heap
      const peak = y1 - (y1 - yn) * 0.5;
      ctx.fillStyle = vgrad(ctx, yn, y1, [[0, 'rgba(217,108,117,0)'], [1, 'rgba(217,108,117,0.35)']]);
      ctx.fillRect(cx - bw * 1.2, yn, bw * 2.4, y1 - yn);
      ctx.beginPath();
      ctx.moveTo(cx - bw * 1.2, y1);
      ctx.lineTo(cx - bw * 1.2, y1 - (y1 - yn) * 0.12);
      ctx.quadraticCurveTo(cx - bw * 0.35, peak + (y1 - peak) * 0.25, cx, peak);
      ctx.quadraticCurveTo(cx + bw * 0.35, peak + (y1 - peak) * 0.25, cx + bw * 1.2, y1 - (y1 - yn) * 0.12);
      ctx.lineTo(cx + bw * 1.2, y1);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, peak, y1, [[0, DUSK.apricot], [0.45, DUSK.rose], [1, DUSK.clay]]);
      ctx.fill();
      // stars still glinting inside the heap
      for (const [ex, ey, ph] of s.embers) {
        const yy = peak + (y1 - peak) * (0.25 + ey * 0.7);
        const spread = bw * (0.2 + ((yy - peak) / (y1 - peak)) * 0.85);
        ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + ph));
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(cx + (ex - 0.5) * 2 * spread, yy, 2, 2);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // the trickle: stars falling through the neck, warming as they fall
      const fall = peak - yn;
      for (let i = 0; i < s.grains.length; i++) {
        const [jx, off] = s.grains[i];
        const k = (t * 0.22 + off) % 1;
        const y = yn + k * k * fall;
        const x = cx + (jx - 0.5) * nw * 1.6;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = k < 0.45 ? DUSK.moon : k < 0.8 ? DUSK.sand : DUSK.apricot;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      // a little splash of light where they land
      const splash = ctx.createRadialGradient(cx, peak, 0, cx, peak, bw * 0.3);
      splash.addColorStop(0, `rgba(255,244,220,${0.35 + 0.1 * Math.sin(t * 3)})`);
      splash.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = splash;
      ctx.fillRect(cx - bw * 0.3, peak - bw * 0.3, bw * 0.6, bw * 0.6);

      // the glass outline, sheen and halo
      ctx.save();
      ctx.shadowColor = 'rgba(242,166,90,0.45)';
      ctx.shadowBlur = w * 0.06;
      glass();
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, w * 0.007);
      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.72, y0 + (yn - y0) * 0.18);
      ctx.quadraticCurveTo(cx - bw * 0.92, y0 + (yn - y0) * 0.45, cx - bw * 0.55, y0 + (yn - y0) * 0.75);
      ctx.moveTo(cx - bw * 0.62, yn + (y1 - yn) * 0.3);
      ctx.quadraticCurveTo(cx - bw * 0.9, yn + (y1 - yn) * 0.5, cx - bw * 0.8, yn + (y1 - yn) * 0.7);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // the wooden frame: two caps and three slim posts
      const post = (x: number, shade: string) => {
        ctx.fillStyle = shade;
        ctx.fillRect(x - w * 0.009, y0 - 1, w * 0.018, y1 - y0 + 2);
      };
      post(cx - capW / 2 + w * 0.025, DUSK.clay);
      post(cx + capW / 2 - w * 0.025, DUSK.violet);
      for (const [yy, up] of [[y0 - capH, true], [y1, false]] as const) {
        ctx.fillStyle = vgrad(ctx, yy, yy + capH, up ? [[0, DUSK.sand], [1, DUSK.clay]] : [[0, DUSK.clay], [1, DUSK.night]]);
        ctx.fillRect(cx - capW / 2, yy, capW, capH);
        ctx.fillStyle = 'rgba(18,11,25,0.45)';
        ctx.fillRect(cx - capW / 2, up ? yy + capH - 2 : yy, capW, 2);
      }
      // its shadow on the dune
      ctx.fillStyle = 'rgba(18,11,25,0.5)';
      ctx.beginPath();
      ctx.ellipse(cx + w * 0.05, y1 + capH + h * 0.012, capW * 0.75, h * 0.012, 0, 0, Math.PI * 2);
      ctx.fill();
    },
  },
];

const TRAIN_PIECES: Piece[] = [
  {
    id: 'moon-catch',
    label: 'The moon catch: on a still dusk sea a figure sits at the end of a wooden pier with a fishing rod and has hooked the reflection of the moon, lifting it out of the water as a dripping disc of wavering light, while the real moon hangs above and the water below holds only ripples where its reflection used to be',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      glintSeed: Math.floor(r() * 1e9),
      moonX: 0.62 + r() * 0.08,
      bands: Array.from({ length: 9 }, () => [(r() - 0.5) * 0.18, 0.75 + r() * 0.25]),
      drops: Array.from({ length: 7 }, () => [r() - 0.5, r()]),
      lean: (r() - 0.5) * 0.04,
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.52;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.45, DUSK.night], [0.8, DUSK.violet], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.7, 120, rng(s.starSeed));

      // the real moon, high and calm
      const mx = s.moonX * w;
      const my = h * 0.15;
      const mr = Math.min(w, h) * 0.075;
      const halo = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 5);
      halo.addColorStop(0, 'rgba(255,244,220,0.3)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(233,216,180,0.7)';
      ctx.beginPath();
      ctx.arc(mx - mr * 0.3, my + mr * 0.2, mr * 0.18, 0, Math.PI * 2);
      ctx.arc(mx + mr * 0.35, my - mr * 0.25, mr * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // a low clay coast on the horizon, then the sea
      ridge(ctx, w, h, hz - h * 0.012, h * 0.01, 0.02, 1.3, DUSK.clay);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.violet], [0.4, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);

      // the moon path on the water, broken where the reflection was taken
      const spotY = h * 0.8;
      const rg = rng(s.glintSeed);
      for (let y = hz + 3; y < h; y += 5) {
        const k = (y - hz) / (h - hz);
        if (Math.abs(y - spotY) < h * 0.05) continue;
        const half = w * (0.015 + k * 0.08) * (0.4 + rg() * 0.6);
        ctx.globalAlpha = 0.25 + (1 - k) * 0.35;
        ctx.fillStyle = rg() < 0.7 ? DUSK.sand : DUSK.moon;
        ctx.fillRect(mx - half + (rg() - 0.5) * w * 0.03, y, half * 2, 1.5);
      }
      ctx.globalAlpha = 1;

      // where it was: a dark patch and rings
      const dr = Math.min(w * 0.13, h * 0.1);
      ctx.fillStyle = 'rgba(18,11,25,0.7)';
      ctx.beginPath();
      ctx.ellipse(mx, spotY, dr * 1.1, dr * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = `rgba(255,244,220,${0.45 - i * 0.1})`;
        ctx.beginPath();
        ctx.ellipse(mx, spotY, dr * (1.25 + i * 0.4), dr * (0.26 + i * 0.09), 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // the pier, from the left edge out over the water
      const deckY = h * 0.7;
      const deckEnd = w * 0.44;
      ctx.fillStyle = DUSK.ink;
      for (let x = w * 0.04; x < deckEnd; x += w * 0.1) {
        ctx.fillRect(x, deckY, w * 0.018, h - deckY);
      }
      ctx.fillStyle = 'rgba(181,101,79,0.35)';
      for (let x = w * 0.04; x < deckEnd; x += w * 0.1) {
        ctx.fillRect(x + w * 0.012, deckY + h * 0.03, w * 0.006, h - deckY);
      }
      ctx.fillStyle = vgrad(ctx, deckY - h * 0.02, deckY + h * 0.02, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.fillRect(0, deckY - h * 0.018, deckEnd, h * 0.03);
      ctx.fillStyle = 'rgba(242,166,90,0.55)';
      ctx.fillRect(0, deckY - h * 0.018, deckEnd, 1.5);

      // the figure, sitting at the end with legs over the edge
      const fx = deckEnd - w * 0.06;
      const seat = deckY - h * 0.018;
      const u = h * 0.016;
      ctx.save();
      ctx.translate(fx, seat);
      ctx.rotate(s.lean);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // torso
      ctx.moveTo(-u * 1.6, 0);
      ctx.lineTo(u * 1.4, 0);
      ctx.quadraticCurveTo(u * 1.6, -u * 4, u * 0.6, -u * 5.4);
      ctx.lineTo(-u * 0.9, -u * 5.4);
      ctx.quadraticCurveTo(-u * 2, -u * 3, -u * 1.6, 0);
      ctx.fill();
      ctx.beginPath(); // head
      ctx.arc(0, -u * 6.6, u * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-u * 0.4, -u * 0.6, u * 4.2, u * 1.2); // thighs
      ctx.fillRect(u * 3, -u * 0.4, u * 1.1, u * 4.2); // shins over the edge
      ctx.restore();
      // moonlight along the figure's shoulder and head
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fx, seat - u * 6.6, u * 1.25, -Math.PI * 0.45, Math.PI * 0.15);
      ctx.moveTo(fx + u * 0.7, seat - u * 5.3);
      ctx.quadraticCurveTo(fx + u * 1.6, seat - u * 4, fx + u * 1.4, seat - u * 0.6);
      ctx.stroke();

      // the rod, bent by its catch
      const hx = fx + u * 1.2;
      const hy = seat - u * 3.4;
      const tipX = mx - dr * 0.1;
      const tipY = h * 0.36;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - u * 1.5, hy + u * 1.5);
      ctx.quadraticCurveTo(hx + (tipX - hx) * 0.3, tipY - h * 0.06, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242,166,90,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx + (tipX - hx) * 0.3, tipY - h * 0.06 - 1, tipX, tipY - 1);
      ctx.stroke();

      // the line and the caught reflection: bands of wavering light
      const cy = h * 0.6;
      ctx.strokeStyle = 'rgba(255,244,220,0.7)';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(mx, cy - dr * 0.95);
      ctx.stroke();
      ctx.lineCap = 'butt';

      const glow = ctx.createRadialGradient(mx, cy, dr * 0.3, mx, cy, dr * 2.6);
      glow.addColorStop(0, 'rgba(255,244,220,0.28)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mx - dr * 2.6, cy - dr * 2.6, dr * 5.2, dr * 5.2);

      const n = s.bands.length;
      const bh = (dr * 2) / n;
      for (let i = 0; i < n; i++) {
        const [shift, len] = s.bands[i];
        const y = cy - dr + i * bh + bh / 2;
        const half = Math.sqrt(Math.max(0, dr * dr - (y - cy) * (y - cy))) * len;
        ctx.fillStyle = i % 3 === 1 ? DUSK.sand : DUSK.moon;
        ctx.beginPath();
        ctx.ellipse(mx + shift * dr, y, Math.max(1, half), bh * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // the hook through its rim
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + 3, cy - dr * 0.82, 3.5, Math.PI * 0.9, Math.PI * 2.3);
      ctx.stroke();

      // drips falling back to the sea
      for (const [dx, k] of s.drops) {
        const y = cy + dr * 0.95 + k * (spotY - cy - dr);
        const x = mx + dx * dr * 0.9;
        ctx.globalAlpha = 0.85 - k * 0.5;
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.ellipse(x, y, 1.6, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    id: 'cloud-train',
    label: 'Cloud train: a small steam train crosses a long stone viaduct over a violet sea at dusk, hauling the setting sun, the moon and a heap of stars in open wagons, and every puff from its chimney grows into one of the clouds of the evening sky',
    layout: 'wide',
    setup: (w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      heapSeed: Math.floor(r() * 1e9),
      start: 0.38 + r() * 0.12,
      speed: w * (0.035 + r() * 0.01),
      span: 0.16 + r() * 0.04,
      far: Array.from({ length: 4 }, (_, i) => [0.12 + i * 0.25 + (r() - 0.5) * 0.08, 0.1 + r() * 0.14, 0.7 + r() * 0.5]),
      puffs: Array.from({ length: 14 }, () => r() * 0.4),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.66;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.night], [0.45, DUSK.violet], [0.82, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.4, 120, rng(s.starSeed));

      // the clouds it has already made, drifting off
      for (const [fx, fy, fs] of s.far) {
        const x = (((fx * w + t * w * 0.006) % (w * 1.2)) + w * 1.2) % (w * 1.2) - w * 0.1;
        cloud(ctx, x, fy * h + h * 0.08, h * 0.06 * fs, DUSK.rose, 0.55);
        cloud(ctx, x - h * 0.012, fy * h + h * 0.07, h * 0.055 * fs, DUSK.sand, 0.35);
      }

      // the sea, with the sun's light lying on it
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.25, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(0, hz, w, h - hz);

      // the train: where is it now, and where was it then
      const u = h * 0.014;
      const loco = u * 13;
      const wagon = u * 11;
      const gap = u * 1.6;
      const len = loco + 3 * (wagon + gap);
      const cycle = w + len + w * 0.2;
      const head = (time: number) => {
        const d = s.start * cycle + time * s.speed;
        return (((d % cycle) + cycle) % cycle) - w * 0.1;
      };
      const deckY = h * 0.5;
      const railY = deckY - h * 0.004;
      const x0 = head(t); // front of the engine, travelling right

      // the warm wagon throws light on the water
      const sunX = x0 - loco - gap - wagon / 2;
      const pool = ctx.createRadialGradient(sunX, hz + h * 0.06, 0, sunX, hz + h * 0.06, h * 0.4);
      pool.addColorStop(0, 'rgba(242,166,90,0.45)');
      pool.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, hz, w, h - hz);
      for (let y = hz + 4; y < h; y += 6) {
        const k = (y - hz) / (h - hz);
        ctx.globalAlpha = 0.45 * (1 - k);
        ctx.fillStyle = DUSK.apricot;
        const half = u * (2 + k * 6) * (0.6 + 0.4 * Math.sin(y * 0.9 + t * 2));
        ctx.fillRect(sunX - half, y, half * 2, 1.5);
      }
      ctx.globalAlpha = 1;

      // the viaduct and its reflection
      const pierW = h * 0.035;
      const spacing = h * s.span * 1.6;
      const viaduct = () => {
        ctx.beginPath();
        ctx.rect(0, deckY, w, hz - deckY);
        const aw = (spacing - pierW) / 2;
        const archY = deckY + h * 0.03 + aw;
        for (let ox = spacing / 2; ox < w + spacing; ox += spacing) {
          ctx.moveTo(ox - aw, hz);
          ctx.lineTo(ox - aw, archY);
          ctx.arc(ox, archY, aw, Math.PI, 0);
          ctx.lineTo(ox + aw, hz);
          ctx.closePath();
        }
        ctx.fillStyle = DUSK.ink;
        ctx.fill('evenodd');
      };
      viaduct();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hz, w, h - hz);
      ctx.clip();
      ctx.globalAlpha = 0.3;
      ctx.translate(0, hz * 2);
      ctx.scale(1, -1);
      viaduct();
      ctx.restore();
      ctx.globalAlpha = 1;
      // sunset rim along the parapet
      ctx.fillStyle = 'rgba(242,166,90,0.6)';
      ctx.fillRect(0, deckY, w, 1.5);

      // puffs leave the chimney, rise and grow into clouds
      const life = 9;
      const chimney = loco * 0.72;
      for (let i = 0; i < s.puffs.length; i++) {
        const age = (((t + (i * life) / s.puffs.length) % life) + life) % life;
        const k = age / life;
        const bx = head(t - age) - chimney - age * w * 0.004;
        const by = railY - u * 8.5 - k * h * 0.32 - Math.sin(k * 3 + s.puffs[i] * 9) * u;
        const size = u * (0.8 + k * 4.5);
        const a = Math.min(1, age * 2.5) * (1 - k * 0.55);
        cloud(ctx, bx, by, size, k < 0.35 ? DUSK.moon : DUSK.sand, a * 0.85);
        if (k > 0.3) cloud(ctx, bx + size * 0.2, by + size * 0.15, size * 0.8, DUSK.rose, a * 0.35 * k);
      }

      // the engine
      const wheel = (x: number, r: number) => {
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(x, railY - r, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(242,166,90,0.6)';
        ctx.lineWidth = 1;
        const a = -(t * s.speed) / r;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.8, railY - r + Math.sin(a) * r * 0.8);
        ctx.lineTo(x - Math.cos(a) * r * 0.8, railY - r - Math.sin(a) * r * 0.8);
        ctx.stroke();
      };
      const lx = x0 - loco;
      ctx.fillStyle = vgrad(ctx, railY - u * 7, railY, [[0, DUSK.violet], [1, DUSK.ink]]);
      ctx.fillRect(lx, railY - u * 7, u * 4.5, u * 5.5); // cab
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(lx - u * 0.4, railY - u * 7.6, u * 5.3, u * 0.8); // cab roof
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(lx + u * 1.2, railY - u * 6, u * 2, u * 1.6); // lit window
      ctx.fillStyle = vgrad(ctx, railY - u * 5, railY - u * 1.5, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.beginPath(); // boiler
      ctx.moveTo(lx + u * 4.5, railY - u * 5);
      ctx.lineTo(x0 - u * 1.2, railY - u * 5);
      ctx.arc(x0 - u * 1.2, railY - u * 3.25, u * 1.75, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(lx + u * 4.5, railY - u * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(x0 - chimney - u * 0.7, railY - u * 7.6, u * 1.4, u * 2.8); // chimney
      ctx.fillRect(x0 - chimney - u, railY - u * 8, u * 2, u * 0.6);
      ctx.fillStyle = DUSK.moon; // headlamp
      ctx.beginPath();
      ctx.arc(x0 - u * 0.4, railY - u * 3.3, u * 0.45, 0, Math.PI * 2);
      ctx.fill();
      const beam = ctx.createLinearGradient(x0, 0, x0 + u * 14, 0);
      beam.addColorStop(0, 'rgba(255,244,220,0.35)');
      beam.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x0, railY - u * 3.6);
      ctx.lineTo(x0 + u * 14, railY - u * 5.5);
      ctx.lineTo(x0 + u * 14, railY - u * 0.8);
      ctx.lineTo(x0, railY - u * 3);
      ctx.closePath();
      ctx.fill();
      wheel(lx + u * 2.4, u * 1.5);
      wheel(lx + u * 6.5, u * 1.5);
      wheel(lx + u * 9.8, u * 1.5);

      // three open wagons: the sun, the moon, and a heap of stars
      for (let j = 0; j < 3; j++) {
        const wr = lx - gap - j * (wagon + gap); // right edge of this wagon
        const wl = wr - wagon;
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(wr, railY - u * 1.6, gap, u * 0.5); // coupling
        const cx = (wl + wr) / 2;
        const top = railY - u * 4.6;
        if (j === 0) {
          const halo = ctx.createRadialGradient(cx, top, u, cx, top, u * 12);
          halo.addColorStop(0, 'rgba(255,244,220,0.5)');
          halo.addColorStop(0.4, 'rgba(242,166,90,0.25)');
          halo.addColorStop(1, 'rgba(242,166,90,0)');
          ctx.fillStyle = halo;
          ctx.fillRect(cx - u * 12, top - u * 12, u * 24, u * 24);
          ctx.fillStyle = vgrad(ctx, top - u * 4, top, [[0, DUSK.moon], [1, DUSK.apricot]]);
          ctx.beginPath();
          ctx.arc(cx, top + u * 0.5, u * 4.2, Math.PI, Math.PI * 2);
          ctx.fill();
        } else if (j === 1) {
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.arc(cx, top - u * 1.6, u * 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(181,101,79,0.35)';
          ctx.beginPath();
          ctx.arc(cx - u, top - u * 2.2, u * 0.7, 0, Math.PI * 2);
          ctx.arc(cx + u * 1.2, top - u * 0.9, u * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rs = rng(s.heapSeed);
          for (let k = 0; k < 34; k++) {
            const a = rs();
            const x = wl + u + a * (wagon - u * 2);
            const lift = Math.sin(a * Math.PI) * u * 2.6 * rs();
            ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 2 + k));
            ctx.fillStyle = k % 4 === 0 ? DUSK.sky : DUSK.moon;
            ctx.fillRect(x, top - lift, 2, 2);
          }
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = vgrad(ctx, top, railY, [[0, DUSK.clay], [1, DUSK.night]]);
        ctx.fillRect(wl, top, wagon, u * 3);
        ctx.fillStyle = 'rgba(242,166,90,0.7)';
        ctx.fillRect(wl, top, wagon, 1.5);
        wheel(wl + u * 2.2, u * 1.2);
        wheel(wr - u * 2.2, u * 1.2);
      }
    },
  },
];

// A swing hung from the hook of the moon, and a well that draws up noon.
function circleMeet(ax: number, ay: number, ar: number, bx: number, by: number, br: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);
  const a = (ar * ar - br * br + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, ar * ar - a * a));
  const px = ax + (dx * a) / d;
  const py = ay + (dy * a) / d;
  return [
    [px + (dy * hh) / d, py - (dx * hh) / d],
    [px - (dy * hh) / d, py + (dx * hh) / d],
  ];
}

// A clean crescent: disc A with disc B bitten out, traced as one outline.
function crescent(ctx: CanvasRenderingContext2D, ax: number, ay: number, ar: number, bx: number, by: number, br: number) {
  const [p1, p2] = circleMeet(ax, ay, ar, bx, by, br);
  const mid = (cx: number, cy: number, r: number, s: number, e: number, ccw: boolean) => {
    let d = ccw ? s - e : e - s;
    d = ((d % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const m = ccw ? s - d / 2 : s + d / 2;
    return [cx + Math.cos(m) * r, cy + Math.sin(m) * r];
  };
  const a1 = Math.atan2(p1[1] - ay, p1[0] - ax);
  const a2 = Math.atan2(p2[1] - ay, p2[0] - ax);
  const ma = mid(ax, ay, ar, a1, a2, false);
  const mb = mid(ax, ay, ar, a1, a2, true);
  const ccwA = Math.hypot(mb[0] - bx, mb[1] - by) > Math.hypot(ma[0] - bx, ma[1] - by);
  const b2 = Math.atan2(p2[1] - by, p2[0] - bx);
  const b1 = Math.atan2(p1[1] - by, p1[0] - bx);
  const na = mid(bx, by, br, b2, b1, false);
  const nb = mid(bx, by, br, b2, b1, true);
  const ccwB = Math.hypot(nb[0] - ax, nb[1] - ay) < Math.hypot(na[0] - ax, na[1] - ay);
  ctx.beginPath();
  ctx.arc(ax, ay, ar, a1, a2, ccwA);
  ctx.arc(bx, by, br, b2, b1, ccwB);
  ctx.closePath();
  ctx.fill();
}

const SWING_PIECES: Piece[] = [
  {
    id: 'moon-swing',
    label: 'Moon swing: over a calm violet sea at dusk a crescent moon hangs like a hook, and from its lower horn a figure on a rope swing sails slowly back and forth above the water, kicking a trail of small stars from their heels',
    layout: 'wide',
    setup: (w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      glintSeed: Math.floor(r() * 1e9),
      moonX: 0.42 + r() * 0.1,
      amp: 0.34 + r() * 0.08,
      phase: r() * Math.PI * 2,
      isles: Array.from({ length: 3 }, (_, i) => [0.08 + i * 0.36 + r() * 0.12, 0.05 + r() * 0.07, 0.008 + r() * 0.016]),
      clouds: Array.from({ length: 3 }, () => [r(), 0.42 + r() * 0.1, 0.7 + r() * 0.5]),
      drift: w * (0.004 + r() * 0.004),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.66;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.35, DUSK.night], [0.7, DUSK.violet], [0.92, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.55, 150, rng(s.starSeed));

      // low clouds catching the last of the sun
      for (const [fx, fy, fs] of s.clouds) {
        const x = (((fx * w + t * s.drift) % (w * 1.3)) + w * 1.3) % (w * 1.3) - w * 0.15;
        cloud(ctx, x, fy * h, h * 0.045 * fs, DUSK.rose, 0.5);
        cloud(ctx, x + h * 0.01, fy * h - h * 0.008, h * 0.04 * fs, DUSK.apricot, 0.25);
      }

      // the crescent: a disc with a bite taken from its right side
      const m = Math.min(w, h);
      const mx = s.moonX * w;
      const my = h * 0.2;
      const R = m * 0.13;
      const bx = mx + R * 0.42;
      const by = my - R * 0.12;
      const bR = R * 0.9;
      const halo = ctx.createRadialGradient(mx, my, R * 0.6, mx, my, R * 4.5);
      halo.addColorStop(0, 'rgba(255,244,220,0.12)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = vgrad(ctx, my - R, my + R, [[0, DUSK.moon], [1, DUSK.sand]]);
      crescent(ctx, mx, my, R, bx, by, bR);
      const [, low] = circleMeet(mx, my, R, bx, by, bR);
      const pvx = low[0] - R * 0.04;
      const pvy = low[1] - R * 0.04;

      // the sea, the moon's path on it
      ridge(ctx, w, h, hz - h * 0.004, h * 0.003, 0.03, 0.4, DUSK.night);
      for (const [ix, iw, ih] of s.isles) {
        ctx.fillStyle = DUSK.violet;
        ctx.beginPath();
        ctx.ellipse(ix * w, hz, iw * w, ih * h + h * 0.01, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.18, DUSK.violet], [0.6, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      const rg = rng(s.glintSeed);
      for (let y = hz + 3; y < h; y += 5) {
        const k = (y - hz) / (h - hz);
        const half = m * (0.01 + k * 0.06) * (0.4 + rg() * 0.6) * (0.75 + 0.25 * Math.sin(t * 1.6 + y * 0.3));
        ctx.globalAlpha = 0.22 + (1 - k) * 0.3;
        ctx.fillStyle = rg() < 0.7 ? DUSK.sand : DUSK.moon;
        ctx.fillRect(mx - half + (rg() - 0.5) * m * 0.03, y, half * 2, 1.5);
      }
      ctx.globalAlpha = 1;

      // the swing: a pendulum from the lower horn
      const seatY = h * 0.74;
      const L = seatY - pvy;
      const u = m * 0.021;
      const om = 1.15;
      const pose = (time: number) => {
        const a = s.amp * Math.sin(time * om + s.phase);
        const v = Math.cos(time * om + s.phase); // + when heading right
        const sx = pvx + Math.sin(a) * L;
        const sy = pvy + Math.cos(a) * L;
        // legs reach out the way it is travelling, tuck on the way back
        const kick = 0.25 + 0.55 * Math.max(0, v);
        const knee = 2.0 - 1.6 * Math.max(0, v);
        const ca = Math.cos(-a);
        const sa = Math.sin(-a);
        const toWorld = (lx: number, ly: number) => [sx + lx * ca - ly * sa, sy + lx * sa + ly * ca];
        const kx = Math.cos(kick) * u * 3.4;
        const ky = -Math.sin(kick) * u * 3.4 + u * 0.4;
        const fx = kx + Math.cos(knee - kick) * u * 3.4;
        const fy = ky + Math.sin(knee - kick) * u * 3.4;
        const foot = toWorld(fx, fy);
        return { a, v, sx, sy, kx, ky, fx, fy, toWorld, foot };
      };
      const p = pose(t);

      // its shadow on the water
      const shy = h * 0.9;
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.ellipse(p.sx, shy, u * 4.5, h * 0.01, 0, 0, Math.PI * 2);
      ctx.fill();

      // star dust kicked from the heels, fading behind
      for (let i = 1; i <= 16; i++) {
        const q = pose(t - i * 0.07);
        if (Math.abs(q.v) < 0.25) continue;
        const k = i / 16;
        ctx.globalAlpha = (1 - k) * 0.85 * Math.min(1, Math.abs(q.v) * 1.5);
        ctx.fillStyle = i % 3 === 0 ? DUSK.apricot : DUSK.moon;
        const sz = 2.2 - k * 1.2;
        ctx.fillRect(q.foot[0] + Math.sin(i * 7.1) * u * 0.6, q.foot[1] + k * u * 1.5 + Math.cos(i * 3.3) * u * 0.4, sz, sz);
      }
      ctx.globalAlpha = 1;

      // the rope, tied round the horn
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = Math.max(1.2, u * 0.16);
      ctx.beginPath();
      ctx.moveTo(pvx, pvy);
      ctx.lineTo(p.toWorld(0, -u * 0.2)[0], p.toWorld(0, -u * 0.2)[1]);
      ctx.stroke();
      ctx.strokeStyle = DUSK.clay;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pvx, pvy + 1, R * 0.07, R * 0.035, -0.5, 0, Math.PI * 2);
      ctx.stroke();

      // the figure, in its own leaning frame
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(-p.a);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = vgrad(ctx, -u * 0.4, u * 0.5, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.fillRect(-u * 2.4, 0, u * 4.8, u * 0.55); // the seat plank
      ctx.fillStyle = 'rgba(242,166,90,0.7)';
      ctx.fillRect(-u * 2.4, 0, u * 4.8, 1.2);
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = u * 1.3;
      ctx.beginPath(); // back and shoulders, sitting behind the rope
      ctx.moveTo(-u * 1.3, -u * 0.6);
      ctx.quadraticCurveTo(-u * 1.9, -u * 3, -u * 1.3, -u * 5);
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(-u * 1.0, -u * 6.4, u * 1.05, 0, Math.PI * 2); // head
      ctx.fill();
      ctx.lineWidth = u * 0.6;
      ctx.beginPath(); // arm forward to the rope
      ctx.moveTo(-u * 1.2, -u * 4.6);
      ctx.quadraticCurveTo(-u * 0.4, -u * 3.4, 0, -u * 4.2);
      ctx.stroke();
      ctx.fillStyle = DUSK.sand; // the knot of the hand on the rope
      ctx.beginPath();
      ctx.arc(0, -u * 4.2, u * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = u * 0.95;
      ctx.beginPath(); // thigh and shin
      ctx.moveTo(-u * 1.1, -u * 0.2);
      ctx.lineTo(p.kx, p.ky);
      ctx.lineTo(p.fx, p.fy);
      ctx.stroke();
      // moonlight along the edge that faces the moon
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-u * 1.0, -u * 6.4, u * 1.05, Math.PI * 1.1, Math.PI * 1.65);
      ctx.moveTo(-u * 2.0, -u * 4.7);
      ctx.quadraticCurveTo(-u * 2.55, -u * 3, -u * 2.05, -u * 0.7);
      ctx.stroke();
      ctx.restore();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  },
  {
    id: 'noon-well',
    label: 'Well of noon: in the night desert a figure turns the crank of an old stone well and draws up a bucket brimming with bright daytime sky, a small white cloud floating on it, blue light spilling over the rim and dripping back into a shaft that glows with noon far below',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      moonX: 0.14 + r() * 0.16,
      lift: 0.57 + r() * 0.03,
      cloudX: (r() - 0.5) * 0.4,
      drops: Array.from({ length: 8 }, () => [r() - 0.5, r()]),
      dunes: [r() * 6, r() * 6],
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.6;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.55, DUSK.night], [0.88, DUSK.violet], [1, DUSK.clay]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.85, 170, rng(s.starSeed));

      // a thin crescent low on the left
      const m = Math.min(w, h);
      const mx = s.moonX * w;
      const my = h * 0.12;
      const mr = m * 0.05;
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, mr, mx + mr * 0.45, my - mr * 0.2, mr * 0.9);

      // the dunes, cool and dark
      ridge(ctx, w, h, hz, h * 0.018, 0.012, s.dunes[0], DUSK.violet);
      ridge(ctx, w, h, hz + h * 0.05, h * 0.02, 0.009, s.dunes[1], vgrad(ctx, hz, h, [[0, DUSK.night], [1, DUSK.ink]]));

      const cx = w * 0.46;
      const rimY = h * 0.75;
      const rx = w * 0.2;
      const ry = rx * 0.3;
      const baseY = h * 0.9;

      // a faint column of day rising out of the well into the night
      const col = ctx.createLinearGradient(0, rimY, 0, 0);
      col.addColorStop(0, 'rgba(127,183,190,0.28)');
      col.addColorStop(1, 'rgba(127,183,190,0)');
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.85, rimY);
      ctx.lineTo(cx - rx * 0.55, 0);
      ctx.lineTo(cx + rx * 0.55, 0);
      ctx.lineTo(cx + rx * 0.85, rimY);
      ctx.closePath();
      ctx.fill();

      // blue light lying on the sand round the well
      const pool = ctx.createRadialGradient(cx, baseY, rx * 0.4, cx, baseY, rx * 2.6);
      pool.addColorStop(0, 'rgba(127,183,190,0.35)');
      pool.addColorStop(1, 'rgba(127,183,190,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, hz, w, h - hz);

      // the figure at the crank, on the right
      const fx = cx + rx + w * 0.1;
      const fy = baseY + h * 0.012;
      const u = h * 0.024;
      // long shadow away from the well
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.beginPath();
      ctx.moveTo(fx - u, fy);
      ctx.lineTo(w, fy + h * 0.035);
      ctx.lineTo(w, fy + h * 0.06);
      ctx.lineTo(fx + u, fy + u * 0.3);
      ctx.closePath();
      ctx.fill();

      // the stone shaft
      ctx.fillStyle = vgrad(ctx, rimY, baseY, [[0, DUSK.clay], [0.5, DUSK.violet], [1, DUSK.night]]);
      ctx.beginPath();
      ctx.ellipse(cx, rimY, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx, baseY);
      ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      // courses of stone, curved with the drum
      ctx.strokeStyle = 'rgba(18,11,25,0.5)';
      ctx.lineWidth = 1;
      const courses = 4;
      for (let i = 1; i <= courses; i++) {
        const y = rimY + ((baseY - rimY) * i) / (courses + 1);
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
        for (let j = 0; j < 6; j++) {
          const a = ((j + (i % 2) * 0.5 + 0.5) / 6) * Math.PI;
          const x = cx + Math.cos(a) * rx;
          const yy = y + Math.sin(a) * ry;
          ctx.beginPath();
          ctx.moveTo(x, yy);
          ctx.lineTo(x, yy - (baseY - rimY) / (courses + 1));
          ctx.stroke();
        }
      }
      // shade on the right side of the drum, rim light on the left
      const side = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      side.addColorStop(0, 'rgba(127,183,190,0.18)');
      side.addColorStop(0.5, 'rgba(18,11,25,0)');
      side.addColorStop(1, 'rgba(18,11,25,0.45)');
      ctx.fillStyle = side;
      ctx.beginPath();
      ctx.ellipse(cx, rimY, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx, baseY);
      ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      // the mouth: looking down into noon
      ctx.fillStyle = vgrad(ctx, rimY - ry, rimY + ry, [[0, DUSK.sand], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.ellipse(cx, rimY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      const deep = ctx.createRadialGradient(cx, rimY + ry * 0.2, 0, cx, rimY, rx * 0.85);
      deep.addColorStop(0, DUSK.moon);
      deep.addColorStop(0.35, DUSK.sky);
      deep.addColorStop(1, DUSK.violet);
      ctx.fillStyle = deep;
      ctx.beginPath();
      ctx.ellipse(cx, rimY + ry * 0.06, rx * 0.84, ry * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();

      // posts, crossbeam and a little roof
      const topY = h * 0.45;
      const postW = w * 0.022;
      const lpx = cx - rx * 0.86;
      const rpx = cx + rx * 0.86;
      for (const [x, lit] of [[lpx, true], [rpx, false]] as const) {
        ctx.fillStyle = vgrad(ctx, topY, rimY, [[0, DUSK.clay], [1, DUSK.night]]);
        ctx.fillRect(x - postW / 2, topY, postW, rimY - topY + ry * 0.2);
        ctx.fillStyle = lit ? 'rgba(127,183,190,0.55)' : 'rgba(127,183,190,0.35)';
        ctx.fillRect(lit ? x + postW / 2 - 2 : x - postW / 2, topY + h * 0.02, 2, rimY - topY - h * 0.02);
      }
      const beamY = topY + h * 0.03;
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(lpx - postW, beamY - h * 0.008, rpx - lpx + postW * 2, h * 0.016);
      ctx.fillStyle = vgrad(ctx, topY - h * 0.08, topY, [[0, DUSK.clay], [1, DUSK.ink]]);
      ctx.beginPath();
      ctx.moveTo(lpx - postW * 2.2, topY + h * 0.004);
      ctx.lineTo(cx, topY - h * 0.08);
      ctx.lineTo(rpx + postW * 2.2, topY + h * 0.004);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,166,90,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lpx - postW * 2.2, topY + h * 0.004);
      ctx.lineTo(cx, topY - h * 0.08);
      ctx.stroke();
      // rope wound on the beam
      ctx.fillStyle = DUSK.sand;
      for (let i = -3; i <= 3; i++) ctx.fillRect(cx + i * w * 0.01 - 1, beamY - h * 0.009, 2, h * 0.018);

      // the bucket, raised and brimming with day
      const bY = h * s.lift;
      const bw = rx * 0.6;
      const bh = h * 0.065;
      const glow = ctx.createRadialGradient(cx, bY, bw * 0.3, cx, bY, bw * 3.2);
      glow.addColorStop(0, 'rgba(255,244,220,0.35)');
      glow.addColorStop(0.4, 'rgba(127,183,190,0.2)');
      glow.addColorStop(1, 'rgba(127,183,190,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - bw * 3.2, bY - bw * 3.2, bw * 6.4, bw * 6.4);
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, beamY + h * 0.008);
      ctx.lineTo(cx, bY - bh * 0.55);
      ctx.stroke();
      ctx.strokeStyle = DUSK.ink; // handle
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - bw / 2, bY);
      ctx.quadraticCurveTo(cx, bY - bh * 1.1, cx + bw / 2, bY);
      ctx.stroke();
      // drips of blue falling back down the shaft
      for (const [dx, k] of s.drops) {
        const y = bY + bh + k * (rimY - bY - bh);
        ctx.globalAlpha = 0.9 - k * 0.5;
        ctx.fillStyle = k < 0.5 ? DUSK.moon : DUSK.sky;
        ctx.beginPath();
        ctx.ellipse(cx + dx * bw * 0.7, y, 1.6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = vgrad(ctx, bY, bY + bh, [[0, DUSK.clay], [1, DUSK.night]]);
      ctx.beginPath();
      ctx.moveTo(cx - bw / 2, bY);
      ctx.lineTo(cx + bw / 2, bY);
      ctx.lineTo(cx + bw * 0.4, bY + bh);
      ctx.lineTo(cx - bw * 0.4, bY + bh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(18,11,25,0.6)';
      ctx.fillRect(cx - bw * 0.47, bY + bh * 0.3, bw * 0.94, 2);
      ctx.fillRect(cx - bw * 0.43, bY + bh * 0.75, bw * 0.86, 2);
      // the sky it holds, with a cloud on it, and one tongue spilling over
      ctx.fillStyle = 'rgba(127,183,190,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.32, bY);
      ctx.quadraticCurveTo(cx - bw * 0.52, bY + bh * 0.4, cx - bw * 0.4, bY + bh * 0.85);
      ctx.lineTo(cx - bw * 0.36, bY + bh * 0.85);
      ctx.quadraticCurveTo(cx - bw * 0.4, bY + bh * 0.3, cx - bw * 0.16, bY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = vgrad(ctx, bY - bh * 0.2, bY + bh * 0.2, [[0, DUSK.sky], [1, DUSK.moon]]);
      ctx.beginPath();
      ctx.ellipse(cx, bY, bw / 2, bh * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      cloud(ctx, cx + s.cloudX * bw, bY - bh * 0.02, bw * 0.12, DUSK.moon, 0.95);

      // the figure, hands on the crank
      const crankX = rpx + postW / 2;
      const crankY = beamY;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, u * 0.5);
      const handleX = crankX + u * 0.9;
      const handleY = crankY + u * 1.5;
      ctx.beginPath();
      ctx.moveTo(crankX, crankY);
      ctx.lineTo(handleX, handleY);
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(handleX, handleY, u * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath(); // body: a long coat
      ctx.moveTo(fx - u * 1.6, fy);
      ctx.lineTo(fx + u * 1.6, fy);
      ctx.quadraticCurveTo(fx + u * 1.5, fy - u * 8, fx + u * 0.8, fy - u * 12);
      ctx.lineTo(fx - u * 0.9, fy - u * 12);
      ctx.quadraticCurveTo(fx - u * 1.6, fy - u * 7, fx - u * 1.6, fy);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx - u * 0.1, fy - u * 13.1, u * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = u * 0.55;
      ctx.beginPath(); // arm reaching to the handle
      ctx.moveTo(fx - u * 0.6, fy - u * 11.2);
      ctx.quadraticCurveTo(fx - u * 2.2, fy - u * 10.4, handleX, handleY);
      ctx.stroke();
      ctx.lineCap = 'butt';
      // blue light from the bucket along the figure's near edge
      ctx.strokeStyle = 'rgba(127,183,190,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fx - u * 0.1, fy - u * 13.1, u * 1.25, Math.PI * 0.75, Math.PI * 1.35);
      ctx.moveTo(fx - u * 1.0, fy - u * 11.8);
      ctx.quadraticCurveTo(fx - u * 1.7, fy - u * 7, fx - u * 1.7, fy - u * 0.5);
      ctx.stroke();
    },
  },
];

// A small four-point star, the kind that can be tied to a kite tail.
function twinkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

const POUR_PIECES: Piece[] = [
  {
    id: 'night-kite',
    label: 'Night kite: on a dune under a pale afternoon sky a small figure flies a kite cut from the night, a diamond of deep dark full of stars with a crescent moon inside it, its tail a string of tied stars, while its shadow on the sand is a patch of starry night',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      shadowSeed: Math.floor(r() * 1e9),
      kx: 0.6 + r() * 0.1,
      ky: 0.27 + r() * 0.06,
      tilt: -0.22 + r() * 0.14,
      sunX: 0.7 + r() * 0.18,
      peak: 0.26 + r() * 0.08,
      ph: [r() * 6, r() * 6],
      clouds: Array.from({ length: 3 }, () => [r(), 0.12 + r() * 0.42, 0.7 + r() * 0.6]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.8;
      const m = Math.min(w, h);
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.sky], [0.5, DUSK.sand], [0.82, DUSK.apricot], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, h);
      for (const [fx, fy, fs] of s.clouds) {
        cloud(ctx, fx * w, fy * h, m * 0.05 * fs, DUSK.moon, 0.45);
        cloud(ctx, fx * w + m * 0.01, fy * h + m * 0.012, m * 0.045 * fs, DUSK.rose, 0.18);
      }

      // a low afternoon sun behind the dunes
      const sx = s.sunX * w;
      const sy = hz - h * 0.015;
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, m * 0.5);
      halo.addColorStop(0, 'rgba(255,244,220,0.55)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = vgrad(ctx, sy - m * 0.09, sy + m * 0.09, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(sx, sy, m * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ridge(ctx, w, h, hz - h * 0.01, h * 0.012, 0.011, s.ph[0], DUSK.rose);
      ridge(ctx, w, h, hz + h * 0.025, h * 0.016, 0.008, s.ph[1], DUSK.clay);

      // the kite, before the near dune so its string can run down to the hand
      const S = w * 0.17;
      const kx = s.kx * w;
      const ky = s.ky * h;
      const night = ctx.createRadialGradient(kx, ky, 0, kx, ky, S * 2.2);
      night.addColorStop(0, 'rgba(27,16,40,0.2)');
      night.addColorStop(1, 'rgba(27,16,40,0)');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, hz);

      const ca = Math.cos(s.tilt);
      const sa = Math.sin(s.tilt);
      const toW = (lx: number, ly: number) => [kx + lx * ca - ly * sa, ky + lx * sa + ly * ca];
      const corners = [[0, -S * 0.8], [S * 0.62, -S * 0.1], [0, S * 1.1], [-S * 0.62, -S * 0.1]].map(([a, b]) => toW(a, b));
      const kitePath = () => {
        ctx.beginPath();
        corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      };

      // its tail: a cord of tied stars blowing back on the wind
      const tail: number[][] = [];
      const [bx, by] = corners[2];
      for (let i = 0; i <= 10; i++) {
        tail.push([bx - i * S * 0.13 + Math.sin(i * 0.95) * S * 0.09, by + i * S * 0.15 - i * i * S * 0.004]);
      }
      ctx.strokeStyle = 'rgba(18,11,25,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      tail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      tail.slice(1).forEach(([x, y], i) => {
        ctx.fillStyle = i % 3 === 1 ? DUSK.apricot : DUSK.moon;
        ctx.globalAlpha = 0.95 - i * 0.05;
        twinkle(ctx, x, y, S * (0.085 - i * 0.004));
      });
      ctx.globalAlpha = 1;

      ctx.save();
      kitePath();
      ctx.fillStyle = vgrad(ctx, ky - S, ky + S * 1.1, [[0, DUSK.ink], [0.6, DUSK.night], [1, DUSK.violet]]);
      ctx.fill();
      ctx.clip();
      const neb = ctx.createRadialGradient(kx - S * 0.2, ky + S * 0.3, 0, kx - S * 0.2, ky + S * 0.3, S * 0.8);
      neb.addColorStop(0, 'rgba(217,108,117,0.22)');
      neb.addColorStop(1, 'rgba(217,108,117,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(kx - S, ky - S, S * 2, S * 2.2);
      ctx.save();
      ctx.translate(kx - S, ky - S);
      stars(ctx, S * 2, S * 2.2, 80, rng(s.starSeed));
      ctx.restore();
      const [mx, my] = toW(S * 0.18, -S * 0.32);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, S * 0.13, mx + S * 0.06, my - S * 0.03, S * 0.11);
      ctx.restore();

      // spars, and a pale hem where the night has been cut
      ctx.strokeStyle = 'rgba(233,216,180,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(corners[0][0], corners[0][1]);
      ctx.lineTo(corners[2][0], corners[2][1]);
      ctx.moveTo(corners[1][0], corners[1][1]);
      ctx.lineTo(corners[3][0], corners[3][1]);
      ctx.stroke();
      kitePath();
      ctx.strokeStyle = 'rgba(255,244,220,0.7)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // the near dune and the flyer on its crest
      const px = s.peak * w;
      const peakY = h * 0.835;
      const duneY = (x: number) => peakY + h * 0.22 * Math.pow(x / w - s.peak, 2);
      ctx.fillStyle = vgrad(ctx, peakY, h, [[0, DUSK.clay], [0.35, DUSK.violet], [1, DUSK.night]]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, duneY(x));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,166,90,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = px; x <= w + 4; x += 4) (x === px ? ctx.moveTo(x, duneY(x)) : ctx.lineTo(x, duneY(x)));
      ctx.stroke();

      // the kite's shadow on the sand: a fallen scrap of night
      const shx = kx - S * 0.3;
      const shy = Math.max(duneY(shx) + h * 0.06, h * 0.915);
      ctx.save();
      ctx.translate(shx, shy);
      ctx.scale(1, 0.28);
      ctx.rotate(s.tilt);
      ctx.beginPath();
      ctx.moveTo(0, -S * 0.8);
      ctx.lineTo(S * 0.62, -S * 0.1);
      ctx.lineTo(0, S * 1.1);
      ctx.lineTo(-S * 0.62, -S * 0.1);
      ctx.closePath();
      ctx.fillStyle = DUSK.ink;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.clip();
      const rs = rng(s.shadowSeed);
      ctx.fillStyle = DUSK.moon;
      for (let i = 0; i < 16; i++) {
        ctx.globalAlpha = 0.4 + rs() * 0.5;
        ctx.fillRect((rs() - 0.5) * S * 1.2, (rs() - 0.4) * S * 1.6, 1.5, 4);
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      const u = m * 0.0165;
      const fx = px;
      const fy = peakY + 1;
      // long shadow away from the sun
      ctx.fillStyle = 'rgba(18,11,25,0.4)';
      ctx.beginPath();
      ctx.ellipse(fx - u * 6, fy + u * 0.5, u * 6.5, u * 0.6, 0.05, 0, Math.PI * 2);
      ctx.fill();
      const hand = [fx + u * 2.4, fy - u * 14.2];
      // the string, sagging a little between hand and bridle
      const [bdx, bdy] = toW(0, S * 0.12);
      ctx.strokeStyle = 'rgba(18,11,25,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hand[0], hand[1]);
      ctx.quadraticCurveTo((hand[0] + bdx) / 2 + S * 0.25, (hand[1] + bdy) / 2 + S * 0.55, bdx, bdy);
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineCap = 'round';
      ctx.beginPath(); // coat
      ctx.moveTo(fx - u * 1.5, fy);
      ctx.lineTo(fx + u * 1.5, fy);
      ctx.quadraticCurveTo(fx + u * 1.3, fy - u * 7, fx + u * 0.8, fy - u * 10.5);
      ctx.lineTo(fx - u * 0.8, fy - u * 10.5);
      ctx.quadraticCurveTo(fx - u * 1.4, fy - u * 6, fx - u * 1.5, fy);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + u * 0.15, fy - u * 11.7, u * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = u * 0.55;
      ctx.beginPath(); // the arm raised to the string
      ctx.moveTo(fx + u * 0.5, fy - u * 10);
      ctx.quadraticCurveTo(fx + u * 1.9, fy - u * 11.6, hand[0], hand[1]);
      ctx.stroke();
      ctx.lineCap = 'butt';
      // sun-side rim light
      ctx.strokeStyle = 'rgba(242,166,90,0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(fx + u * 0.15, fy - u * 11.7, u * 1.15, -Math.PI * 0.35, Math.PI * 0.3);
      ctx.moveTo(fx + u * 0.85, fy - u * 10.2);
      ctx.quadraticCurveTo(fx + u * 1.35, fy - u * 6, fx + u * 1.5, fy - u * 0.4);
      ctx.stroke();
    },
  },
  {
    id: 'dusk-pour',
    label: 'Pouring the dusk: a huge clay teapot floats over a darkening violet sea and slowly pours the setting sun out of its spout, a thin glowing stream of apricot light that splashes into the water, warming the sea in widening rings while a small rowboat rocks nearby and its rower looks up',
    layout: 'wide',
    setup: (w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      glintSeed: Math.floor(r() * 1e9),
      potX: 0.3 + r() * 0.08,
      tilt: 0.66 + r() * 0.1,
      boatX: 0.74 + r() * 0.1,
      isles: Array.from({ length: 3 }, (_, i) => [0.1 + i * 0.34 + r() * 0.1, 0.05 + r() * 0.06, 0.008 + r() * 0.014]),
      moonX: 0.84 + r() * 0.08,
      phase: r() * Math.PI * 2,
      drift: w * (0.002 + r() * 0.002),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.64;
      const m = Math.min(w, h);
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.45, DUSK.night], [0.8, DUSK.violet], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.7, 170, rng(s.starSeed));
      ctx.fillStyle = DUSK.moon;
      const mx = s.moonX * w;
      crescent(ctx, mx, h * 0.14, m * 0.035, mx + m * 0.016, h * 0.14 - m * 0.008, m * 0.03);

      // the teapot hangs in the air, bobbing, tipped toward the sea
      const R = m * 0.17;
      const RY = m * 0.13;
      const cx = s.potX * w;
      const cy = h * 0.27 + Math.sin(t * 0.6 + s.phase) * h * 0.008;
      const tilt = s.tilt + Math.sin(t * 0.45 + s.phase) * 0.025;
      const ca = Math.cos(tilt);
      const sa = Math.sin(tilt);
      const toW = (lx: number, ly: number) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
      const [tx, ty] = toW(R * 1.8, -RY * 0.78);

      // the sea, warmed where the sun is landing
      const iy = h * 0.82;
      const ix = tx + w * 0.03;
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.violet], [0.45, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);
      for (const [fx, fw, fh] of s.isles) {
        ctx.fillStyle = DUSK.night;
        ctx.beginPath();
        ctx.ellipse(fx * w, hz, fw * w, fh * h + h * 0.008, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hz, w, h - hz);
      ctx.clip();
      ctx.save();
      ctx.translate(ix, iy);
      ctx.scale(1, 0.26);
      const warm = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.45);
      const breathe = 0.85 + 0.15 * Math.sin(t * 0.8);
      warm.addColorStop(0, `rgba(242,166,90,${0.6 * breathe})`);
      warm.addColorStop(0.35, `rgba(217,108,117,${0.32 * breathe})`);
      warm.addColorStop(1, 'rgba(217,108,117,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(-w, -h * 4, w * 2, h * 8);
      ctx.restore();
      // rings of warmth spreading out from the splash
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.22 + i / 5) % 1;
        const rr = m * 0.03 + k * w * 0.42;
        ctx.globalAlpha = (1 - k) * 0.55;
        ctx.strokeStyle = i % 2 ? DUSK.apricot : DUSK.sand;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ix, iy, rr, rr * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const rg = rng(s.glintSeed);
      for (let i = 0; i < 140; i++) {
        const a = rg() * Math.PI * 2;
        const d = Math.pow(rg(), 0.7);
        const gx = ix + Math.cos(a) * d * w * 0.38;
        const gy = iy + Math.sin(a) * d * w * 0.06;
        if (gy < hz + 2) continue;
        const tw = Math.sin(t * 2.2 + i * 1.7);
        ctx.globalAlpha = (0.15 + 0.55 * tw * tw) * (1 - d * 0.7);
        ctx.fillStyle = rg() < 0.6 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(gx, gy, 3 + rg() * 9 * (1 - d * 0.5), 1.4);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      ctx.fillStyle = 'rgba(217,108,117,0.5)';
      ctx.fillRect(0, hz - 0.5, w, 1);

      // the stream: thick at the spout, thinning as it falls, a little arc outward
      const D = iy - ty;
      const ws = m * 0.02;
      const at = (k: number) => [tx + (ix - tx) * Math.sqrt(k), ty + D * k];
      const N = 28;
      const left: number[][] = [];
      const right: number[][] = [];
      for (let i = 0; i <= N; i++) {
        const k = i / N;
        const [x, y] = at(k);
        const wob = Math.sin(t * 5 + k * 14) * ws * 0.06;
        const half = ws * (0.5 - 0.22 * Math.sqrt(k) + 0.1 * k * k) + wob;
        left.push([x - half, y]);
        right.push([x + half, y]);
      }
      ctx.save();
      ctx.shadowColor = 'rgba(242,166,90,0.9)';
      ctx.shadowBlur = m * 0.05;
      ctx.fillStyle = vgrad(ctx, ty, iy, [[0, DUSK.moon], [0.4, DUSK.apricot], [1, DUSK.rose]]);
      ctx.beginPath();
      left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // bright beads of sun sliding down it
      ctx.fillStyle = DUSK.moon;
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.55 + i / 9) % 1;
        const [x, y] = at(k);
        ctx.globalAlpha = 0.8 * Math.sin(k * Math.PI);
        ctx.beginPath();
        ctx.ellipse(x, y, ws * 0.14, D * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // the splash
      const glow = ctx.createRadialGradient(ix, iy, 0, ix, iy, m * 0.09);
      glow.addColorStop(0, 'rgba(255,244,220,0.9)');
      glow.addColorStop(0.3, 'rgba(242,166,90,0.5)');
      glow.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.scale(1, 0.45);
      ctx.translate(-ix, -iy);
      ctx.fillRect(ix - m * 0.1, iy - m * 0.1, m * 0.2, m * 0.2);
      ctx.restore();
      for (let i = 0; i < 12; i++) {
        const k = (t * 1.1 + i / 12) % 1;
        const dir = i % 2 ? 1 : -1;
        const spread = 0.6 + ((i * 37) % 10) / 10;
        const dx = ix + dir * k * ws * 4 * spread;
        const dy = iy - Math.sin(k * Math.PI) * ws * 3 * spread;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = i % 3 ? DUSK.apricot : DUSK.moon;
        ctx.fillRect(dx, dy, 2, 2);
      }
      ctx.globalAlpha = 1;

      // the pot itself
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      const body = ctx.createRadialGradient(-R * 0.35, -RY * 0.45, R * 0.05, 0, 0, R * 1.15);
      body.addColorStop(0, DUSK.sand);
      body.addColorStop(0.45, DUSK.clay);
      body.addColorStop(1, DUSK.ink);
      ctx.strokeStyle = DUSK.clay;
      ctx.lineWidth = R * 0.13;
      ctx.beginPath(); // handle
      ctx.arc(-R * 0.8, -RY * 0.05, RY * 0.62, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(18,11,25,0.5)';
      ctx.lineWidth = R * 0.05;
      ctx.beginPath();
      ctx.arc(-R * 0.8, -RY * 0.05, RY * 0.56, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      const spout = ctx.createLinearGradient(R * 0.8, -RY * 0.6, R * 1.6, RY * 0.1);
      spout.addColorStop(0, DUSK.clay);
      spout.addColorStop(1, DUSK.night);
      ctx.fillStyle = spout;
      ctx.beginPath(); // spout
      ctx.moveTo(R * 0.75, -RY * 0.25);
      ctx.quadraticCurveTo(R * 1.35, -RY * 0.35, R * 1.72, -RY * 0.92);
      ctx.lineTo(R * 1.88, -RY * 0.66);
      ctx.quadraticCurveTo(R * 1.45, -RY * 0.0, R * 0.82, RY * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(233,216,180,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(R * 0.9, -RY * 0.3);
      ctx.quadraticCurveTo(R * 1.38, -RY * 0.4, R * 1.72, -RY * 0.92);
      ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, R, RY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,166,90,0.45)'; // a painted band
      ctx.lineWidth = RY * 0.06;
      ctx.beginPath();
      ctx.ellipse(0, RY * 0.15, R * 0.97, RY * 0.32, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
      // the lid, with sunlight leaking from its seam
      ctx.save();
      ctx.shadowColor = 'rgba(242,166,90,0.9)';
      ctx.shadowBlur = m * 0.03;
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -RY * 0.9, R * 0.42, RY * 0.15, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = vgrad(ctx, -RY * 1.1, -RY * 0.75, [[0, DUSK.sand], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.ellipse(0, -RY * 0.93, R * 0.4, RY * 0.14, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.arc(0, -RY * 1.12, R * 0.09, 0, Math.PI * 2);
      ctx.fill();
      // the sun glowing in the mouth of the spout
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.ellipse(R * 1.8, -RY * 0.79, R * 0.07, R * 0.035, -0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // a small rowboat rocking at the edge of the warm water
      const bxp = s.boatX * w;
      const byp = h * 0.86 + Math.sin(t * 1.2) * h * 0.004;
      const u = m * 0.016;
      ctx.save();
      ctx.translate(bxp, byp);
      ctx.rotate(Math.sin(t * 1.2 + 1) * 0.04);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(-u * 4.5, -u * 1.2);
      ctx.lineTo(u * 4.5, -u * 1.2);
      ctx.quadraticCurveTo(u * 3.6, u * 0.6, u * 2.4, u * 0.7);
      ctx.lineTo(-u * 2.4, u * 0.7);
      ctx.quadraticCurveTo(-u * 3.6, u * 0.6, -u * 4.5, -u * 1.2);
      ctx.fill();
      ctx.beginPath(); // the rower, head tipped back toward the pour
      ctx.moveTo(-u * 0.9, -u * 1.2);
      ctx.lineTo(u * 0.9, -u * 1.2);
      ctx.quadraticCurveTo(u * 0.7, -u * 3.8, -u * 0.1, -u * 4.6);
      ctx.quadraticCurveTo(-u * 0.9, -u * 3.6, -u * 0.9, -u * 1.2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-u * 0.55, -u * 5.4, u * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = u * 0.3;
      ctx.beginPath(); // an oar resting in the water
      ctx.moveTo(u * 0.4, -u * 2.6);
      ctx.lineTo(u * 5.8, u * 0.9);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242,166,90,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-u * 0.55, -u * 5.4, u * 0.85, Math.PI * 0.85, Math.PI * 1.45);
      ctx.moveTo(-u * 4.5, -u * 1.2);
      ctx.lineTo(u * 1.5, -u * 1.2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = DUSK.apricot;
      for (let i = 0; i < 4; i++) {
        const ww = u * (7 - i * 1.4) * (0.85 + 0.15 * Math.sin(t * 1.5 + i));
        ctx.fillRect(bxp - ww / 2, byp + u * 1.2 + i * u * 0.8, ww, 1);
      }
      ctx.globalAlpha = 1;
    },
  },
];

// Trace a smooth open curve through a list of points (Catmull-Rom as beziers).
// Assumes the path is already at pts[0].
function smoothThrough(ctx: CanvasRenderingContext2D, pts: number[][]) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const d = pts[Math.min(pts.length - 1, i + 2)];
    ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
}

// A sleeping face in profile, looking straight up: [x, height], in canvas widths.
const SLEEPER_FACE = [
  [0.035, -0.06], [0.04, 0.02], [0.062, 0.082], [0.1, 0.128], [0.145, 0.152], [0.185, 0.16], [0.212, 0.158],
  [0.23, 0.143], [0.247, 0.158], [0.27, 0.193], [0.279, 0.194], [0.285, 0.184], [0.287, 0.16], [0.298, 0.167],
  [0.306, 0.163], [0.31, 0.152], [0.319, 0.157], [0.327, 0.15], [0.333, 0.136], [0.347, 0.146], [0.362, 0.141],
  [0.374, 0.118], [0.382, 0.088], [0.404, 0.066], [0.44, 0.058],
];

const SLEEPER_PIECES: Piece[] = [
  {
    id: 'sleeping-range',
    label: 'The sleeping range: a mountain range at dusk is a giant asleep on their back, a forest for hair and a cloud for a pillow, the sun setting in the hollow of their throat, their quilt a patchwork of fields that rises and falls with each breath while a tiny lit house rides up and down on their chest and every sigh leaves their lips as a cloud',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      treeSeed: Math.floor(r() * 1e9),
      phase: r() * 6,
      houseX: 0.555 + r() * 0.05,
      far: [r() * 6, r() * 6],
      patches: Array.from({ length: 16 * 6 }, () => [r(), r()]),
      puffs: Array.from({ length: 5 }, () => [r(), r()]),
    }),
    draw: (ctx, w, h, t, s) => {
      const m = Math.min(w, h);
      const base = h * 0.68;
      const breath = Math.sin(t * 0.8 + s.phase);
      ctx.fillStyle = vgrad(ctx, 0, base, [[0, DUSK.night], [0.32, DUSK.violet], [0.66, DUSK.rose], [0.92, DUSK.apricot], [1, DUSK.sand]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.3, 90, rng(s.starSeed));

      // the sun, resting in the hollow of the throat
      const sx = w * 0.425;
      const sy = base - w * 0.085;
      const sr = w * 0.052;
      const halo = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, w * 0.34);
      halo.addColorStop(0, 'rgba(255,244,220,0.6)');
      halo.addColorStop(0.35, 'rgba(242,166,90,0.28)');
      halo.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = vgrad(ctx, sy - sr, sy + sr, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.55;
      ridge(ctx, w, h, base - h * 0.09, h * 0.022, 5 / w, s.far[0], DUSK.rose);
      ctx.globalAlpha = 0.6;
      ridge(ctx, w, h, base - h * 0.045, h * 0.018, 8 / w, s.far[1], DUSK.clay);
      ctx.globalAlpha = 1;

      // each sigh drifts off the lips and becomes weather
      const lx = w * 0.308;
      const ly = base - w * 0.17;
      s.puffs.forEach(([a, b]: number[], i: number) => {
        const k = (t * 0.035 + i / s.puffs.length + a * 0.05) % 1;
        const px = lx + Math.pow(k, 1.25) * w * (0.5 + a * 0.12);
        const py = ly - Math.sqrt(k) * h * (0.2 + b * 0.07) - Math.sin(k * 5 + i) * h * 0.008;
        cloud(ctx, px, py, m * (0.008 + k * 0.05), i % 2 ? DUSK.moon : DUSK.sand, Math.min(1, k * 6) * (1 - k) * 0.75);
      });

      // the face
      const face = SLEEPER_FACE.map(([x, v]) => [x * w, base - v * w - (x > 0.34 ? breath * w * 0.0015 : 0)]);
      const faceTop = base - w * 0.195;
      ctx.fillStyle = vgrad(ctx, faceTop, base + w * 0.05, [[0, DUSK.clay], [0.45, DUSK.violet], [1, DUSK.night]]);
      ctx.beginPath();
      ctx.moveTo(face[0][0], face[0][1]);
      smoothThrough(ctx, face);
      ctx.lineTo(w * 0.46, h);
      ctx.lineTo(face[0][0], h);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      const warm = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.24);
      warm.addColorStop(0, 'rgba(242,166,90,0.75)');
      warm.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      // sunlit edge from brow to throat
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = DUSK.sand;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(face[7][0], face[7][1]);
      smoothThrough(ctx, face.slice(7, 24));
      ctx.stroke();
      ctx.globalAlpha = 1;
      // closed eye with its lashes, and the seam of the mouth
      const ex = w * 0.233;
      const ey = base - w * 0.121;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = Math.max(1.2, w * 0.0024);
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.012, ey + w * 0.012);
      ctx.quadraticCurveTo(ex + w * 0.013, ey + w * 0.008, ex + w * 0.009, ey - w * 0.012);
      for (let i = 0; i < 4; i++) {
        const k = 0.35 + i * 0.2;
        const qx = (1 - k) * (1 - k) * (ex - w * 0.012) + 2 * k * (1 - k) * (ex + w * 0.013) + k * k * (ex + w * 0.009);
        const qy = (1 - k) * (1 - k) * (ey + w * 0.012) + 2 * k * (1 - k) * (ey + w * 0.008) + k * k * (ey - w * 0.012);
        ctx.moveTo(qx, qy);
        ctx.lineTo(qx + w * 0.008, qy + w * (0.007 - i * 0.002));
      }
      ctx.moveTo(w * 0.31, base - w * 0.151);
      ctx.quadraticCurveTo(w * 0.307, base - w * 0.139, w * 0.3, base - w * 0.133);
      ctx.stroke();

      // a forest for hair, thick at the crown and thinning to the hairline
      const rt = rng(s.treeSeed);
      const fir = (x: number, y: number, fh: number, lean: number) => {
        ctx.beginPath();
        ctx.moveTo(x - fh * 0.24, y);
        ctx.lineTo(x + lean * fh, y - fh);
        ctx.lineTo(x + fh * 0.24, y);
        ctx.fill();
      };
      for (let row = 0; row < 7; row++) {
        ctx.fillStyle = row < 2 ? DUSK.violet : row < 5 ? DUSK.night : DUSK.ink;
        for (let i = 0; i < 24; i++) {
          const k = i / 23;
          const p = k * 4.3;
          const j = Math.floor(p);
          const f = p - j;
          const x = face[j][0] * (1 - f) + face[j + 1][0] * f + row * w * 0.007;
          const y = face[j][1] * (1 - f) + face[j + 1][1] * f + row * w * 0.013 + w * 0.006;
          if (x > w * (0.158 - row * 0.006)) continue;
          fir(x + (rt() - 0.5) * w * 0.006, y, w * (0.022 + rt() * 0.016), -0.25 + k * 0.25);
        }
      }

      // the quilt: fields sewn together over a breathing body
      const lift = breath * w * 0.011;
      const body = [
        [0.385, 0.03], [0.42, 0.075], [0.47, 0.122 + 0.5 * (lift / w)], [0.55, 0.158 + lift / w], [0.64, 0.142 + (lift / w) * 0.8],
        [0.73, 0.1 + (lift / w) * 0.2], [0.8, 0.106], [0.86, 0.082], [0.915, 0.076], [0.945, 0.118], [0.968, 0.122], [0.99, 0.085], [1.03, 0.04],
      ];
      const top = (x: number) => {
        let i = 0;
        while (i < body.length - 2 && x > body[i + 1][0]) i++;
        const a = body[Math.max(0, i - 1)];
        const b = body[i];
        const c = body[i + 1];
        const d = body[Math.min(body.length - 1, i + 2)];
        const k = Math.max(0, Math.min(1, (x - b[0]) / (c[0] - b[0])));
        const m0 = ((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]);
        const m1 = ((d[1] - b[1]) / (d[0] - b[0])) * (c[0] - b[0]);
        const k2 = k * k;
        const k3 = k2 * k;
        return (2 * k3 - 3 * k2 + 1) * b[1] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * c[1] + (k3 - k2) * m1;
      };
      const COLS = 16;
      const ROWS = 6;
      // u runs along the body, v from the ridge down to the hem
      const at = (u: number, v: number) => {
        const x = 0.385 + u * 0.645;
        const y0 = base - top(x) * w;
        const drop = Math.pow(v, 1.35);
        return [(x - drop * 0.13 * (1 - u * 0.6)) * w, y0 + (h * 1.04 - y0) * drop + Math.sin(u * 9 + v * 3) * h * 0.012 * v];
      };
      const outline = () => {
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const [x, y] = at(i / 90, 0);
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.lineTo(w * 1.05, h * 1.05);
        for (let i = 12; i >= 0; i--) {
          const [x, y] = at(0, i / 12);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      ctx.save();
      outline();
      ctx.fillStyle = DUSK.clay;
      ctx.fill();
      ctx.clip();
      const cloth = [DUSK.clay, DUSK.rose, DUSK.apricot, DUSK.violet, DUSK.sand, DUSK.sky, DUSK.clay, DUSK.rose];
      const patch = (i: number, j: number) => {
        ctx.beginPath();
        for (let q = 0; q <= 5; q++) {
          const [x, y] = at((i + q / 5) / COLS, j / ROWS);
          if (q) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        for (let q = 5; q >= 0; q--) {
          const [x, y] = at((i + q / 5) / COLS, (j + 1) / ROWS);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      for (let j = 0; j < ROWS; j++) {
        for (let i = 0; i < COLS; i++) {
          const [a, b] = s.patches[j * COLS + i];
          patch(i, j);
          ctx.fillStyle = cloth[(i * 3 + j * 5 + Math.floor(a * 3)) % cloth.length];
          ctx.fill();
          if (b < 0.5) {
            // ploughed furrows
            ctx.strokeStyle = 'rgba(27,16,40,0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let q = 1; q < 6; q++) {
              for (let z = 0; z <= 4; z++) {
                const [x, y] = b < 0.25 ? at((i + q / 6) / COLS, (j + z / 4) / ROWS) : at((i + z / 4) / COLS, (j + q / 6) / ROWS);
                if (z) ctx.lineTo(x, y);
                else ctx.moveTo(x, y);
              }
            }
            ctx.stroke();
          }
        }
      }
      // the stitching
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let j = 1; j < ROWS; j++) {
        for (let q = 0; q <= 60; q++) {
          const [x, y] = at(q / 60, j / ROWS);
          if (q) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      }
      for (let i = 1; i < COLS; i++) {
        for (let q = 0; q <= 14; q++) {
          const [x, y] = at(i / COLS, q / 14);
          if (q) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // evening settling over the cloth, deepest at the hem and the far side
      ctx.fillStyle = vgrad(ctx, base - w * 0.15, h, [[0, 'rgba(27,16,40,0.08)'], [0.45, 'rgba(27,16,40,0.45)'], [1, 'rgba(18,11,25,0.9)']]);
      ctx.fillRect(0, 0, w, h);
      const side = ctx.createLinearGradient(w * 0.42, 0, w, 0);
      side.addColorStop(0, 'rgba(242,166,90,0.25)');
      side.addColorStop(0.35, 'rgba(61,42,92,0.05)');
      side.addColorStop(1, 'rgba(27,16,40,0.5)');
      ctx.fillStyle = side;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      // sun on the turned-down edge of the quilt
      ctx.strokeStyle = DUSK.moon;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const [x, y] = at((i / 36) * 0.3, 0);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // the little house that rides the breathing, someone still awake in it
      const hu = m * 0.013;
      const hx = s.houseX * w;
      const hy = base - top(s.houseX) * w + hu * 0.4;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-Math.atan((top(s.houseX + 0.01) - top(s.houseX - 0.01)) / 0.02) * 0.6);
      ctx.fillStyle = DUSK.night;
      ctx.fillRect(-hu * 1.5, -hu * 2, hu * 3, hu * 2);
      ctx.fillRect(hu * 0.6, -hu * 3.9, hu * 0.55, hu * 1.6);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(-hu * 2, -hu * 1.9);
      ctx.lineTo(0, -hu * 3.7);
      ctx.lineTo(hu * 2, -hu * 1.9);
      ctx.fill();
      ctx.shadowColor = DUSK.apricot;
      ctx.shadowBlur = hu * 2;
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(-hu * 0.5, -hu * 1.45, hu, hu * 0.9);
      ctx.shadowBlur = 0;
      ctx.fillStyle = DUSK.ink;
      fir(hu * 3.1, hu * 0.2, hu * 3.2, 0);
      fir(hu * 4.6, hu * 0.5, hu * 2.4, 0);
      ctx.restore();

      // the pillow: a bank of cloud lying in the valley
      const pillow: [number, number, number][] = [
        [-0.02, 0.0, 0.062], [0.05, 0.022, 0.068], [0.125, 0.032, 0.072], [0.2, 0.036, 0.074], [0.275, 0.044, 0.068], [0.34, 0.06, 0.055], [0.385, 0.078, 0.038],
      ];
      const sway = breath * w * 0.0012;
      ctx.fillStyle = vgrad(ctx, base + w * 0.03, h, [[0, DUSK.violet], [1, DUSK.night]]);
      ctx.beginPath();
      ctx.moveTo(0, base);
      ctx.lineTo(w * 0.3, base + w * 0.04);
      ctx.quadraticCurveTo(w * 0.41, base + w * 0.09, w * 0.5, h);
      ctx.lineTo(0, h);
      ctx.fill();
      ctx.beginPath();
      for (const [x, y, rad] of pillow) {
        ctx.moveTo(x * w + rad * w, base + y * w + sway);
        ctx.arc(x * w, base + y * w + sway, rad * w, 0, Math.PI * 2);
      }
      ctx.fillStyle = vgrad(ctx, base - w * 0.06, base + w * 0.12, [[0, DUSK.sand], [0.4, DUSK.rose], [1, DUSK.violet]]);
      ctx.fill();

      // a dark near hill to stand on while watching
      ridge(ctx, w, h, h * 0.945, h * 0.018, 6 / w, s.far[1], DUSK.ink);
      ctx.fillStyle = DUSK.ink;
      for (let i = 0; i < 16; i++) {
        const x = (i < 10 ? rt() * 0.3 : 0.86 + rt() * 0.14) * w;
        fir(x, h * 0.975, h * (0.05 + rt() * 0.06), 0);
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  },
  {
    id: 'struck-sun',
    label: 'Struck sun: a wooden match as tall as a tower stands lit behind a sleeping village, its flame the evening sun, its smoke rising and spreading into a night sky full of stars, while the burnt-out matches of earlier days lean along the horizon',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      townSeed: Math.floor(r() * 1e9),
      smokeSeed: Math.floor(r() * 1e9),
      mx: 0.47 + r() * 0.08,
      lean: (r() - 0.5) * 0.05,
      moonSide: r() < 0.5 ? 0.17 : 0.83,
      ph: [r() * 6, r() * 6],
      spent: [[0.08, 0.1], [0.22, 0.17], [0.82, 0.14]].map(([x, l]) => [x + (r() - 0.5) * 0.06, l + r() * 0.03, (r() - 0.5) * 0.4]),
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.8;
      const fx = s.mx * w;
      const fy = h * 0.43; // heart of the flame
      const R = w * 0.085;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.violet], [0.25, DUSK.rose], [0.55, DUSK.apricot], [1, DUSK.sand]]);
      ctx.fillRect(0, 0, w, h);
      const halo = ctx.createRadialGradient(fx, fy, R, fx, fy, w * 0.62);
      halo.addColorStop(0, 'rgba(255,244,220,0.8)');
      halo.addColorStop(0.4, 'rgba(255,244,220,0.25)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);

      // smoke climbs from the flame, spreads, and is the night
      const rs = rng(s.smokeSeed);
      const puffs: number[][] = [];
      for (let i = 0; i <= 26; i++) {
        const k = i / 26;
        puffs.push([fx + Math.sin(k * 5.5 + s.ph[0]) * w * 0.035 * Math.sin(k * Math.PI) + s.lean * w * k, h * (0.222 - k * 0.09), w * (0.007 + Math.pow(k, 2.2) * 0.085)]);
      }
      for (let i = 0; i <= 15; i++) {
        const x = i / 15;
        const near = 1 - Math.min(1, Math.abs(x * w - fx) / (w * 0.55));
        puffs.push([x * w, h * (0.075 + near * 0.03 + rs() * 0.03), w * (0.075 + rs() * 0.05)]);
      }
      const smoke = (grow: number, dy: number) => {
        ctx.beginPath();
        ctx.rect(0, 0, w, h * 0.08);
        for (const [x, y, rad] of puffs) {
          const q = rad * grow;
          ctx.moveTo(x + q, y + dy);
          ctx.arc(x, y + dy, q, 0, Math.PI * 2);
        }
      };
      ctx.fillStyle = DUSK.clay;
      ctx.globalAlpha = 0.35;
      smoke(1.22, h * 0.012);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = DUSK.violet;
      smoke(1.09, h * 0.005);
      ctx.fill();
      ctx.save();
      smoke(1, 0);
      ctx.fillStyle = vgrad(ctx, 0, h * 0.27, [[0, DUSK.ink], [0.55, DUSK.night], [1, DUSK.violet]]);
      ctx.fill();
      ctx.clip();
      stars(ctx, w, h * 0.21, 150, rng(s.starSeed));
      ctx.fillStyle = DUSK.moon;
      const cx = s.moonSide * w;
      crescent(ctx, cx, h * 0.07, w * 0.035, cx + w * 0.016, h * 0.066, w * 0.03);
      for (let i = 0; i < 5; i++) twinkle(ctx, (0.08 + rs() * 0.84) * w, h * (0.025 + rs() * 0.1), w * (0.008 + rs() * 0.007));
      ctx.restore();

      // far hills, with the spent matches of other evenings still standing
      ridge(ctx, w, h, hz - h * 0.035, h * 0.012, 7 / w, s.ph[0], DUSK.rose);
      for (const [x, len, tilt] of s.spent) {
        ctx.save();
        ctx.translate(x * w, hz + h * 0.01);
        ctx.rotate(tilt);
        const mw = w * 0.017;
        ctx.fillStyle = vgrad(ctx, -len * h, 0, [[0, DUSK.ink], [0.45, DUSK.night], [0.62, DUSK.clay], [1, DUSK.clay]]);
        ctx.beginPath();
        ctx.moveTo(-mw / 2, 0);
        ctx.lineTo(-mw / 2, -len * h * 0.6);
        ctx.quadraticCurveTo(-mw * 0.4, -len * h * 0.85, mw * (tilt > 0 ? 0.1 : -1.1), -len * h);
        ctx.lineTo(mw * (tilt > 0 ? 1.1 : -0.1), -len * h * 0.97);
        ctx.quadraticCurveTo(mw * 0.6, -len * h * 0.82, mw / 2, -len * h * 0.6);
        ctx.lineTo(mw / 2, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(mw * (tilt > 0 ? 0.7 : -0.7), -len * h, mw * 0.8, mw * 1.15, tilt > 0 ? 0.35 : -0.35, 0, Math.PI * 2);
        ctx.fillStyle = DUSK.ink;
        ctx.fill();
        ctx.restore();
      }
      ridge(ctx, w, h, hz, h * 0.012, 5 / w, s.ph[1], DUSK.clay);

      // the match
      const sw = w * 0.046;
      const footY = h * 0.87;
      const wood = ctx.createLinearGradient(fx - sw / 2, 0, fx + sw / 2, 0);
      wood.addColorStop(0, DUSK.moon);
      wood.addColorStop(0.55, DUSK.sand);
      wood.addColorStop(0.56, DUSK.clay);
      wood.addColorStop(1, DUSK.clay);
      ctx.fillStyle = wood;
      ctx.fillRect(fx - sw / 2, fy, sw, footY - fy);
      const char = vgrad(ctx, fy, fy + h * 0.17, [[0, 'rgba(18,11,25,0.95)'], [0.45, 'rgba(18,11,25,0.55)'], [1, 'rgba(18,11,25,0)']]);
      ctx.fillStyle = char;
      ctx.fillRect(fx - sw / 2, fy, sw, h * 0.17);
      ctx.strokeStyle = 'rgba(181,101,79,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); // grain
      for (let i = 0; i < 9; i++) {
        const y = fy + h * 0.14 + rs() * h * 0.26;
        const x = fx - sw * 0.42 + rs() * sw * 0.4;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h * (0.02 + rs() * 0.05));
      }
      ctx.stroke();

      // the flame, with the sun sitting inside it
      const flame = (k: number, tip: number) => {
        const b = fy + R * 1.25 * k;
        ctx.beginPath();
        ctx.moveTo(fx, b);
        ctx.bezierCurveTo(fx + R * 1.8 * k, b, fx + R * 1.75 * k, fy - R * 0.7 * k, fx + R * 0.62 * k, fy - R * 1.6 * k);
        ctx.quadraticCurveTo(fx + R * 0.12 * k, fy - R * 2.05 * k, fx + R * 0.1, tip);
        ctx.quadraticCurveTo(fx - R * 0.2 * k, fy - R * 1.9 * k, fx - R * 0.85 * k, fy - R * 1.3 * k);
        ctx.bezierCurveTo(fx - R * 1.8 * k, fy - R * 0.4 * k, fx - R * 1.75 * k, b, fx, b);
        ctx.closePath();
      };
      ctx.save();
      ctx.shadowColor = DUSK.apricot;
      ctx.shadowBlur = R * 0.9;
      flame(1.12, h * 0.212);
      ctx.fillStyle = vgrad(ctx, h * 0.21, fy + R * 1.4, [[0, DUSK.rose], [0.5, DUSK.rose], [1, DUSK.clay]]);
      ctx.fill();
      ctx.restore();
      flame(0.92, h * 0.268);
      ctx.fillStyle = vgrad(ctx, h * 0.27, fy + R * 1.1, [[0, DUSK.rose], [0.45, DUSK.apricot], [1, DUSK.apricot]]);
      ctx.fill();
      ctx.fillStyle = vgrad(ctx, fy - R, fy + R, [[0, DUSK.moon], [0.6, DUSK.moon], [1, DUSK.sand]]);
      ctx.beginPath();
      ctx.arc(fx, fy - R * 0.02, R * 0.92, 0, Math.PI * 2);
      ctx.fill();

      // the village asleep at its foot, roofs catching the light
      const rv = rng(s.townSeed);
      const ground = (x: number) => h * 0.875 + Math.pow((x - fx) / w, 2) * h * 0.12;
      const houses: number[][] = [];
      for (let x = w * 0.03; x < w * 0.98; x += w * (0.052 + rv() * 0.03)) houses.push([x, w * (0.045 + rv() * 0.03), h * (0.03 + rv() * 0.035), rv(), rv()]);
      houses.forEach(([x, bw, bh, c, lit], i) => {
        const gy = ground(x) + h * 0.012;
        const toLight = x < fx ? 1 : -1;
        const spire = i === 3 || i === houses.length - 4;
        const roof = spire ? h * 0.075 : bw * 0.55;
        const tw = spire ? bw * 0.62 : bw;
        ctx.fillStyle = c < 0.5 ? DUSK.violet : DUSK.night;
        ctx.fillRect(x - tw / 2, gy - bh, tw, bh + h * 0.03);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.moveTo(x - tw * 0.6, gy - bh);
        ctx.lineTo(x, gy - bh - roof);
        ctx.lineTo(x + tw * 0.6, gy - bh);
        ctx.fill();
        ctx.strokeStyle = DUSK.apricot;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, gy - bh - roof);
        ctx.lineTo(x + toLight * tw * 0.6, gy - bh);
        ctx.stroke();
        if (lit < 0.6) {
          ctx.fillStyle = lit < 0.2 ? DUSK.moon : DUSK.apricot;
          ctx.fillRect(x - tw * 0.1, gy - bh * 0.72, tw * 0.2, tw * 0.24);
        }
      });
      // near ground, warm under the match and cooling to the edges
      ctx.fillStyle = vgrad(ctx, h * 0.87, h, [[0, DUSK.violet], [0.5, DUSK.night], [1, DUSK.ink]]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, ground(x) + h * 0.01);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.translate(fx, h * 0.885);
      ctx.scale(1, 0.24);
      const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.42);
      pool.addColorStop(0, 'rgba(242,166,90,0.7)');
      pool.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(-w, -w, w * 2, w * 2);
      ctx.restore();
    },
  },
];

const WHALE_PIECES: Piece[] = [
  {
    id: 'night-is-a-door',
    label: 'Night is a door: the whole night sky is a tall panelled door with the full moon for its knob, daylight leaking through the gap beneath it and pouring out of its keyhole onto the dunes, where a small figure has arrived in the pool of light carrying a brass key bigger than they are; the noon behind the keyhole slides with your cursor',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: [r() * 6, r() * 6],
      lockX: 0.6 + r() * 0.06,
      craters: Array.from({ length: 6 }, () => [r() * Math.PI * 2, 0.15 + r() * 0.6, 0.08 + r() * 0.12]),
      cloudX: (r() - 0.5) * 0.06,
    }),
    draw: (ctx, w, h, _t, s, p) => {
      const hz = h * 0.74;
      const lx = s.lockX * w;
      const seam = w * 0.9;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.5, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, hz * 0.97, 210, rng(s.starSeed));

      // the panels of the door, only just visible in the dark
      const panel = (x: number, y: number, pw: number, ph: number) => {
        const b = w * 0.018;
        const face = (pts: number[][], fill: string) => {
          ctx.fillStyle = fill;
          ctx.beginPath();
          pts.forEach(([a, c], i) => (i ? ctx.lineTo(a, c) : ctx.moveTo(a, c)));
          ctx.fill();
        };
        face([[x, y], [x + pw, y], [x + pw - b, y + b], [x + b, y + b]], 'rgba(18,11,25,0.75)');
        face([[x, y], [x + b, y + b], [x + b, y + ph - b], [x, y + ph]], 'rgba(18,11,25,0.55)');
        face([[x + pw, y], [x + pw, y + ph], [x + pw - b, y + ph - b], [x + pw - b, y + b]], 'rgba(127,183,190,0.2)');
        face([[x, y + ph], [x + b, y + ph - b], [x + pw - b, y + ph - b], [x + pw, y + ph]], 'rgba(217,108,117,0.34)');
        ctx.fillStyle = 'rgba(61,42,92,0.28)';
        ctx.fillRect(x + b, y + b, pw - b * 2, ph - b * 2);
      };
      panel(w * -0.1, h * 0.05, w * 0.5, h * 0.27);
      panel(w * -0.1, h * 0.38, w * 0.5, h * 0.29);

      // the jamb, and the line of day along the edge of the door
      const slit = ctx.createLinearGradient(seam - w * 0.09, 0, seam + w * 0.05, 0);
      slit.addColorStop(0, 'rgba(242,166,90,0)');
      slit.addColorStop(0.64, 'rgba(242,166,90,0.4)');
      slit.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = slit;
      ctx.fillRect(seam - w * 0.09, 0, w * 0.14, hz);
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(seam, 0, w - seam, hz);
      ctx.fillStyle = 'rgba(217,108,117,0.35)';
      ctx.fillRect(seam + w * 0.035, 0, w * 0.004, hz);
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(seam - w * 0.004, 0, w * 0.008, hz);

      // day leaking under the door
      ctx.fillStyle = vgrad(ctx, hz - h * 0.17, hz, [[0, 'rgba(217,108,117,0)'], [0.6, 'rgba(217,108,117,0.35)'], [1, 'rgba(242,166,90,0.85)']]);
      ctx.fillRect(0, hz - h * 0.17, w, h * 0.17);
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(0, hz - h * 0.012, w, h * 0.03);

      // the knob is the moon
      const my = h * 0.2;
      const mr = w * 0.092;
      const glow = ctx.createRadialGradient(lx, my, mr * 0.8, lx, my, mr * 3);
      glow.addColorStop(0, 'rgba(255,244,220,0.32)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, seam, hz);
      ctx.fillStyle = DUSK.clay; // the collar the knob turns in
      ctx.beginPath();
      ctx.arc(lx + mr * 0.1, my + mr * 0.14, mr * 1.1, 0, Math.PI * 2);
      ctx.fill();
      const mg = ctx.createRadialGradient(lx - mr * 0.35, my - mr * 0.35, mr * 0.1, lx, my, mr);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(0.7, DUSK.sand);
      mg.addColorStop(1, DUSK.apricot);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(lx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(181,101,79,0.22)';
      for (const [a, d, q] of s.craters) {
        ctx.beginPath();
        ctx.arc(lx + Math.cos(a) * d * mr, my + Math.sin(a) * d * mr, q * mr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // the keyhole
      const ky = h * 0.405;
      const kr = w * 0.078;
      const kb = ky + w * 0.25;
      const keyhole = (g: number) => {
        const a = 0.95; // where the circle opens into the skirt
        ctx.beginPath();
        ctx.arc(lx, ky, kr + g, Math.PI / 2 + a * 0.55, Math.PI / 2 - a * 0.55);
        ctx.lineTo(lx + kr * 0.95 + g, kb + g);
        ctx.lineTo(lx - kr * 0.95 - g, kb + g);
        ctx.closePath();
      };
      const spill = ctx.createRadialGradient(lx, ky + kr, kr, lx, ky + kr, w * 0.36);
      spill.addColorStop(0, 'rgba(127,183,190,0.5)');
      spill.addColorStop(1, 'rgba(127,183,190,0)');
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, seam, hz);

      const footY = h * 0.885;
      ctx.fillStyle = DUSK.apricot;
      keyhole(w * 0.014);
      ctx.fill();
      ctx.save();
      keyhole(0);
      ctx.clip();
      const px = p.active ? (p.x - w / 2) * -0.06 : 0;
      const py = p.active ? (p.y - h / 2) * -0.04 : 0;
      ctx.fillStyle = vgrad(ctx, ky - kr, kb, [[0, DUSK.sky], [0.6, DUSK.moon], [1, DUSK.sand]]);
      ctx.fillRect(lx - kr * 2, ky - kr * 2, kr * 4, kb - ky + kr * 3);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(lx + w * 0.026 + px, ky - w * 0.02 + py, w * 0.026, 0, Math.PI * 2);
      ctx.fill();
      cloud(ctx, lx + (s.cloudX - 0.015) * w + px * 1.4, ky + w * 0.05 + py, w * 0.03, DUSK.moon, 1);
      ctx.fillStyle = DUSK.sky;
      ctx.fillRect(lx - kr * 2, ky + w * 0.17 + py, kr * 4, w * 0.2);
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.ellipse(lx - w * 0.05 + px, kb + w * 0.01, w * 0.1, w * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // dunes, edged by the light under the door
      const dune = (y: number, amp: number, f: number, ph: number, top: string, bot: string) =>
        ridge(ctx, w, h, y, amp, f / w, ph, vgrad(ctx, y - amp, h, [[0, top], [1, bot]]));
      dune(hz + h * 0.012, h * 0.006, 7, s.ph[0], DUSK.clay, DUSK.violet);
      dune(hz + h * 0.055, h * 0.01, 5, s.ph[1], DUSK.violet, DUSK.night);

      // the light falls forward through the hole
      ctx.fillStyle = vgrad(ctx, kb, footY, [[0, 'rgba(255,244,220,0.45)'], [1, 'rgba(255,244,220,0.12)']]);
      ctx.beginPath();
      ctx.moveTo(lx - kr * 0.95 - w * 0.014, kb + w * 0.014);
      ctx.lineTo(lx + kr * 0.95 + w * 0.014, kb + w * 0.014);
      ctx.lineTo(lx + w * 0.162, footY - w * 0.096);
      ctx.lineTo(lx - w * 0.162, footY - w * 0.096);
      ctx.fill();

      // the keyhole again, laid down on the sand in light
      ctx.save();
      ctx.translate(lx - w * 0.112, footY);
      ctx.transform(1, 0, -0.35, 0.3, 0, 0);
      const pool = (g: number, fill: string) => {
        const R = w * 0.17 + g;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(0, w * 0.1, R, 0, Math.PI * 2);
        ctx.moveTo(-R * 0.45, w * 0.05);
        ctx.lineTo(-R * 0.95, -w * 0.32 - g);
        ctx.lineTo(R * 0.95, -w * 0.32 - g);
        ctx.lineTo(R * 0.45, w * 0.05);
        ctx.fill();
      };
      pool(w * 0.02, 'rgba(242,166,90,0.35)');
      pool(0, DUSK.sand);
      ctx.restore();

      // the one who has come to let the morning in
      const fx = lx - w * 0.14;
      const fy = footY + h * 0.022;
      const u = h * 0.011;
      ctx.fillStyle = 'rgba(27,16,40,0.6)';
      ctx.beginPath();
      ctx.moveTo(fx - u * 0.9, fy);
      ctx.lineTo(fx + u * 1.1, fy);
      ctx.lineTo(fx - u * 4.5, h);
      ctx.lineTo(fx - u * 9, h);
      ctx.fill();
      // key over the shoulder: bow behind, teeth ahead
      ctx.save();
      ctx.translate(fx + u * 0.2, fy - u * 5.6);
      ctx.rotate(-0.42);
      const K = w * 0.3;
      ctx.lineCap = 'butt';
      const keyShape = (c: string, dy: number) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.lineWidth = K * 0.05;
        ctx.beginPath();
        ctx.arc(-K * 0.52, dy, K * 0.12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(-K * 0.4, dy - K * 0.028, K * 0.95, K * 0.056);
        ctx.fillRect(-K * 0.36, dy - K * 0.055, K * 0.045, K * 0.11);
        ctx.fillRect(K * 0.38, dy, K * 0.055, K * 0.15);
        ctx.fillRect(K * 0.48, dy, K * 0.07, K * 0.19);
      };
      keyShape(DUSK.clay, K * 0.018);
      keyShape(DUSK.apricot, 0);
      ctx.restore();
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineCap = 'round';
      ctx.lineWidth = u * 0.85;
      ctx.beginPath();
      ctx.moveTo(fx - u * 0.1, fy - u * 3);
      ctx.lineTo(fx - u * 0.9, fy);
      ctx.moveTo(fx + u * 0.1, fy - u * 3);
      ctx.lineTo(fx + u * 1.1, fy);
      ctx.moveTo(fx + u * 0.3, fy - u * 5.2);
      ctx.lineTo(fx + u * 1.7, fy - u * 4.8);
      ctx.lineTo(fx + u * 2.2, fy - u * 6.3);
      ctx.stroke();
      ctx.beginPath(); // a coat blown a little by the draught
      ctx.moveTo(fx - u * 0.6, fy - u * 5.9);
      ctx.lineTo(fx + u * 0.7, fy - u * 5.9);
      ctx.lineTo(fx + u * 1.1, fy - u * 2.2);
      ctx.lineTo(fx - u * 2, fy - u * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + u * 0.45, fy - u * 7.1, u * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = 'butt';
    },
  },
  {
    id: 'whale-town',
    label: 'Whale town: a vast whale swims slowly over a sea of sunset clouds with a small town built along its back, windows lit, a lighthouse at its shoulder and someone sitting with a lantern near the tail, and it breathes out a fountain of stars that stay in the sky',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      phase: r() * 6,
      sunX: 0.68 + r() * 0.1,
      houses: Array.from({ length: 11 }, () => [r(), r(), r()]),
      banks: Array.from({ length: 5 }, () => Array.from({ length: 24 }, () => [r(), r()])),
      jets: Array.from({ length: 52 }, () => [r(), r(), r()]),
      birds: Array.from({ length: 6 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, t, s) => {
      const T = t + s.phase * 3;
      ctx.fillStyle = vgrad(ctx, 0, h * 0.86, [[0, DUSK.night], [0.28, DUSK.violet], [0.6, DUSK.rose], [0.85, DUSK.apricot], [1, DUSK.sand]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.3, 110, rng(s.starSeed));

      const sx = s.sunX * w;
      const sy = h * 0.68;
      const sr = w * 0.075;
      const halo = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, w * 0.4);
      halo.addColorStop(0, 'rgba(255,244,220,0.6)');
      halo.addColorStop(0.4, 'rgba(242,166,90,0.25)');
      halo.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = vgrad(ctx, sy - sr, sy + sr, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();

      // banks of cloud slide past from nose to tail; nearer ones faster
      const bank = (i: number, y: number, size: number, v: number, top: string, bot: string) => {
        const span = 1.5;
        ctx.fillStyle = vgrad(ctx, y - size * w, y + size * w * 1.6, [[0, top], [1, bot]]);
        ctx.beginPath();
        ctx.rect(0, y, w, h - y);
        s.banks[i].forEach(([a, b]: number[], j: number) => {
          const x = (((((j + a * 0.6) / 24) * span + T * v) % span) - 0.25) * w;
          const rad = size * (0.6 + b * 0.55) * w;
          ctx.moveTo(x + rad, y);
          ctx.arc(x, y, rad, 0, Math.PI * 2);
        });
        ctx.fill();
      };
      bank(0, h * 0.72, 0.045, 0.004, DUSK.sand, DUSK.rose);
      bank(1, h * 0.78, 0.06, 0.007, DUSK.apricot, DUSK.rose);

      // everything on the whale goes through at(), so town and body bend as one
      const cx = w * 0.47;
      const cy = h * 0.5 + Math.sin(T * 0.5) * h * 0.012;
      const at = (x: number, y: number): [number, number] => {
        const k = Math.max(0, (x + 0.12) / 0.44);
        const bend = k * k * (0.045 + Math.sin(T * 0.9 - x * 5) * 0.028) - Math.sin(T * 0.9) * 0.004;
        return [cx + x * w, cy - (y + bend) * w];
      };
      const BACK = [[-0.335, -0.012], [-0.33, 0.028], [-0.295, 0.064], [-0.22, 0.087], [-0.12, 0.097], [-0.01, 0.092], [0.09, 0.07], [0.18, 0.04], [0.26, 0.018], [0.32, 0.012]];
      const BELLY = [[0.32, -0.01], [0.25, -0.018], [0.17, -0.043], [0.07, -0.077], [-0.05, -0.105], [-0.16, -0.112], [-0.25, -0.092], [-0.31, -0.054], [-0.335, -0.012]];
      const back = (x: number) => {
        let i = 0;
        while (i < BACK.length - 2 && x > BACK[i + 1][0]) i++;
        const k = (x - BACK[i][0]) / (BACK[i + 1][0] - BACK[i][0]);
        return BACK[i][1] * (1 - k) + BACK[i + 1][1] * k;
      };

      // the breath: a fountain of stars from the blowhole
      const [bx, by] = at(-0.235, 0.083);
      for (const [a, b, c] of s.jets) {
        const k = (T * 0.11 + a) % 1;
        const side = b < 0.5 ? -1 : 1;
        const reach = (0.03 + c * 0.085) * w * side;
        const x = bx + reach * k * 1.25 + w * 0.05 * k * k;
        const y = by - w * (0.62 + c * 0.12) * k * (1 - k * 0.62);
        const fade = Math.min(1, k * 25) * Math.min(1, (1 - k) * 3);
        ctx.globalAlpha = fade;
        ctx.fillStyle = c < 0.35 ? DUSK.apricot : DUSK.moon;
        if (c > 0.45) twinkle(ctx, x, y, w * (0.0035 + k * 0.007));
        else {
          ctx.beginPath();
          ctx.arc(x, y, w * 0.0018, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      const flap = Math.sin(T * 0.9 + 0.6) * 0.018;
      const poly = (pts: number[][]) => {
        const q = pts.map(([x, y]) => at(x, y));
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        smoothThrough(ctx, q);
      };

      // the town, set into the back
      const plant = (x: number, sink: number, paint: () => void) => {
        const [x0, y0] = at(x - 0.01, back(x - 0.01));
        const [x1, y1] = at(x + 0.01, back(x + 0.01));
        ctx.save();
        ctx.translate((x0 + x1) / 2, (y0 + y1) / 2 + sink * w);
        ctx.rotate(Math.atan2(y1 - y0, x1 - x0) * 0.7);
        paint();
        ctx.restore();
      };
      const u = w * 0.01;
      const tree = (x: number, th: number) =>
        plant(x, 0.004, () => {
          ctx.fillStyle = DUSK.night;
          ctx.beginPath();
          ctx.moveTo(-th * 0.26, 0);
          ctx.lineTo(0, -th);
          ctx.lineTo(th * 0.26, 0);
          ctx.fill();
        });
      [0.118, 0.134, 0.146, -0.172, 0.008].forEach((x, i) => tree(x, u * (3.4 - (i % 3) * 0.7)));
      s.houses.forEach(([a, b, c]: number[], i: number) => {
        const x = -0.105 + i * 0.0195 + (a - 0.5) * 0.004;
        const hw = u * (1.75 + b * 0.5);
        const hh = u * (1.9 + c * 1.9);
        plant(x, 0.005, () => {
          ctx.fillStyle = i % 3 === 0 ? DUSK.violet : i % 3 === 1 ? DUSK.clay : DUSK.night;
          ctx.fillRect(-hw / 2, -hh, hw, hh);
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.moveTo(-hw * 0.64, -hh);
          ctx.lineTo(0, -hh - hw * (b > 0.75 ? 1.5 : 0.72));
          ctx.lineTo(hw * 0.64, -hh);
          ctx.fill();
          ctx.fillStyle = c > 0.4 ? DUSK.moon : DUSK.apricot;
          ctx.fillRect(-hw * 0.17, -hh * 0.82, hw * 0.32, u * 0.55);
          if (hh > u * 2.8) ctx.fillRect(-hw * 0.17, -hh * 0.5, hw * 0.32, u * 0.55);
        });
      });
      // lighthouse at the shoulder, its lamp swinging ahead into the evening
      plant(-0.142, 0.005, () => {
        const lh = u * 8.2;
        const sweep = Math.cos(T * 0.6);
        const len = w * 0.24 * sweep;
        const g = ctx.createLinearGradient(0, 0, len || 1, 0);
        g.addColorStop(0, 'rgba(255,244,220,0.55)');
        g.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -lh - u * 0.55);
        ctx.lineTo(len, -lh - u * 3.2);
        ctx.lineTo(len, -lh + u * 2.1);
        ctx.fill();
        const taper = (k: number) => u * (1.15 - k * 0.45);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i % 2 ? DUSK.rose : DUSK.moon;
          ctx.beginPath();
          ctx.moveTo(-taper(i / 5), (-lh * i) / 5);
          ctx.lineTo(taper(i / 5), (-lh * i) / 5);
          ctx.lineTo(taper((i + 1) / 5), (-lh * (i + 1)) / 5);
          ctx.lineTo(-taper((i + 1) / 5), (-lh * (i + 1)) / 5);
          ctx.fill();
        }
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(-u, -lh - u * 0.15, u * 2, u * 0.3);
        ctx.beginPath();
        ctx.moveTo(-u * 0.9, -lh - u * 1.15);
        ctx.lineTo(0, -lh - u * 2.1);
        ctx.lineTo(u * 0.9, -lh - u * 1.15);
        ctx.fill();
        ctx.fillStyle = DUSK.apricot;
        ctx.fillRect(-u * 0.5, -lh - u * 1.15, u, u);
      });
      // someone near the tail, watching where they have been
      plant(0.2, 0.001, () => {
        const lg = ctx.createRadialGradient(u * 1.5, -u * 1.2, 0, u * 1.5, -u * 1.2, u * 3);
        lg.addColorStop(0, 'rgba(255,244,220,0.9)');
        lg.addColorStop(1, 'rgba(242,166,90,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(-u * 2, -u * 5, u * 7, u * 7);
        ctx.fillStyle = DUSK.ink;
        ctx.strokeStyle = DUSK.ink;
        ctx.lineWidth = u * 0.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-u * 0.5, 0);
        ctx.lineTo(-u * 0.3, -u * 1.5);
        ctx.lineTo(u * 0.35, -u * 1.5);
        ctx.lineTo(u * 0.5, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(u * 0.05, -u * 1.95, u * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -u * 0.2);
        ctx.lineTo(u * 1.2, -u * 0.35);
        ctx.moveTo(u * 0.2, -u * 1.2);
        ctx.lineTo(u * 1.4, -u * 1.7);
        ctx.stroke();
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(u * 1.2, -u * 1.6, u * 0.6, u * 0.8);
        ctx.lineCap = 'butt';
      });

      // flukes
      ctx.fillStyle = DUSK.night;
      const beat = Math.cos(T * 0.9 - 1.6) * 0.014;
      poly([[0.3, 0.012], [0.335, 0.03], [0.365, 0.075 + beat], [0.415, 0.108 + beat], [0.405, 0.06 + beat], [0.375, 0.015], [0.3, -0.004]]);
      ctx.fill();
      ctx.fillStyle = vgrad(ctx, cy - w * 0.12, cy + w * 0.02, [[0, DUSK.night], [1, DUSK.violet]]);
      poly([[0.25, 0.012], [0.345, 0.018], [0.395, 0.012 - beat], [0.455, -0.012 - beat], [0.42, -0.03 - beat], [0.36, -0.023], [0.31, -0.0125], [0.25, -0.008]]);
      ctx.fill();

      // the body
      const outline = () => {
        const q = [...BACK, ...BELLY.slice(1)].map(([x, y]) => at(x, y));
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        smoothThrough(ctx, q);
        ctx.closePath();
      };
      ctx.save();
      outline();
      ctx.fillStyle = vgrad(ctx, cy - w * 0.1, cy + w * 0.11, [[0, DUSK.night], [0.55, DUSK.violet], [1, DUSK.violet]]);
      ctx.fill();
      ctx.clip();
      // pale pleated throat and belly
      const JAW = [[-0.345, -0.008], [-0.3, -0.006], [-0.25, -0.022], [-0.2, -0.045], [-0.12, -0.052], [-0.02, -0.055], [0.1, -0.05], [0.2, -0.028], [0.29, -0.011], [0.34, -0.008]];
      const throat = JAW.map(([x, y]) => at(x, y));
      ctx.fillStyle = vgrad(ctx, cy, cy + w * 0.115, [[0, DUSK.sand], [0.55, DUSK.apricot], [1, DUSK.rose]]);
      ctx.beginPath();
      ctx.moveTo(throat[0][0], throat[0][1]);
      smoothThrough(ctx, throat);
      ctx.lineTo(cx + w * 0.34, cy + w * 0.2);
      ctx.lineTo(cx - w * 0.4, cy + w * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(61,42,92,0.45)';
      ctx.lineWidth = Math.max(1, w * 0.0016);
      for (let i = 1; i < 8; i++) {
        const d = i * 0.0115;
        poly(JAW.slice(0, 7).map(([x, y], j) => [x + d * 0.25, y - d * (j < 1 ? 0.7 : 1)]));
        ctx.stroke();
      }
      // barnacle freckles and a soft highlight along the flank
      ctx.fillStyle = 'rgba(127,183,190,0.45)';
      s.banks[4].forEach(([a, b]: number[], i: number) => {
        const [x, y] = at(-0.3 + a * 0.1 + (i % 3) * 0.16, 0.015 + b * 0.035);
        ctx.beginPath();
        ctx.arc(x, y, w * (0.0012 + (i % 4) * 0.0006), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      // evening light along the back and the lip
      ctx.strokeStyle = DUSK.rose;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = Math.max(1, w * 0.002);
      poly(BACK);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = Math.max(1.2, w * 0.0026);
      poly([[-0.334, -0.009], [-0.3, -0.006], [-0.25, -0.02], [-0.212, -0.04]]);
      ctx.stroke();
      // the eye, smiling shut now and then
      const [ex, ey] = at(-0.205, -0.018);
      const er = w * 0.008;
      const blink = Math.sin(T * 0.45) > 0.93;
      ctx.lineCap = 'round';
      if (!blink) {
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(ex - er * 0.1, ey + er * 0.05, er * 0.74, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(ex - er * 0.35, ey - er * 0.25, er * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = blink ? DUSK.moon : DUSK.sky;
      ctx.lineWidth = Math.max(1, w * 0.0018);
      ctx.beginPath(); // the crease of a smile beneath it
      ctx.arc(ex, ey - er * 0.3, er * 1.75, Math.PI * 0.22, Math.PI * 0.78);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // near fin, rowing slowly
      ctx.fillStyle = vgrad(ctx, cy + w * 0.03, cy + w * 0.17, [[0, DUSK.violet], [1, DUSK.night]]);
      poly([[-0.15, -0.045], [-0.105, -0.05], [-0.06, -0.085 + flap * 0.4], [-0.01, -0.145 + flap], [0.012, -0.172 + flap * 1.6], [-0.035, -0.163 + flap * 1.4], [-0.095, -0.125 + flap * 0.6], [-0.15, -0.045]]);
      ctx.fill();

      // gulls keeping company
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = Math.max(1, w * 0.0018);
      s.birds.forEach(([a, b, c]: number[], i: number) => {
        const x = w * (0.74 + a * 0.2) + Math.sin(T * 0.25 + i) * w * 0.012;
        const y = h * (0.07 + b * 0.12) + Math.sin(T * 0.5 + i * 2) * h * 0.008;
        const q = w * (0.006 + c * 0.004);
        const f = Math.sin(T * 4 + i * 1.7) * q * 0.45;
        ctx.beginPath();
        ctx.moveTo(x - q, y - f);
        ctx.quadraticCurveTo(x - q * 0.4, y - q * 0.45, x, y);
        ctx.quadraticCurveTo(x + q * 0.4, y - q * 0.45, x + q, y - f);
        ctx.stroke();
      });

      // the near clouds it swims through
      bank(2, h * 0.89, 0.06, 0.012, DUSK.rose, DUSK.violet);
      bank(3, h * 0.985, 0.07, 0.022, DUSK.violet, DUSK.night);
    },
  },
];

// A fair-isle star, one character per stitch.
const KNIT_STAR = [
  '.....x.....',
  '..x.xxx.x..',
  '..xx.x.xx..',
  '.xxx.x.xxx.',
  '....xxx....',
  'xxxxx.xxxxx',
  '....xxx....',
  '.xxx.x.xxx.',
  '..xx.x.xx..',
  '..x.xxx.x..',
  '.....x.....',
];

const SKATE_PIECES: Piece[] = [
  {
    id: 'noon-skater',
    label: 'Skating over noon: on a frozen lake at night a skater in a long scarf traces a slow figure eight, and wherever the blade cuts the ice bright daytime sky shines up through the line before it heals; nearby someone sits at the edge of a round hole with their feet dangling into the afternoon while birds fly up out of it',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      phase: r(),
      moonX: 0.72 + r() * 0.12,
      ph: [r() * 6, r() * 6],
      pines: Array.from({ length: 46 }, () => [r(), r(), r()]),
      scratches: Array.from({ length: 16 }, () => [r(), r(), r(), r()]),
      glints: Array.from({ length: 34 }, () => [r(), r(), r()]),
      birds: Array.from({ length: 6 }, () => [r(), r(), r()]),
      snow: Array.from({ length: 70 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.36;
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.4, DUSK.night], [0.8, DUSK.violet], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.8, 130, rng(s.starSeed));

      // a thin moon
      const mx = s.moonX * w;
      const my = h * 0.13;
      const mr = w * 0.03;
      const glow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5);
      glow.addColorStop(0, 'rgba(255,244,220,0.28)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, mr, mx + mr * 0.5, my - mr * 0.25, mr * 0.86);

      // snowy range and the far shore
      ridge(ctx, w, hz, hz - h * 0.075, h * 0.028, 9 / w, s.ph[0], vgrad(ctx, hz - h * 0.11, hz, [[0, DUSK.sand], [0.35, DUSK.rose], [1, DUSK.violet]]));
      ridge(ctx, w, hz, hz - h * 0.028, h * 0.012, 13 / w, s.ph[1], DUSK.violet);

      // the ice
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.07, DUSK.violet], [0.6, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(0, hz, w, h - hz);
      const sheen = ctx.createRadialGradient(mx, hz, 0, mx, hz, w * 0.42);
      sheen.addColorStop(0, 'rgba(255,244,220,0.2)');
      sheen.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, hz, w, h - hz);
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of s.glints) {
        const y = hz + a * a * (h - hz) * 0.75 + 2;
        ctx.globalAlpha = (1 - a) * (0.2 + 0.25 * (1 + Math.sin(t * 0.8 + c * 20)) * 0.5);
        const l = w * (0.008 + c * 0.03);
        ctx.fillRect(mx + (b - 0.5) * w * 0.09 - l / 2, y, l, Math.max(1, h * 0.002));
      }
      ctx.globalAlpha = 1;
      // old skate marks
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = Math.max(0.6, w * 0.0009);
      for (const [a, b, c, d] of s.scratches) {
        const y = hz + (0.12 + b * 0.85) * (h - hz);
        const k = (y - hz) / (h - hz);
        ctx.globalAlpha = 0.1 + d * 0.14;
        ctx.beginPath();
        ctx.ellipse(a * w, y, w * (0.05 + c * 0.16) * k, w * (0.02 + c * 0.05) * k, 0, d * 6, d * 6 + 1.3 + c);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // pines along the shore, with their reflections
      for (const [a, b, c] of s.pines) {
        const edge = a < 0.6 ? a * 0.62 : 0.62 + (a - 0.6) * 0.98; // leave the moon's path thin
        const x = edge * w;
        const ph = h * (0.03 + b * 0.055) * (Math.abs(x - mx) < w * 0.06 ? 0.4 : 1);
        const pw = ph * 0.24;
        for (const dir of [1, -1]) {
          ctx.globalAlpha = dir > 0 ? 1 : 0.35;
          ctx.fillStyle = c < 0.5 ? DUSK.ink : DUSK.night;
          ctx.beginPath();
          ctx.moveTo(x, hz - ph * dir);
          ctx.lineTo(x + pw, hz);
          ctx.lineTo(x - pw, hz);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = DUSK.sand;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(0, hz - h * 0.003, w, h * 0.005);
      ctx.globalAlpha = 1;

      // the noon under the ice: painted once per opening, seen only through cuts
      const holeX = w * 0.2;
      const holeY = h * 0.77;
      const hrx = w * 0.135;
      const hry = h * 0.105;
      const noon = () => {
        ctx.fillStyle = vgrad(ctx, h * 0.45, h, [[0, DUSK.moon], [0.4, DUSK.sky], [1, DUSK.sky]]);
        ctx.fillRect(0, hz, w, h - hz);
        for (let i = 0; i < 7; i++) {
          const x = ((((i * 0.171 + t * 0.006) % 1.2) + 1.2) % 1.2 - 0.1) * w;
          cloud(ctx, x, h * (0.56 + ((i * 0.37) % 0.4)), w * 0.028, DUSK.moon, 0.95);
        }
      };

      // figure eight, flattened onto the ice
      const spot = (u: number): [number, number, number] => {
        const a = u * Math.PI * 2;
        const x = w * (0.655 + 0.27 * Math.sin(a));
        const y = h * (0.69 + 0.175 * Math.sin(a * 2) + 0.03 * Math.sin(a));
        return [x, y, (y - hz) / (h - hz)];
      };
      const u = t / 17 + s.phase;
      const N = 150;
      const len = 0.86;
      const L: number[][] = [];
      const R: number[][] = [];
      const M: number[][] = [];
      for (let i = 0; i <= N; i++) {
        const v = u - (i / N) * len;
        const [x, y, k] = spot(v);
        const [x1, y1] = spot(v + 0.002);
        const dx = x1 - x;
        const dy = (y1 - y) / 0.5;
        const d = Math.hypot(dx, dy) || 1;
        const age = i / N;
        const half = w * 0.0165 * k * Math.min(1, i / 7 + 0.12) * Math.pow(1 - age, 0.6);
        L.push([x - (dy / d) * half, y + (dx / d) * half * 0.5]);
        R.push([x + (dy / d) * half, y - (dx / d) * half * 0.5]);
        M.push([x, y, k, age]);
      }
      const ribbon = () => {
        ctx.beginPath();
        L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        for (let i = N; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
        ctx.closePath();
      };
      // light spilling on the ice either side of the cut
      ctx.lineCap = 'round';
      ctx.strokeStyle = DUSK.sky;
      for (const [q, al] of [[0.1, 0.022], [0.085, 0.024], [0.07, 0.028], [0.056, 0.034], [0.043, 0.042], [0.031, 0.06]]) {
        ctx.globalAlpha = al;
        for (let j = 0; j < 5; j++) {
          const from = j * 30;
          ctx.lineWidth = w * q * M[from + 15][2] * (1 - M[from][3] * 0.75);
          ctx.beginPath();
          for (let i = from; i <= from + 30; i++) (i > from ? ctx.lineTo(M[i][0], M[i][1]) : ctx.moveTo(M[i][0], M[i][1]));
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ribbon();
      ctx.clip();
      noon();
      ctx.restore();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = Math.max(0.7, w * 0.0012);
      ctx.globalAlpha = 0.8;
      ribbon();
      ctx.stroke();
      ctx.globalAlpha = 1;

      // the round hole where a whole disc of night has been lifted out
      const well = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 1.9);
      well.addColorStop(0, 'rgba(127,183,190,0.55)');
      well.addColorStop(1, 'rgba(127,183,190,0)');
      ctx.save();
      ctx.translate(holeX, holeY);
      ctx.scale(hrx, hry);
      ctx.fillStyle = well;
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
      const thick = h * 0.024;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(holeX, holeY, hrx, hry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, holeY - hry, holeY, [[0, DUSK.moon], [1, DUSK.sky]]);
      ctx.fillRect(holeX - hrx, holeY - hry, hrx * 2, hry * 2);
      ctx.beginPath();
      ctx.ellipse(holeX, holeY + thick, hrx, hry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, holeY - hry, holeY + hry, [[0, DUSK.violet], [0.09, DUSK.sky], [1, DUSK.sky]]);
      ctx.fillRect(holeX - hrx, holeY - hry, hrx * 2, hry * 2);
      ctx.fillStyle = DUSK.apricot; // the sun, a long way down
      ctx.beginPath();
      ctx.arc(holeX + hrx * 0.48, holeY + hry * 0.25, w * 0.019, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const x = holeX + (((i * 0.8 + t * 0.03 + s.phase) % 2.6) - 1.3) * hrx;
        cloud(ctx, x, holeY + hry * (0.1 + 0.28 * i), w * (0.017 + i * 0.004), DUSK.moon, 1);
      }
      ctx.restore();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = Math.max(1, w * 0.002);
      ctx.beginPath();
      ctx.ellipse(holeX, holeY, hrx, hry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // birds climbing out of the afternoon into the night
      for (const [a, b, c] of s.birds) {
        const k = (t * 0.035 + a) % 1;
        const x = holeX + (b - 0.5) * hrx * 0.8 + Math.sin(k * 5 + c * 6) * w * 0.035 + k * w * 0.1;
        const y = holeY - k * h * 0.72;
        const q = w * 0.0125 * (1 - k * 0.45);
        const f = Math.sin(t * 5 + c * 9) * q * 0.6;
        ctx.globalAlpha = Math.min(1, k * 8, (1 - k) * 4);
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.moveTo(x - q, y - f);
        ctx.quadraticCurveTo(x - q * 0.4, y - q * 0.4, x, y - q * 0.12);
        ctx.quadraticCurveTo(x + q * 0.4, y - q * 0.4, x + q, y - f);
        ctx.quadraticCurveTo(x + q * 0.4, y, x, y + q * 0.28);
        ctx.quadraticCurveTo(x - q * 0.4, y, x - q, y - f);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // the one warming their feet in it
      const px = holeX - hrx * 0.62;
      const py = holeY - hry * 0.78;
      const q = h * 0.0125;
      const kick = Math.sin(t * 1.1) * q * 0.5;
      ctx.strokeStyle = DUSK.ink;
      ctx.fillStyle = DUSK.ink;
      ctx.lineJoin = 'round';
      ctx.lineWidth = q * 1.05;
      ctx.beginPath();
      ctx.moveTo(px, py - q * 0.3);
      ctx.lineTo(px + q * 2.6, py + q * 0.3);
      ctx.lineTo(px + q * 2.7 + kick, py + q * 3.2);
      ctx.moveTo(px, py);
      ctx.lineTo(px + q * 1.8, py + q * 0.8);
      ctx.lineTo(px + q * 1.7 - kick, py + q * 3.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - q * 1.2, py + q * 0.4);
      ctx.quadraticCurveTo(px - q * 1.5, py - q * 3.4, px + q * 0.1, py - q * 4);
      ctx.quadraticCurveTo(px + q * 1.3, py - q * 3, px + q * 0.9, py + q * 0.4);
      ctx.fill();
      ctx.lineWidth = q * 0.7;
      ctx.beginPath();
      ctx.moveTo(px - q * 0.2, py - q * 3.2);
      ctx.lineTo(px - q * 2.1, py + q * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + q * 0.35, py - q * 5, q * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot; // woollen hat
      ctx.beginPath();
      ctx.arc(px + q * 0.3, py - q * 5.2, q * 1.25, Math.PI * 0.95, Math.PI * 1.98);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + q * 0.1, py - q * 6.6, q * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // the skater
      const [kx, ky, kk] = spot(u);
      const [nx] = spot(u + 0.004);
      const face = Math.max(-1, Math.min(1, ((nx - kx) / w) * 190));
      const flip = Math.abs(face) < 0.5 ? (face < 0 ? -0.5 : 0.5) : face;
      const z = h * 0.036 * (0.3 + kk);
      const push = 0.5 + 0.5 * Math.sin(t * 1.3);
      const lit = ctx.createRadialGradient(kx, ky, 0, kx, ky, z * 5);
      lit.addColorStop(0, 'rgba(255,244,220,0.5)');
      lit.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(1, 0.4);
      ctx.translate(-kx, -ky);
      ctx.fillStyle = lit;
      ctx.fillRect(kx - z * 5, ky - z * 5, z * 10, z * 10);
      ctx.restore();
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(flip, 1);
      ctx.rotate(0.07);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // scarf streaming behind
      ctx.strokeStyle = DUSK.rose;
      ctx.lineWidth = z * 0.42;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const f = i / 14;
        const x = z * (1 - f * 4.6);
        const y = -z * (5.05 + f * 0.35) + Math.sin(f * 6 - t * 4) * z * 0.38 * f;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = z * 0.62;
      ctx.beginPath(); // gliding leg, then the free leg swept back
      ctx.moveTo(z * 0.1, -z * 2.9);
      ctx.lineTo(z * 0.45, -z * 1.5);
      ctx.lineTo(0, -z * 0.3);
      ctx.moveTo(-z * 0.1, -z * 2.9);
      ctx.lineTo(-z * 1.35, -z * (1.8 + push * 0.4));
      ctx.lineTo(-z * 2.7, -z * (1.15 + push * 1.1));
      ctx.stroke();
      ctx.lineWidth = z * 0.44;
      ctx.beginPath(); // arms out for balance
      ctx.moveTo(z * 0.65, -z * 4.7);
      ctx.lineTo(z * 1.7, -z * 4.1);
      ctx.lineTo(z * 2.7, -z * (4.35 + push * 0.3));
      ctx.moveTo(z * 0.45, -z * 4.7);
      ctx.lineTo(-z * 0.7, -z * 4.2);
      ctx.lineTo(-z * 1.7, -z * (4.3 - push * 0.3));
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // coat with a flared hem
      ctx.moveTo(z * 0.25, -z * 5.05);
      ctx.lineTo(z * 1.05, -z * 4.9);
      ctx.quadraticCurveTo(z * 0.85, -z * 3.4, z * 0.85, -z * 2.5);
      ctx.quadraticCurveTo(-z * 0.4, -z * 2.1, -z * 1.45, -z * 2.6);
      ctx.quadraticCurveTo(-z * 0.3, -z * 3.5, z * 0.25, -z * 5.05);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(z * 1, -z * 5.85, (z * 0.74) / Math.abs(flip), z * 0.74, 0, 0, Math.PI * 2); // stays round mid-turn
      ctx.fill();
      ctx.strokeStyle = DUSK.rose;
      ctx.lineWidth = z * 0.42;
      ctx.beginPath();
      ctx.moveTo(z * 0.45, -z * 5.1);
      ctx.lineTo(z * 1.15, -z * 5);
      ctx.stroke();
      ctx.strokeStyle = DUSK.moon; // blades
      ctx.lineWidth = Math.max(1, z * 0.16);
      ctx.beginPath();
      ctx.moveTo(-z * 0.55, 0);
      ctx.lineTo(z * 0.65, 0);
      ctx.moveTo(-z * 3.2, -z * (0.95 + push * 1.05));
      ctx.lineTo(-z * 2.45, -z * (0.7 + push * 0.95));
      ctx.stroke();
      ctx.restore();

      // a little snow
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of s.snow) {
        const y = ((b + t * (0.012 + c * 0.018)) % 1) * h;
        const x = (((a + Math.sin(t * 0.3 + c * 12) * 0.012) % 1) + 1) % 1;
        ctx.globalAlpha = 0.25 + c * 0.45;
        ctx.beginPath();
        ctx.arc(x * w, y, w * (0.0008 + c * 0.0014), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  },
  {
    id: 'knitted-night',
    label: 'Knitting the night: high on a stepladder above the dunes a small figure knits the night sky down over the sunset with two enormous needles, row by row, stars worked into the wool, the yarn running down to a ball on the sand that is the full moon, where a cat is playing with the thread',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      seed: Math.floor(r() * 1e9),
      mid: 0.41 + r() * 0.06,
      star: [Math.floor(r() * 3), Math.floor(r() * 3)],
      ph: [r() * 6, r() * 6],
      turn: r() * 6,
    }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.83;
      const mx = s.mid * w;
      const edge = h * 0.485; // where the two needles cross
      const slope = 0.2;
      ctx.fillStyle = vgrad(ctx, h * 0.25, hz, [[0, DUSK.rose], [0.55, DUSK.apricot], [1, DUSK.sand]]);
      ctx.fillRect(0, 0, w, h);
      cloud(ctx, w * 0.13, h * 0.63, w * 0.05, DUSK.sand, 1);
      cloud(ctx, w * 0.86, h * 0.55, w * 0.04, DUSK.sand, 1);

      // the cloth: every stitch is a pair of leaning strands
      const cols = 34;
      const cw = w / cols;
      const rh = cw * 0.82;
      const rows = Math.ceil(edge / rh) + 2;
      const r = rng(s.seed);
      const lift = (x: number) => (Math.sqrt((x - mx) * (x - mx) + w * w * 0.0025) - w * 0.05) * slope;
      const lit = new Set<number>();
      const key = (c: number, row: number) => row * 100 + c;
      const taken: number[][] = [];
      const motif = (c0: number, r0: number) => {
        KNIT_STAR.forEach((line, j) => [...line].forEach((ch, i) => ch === 'x' && lit.add(key(c0 + i, r0 + j))));
        taken.push([c0 - 2, r0 - 2, c0 + 12, r0 + 12]);
      };
      motif(2 + s.star[0], rows - 16 + s.star[1]);
      motif(20 + s.star[1], rows - 25 + s.star[0]);
      for (let i = 0; i < 60; i++) {
        const c = Math.floor(r() * cols);
        const row = 6 + Math.floor(r() * (rows - 6));
        if (taken.some(([a, b, d, e]) => c >= a && c <= d && row >= b && row <= e)) continue;
        if ([-1, 0, 1].some((d) => lit.has(key(c + d, row)) || lit.has(key(c + d, row + 1)) || lit.has(key(c + d, row - 1)))) continue;
        lit.add(key(c, row));
      }
      ctx.save();
      ctx.shadowColor = 'rgba(18,11,25,0.55)';
      ctx.shadowBlur = w * 0.03;
      ctx.shadowOffsetY = w * 0.015;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(-w * 0.1, -h * 0.1);
      for (let x = -w * 0.1; x <= w * 1.1; x += 6) ctx.lineTo(x, edge - lift(x) - rh * 0.4);
      ctx.lineTo(w * 1.1, -h * 0.1);
      ctx.fill();
      ctx.restore();
      const strand = (x: number, y: number, dir: number, fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(x + dir * cw * 0.235, y, cw * 0.2, rh * 0.72, dir * 0.5, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let row = rows; row >= 0; row--) {
        const up = row / rows; // 0 newest .. 1 oldest
        for (let c = -1; c <= cols; c++) {
          const x = (c + 0.5) * cw;
          const y = edge - lift(x) - (row + 0.9) * rh;
          if (y < -rh * 2) continue;
          const on = lit.has(key(c, rows - row));
          // dark at the top, violet lower down, the last rows still sunset wool
          const base = up < 0.05 ? DUSK.rose : up < 0.1 ? (c % 2 ? DUSK.rose : DUSK.violet) : up + (((c * 7 + row * 5) % 11) / 11) * 0.3 < 0.85 ? DUSK.violet : DUSK.night;
          const col = on && up >= 0.1 ? ((c + row) % 7 === 0 ? DUSK.apricot : DUSK.moon) : base;
          strand(x, y, -1, col);
          strand(x, y, 1, col);
          ctx.globalAlpha = on ? 0.16 : 0.12 + up * 0.35 + r() * 0.08;
          strand(x, y, 1, DUSK.ink);
          ctx.globalAlpha = 1;
        }
      }
      ctx.fillStyle = vgrad(ctx, 0, edge, [[0, 'rgba(18,11,25,0.62)'], [0.55, 'rgba(18,11,25,0.12)'], [1, 'rgba(18,11,25,0)']]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, edge - lift(x) - rh * 0.4);
      ctx.lineTo(w, 0);
      ctx.fill();

      // needles, crossing where the work is
      const needle = (dir: number) => {
        ctx.save();
        ctx.translate(mx, edge + w * 0.002);
        ctx.scale(dir, 1);
        ctx.rotate(-Math.atan(slope));
        const T = w * 0.016;
        const back = -w * 0.13;
        ctx.fillStyle = 'rgba(18,11,25,0.3)'; // the shade one needle throws on the other
        ctx.fillRect(-w * 0.07, T * 0.6, w * 1.1, T * 0.8);
        ctx.fillStyle = vgrad(ctx, -T, T, [[0, DUSK.sand], [0.4, DUSK.apricot], [1, DUSK.clay]]);
        ctx.beginPath();
        ctx.moveTo(back, 0);
        ctx.quadraticCurveTo(back + w * 0.03, -T, back + w * 0.055, -T);
        ctx.lineTo(w, -T);
        ctx.lineTo(w, T);
        ctx.lineTo(back + w * 0.055, T);
        ctx.quadraticCurveTo(back + w * 0.03, T, back, 0);
        ctx.fill();
        ctx.restore();
      };
      const loops = (dir: number) => {
        // live stitches looped over the needle
        ctx.lineWidth = cw * 0.34;
        ctx.lineCap = 'round';
        for (let c = 0; c < cols; c++) {
          const x = (c + 0.5) * cw;
          if ((x - mx) * dir < cw * 1.1) continue;
          const y = edge - Math.abs(x - mx) * slope;
          ctx.strokeStyle = c % 2 ? DUSK.rose : DUSK.violet;
          ctx.beginPath();
          ctx.moveTo(x - cw * 0.12, y - w * 0.018);
          ctx.quadraticCurveTo(x + cw * 0.2, y, x - cw * 0.06, y + w * 0.017);
          ctx.stroke();
        }
      };
      needle(1);
      loops(1);
      needle(-1);
      loops(-1);

      // dunes
      const dune = (y: number, amp: number, f: number, ph: number, top: string, bot: string) =>
        ridge(ctx, w, h, y, amp, f / w, ph, vgrad(ctx, y - amp, h, [[0, top], [1, bot]]));
      dune(hz - h * 0.02, h * 0.012, 5, s.ph[0], DUSK.rose, DUSK.clay);
      dune(h * 0.875, h * 0.008, 4, s.ph[1], DUSK.clay, DUSK.violet);

      // the moon, wound into a ball
      const bx = w * 0.76;
      const br = w * 0.125;
      const by = h * 0.915 - br;
      const glow = ctx.createRadialGradient(bx, by, br * 0.7, bx, by, br * 3);
      glow.addColorStop(0, 'rgba(255,244,220,0.7)');
      glow.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.ellipse(bx + br * 0.15, by + br * 0.97, br * 1.05, br * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      const mg = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(0.65, DUSK.sand);
      mg.addColorStop(1, DUSK.apricot);
      ctx.save();
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = 'rgba(181,101,79,0.2)';
      for (const [a, b, c] of [[-0.3, -0.25, 0.24], [0.35, 0.1, 0.17], [-0.1, 0.45, 0.13], [0.2, -0.55, 0.11]]) {
        ctx.beginPath();
        ctx.arc(bx + a * br, by + b * br, c * br, 0, Math.PI * 2);
        ctx.fill();
      }
      // three windings laid across each other
      ctx.lineWidth = Math.max(0.8, br * 0.032);
      for (const [rot, off] of [[0.5, 0], [-0.75, 0.1], [1.7, 0.35]]) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot + s.turn * 0.05);
        if (off) {
          ctx.beginPath();
          ctx.ellipse(0, br * (off + 0.35), br * 1.1, br * 0.52, 0, 0, Math.PI * 2);
          ctx.fillStyle = mg;
          ctx.clip();
        }
        for (let i = -8; i <= 8; i++) {
          ctx.strokeStyle = i % 2 ? 'rgba(181,101,79,0.5)' : 'rgba(255,244,220,0.7)';
          ctx.beginPath();
          ctx.ellipse(0, i * br * 0.12, br * 1.05, br * 0.3, 0, 0, Math.PI);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // stepladder
      const topY = edge + h * 0.125;
      const footY = h * 0.925;
      const lad = (x0: number, x1: number, y1: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w * 0.009;
        ctx.beginPath();
        ctx.moveTo(x0, topY);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(18,11,25,0.35)';
      ctx.lineWidth = w * 0.012;
      ctx.beginPath();
      ctx.moveTo(mx - w * 0.1, footY);
      ctx.lineTo(mx - w * 0.3, h * 0.965);
      ctx.moveTo(mx + w * 0.02, footY);
      ctx.lineTo(mx - w * 0.17, h * 0.975);
      ctx.stroke();
      lad(mx + w * 0.022, mx + w * 0.13, footY - h * 0.018, DUSK.night);
      lad(mx + w * 0.012, mx + w * 0.075, footY - h * 0.026, DUSK.night);
      lad(mx - w * 0.03, mx - w * 0.1, footY, DUSK.ink);
      lad(mx + w * 0.022, mx + w * 0.02, footY, DUSK.ink);
      ctx.lineWidth = w * 0.008;
      for (let i = 1; i < 10; i++) {
        const k = i / 10;
        const y = topY + (footY - topY) * k;
        ctx.beginPath();
        ctx.moveTo(mx - w * 0.03 - w * 0.07 * k, y);
        ctx.lineTo(mx + w * 0.022 - w * 0.002 * k, y);
        ctx.stroke();
      }
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(mx - w * 0.045, topY - w * 0.006, w * 0.085, w * 0.014);

      // the knitter, arms up at the needles
      const u = h * 0.0125;
      const fy = topY - w * 0.006;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = u * 0.9;
      ctx.beginPath();
      ctx.moveTo(mx - u * 0.5, fy - u * 3);
      ctx.lineTo(mx - u * 0.7, fy - u * 0.3);
      ctx.moveTo(mx + u * 0.4, fy - u * 3);
      ctx.lineTo(mx + u * 0.6, fy - u * 0.3);
      ctx.stroke();
      ctx.lineWidth = u * 0.62;
      ctx.beginPath();
      ctx.moveTo(mx - u * 0.6, fy - u * 5.4);
      ctx.lineTo(mx - u * 2.1, fy - u * 6.6);
      ctx.lineTo(mx - u * 2.5, edge + u * 1.1);
      ctx.moveTo(mx + u * 0.6, fy - u * 5.4);
      ctx.lineTo(mx + u * 2.1, fy - u * 6.6);
      ctx.lineTo(mx + u * 2.5, edge + u * 1.1);
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(mx - u * 0.8, fy - u * 5.8);
      ctx.lineTo(mx + u * 0.8, fy - u * 5.8);
      ctx.lineTo(mx + u * 1.6, fy - u * 1.9);
      ctx.lineTo(mx - u * 1.6, fy - u * 1.9);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, fy - u * 6.9, u * 1.05, 0, Math.PI * 2);
      ctx.arc(mx - u * 0.35, fy - u * 8.1, u * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // the thread: from the ball, past the cat's paw, up to the work
      const catX = w * 0.55;
      const catY = h * 0.935;
      const c = w * 0.017;
      ctx.lineWidth = Math.max(1.2, w * 0.0055);
      ctx.strokeStyle = DUSK.moon;
      ctx.beginPath();
      ctx.moveTo(bx - br * 0.75, by - br * 0.62);
      ctx.bezierCurveTo(bx - br * 1.5, by - br * 1.6, catX + c * 4.2, catY - c * 8, catX + c * 2.4, catY - c * 4.4);
      ctx.bezierCurveTo(catX + c * 0.6, catY - c * 1.5, mx + w * 0.17, h * 0.8, mx + w * 0.16, h * 0.68);
      ctx.bezierCurveTo(mx + w * 0.15, h * 0.58, mx + w * 0.09, h * 0.54, mx + w * 0.012, edge + w * 0.012);
      ctx.stroke();

      // the cat
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(catX - c * 1.7, catY);
      ctx.bezierCurveTo(catX - c * 2.2, catY - c * 2.4, catX - c * 0.6, catY - c * 3, catX - c * 0.1, catY - c * 4);
      ctx.lineTo(catX + c * 1, catY - c * 3.6);
      ctx.quadraticCurveTo(catX + c * 1, catY - c * 1.4, catX + c * 0.9, catY);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(catX + c * 0.6, catY - c * 4.5, c * 0.95, 0, Math.PI * 2);
      ctx.moveTo(catX - c * 0.3, catY - c * 4.8);
      ctx.lineTo(catX - c * 0.15, catY - c * 6.1);
      ctx.lineTo(catX + c * 0.55, catY - c * 5.3);
      ctx.moveTo(catX + c * 0.7, catY - c * 5.3);
      ctx.lineTo(catX + c * 1.4, catY - c * 6);
      ctx.lineTo(catX + c * 1.5, catY - c * 4.7);
      ctx.fill();
      ctx.lineWidth = c * 0.55;
      ctx.beginPath();
      ctx.moveTo(catX + c * 0.7, catY - c * 2.8);
      ctx.lineTo(catX + c * 1.7, catY - c * 3);
      ctx.lineTo(catX + c * 2.4, catY - c * 4.1);
      ctx.moveTo(catX - c * 1.4, catY - c * 0.3);
      ctx.bezierCurveTo(catX - c * 3.4, catY, catX - c * 3.6, catY - c * 1.6, catX - c * 2.8, catY - c * 2.4);
      ctx.stroke();
      ctx.lineCap = 'butt';
    },
  },
];

const PIANO_PIECES: Piece[] = [
  {
    id: 'sun-hearth',
    label: 'The sun by the fire: in a dark room the setting sun burns on the logs of a fireplace, and the chimney above it is open sky, climbing from sunset through violet to a starry night with a crescent moon; a basket of spare suns waits beside the hearth while someone in an armchair and a cat keep warm',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      moonX: 0.42 + r() * 0.16,
      moonY: 0.09 + r() * 0.05,
      sparks: Array.from({ length: 46 }, () => [r(), r(), r()]),
      sunX: 0.47 + r() * 0.06,
    }),
    draw: (ctx, w, h, _t, s) => {
      const floor = h * 0.755;
      const sx = s.sunX * w;
      const sr = w * 0.112;
      const sy = floor - h * 0.038 - sr * 0.62;
      const disc = (x: number, y: number, r: number) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      const box = (x0: number, y0: number, x1: number, y1: number, fill: string | CanvasGradient) => {
        ctx.fillStyle = fill;
        ctx.fillRect(x0 * w, y0 * h, (x1 - x0) * w, (y1 - y0) * h);
      };

      // walls, with tall panels
      box(0, 0, 1, 1, vgrad(ctx, 0, floor, [[0, DUSK.ink], [0.5, DUSK.night], [1, DUSK.violet]]));
      ctx.strokeStyle = DUSK.violet;
      ctx.lineWidth = Math.max(1, w * 0.004);
      for (const x of [0.035, 0.835]) {
        ctx.strokeRect(x * w, h * 0.06, w * 0.13, h * 0.44);
        ctx.strokeRect(x * w, h * 0.54, w * 0.13, h * 0.16);
      }

      // the flue is the evening itself: one sky from the grate to the ceiling
      const sky = vgrad(ctx, 0, floor, [[0, DUSK.ink], [0.22, DUSK.night], [0.46, DUSK.violet], [0.7, DUSK.rose], [0.9, DUSK.apricot], [1, DUSK.sand]]);
      box(0.225, 0, 0.775, 0.45, DUSK.ink);
      box(0.25, 0, 0.75, 0.45, sky);
      ctx.save();
      ctx.beginPath();
      ctx.rect(w * 0.25, 0, w * 0.5, h * 0.44);
      ctx.clip();
      ctx.translate(w * 0.25, 0);
      stars(ctx, w * 0.5, h * 0.27, 85, rng(s.starSeed));
      ctx.translate(-w * 0.25, 0);
      const mx = s.moonX * w;
      const my = s.moonY * h;
      const mr = w * 0.046;
      const mg = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4);
      mg.addColorStop(0, 'rgba(255,244,220,0.3)');
      mg.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, mr, mx + mr * 0.5, my - mr * 0.25, mr * 0.86);
      cloud(ctx, w * 0.31, h * 0.345, w * 0.034, DUSK.rose, 0.85);
      cloud(ctx, w * 0.69, h * 0.285, w * 0.028, DUSK.rose, 0.6);
      // sparks going up the flue and cooling into stars
      for (const [a, b, c] of s.sparks) {
        const y = h * (0.44 - a * 0.34);
        const x = sx + (b - 0.5) * w * (0.14 + a * 0.3);
        ctx.globalAlpha = 0.45 + c * 0.5;
        ctx.fillStyle = a < 0.5 ? DUSK.apricot : DUSK.moon;
        disc(x, y, w * (0.0018 + c * 0.0028));
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // the chimney breast throws a little shade into its own opening
      const lip = ctx.createLinearGradient(w * 0.25, 0, w * 0.285, 0);
      lip.addColorStop(0, 'rgba(18,11,25,0.6)');
      lip.addColorStop(1, 'rgba(18,11,25,0)');
      box(0.25, 0, 0.285, 0.44, lip);

      // surround
      const stoneFill = ctx.createLinearGradient(w * 0.18, 0, w * 0.82, 0);
      stoneFill.addColorStop(0, DUSK.violet);
      stoneFill.addColorStop(0.17, DUSK.clay);
      stoneFill.addColorStop(0.83, DUSK.clay);
      stoneFill.addColorStop(1, DUSK.violet);
      box(0.19, 0.455, 0.81, 0.755, stoneFill);
      ctx.strokeStyle = 'rgba(18,11,25,0.35)';
      ctx.lineWidth = Math.max(1, w * 0.0035);
      ctx.strokeRect(w * 0.212, h * 0.55, w * 0.045, h * 0.17);
      ctx.strokeRect(w * 0.743, h * 0.55, w * 0.045, h * 0.17);

      // the firebox
      const mouth = () => {
        ctx.beginPath();
        ctx.moveTo(w * 0.28, floor);
        ctx.lineTo(w * 0.28, h * 0.575);
        ctx.bezierCurveTo(w * 0.29, h * 0.482, w * 0.71, h * 0.482, w * 0.72, h * 0.575);
        ctx.lineTo(w * 0.72, floor);
        ctx.closePath();
      };
      ctx.save();
      mouth();
      ctx.clip();
      box(0.25, 0.45, 0.75, 0.76, vgrad(ctx, h * 0.49, floor, [[0, DUSK.violet], [0.55, DUSK.rose], [1, DUSK.clay]]));
      const heat = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 2.3);
      heat.addColorStop(0, 'rgba(242,166,90,0.6)');
      heat.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = heat;
      ctx.fillRect(0, 0, w, h);
      // flames licking off the sun
      const flame = (k: number, fill: string, n: number, turn: number) => {
        ctx.fillStyle = fill;
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n - 0.5; // -0.5 left .. 0.5 right
          const tall = sr * k * (1 - Math.abs(f) * 1.1) * (1 + 0.2 * Math.sin(i * 2.4 + turn));
          const bx = sx + f * sr * 2.15;
          const by = sy - Math.sqrt(Math.max(0, 1 - f * f * 4)) * sr * 0.55;
          const q = sr * 0.3;
          const lean = Math.sin(i * 1.9 + turn) * q * 0.5 - f * q;
          ctx.beginPath(); // an S-curved tongue
          ctx.moveTo(sx + f * sr * 1.3 - q, sy + sr * 0.8);
          ctx.bezierCurveTo(bx - q * 1.5, by - tall * 0.35, bx + lean + q * 0.5, by - tall * 0.55, bx + lean, by - tall);
          ctx.bezierCurveTo(bx + lean + q * 1.3, by - tall * 0.6, bx + q * 1.4, by - tall * 0.3, sx + f * sr * 1.3 + q, sy + sr * 0.8);
          ctx.fill();
        }
      };
      flame(1.5, DUSK.rose, 5, s.sunX * 40);
      flame(1.08, DUSK.apricot, 6, s.sunX * 90);
      const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(0.45, DUSK.sand);
      sg.addColorStop(0.8, DUSK.apricot);
      sg.addColorStop(1, DUSK.rose);
      ctx.fillStyle = sg;
      disc(sx, sy, sr);
      // logs
      const log = (x: number, y: number, len: number, rr: number, tilt: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.fillStyle = vgrad(ctx, -rr, rr, [[0, DUSK.clay], [0.3, DUSK.violet], [1, DUSK.ink]]);
        ctx.beginPath();
        ctx.roundRect(-len / 2, -rr, len, rr * 2, rr * 0.5);
        ctx.fill();
        ctx.fillStyle = DUSK.apricot;
        ctx.beginPath();
        ctx.ellipse(len / 2 - rr * 0.35, 0, rr * 0.6, rr * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = DUSK.clay;
        ctx.lineWidth = Math.max(0.8, rr * 0.14);
        ctx.beginPath();
        ctx.ellipse(len / 2 - rr * 0.35, 0, rr * 0.3, rr * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      };
      log(w * 0.47, floor - h * 0.04, w * 0.3, h * 0.015, 0.09);
      log(w * 0.54, floor - h * 0.034, w * 0.28, h * 0.015, -0.14);
      log(w * 0.5, floor - h * 0.015, w * 0.35, h * 0.017, 0.01);
      ctx.restore();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = w * 0.011;
      mouth();
      ctx.stroke();

      // mantelpiece, with the month laid out along it
      box(0.165, 0.437, 0.835, 0.462, vgrad(ctx, h * 0.437, h * 0.462, [[0, DUSK.sand], [0.25, DUSK.clay], [1, DUSK.violet]]));
      box(0.185, 0.462, 0.815, 0.47, DUSK.night);
      for (let i = 0; i < 7; i++) {
        const x = w * (0.26 + i * 0.08);
        const rr = w * (0.0145 + 0.0055 * (1 - Math.abs(i - 3) / 3));
        const y = h * 0.437 - rr;
        ctx.fillStyle = DUSK.ink;
        disc(x, y, rr);
        ctx.fillStyle = DUSK.moon;
        const lit = 1 - Math.abs(i - 3) / 3; // new, crescent, half, full and back
        if (lit === 1) disc(x, y, rr * 0.88);
        else if (lit > 0) {
          const side = i < 3 ? 1 : -1;
          const e = 1 - 2 * lit;
          ctx.beginPath();
          ctx.arc(x, y, rr * 0.88, -Math.PI / 2, Math.PI / 2, side < 0);
          ctx.ellipse(x, y, rr * 0.88 * Math.abs(e), rr * 0.88, 0, Math.PI / 2, -Math.PI / 2, e * side > 0);
          ctx.fill();
        }
      }

      // floorboards, warmed from the grate
      box(0, 0.755, 1, 1, vgrad(ctx, floor, h, [[0, DUSK.violet], [1, DUSK.ink]]));
      const spill = ctx.createRadialGradient(sx, 0, 0, sx, 0, w * 0.62);
      spill.addColorStop(0, 'rgba(242,166,90,0.95)');
      spill.addColorStop(0.45, 'rgba(217,108,117,0.55)');
      spill.addColorStop(1, 'rgba(217,108,117,0)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, floor, w, h - floor);
      ctx.clip();
      ctx.translate(0, floor);
      ctx.scale(1, 0.55);
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(18,11,25,0.45)';
      ctx.lineWidth = Math.max(1, w * 0.003);
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath();
        ctx.moveTo(w * (0.5 + i * 0.075), floor);
        ctx.lineTo(w * (0.5 + i * 0.145), h);
        ctx.stroke();
      }
      box(0, 0.74, 0.19, 0.756, DUSK.ink);
      box(0.81, 0.74, 1, 0.756, DUSK.ink);
      ctx.fillStyle = vgrad(ctx, floor, h * 0.787, [[0, DUSK.sand], [0.7, DUSK.clay], [0.75, DUSK.night], [1, DUSK.night]]);
      ctx.beginPath(); // hearthstone
      ctx.moveTo(w * 0.17, floor);
      ctx.lineTo(w * 0.83, floor);
      ctx.lineTo(w * 0.86, h * 0.787);
      ctx.lineTo(w * 0.14, h * 0.787);
      ctx.fill();

      // spare suns, split and stacked for the week
      const kx = w * 0.115;
      const ky = h * 0.825;
      const kr = w * 0.034;
      const kg = ctx.createRadialGradient(kx, ky - h * 0.07, 0, kx, ky - h * 0.07, w * 0.2);
      kg.addColorStop(0, 'rgba(242,166,90,0.5)');
      kg.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = kg;
      ctx.fillRect(0, h * 0.55, w * 0.4, h * 0.4);
      for (const [a, b, col] of [[0, -2.75, DUSK.sand], [-0.95, -1.7, DUSK.apricot], [0.95, -1.75, DUSK.apricot], [0, -1.35, DUSK.rose]] as [number, number, string][]) {
        const x = kx + a * kr;
        const y = ky - h * 0.02 + b * kr;
        const g = ctx.createLinearGradient(0, y - kr, 0, y + kr);
        g.addColorStop(0, DUSK.moon);
        g.addColorStop(0.75, col);
        ctx.fillStyle = g;
        disc(x, y, kr);
      }
      ctx.fillStyle = DUSK.night;
      ctx.beginPath();
      ctx.moveTo(kx - kr * 2.4, ky - h * 0.052);
      ctx.lineTo(kx + kr * 2.4, ky - h * 0.052);
      ctx.lineTo(kx + kr * 1.9, ky + h * 0.012);
      ctx.lineTo(kx - kr * 1.9, ky + h * 0.012);
      ctx.fill();
      ctx.strokeStyle = DUSK.clay;
      ctx.lineWidth = Math.max(1, w * 0.004);
      for (let i = 0; i < 4; i++) {
        const y = ky - h * 0.052 + i * h * 0.017;
        const half = kr * (2.4 - i * 0.13);
        ctx.beginPath();
        for (let j = 0; j <= 24; j++) {
          const x = kx - half + (j / 24) * half * 2;
          const yy = y + Math.sin(j * 1.6 + i * Math.PI) * h * 0.0022;
          if (j) ctx.lineTo(x, yy);
          else ctx.moveTo(x, yy);
        }
        ctx.stroke();
      }

      // the armchair, from behind, and whoever is in it
      const cx = w * 0.745;
      const base = h * 0.955;
      const long = ctx.createLinearGradient(0, base - h * 0.02, 0, h);
      long.addColorStop(0, 'rgba(18,11,25,0.7)');
      long.addColorStop(1, 'rgba(18,11,25,0.2)');
      ctx.fillStyle = long;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.15, base - h * 0.012);
      ctx.lineTo(cx + w * 0.16, base - h * 0.012);
      ctx.lineTo(cx + w * 0.25, h);
      ctx.lineTo(cx - w * 0.12, h);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      disc(cx - w * 0.01, h * 0.683, w * 0.047);
      disc(cx + w * 0.012, h * 0.641, w * 0.021); // hair pinned up
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.2, w * 0.006);
      ctx.beginPath();
      ctx.arc(cx - w * 0.01, h * 0.683, w * 0.045, Math.PI * 0.95, Math.PI * 1.42);
      ctx.stroke();
      const chair = () => {
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.125, base - h * 0.03);
        ctx.bezierCurveTo(cx - w * 0.135, h * 0.83, cx - w * 0.14, h * 0.76, cx - w * 0.125, h * 0.73);
        ctx.bezierCurveTo(cx - w * 0.105, h * 0.69, cx + w * 0.105, h * 0.69, cx + w * 0.125, h * 0.73);
        ctx.bezierCurveTo(cx + w * 0.14, h * 0.76, cx + w * 0.135, h * 0.83, cx + w * 0.125, base - h * 0.03);
        ctx.closePath();
      };
      const arm = (dir: number) => {
        ctx.beginPath();
        ctx.roundRect(dir < 0 ? cx - w * 0.175 : cx + w * 0.095, h * 0.822, w * 0.08, base - h * 0.03 - h * 0.822, w * 0.034);
        ctx.fill();
      };
      ctx.fillStyle = DUSK.ink;
      for (const x of [-0.145, 0.125]) ctx.fillRect(cx + x * w, base - h * 0.035, w * 0.02, h * 0.035);
      ctx.fillStyle = DUSK.night;
      arm(-1);
      arm(1);
      ctx.fillStyle = vgrad(ctx, h * 0.7, base, [[0, DUSK.violet], [0.5, DUSK.night], [1, DUSK.ink]]);
      chair();
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, w * 0.006);
      ctx.beginPath(); // firelight along the near edges
      ctx.moveTo(cx - w * 0.131, h * 0.8);
      ctx.bezierCurveTo(cx - w * 0.136, h * 0.765, cx - w * 0.134, h * 0.745, cx - w * 0.123, h * 0.73);
      ctx.bezierCurveTo(cx - w * 0.108, h * 0.708, cx - w * 0.05, h * 0.7, cx, h * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.173, h * 0.87);
      ctx.quadraticCurveTo(cx - w * 0.176, h * 0.824, cx - w * 0.14, h * 0.823);
      ctx.stroke();
      ctx.fillStyle = DUSK.clay; // buttons
      for (const [a, b] of [[-0.06, 0.76], [0, 0.76], [0.06, 0.76], [-0.03, 0.805], [0.03, 0.805], [-0.06, 0.85], [0, 0.85], [0.06, 0.85]]) disc(cx + a * w, b * h, w * 0.0055);
      // a cup held out over the arm, steaming stars
      const ux = cx - w * 0.2;
      const uy = h * 0.8;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = w * 0.022;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.115, h * 0.817);
      ctx.lineTo(ux + w * 0.022, uy + h * 0.006);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.roundRect(ux - w * 0.021, uy - h * 0.012, w * 0.042, h * 0.028, [0, 0, w * 0.012, w * 0.012]);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.95 - i * 0.14;
        twinkle(ctx, ux + Math.sin(i * 1.5) * w * 0.014, uy - h * (0.03 + i * 0.019), w * (0.011 - i * 0.0013));
      }
      ctx.globalAlpha = 1;

      // the cat, facing the sunset
      const c = w * 0.031;
      const ax = w * 0.37;
      const ay = h * 0.902;
      ctx.fillStyle = 'rgba(18,11,25,0.5)';
      ctx.beginPath();
      ctx.moveTo(ax - c * 1.5, ay - c * 0.1);
      ctx.lineTo(ax + c * 1.5, ay - c * 0.1);
      ctx.lineTo(ax + c * 1.1, h);
      ctx.lineTo(ax - c * 2.4, h);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(ax, ay - c * 4);
      ctx.bezierCurveTo(ax + c * 1.2, ay - c * 3.4, ax + c * 2.1, ay - c * 0.9, ax + c * 1.4, ay);
      ctx.lineTo(ax - c * 1.4, ay);
      ctx.bezierCurveTo(ax - c * 2.1, ay - c * 0.9, ax - c * 1.2, ay - c * 3.4, ax, ay - c * 4);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ax, ay - c * 4.15, c * 1.2, c * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(ax + d * c * 1.17, ay - c * 4.3);
        ctx.lineTo(ax + d * c * 1.08, ay - c * 5.65);
        ctx.lineTo(ax + d * c * 0.3, ay - c * 5.02);
        ctx.fill();
      }
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = c * 0.55;
      ctx.beginPath();
      ctx.moveTo(ax + c * 0.9, ay - c * 0.25);
      ctx.bezierCurveTo(ax + c * 3, ay + c * 0.3, ax + c * 3.5, ay - c * 0.9, ax + c * 2.7, ay - c * 1.6);
      ctx.stroke();
      ctx.lineCap = 'butt';
    },
  },
  {
    id: 'piano-tide',
    label: 'Nocturne: on a still sea at night a figure plays a grand piano standing in the water, the raised lid opening onto a bright afternoon sky, and the ivory keys lift off the keyboard one after another and fly away past the moon as white birds, while rings spread over the water from the piano in time with the playing',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      moonX: 0.13 + r() * 0.07,
      ph: [r() * 6, r() * 6],
      keys: Array.from({ length: 17 }, (_, i) => [(i + r() * 0.5) / 17, r(), r(), r()]),
      glints: Array.from({ length: 46 }, () => [r(), r(), r()]),
      drift: r() * 2,
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.665;
      const foot = h * 0.835;
      const X = (v: number) => v * w;
      const Y = (v: number) => v * h;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.35, DUSK.night], [0.72, DUSK.violet], [0.94, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz);
      stars(ctx, w, hz * 0.68, 150, rng(s.starSeed));

      const mx = X(s.moonX);
      const my = Y(0.2);
      const mr = h * 0.075;
      const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4.5);
      halo.addColorStop(0, 'rgba(255,244,220,0.32)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ridge(ctx, w, hz, hz - h * 0.022, h * 0.012, 8 / w, s.ph[0], DUSK.violet);

      // sea
      const sea = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.1, DUSK.violet], [0.7, DUSK.night], [1, DUSK.ink]]);
      ctx.fillStyle = sea;
      ctx.fillRect(0, hz, w, h - hz);

      const beat = t * 2.1;
      const lidPath = () => {
        ctx.beginPath();
        ctx.moveTo(X(0.405), Y(0.505));
        ctx.lineTo(X(0.445), Y(0.115));
        ctx.bezierCurveTo(X(0.56), Y(0.085), X(0.655), Y(0.105), X(0.7), Y(0.2));
        ctx.bezierCurveTo(X(0.735), Y(0.275), X(0.79), Y(0.25), X(0.835), Y(0.31));
        ctx.bezierCurveTo(X(0.862), Y(0.35), X(0.858), Y(0.44), X(0.845), Y(0.505));
        ctx.closePath();
      };
      const line = (pts: number[][], lw: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * h;
        ctx.beginPath();
        pts.forEach(([a, b], i) => (i ? ctx.lineTo(X(a), Y(b)) : ctx.moveTo(X(a), Y(b))));
        ctx.stroke();
      };
      const piano = (mirror: boolean) => {
        // far leg first
        line([[0.775, 0.58], [0.772, 0.815]], 0.017, DUSK.night);
        // the lid, and the afternoon inside it
        ctx.save();
        lidPath();
        ctx.clip();
        ctx.fillStyle = vgrad(ctx, Y(0.09), Y(0.505), [[0, DUSK.sky], [0.6, DUSK.sky], [1, DUSK.moon]]);
        ctx.fillRect(X(0.38), 0, X(0.5), Y(0.52));
        if (!mirror) {
          const sun = ctx.createRadialGradient(X(0.52), Y(0.215), h * 0.03, X(0.52), Y(0.215), h * 0.17);
          sun.addColorStop(0, 'rgba(255,244,220,0.8)');
          sun.addColorStop(1, 'rgba(255,244,220,0)');
          ctx.fillStyle = sun;
          ctx.fillRect(X(0.38), 0, X(0.5), Y(0.52));
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.arc(X(0.52), Y(0.215), h * 0.04, 0, Math.PI * 2);
          ctx.fill();
          for (let i = 0; i < 6; i++) {
            const u = (i * 0.37 + s.drift + t * 0.007 * (1 + (i % 3) * 0.4)) % 1;
            cloud(ctx, X(0.34 + u * 0.6), Y([0.4, 0.28, 0.44, 0.34, 0.19, 0.47][i]), h * [0.05, 0.034, 0.062, 0.042, 0.026, 0.05][i], DUSK.moon, 0.96);
          }
        }
        ctx.restore();
        ctx.strokeStyle = DUSK.ink;
        ctx.lineWidth = h * 0.016;
        lidPath();
        ctx.stroke();
        ctx.save();
        ctx.translate(-w * 0.0035, -h * 0.006); // light catching the lid's edge
        ctx.strokeStyle = DUSK.rose;
        ctx.lineWidth = Math.max(1, h * 0.003);
        ctx.beginPath();
        ctx.moveTo(X(0.445), Y(0.115));
        ctx.bezierCurveTo(X(0.56), Y(0.085), X(0.655), Y(0.105), X(0.7), Y(0.2));
        ctx.bezierCurveTo(X(0.735), Y(0.275), X(0.79), Y(0.25), X(0.835), Y(0.31));
        ctx.stroke();
        ctx.restore();

        // gilt frame and strings
        ctx.fillStyle = vgrad(ctx, Y(0.472), Y(0.52), [[0, DUSK.clay], [1, DUSK.apricot]]);
        ctx.beginPath();
        ctx.moveTo(X(0.425), Y(0.474));
        ctx.lineTo(X(0.835), Y(0.478));
        ctx.lineTo(X(0.86), Y(0.52));
        ctx.lineTo(X(0.4), Y(0.52));
        ctx.fill();
        ctx.strokeStyle = DUSK.moon;
        ctx.lineWidth = Math.max(0.6, h * 0.0016);
        for (let i = 0; i < 7; i++) {
          const y = 0.4795 + i * 0.0045;
          const hum = mirror ? 0 : Math.sin(t * 22 + i * 2) * 0.0016 * (0.5 + 0.5 * Math.sin(beat + i * 1.3));
          ctx.beginPath();
          ctx.moveTo(X(0.43 - i * 0.003), Y(y));
          ctx.quadraticCurveTo(X(0.63), Y(y + hum * 2), X(0.835 + i * 0.002), Y(y));
          ctx.stroke();
        }
        line([[0.505, 0.505], [0.545, 0.135]], 0.007, DUSK.ink); // prop

        // case
        ctx.fillStyle = vgrad(ctx, Y(0.5), Y(0.6), [[0, DUSK.violet], [0.12, DUSK.night], [1, DUSK.ink]]);
        ctx.beginPath();
        ctx.moveTo(X(0.392), Y(0.505));
        ctx.lineTo(X(0.845), Y(0.505));
        ctx.quadraticCurveTo(X(0.868), Y(0.51), X(0.864), Y(0.55));
        ctx.quadraticCurveTo(X(0.86), Y(0.598), X(0.835), Y(0.598));
        ctx.lineTo(X(0.352), Y(0.598));
        ctx.lineTo(X(0.346), Y(0.563));
        ctx.lineTo(X(0.385), Y(0.556));
        ctx.closePath();
        ctx.fill();
        line([[0.396, 0.508], [0.845, 0.508]], 0.0035, DUSK.rose);
        // keyboard: what is left of it
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(X(0.347), Y(0.548), X(0.04), Y(0.013));

        // near legs and pedals
        for (const x of [0.39, 0.7]) {
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.moveTo(X(x - 0.014), Y(0.595));
          ctx.lineTo(X(x + 0.014), Y(0.595));
          ctx.lineTo(X(x + 0.006), foot - h * 0.012);
          ctx.lineTo(X(x - 0.006), foot - h * 0.012);
          ctx.fill();
          ctx.fillStyle = DUSK.apricot;
          ctx.beginPath();
          ctx.arc(X(x), foot - h * 0.008, h * 0.0095, 0, Math.PI * 2);
          ctx.fill();
        }
        line([[0.432, 0.595], [0.426, 0.79]], 0.006, DUSK.ink);
        line([[0.446, 0.595], [0.446, 0.79]], 0.006, DUSK.ink);
        line([[0.418, 0.793], [0.45, 0.793]], 0.013, DUSK.ink);
        line([[0.405, 0.803], [0.422, 0.797]], 0.006, DUSK.apricot);

        // the pianist
        const sway = Math.sin(beat * 0.5) * 0.006;
        const hand = Math.sin(beat) * 0.012;
        line([[0.222, 0.69], [0.212, 0.832]], 0.009, DUSK.ink); // stool
        line([[0.262, 0.69], [0.27, 0.832]], 0.009, DUSK.ink);
        line([[0.212, 0.685], [0.272, 0.685]], 0.022, DUSK.clay);
        line([[0.246, 0.66], [0.318, 0.668], [0.322, 0.815], [0.345, 0.822]], 0.034, DUSK.ink);
        line([[0.246, 0.66], [0.33, 0.672], [0.352, 0.805], [0.378, 0.808]], 0.03, DUSK.ink);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath(); // coat, tails hanging off the stool
        ctx.moveTo(X(0.262 + sway), Y(0.478));
        ctx.bezierCurveTo(X(0.225 + sway), Y(0.485), X(0.214), Y(0.6), X(0.213), Y(0.675));
        ctx.bezierCurveTo(X(0.21), Y(0.71), X(0.195), Y(0.75), X(0.186), Y(0.782));
        ctx.lineTo(X(0.212), Y(0.765));
        ctx.lineTo(X(0.222), Y(0.785));
        ctx.bezierCurveTo(X(0.232), Y(0.73), X(0.25), Y(0.69), X(0.272), Y(0.68));
        ctx.bezierCurveTo(X(0.278), Y(0.6), X(0.29 + sway), Y(0.54), X(0.279 + sway), Y(0.485));
        ctx.closePath();
        ctx.fill();
        line([[0.264 + sway, 0.51], [0.281, 0.6], [0.352, 0.543 + hand]], 0.022, DUSK.night);
        line([[0.268 + sway, 0.51], [0.292, 0.592], [0.362, 0.543 - hand]], 0.022, DUSK.ink);
        line([[0.272 + sway, 0.49], [0.277 + sway * 1.4, 0.455]], 0.022, DUSK.ink);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.ellipse(X(0.28 + sway * 1.6), Y(0.42), h * 0.032, h * 0.039, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath(); // hair, tied back
        ctx.moveTo(X(0.281 + sway * 1.6), Y(0.378));
        ctx.bezierCurveTo(X(0.252 + sway), Y(0.375), X(0.25), Y(0.43), X(0.238 - sway), Y(0.475 + sway));
        ctx.quadraticCurveTo(X(0.26), Y(0.47), X(0.272 + sway), Y(0.44));
        ctx.fill();
        if (!mirror) {
          // afternoon light on the face
          ctx.strokeStyle = DUSK.sky;
          ctx.lineWidth = h * 0.005;
          ctx.beginPath();
          ctx.ellipse(X(0.28 + sway * 1.6), Y(0.42), h * 0.03, h * 0.037, 0.2, -0.9, 0.7);
          ctx.stroke();
        }
      };

      // reflection, sunk under a veil of the sea's own colour
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, foot - h * 0.004, w, h);
      ctx.clip();
      ctx.save();
      ctx.translate(0, foot);
      ctx.scale(1, -0.27);
      ctx.translate(0, -foot);
      piano(true);
      ctx.restore();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = sea;
      ctx.fillRect(0, hz, w, h - hz);
      ctx.globalAlpha = 1;
      ctx.restore();

      // moon path
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of s.glints) {
        const y = hz + a * (h - hz);
        const l = w * (0.01 + c * 0.03) * (0.5 + a);
        ctx.globalAlpha = (0.55 - a * 0.35) * (0.45 + 0.55 * Math.sin(t * 0.9 + c * 30) ** 2);
        ctx.fillRect(mx + (b - 0.5) * w * (0.05 + a * 0.07) - l / 2, y, l, Math.max(1, h * 0.0028));
      }
      // rings going out on the beat
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hz, w, h - hz);
      ctx.clip();
      for (const [cx, big, off] of [[0.39, 1, 0], [0.7, 1.15, 0.5]]) {
        for (let i = 0; i < 4; i++) {
          const k = ((t * 0.12 + off + i) % 4) / 4;
          ctx.globalAlpha = 0.6 * (1 - k) * Math.min(1, k * 10);
          ctx.strokeStyle = i % 2 ? DUSK.sky : DUSK.sand;
          ctx.lineWidth = Math.max(0.8, h * 0.0035 * (1 - k * 0.5));
          ctx.beginPath();
          ctx.ellipse(X(cx), foot, w * (0.012 + k * 0.26) * big, h * (0.006 + k * 0.1) * big, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      piano(false);

      // the keys leaving: a key is just a bird with its wings shut
      for (const [a, b, c, d] of s.keys) {
        const k = (a + t * 0.028) % 1;
        const open = Math.max(0, Math.min(1, (k - 0.1) / 0.22));
        const m = open * open * (3 - 2 * open);
        const e = Math.pow(k, 0.85);
        const x0 = 0.352 + b * 0.03;
        const x = X(x0 + Math.sin(k * 3.6) * 0.035 - Math.pow(k, 1.7) * (0.42 + c * 0.12) + Math.sin(k * 9 + d * 6) * 0.012 * m);
        const y = Y(0.55 - e * (0.55 + d * 0.12) + Math.sin(k * 7 + c * 6) * 0.018 * m);
        const L = h * 0.047 * (1 - k * 0.42);
        const half = h * 0.0085 * (1 - k * 0.3);
        const flap = Math.sin(t * (4 + c * 1.5) + d * 9) * 0.42;
        ctx.globalAlpha = Math.min(1, k * 25, (1 - k) * 9);
        ctx.fillStyle = c < 0.25 ? DUSK.sand : DUSK.moon;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((1 - m) * Math.sin(k * 30) * 0.12 - m * 0.18);
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.scale(dir, 1);
          ctx.rotate(m * (1.12 + flap));
          ctx.beginPath();
          ctx.moveTo(0, half * m);
          ctx.lineTo(half * (1 + m * 0.5), 0);
          ctx.quadraticCurveTo(half * (1 + m * 0.7), -L * 0.6, half * (1 - m), -L);
          ctx.lineTo(0, -L * (1 - m * 0.05));
          ctx.quadraticCurveTo(-half * m * 0.9, -L * 0.5, 0, half * m);
          ctx.fill();
          ctx.restore();
        }
        if (m > 0) {
          ctx.beginPath(); // body
          ctx.ellipse(0, half * 0.6, half * 0.75 * m, half * 1.9 * m, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  },
];

const BOOK_PIECES: Piece[] = [
  {
    id: 'sea-book',
    label: 'The sea, open at the middle: an enormous open book lies on the dunes at dusk and its two pages are ocean, bright noon water on the left and starlit night water on the right, with a small sun hanging over one page and a crescent moon over the other; a sailboat crosses the fold from day into night and lights its lamp, a reader sits on the edge of the page with a book of their own, and the night sea spills off the far corner onto the sand',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: [r() * 6, r() * 6, r() * 6],
      sail: r() * 6,
      glints: Array.from({ length: 54 }, () => [r(), r(), r()]),
      sparks: Array.from({ length: 26 }, () => [r(), r(), r()]),
      gulls: Array.from({ length: 4 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, t, s) => {
      const hz = h * 0.56;
      const gx = w * 0.5; // the fold
      duskSky(ctx, w, hz);
      stars(ctx, w, hz * 0.45, 90, rng(s.starSeed));
      ridge(ctx, w, h, hz - h * 0.02, h * 0.018, 7 / w, s.ph[0], DUSK.rose);
      ridge(ctx, w, h, hz + h * 0.03, h * 0.014, 9 / w, s.ph[1], DUSK.clay);
      ctx.fillStyle = vgrad(ctx, hz + h * 0.05, h, [[0, DUSK.clay], [0.45, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(0, hz + h * 0.05, w, h);

      // the page surface: u runs -1..1 across the fold, v runs 0..1 toward us
      const lift = (u: number) => h * 0.085 * (1 - Math.exp(-Math.abs(u) * 10)) * (1 - 0.72 * Math.abs(u));
      const S = (u: number, v: number): [number, number] => [gx + u * w * (0.33 + 0.1 * v), h * (0.52 + 0.27 * v) - lift(u) * (0.7 + 0.3 * v)];
      const swell = (u: number, v: number) =>
        (Math.sin(u * 13 + t * 0.9 + v * 17) + 0.5 * Math.sin(u * 27 - t * 1.3 + v * 31)) * h * 0.0065 * (0.35 + v) * Math.min(1, (1 - Math.abs(u)) * 7);
      const N = 72;
      const edge = (v: number, dy: number, wave: boolean, back = false) => {
        for (let i = 0; i <= N; i++) {
          const u = back ? 1 - (2 * i) / N : -1 + (2 * i) / N;
          const [x, y] = S(u, v);
          ctx.lineTo(x, y + dy + (wave ? swell(u, v) : 0));
        }
      };

      // shadow on the sand, cover, then the block of pages
      ctx.fillStyle = 'rgba(18,11,25,0.5)';
      ctx.beginPath();
      ctx.ellipse(gx, h * 0.885, w * 0.485, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = vgrad(ctx, h * 0.5, h * 0.9, [[0, DUSK.rose], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(gx - w * 0.342, h * 0.5);
      ctx.lineTo(gx + w * 0.342, h * 0.5);
      ctx.lineTo(gx + w * 0.45, h * 0.868);
      ctx.lineTo(gx + w * 0.02, h * 0.882);
      ctx.lineTo(gx - w * 0.02, h * 0.882);
      ctx.lineTo(gx - w * 0.45, h * 0.868);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(gx - w * 0.45, h * 0.868);
      ctx.lineTo(gx - w * 0.02, h * 0.882);
      ctx.lineTo(gx + w * 0.02, h * 0.882);
      ctx.lineTo(gx + w * 0.45, h * 0.868);
      ctx.lineTo(gx + w * 0.45, h * 0.88);
      ctx.lineTo(gx + w * 0.02, h * 0.896);
      ctx.lineTo(gx - w * 0.02, h * 0.896);
      ctx.lineTo(gx - w * 0.45, h * 0.88);
      ctx.fill();
      const block = ctx.createLinearGradient(gx - w * 0.43, 0, gx + w * 0.43, 0);
      block.addColorStop(0, DUSK.moon);
      block.addColorStop(0.4, DUSK.sand);
      block.addColorStop(0.5, DUSK.clay);
      block.addColorStop(0.62, DUSK.sand);
      block.addColorStop(1, DUSK.clay);
      const blockY = (u: number, k: number) => {
        const [x, y] = S(u, 1);
        return [x, y + (h * (0.79 + 0.078 + 0.01 * (1 - Math.abs(u))) - y) * k];
      };
      ctx.fillStyle = block;
      ctx.beginPath();
      edge(1, 0, true);
      for (let i = 0; i <= N; i++) {
        const [x, y] = blockY(1 - (2 * i) / N, 1);
        ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(61,42,92,0.38)';
      ctx.lineWidth = Math.max(0.6, h * 0.0016);
      for (let j = 1; j < 9; j++) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const [x, y] = blockY(-1 + (2 * i) / N, j / 9);
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }

      // the sea, printed across both pages: noon turns to night at the fold
      const across = (stops: [number, string][]) => {
        const g = ctx.createLinearGradient(gx - w * 0.43, 0, gx + w * 0.43, 0);
        stops.forEach(([o, c]) => g.addColorStop(o, c));
        return g;
      };
      const base = across([[0, DUSK.sky], [0.4, DUSK.sky], [0.5, DUSK.violet], [0.6, DUSK.night], [1, DUSK.night]]);
      const light = across([[0, 'rgba(255,244,220,0.34)'], [0.42, 'rgba(255,244,220,0.2)'], [0.5, 'rgba(18,11,25,0.2)'], [0.58, 'rgba(61,42,92,0.55)'], [1, 'rgba(61,42,92,0.75)']]);
      const deep = across([[0, 'rgba(61,42,92,0.16)'], [0.42, 'rgba(61,42,92,0.2)'], [0.5, 'rgba(18,11,25,0.35)'], [0.6, 'rgba(18,11,25,0.4)'], [1, 'rgba(18,11,25,0.3)']]);
      const foam = across([[0, DUSK.moon], [0.42, DUSK.moon], [0.52, DUSK.rose], [0.62, DUSK.sky], [1, DUSK.sky]]);
      ctx.save();
      ctx.beginPath();
      edge(0, 0, true);
      edge(1, 0, true, true);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = base;
      ctx.fillRect(0, h * 0.3, w, h * 0.6);
      const rows = 11;
      for (let i = 1; i < rows; i++) {
        const v = Math.pow(i / rows, 1.25);
        ctx.fillStyle = i % 2 ? light : deep;
        ctx.beginPath();
        edge(v, 0, true);
        edge(Math.pow((i + 1) / rows, 1.25), 0, true, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = foam;
        ctx.globalAlpha = 0.16 + v * 0.34;
        ctx.lineWidth = h * (0.0016 + v * 0.0022);
        ctx.setLineDash([w * (0.02 + v * 0.05), w * (0.03 + ((i * 7) % 5) * 0.012)]);
        ctx.lineDashOffset = -t * (3 + v * 5) - i * 37;
        ctx.beginPath();
        edge(v, 0, true);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.setLineDash([]);
      // sun path and moon path
      for (const [a, b, c] of s.glints) {
        const night = c > 0.5;
        const v = b * 0.95;
        const u = (night ? 0.56 : -0.56) + (a - 0.5) * (0.1 + v * 0.16);
        const [x, y] = S(u, v);
        const l = w * (0.008 + a * 0.016) * (0.5 + v);
        ctx.globalAlpha = 0.8 * (0.3 + 0.7 * Math.sin(t * 1.1 + c * 40) ** 2);
        ctx.fillStyle = night ? DUSK.moon : DUSK.apricot;
        ctx.fillRect(x - l / 2, y + swell(u, v), l, Math.max(1.2, h * 0.0042));
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      ctx.strokeStyle = foam;
      ctx.lineWidth = h * 0.006;
      ctx.beginPath();
      edge(1, 0, true);
      ctx.stroke();

      // a small sun over noon, a crescent over night
      const bob = Math.sin(t * 0.5) * h * 0.006;
      const sx = gx - w * 0.19;
      const sy = h * 0.2 + bob;
      const mx = gx + w * 0.19;
      const my = h * 0.2 - bob;
      for (const [x, y, c] of [[sx, sy, '242,166,90'], [mx, my, '255,244,220']] as [number, number, string][]) {
        const g = ctx.createRadialGradient(x, y, h * 0.04, x, y, h * 0.22);
        g.addColorStop(0, `rgba(${c},0.42)`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - h * 0.23, y - h * 0.23, h * 0.46, h * 0.46);
      }
      ctx.fillStyle = vgrad(ctx, sy - h * 0.06, sy + h * 0.06, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(sx, sy, h * 0.058, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, h * 0.058, mx + h * 0.028, my - h * 0.014, h * 0.05);
      cloud(ctx, sx - w * 0.075 + Math.sin(t * 0.12) * w * 0.012, sy + h * 0.055, h * 0.03, DUSK.moon, 0.95);
      cloud(ctx, sx + w * 0.07 - Math.sin(t * 0.1) * w * 0.01, sy + h * 0.1, h * 0.022, DUSK.moon, 0.85);
      // gulls rise off one page, stars off the other
      ctx.strokeStyle = DUSK.moon;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = h * 0.005;
      for (const [a, b, c] of s.gulls) {
        const x = gx - w * (0.08 + a * 0.26) + Math.sin(t * 0.22 + c * 6) * w * 0.02;
        const y = h * (0.33 + b * 0.09) + Math.cos(t * 0.3 + a * 6) * h * 0.01;
        const f = h * 0.014;
        const k = f * (0.5 + 0.35 * Math.sin(t * 4 + c * 9));
        ctx.beginPath();
        ctx.moveTo(x - f * 1.3, y - k);
        ctx.quadraticCurveTo(x - f * 0.5, y - k * 1.1, x, y);
        ctx.quadraticCurveTo(x + f * 0.5, y - k * 1.1, x + f * 1.3, y - k);
        ctx.stroke();
      }
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of s.sparks) {
        const k = (b + t * 0.022) % 1;
        const [x, y] = S(0.12 + a * 0.8, 0.1);
        ctx.globalAlpha = Math.min(1, k * 8) * (1 - k);
        twinkle(ctx, x + Math.sin(k * 7 + c * 6) * w * 0.008, y - k * h * 0.34, h * (0.006 + c * 0.009));
      }
      ctx.globalAlpha = 1;

      // the sailboat, going from one page to the other and back
      const bu = 0.74 * Math.sin(t * 0.07 + s.sail);
      const heading = Math.tanh(Math.cos(t * 0.07 + s.sail) * 9);
      const [bx, by0] = S(bu, 0.4);
      const by = by0 + swell(bu, 0.4);
      const dark = Math.max(0, Math.min(1, (bu + 0.06) / 0.2));
      const b = h * 0.064;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(t * 1.1) * 0.04 + 0.28 * Math.tanh((S(bu + 0.03, 0.4)[1] - S(bu - 0.03, 0.4)[1]) / (w * 0.022)));
      if (dark > 0) {
        const g = ctx.createRadialGradient(0, -b, 0, 0, -b, b * 3.4);
        g.addColorStop(0, `rgba(242,166,90,${0.55 * dark})`);
        g.addColorStop(1, 'rgba(242,166,90,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-b * 3.5, -b * 4.5, b * 7, b * 7);
      }
      ctx.scale(heading, 1);
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(-b * 0.04, -b * 2.35, b * 0.09, b * 2.2);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.moveTo(-b * 0.12, -b * 2.2);
      ctx.quadraticCurveTo(-b * 0.55, -b * 1.1, -b * 0.95, -b * 0.42);
      ctx.lineTo(-b * 0.12, -b * 0.36);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(b * 0.12, -b * 2.05);
      ctx.quadraticCurveTo(b * 0.75, -b * 1.2, b * 0.95, -b * 0.42);
      ctx.lineTo(b * 0.12, -b * 0.36);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(-b * 1.05, -b * 0.28);
      ctx.lineTo(b * 1.2, -b * 0.28);
      ctx.quadraticCurveTo(b * 0.85, b * 0.16, b * 0.5, b * 0.16);
      ctx.lineTo(-b * 0.7, b * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = dark;
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.arc(-b * 0.85, -b * 0.42, b * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();

      // night water running off the corner of the page
      const fa = S(0.8, 1);
      const fb = S(0.965, 1);
      const floor = h * 0.93;
      const pool = ctx.createLinearGradient(0, floor - h * 0.03, 0, floor + h * 0.035);
      pool.addColorStop(0, DUSK.violet);
      pool.addColorStop(1, DUSK.ink);
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse((fa[0] + fb[0]) / 2 - w * 0.012, floor, w * 0.115, h * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = h * 0.003;
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.25 + i / 3) % 1;
        ctx.globalAlpha = 0.7 * (1 - k);
        ctx.beginPath();
        ctx.ellipse((fa[0] + fb[0]) / 2, floor, w * (0.04 + k * 0.06), h * (0.01 + k * 0.02), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = vgrad(ctx, fa[1], floor, [[0, DUSK.night], [0.6, DUSK.violet], [1, DUSK.sky]]);
      ctx.beginPath();
      ctx.moveTo(fa[0], fa[1] - h * 0.002);
      ctx.lineTo(fb[0], fb[1] - h * 0.002);
      ctx.quadraticCurveTo(fb[0] + w * 0.006, fb[1] + h * 0.03, fb[0] + w * 0.004, floor);
      ctx.quadraticCurveTo((fa[0] + fb[0]) / 2, floor + h * 0.014, fa[0] + w * 0.004, floor);
      ctx.quadraticCurveTo(fa[0] + w * 0.006, fa[1] + h * 0.03, fa[0], fa[1]);
      ctx.fill();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = h * 0.003;
      for (let i = 0; i < 7; i++) {
        const x = fa[0] + (fb[0] - fa[0]) * ((i + 0.6) / 7) + w * 0.003;
        ctx.globalAlpha = 0.3 + (i % 3) * 0.2;
        ctx.setLineDash([h * (0.02 + (i % 3) * 0.014), h * 0.035]);
        ctx.lineDashOffset = -t * h * 0.11 - i * 19;
        ctx.beginPath();
        ctx.moveTo(x, fa[1] + h * 0.008);
        ctx.lineTo(x, floor);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // the ribbon that keeps the place
      const [rx, ry] = S(0, 1);
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      const rs = Math.sin(t * 0.8) * w * 0.003;
      ctx.moveTo(rx - w * 0.008, ry);
      ctx.lineTo(rx + w * 0.008, ry);
      ctx.bezierCurveTo(rx + w * 0.01, h * 0.86, rx + w * 0.026 + rs, h * 0.89, rx + w * 0.022 + rs, h * 0.955);
      ctx.lineTo(rx + w * 0.013 + rs, h * 0.935);
      ctx.lineTo(rx + w * 0.004 + rs, h * 0.955);
      ctx.bezierCurveTo(rx + w * 0.01 + rs, h * 0.89, rx - w * 0.006, h * 0.86, rx - w * 0.008, ry);
      ctx.fill();

      // the reader on the edge of the page
      const [px, py] = S(-0.7, 1);
      const q = h * 0.034;
      const kick = Math.sin(t * 1.2) * q * 0.22;
      ctx.strokeStyle = DUSK.ink;
      ctx.fillStyle = DUSK.ink;
      const limb = (pts: number[][], lw: number) => {
        ctx.lineWidth = q * lw;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(px + x * q, py + y * q) : ctx.moveTo(px + x * q, py + y * q)));
        ctx.stroke();
      };
      limb([[0, -0.25], [1.25, -0.2], [1.35 - kick / q, 1.35], [1.75 - kick / q, 1.42]], 0.5);
      limb([[0, -0.25], [1.45, -0.15], [1.6 + kick / q, 1.45], [2 + kick / q, 1.5]], 0.5);
      ctx.beginPath(); // coat
      ctx.moveTo(px + q * 0.35, py - q * 2.35);
      ctx.bezierCurveTo(px - q * 0.55, py - q * 2.3, px - q * 0.75, py - q * 0.9, px - q * 0.65, py + q * 0.05);
      ctx.lineTo(px + q * 0.65, py + q * 0.05);
      ctx.bezierCurveTo(px + q * 0.6, py - q * 0.9, px + q * 0.75, py - q * 1.8, px + q * 0.35, py - q * 2.35);
      ctx.fill();
      limb([[0.3, -1.95], [0.75, -1.15], [1.45, -1.3]], 0.36);
      ctx.beginPath();
      ctx.arc(px + q * 0.42, py - q * 2.95, q * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath(); // a bun
      ctx.arc(px - q * 0.12, py - q * 3.42, q * 0.32, 0, Math.PI * 2);
      ctx.fill();
      limb([[0.32, -2.5], [0.36, -2.2]], 0.36);
      ctx.strokeStyle = DUSK.rose; // scarf
      limb([[0.02, -2.3], [0.62, -2.24]], 0.3);
      ctx.fillStyle = DUSK.moon; // their own small book
      ctx.beginPath();
      ctx.moveTo(px + q * 1.5, py - q * 1.15);
      ctx.lineTo(px + q * 1.2, py - q * 1.95);
      ctx.lineTo(px + q * 1.42, py - q * 1.95);
      ctx.lineTo(px + q * 1.62, py - q * 1.25);
      ctx.lineTo(px + q * 2.25, py - q * 1.75);
      ctx.lineTo(px + q * 2.38, py - q * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  },
  {
    id: 'peeled-sun',
    label: 'The peeled sun: the setting sun hangs over the night dunes like an orange, half peeled, and underneath its skin it is the moon; the peel unwinds in one long spiral down to the sand, a small figure with a lantern climbs it like a ramp, and stars spray from the cut instead of juice',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: [r() * 6, r() * 6, r() * 6],
      craters: Array.from({ length: 9 }, () => [r(), r(), r()]),
      pores: Array.from({ length: 120 }, () => [r(), r(), r()]),
      spray: Array.from({ length: 22 }, () => [r(), r(), r()]),
      climb: 0.4 + r() * 0.2,
    }),
    draw: (ctx, w, h, _t, s) => {
      ctx.fillStyle = vgrad(ctx, 0, h * 0.86, [[0, DUSK.ink], [0.35, DUSK.night], [0.72, DUSK.violet], [1, DUSK.rose]]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.6, 170, rng(s.starSeed));
      const cx = w * 0.5;
      const cy = h * 0.255;
      const R = w * 0.255;
      const halo = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 2.5);
      halo.addColorStop(0, 'rgba(242,166,90,0.42)');
      halo.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      ridge(ctx, w, h, h * 0.8, h * 0.014, 7 / w, s.ph[0], DUSK.violet);
      ctx.fillStyle = 'rgba(217,108,117,0.25)';
      ctx.fillRect(0, h * 0.8, w, h * 0.02);
      ridge(ctx, w, h, h * 0.845, h * 0.016, 5 / w, s.ph[1], DUSK.night);

      // the peel: a band winding down from the cut, away behind and round again
      const turns = 3;
      const y0 = cy + R * 0.1;
      const y1 = h * 0.9;
      const at = (k: number) => {
        const a = k * turns * Math.PI * 2;
        const rad = R * (0.94 + 0.07 * Math.min(1, k * 8) + 0.1 * Math.sin(k * Math.PI) + 0.32 * k * k);
        const depth = -Math.sin(a);
        const x = cx + Math.cos(a) * rad;
        const y = y0 + (y1 - y0) * k + depth * h * (0.022 + 0.022 * k);
        const band = h * 0.062 * Math.min(1, (1 - k) * 5.5) * Math.min(1, 0.6 + k * 8);
        return { x, y, band, rad };
      };
      const half = (i: number) => {
        const front = i % 2 === 1;
        const a = i / (turns * 2);
        const b = (i + 1) / (turns * 2);
        const M = 40;
        const pts = Array.from({ length: M + 1 }, (_, j) => at(a + ((b - a) * j) / M));
        const rad = pts[M >> 1].rad * 1.03;
        const g = ctx.createLinearGradient(cx - rad, 0, cx + rad, 0);
        (front
          ? [[0, DUSK.clay], [0.16, DUSK.rose], [0.42, DUSK.apricot], [0.62, DUSK.apricot], [0.88, DUSK.rose], [1, DUSK.clay]]
          : [[0, DUSK.moon], [0.18, DUSK.sand], [0.6, DUSK.clay], [1, DUSK.clay]]
        ).forEach(([o, c]) => g.addColorStop(o as number, c as string));
        ctx.fillStyle = g;
        ctx.beginPath();
        pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        for (let j = M; j >= 0; j--) ctx.lineTo(pts[j].x, pts[j].y + pts[j].band);
        ctx.closePath();
        ctx.fill();
        if (!front) return;
        // the thickness of the pith along the top edge
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        for (let j = M; j >= 0; j--) ctx.lineTo(pts[j].x, pts[j].y - Math.sin((j / M) * Math.PI) * h * 0.009 * Math.min(1, pts[j].band / (h * 0.03)));
        ctx.fill();
        const pr = rng(s.starSeed + i);
        ctx.fillStyle = 'rgba(181,101,79,0.55)';
        for (let n = 0; n < 46; n++) {
          const p = pts[2 + Math.floor(pr() * (M - 3))];
          ctx.fillRect(p.x + pr() * 3, p.y + p.band * (0.15 + pr() * 0.7), 1.3, 1.3);
        }
      };
      // where the peel comes to rest
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.925, w * 0.38, h * 0.026, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = turns * 2 - 2; i >= 0; i -= 2) half(i);

      // the moon inside
      const mg = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R);
      mg.addColorStop(0, DUSK.moon);
      mg.addColorStop(0.7, DUSK.moon);
      mg.addColorStop(1, DUSK.sand);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();
      s.craters.forEach(([a, b, c]: number[], i: number) => {
        // one per cell of a loose grid, so they never pile up
        const x = cx + ((i % 5) - 2 + (i > 4 ? 0.5 : 0) + (a - 0.5) * 0.4) * R * 0.34;
        const y = cy - R * ((i > 4 ? 0.62 : 0.22) + (b - 0.5) * 0.2);
        const q = R * (0.045 + c * 0.085);
        ctx.fillStyle = 'rgba(181,101,79,0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y, q, q * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(233,216,180,0.9)';
        ctx.beginPath();
        ctx.ellipse(x + q * 0.12, y + q * 0.14, q * 0.82, q * 0.64, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // the skin that is still on
      const cut = (dy: number) => {
        ctx.beginPath();
        ctx.moveTo(cx - R * 1.05, cy - R * 0.3 + dy);
        ctx.bezierCurveTo(cx - R * 0.6, cy + R * 0.2 + dy, cx + R * 0.4, cy + R * 0.42 + dy, cx + R * 1.05, cy + R * 0.1 + dy);
        ctx.lineTo(cx + R * 1.1, cy + R * 1.1);
        ctx.lineTo(cx - R * 1.1, cy + R * 1.1);
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(181,101,79,0.35)';
      cut(-R * 0.075);
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      cut(-R * 0.04);
      ctx.fill();
      const skin = ctx.createRadialGradient(cx - R * 0.3, cy + R * 0.2, R * 0.1, cx - R * 0.1, cy, R * 1.12);
      skin.addColorStop(0, DUSK.apricot);
      skin.addColorStop(0.5, DUSK.apricot);
      skin.addColorStop(0.85, DUSK.rose);
      skin.addColorStop(1, DUSK.clay);
      ctx.fillStyle = skin;
      cut(R * 0.02);
      ctx.fill();
      ctx.save();
      cut(R * 0.06);
      ctx.clip();
      ctx.fillStyle = 'rgba(181,101,79,0.5)';
      for (const [a, b, c] of s.pores) {
        const an = a * Math.PI * 2;
        const q = Math.sqrt(b) * R * 0.96;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(an) * q, cy + Math.sin(an) * q, 0.7 + c * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      for (let i = 1; i < turns * 2; i += 2) half(i);

      // stars instead of juice
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of s.spray) {
        const an = -0.75 + a * 1.0;
        const q = R * (1.12 + b * 0.75);
        ctx.globalAlpha = 1 - b * 0.55;
        twinkle(ctx, cx + Math.cos(an) * q, cy + Math.sin(an) * q, w * (0.006 + c * 0.013));
      }
      ctx.globalAlpha = 1;

      // the climber, on the middle turn
      const f = at((3 + s.climb) / (turns * 2));
      const q = h * 0.0135;
      const fx = f.x;
      const fy = f.y - h * 0.007;
      const lx = fx - q * 2.3;
      const ly = fy - q * 2.6;
      const lamp = ctx.createRadialGradient(lx, ly, 0, lx, ly, q * 5);
      lamp.addColorStop(0, 'rgba(255,244,220,0.75)');
      lamp.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(lx - q * 5, ly - q * 5, q * 10, q * 10);
      ctx.strokeStyle = DUSK.ink;
      ctx.fillStyle = DUSK.ink;
      ctx.lineCap = 'round';
      const limb = (pts: number[][], lw: number) => {
        ctx.lineWidth = q * lw;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(fx + x * q, fy + y * q) : ctx.moveTo(fx + x * q, fy + y * q)));
        ctx.stroke();
      };
      limb([[0, -2], [-0.75, -0.1]], 0.6);
      limb([[0, -2], [0.8, 0]], 0.6);
      limb([[0, -3.6], [-1.2, -3.1], [-2.2, -3.4]], 0.45);
      ctx.beginPath();
      ctx.moveTo(fx - q * 0.35, fy - q * 4.3);
      ctx.lineTo(fx + q * 0.45, fy - q * 4.3);
      ctx.lineTo(fx + q * 1.15, fy - q * 1.4);
      ctx.lineTo(fx - q * 0.85, fy - q * 1.4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx - q * 0.05, fy - q * 5.1, q * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.fillRect(lx - q * 0.4, ly - q * 0.5, q * 0.8, q * 1.1);
      ctx.lineCap = 'butt';
      ridge(ctx, w, h, h * 0.955, h * 0.01, 9 / w, s.ph[2], DUSK.ink);
    },
  },
];

// One lit moon, centred on 0,0. k is how full it is (0 new .. 1 full), lit from the left.
function phaseMoon(ctx: CanvasRenderingContext2D, r: number, k: number) {
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI / 2, -Math.PI / 2);
  ctx.ellipse(0, 0, Math.abs(2 * k - 1) * r, r, 0, -Math.PI / 2, Math.PI / 2, k < 0.5);
  ctx.closePath();
  ctx.fill();
}

const CAROUSEL_PIECES: Piece[] = [
  {
    id: 'moon-carousel',
    label: 'Carousel of moons: on a still sea at night a lit carousel turns, and instead of horses it carries the sun and every phase of the moon up and down on golden poles, a child riding the crescent and a cat asleep on the full moon; its canopy is striped with the colours of a whole day, the stars above are drawn into circles around its tip, and someone in a rowboat waits for a turn',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      turn: 0.9 + r() * 0.7, // opens with the child near the front
      ph: [r() * 6, r() * 6],
      trails: Array.from({ length: 210 }, () => [r(), r(), r()]),
      glints: Array.from({ length: 60 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, t, s) => {
      const TAU = Math.PI * 2;
      const hz = h * 0.66;
      const cx = w * 0.55;
      const apex = h * 0.1;
      const eave = h * 0.3; // centre of the canopy's rim
      const deck = h * 0.775; // centre of the platform
      const water = h * 0.845;
      const U = Math.min(w * 0.6, h); // the carousel keeps its proportions
      const RX = U * 0.45;
      const spin = s.turn + t * 0.22;
      const hours = [DUSK.night, DUSK.violet, DUSK.rose, DUSK.apricot, DUSK.moon, DUSK.sky, DUSK.moon, DUSK.apricot, DUSK.rose, DUSK.violet];

      // sky, with every star dragged into an arc around the carousel's tip
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.ink], [0.45, DUSK.night], [0.78, DUSK.violet], [0.95, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(0, 0, w, hz + 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz);
      ctx.clip();
      ctx.lineCap = 'round';
      for (const [a, b, c] of s.trails) {
        const rad = U * 0.14 + a * w * 0.6;
        const from = b * TAU - t * 0.03;
        const y = apex + Math.sin(from) * rad;
        ctx.globalAlpha = (0.2 + c * 0.55) * Math.max(0, 1 - Math.max(0, y) / (hz * 0.92));
        ctx.strokeStyle = c > 0.82 ? DUSK.apricot : c > 0.66 ? DUSK.sky : DUSK.moon;
        ctx.lineWidth = 0.7 + c * 0.9;
        ctx.beginPath();
        ctx.arc(cx, apex, rad, from, from + 0.16 + c * 0.42);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      ridge(ctx, w, hz, hz - h * 0.018, h * 0.012, 8 / w, s.ph[0], DUSK.violet);
      ctx.fillStyle = vgrad(ctx, hz, h, [[0, DUSK.rose], [0.12, DUSK.violet], [0.6, DUSK.night], [1, DUSK.ink]]);
      ctx.fillRect(0, hz, w, h - hz);

      const glow = (x: number, y: number, r0: number, r1: number, rgb: string, a: number) => {
        const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
      };
      const bulb = (x: number, y: number, on: boolean, r: number) => {
        ctx.fillStyle = on ? DUSK.moon : DUSK.apricot;
        ctx.beginPath();
        ctx.arc(x, y, on ? r * 1.2 : r, 0, TAU);
        ctx.fill();
      };
      // the rim is above eye level, so its near edge is the upper arc
      const rimY = U * 0.05;
      const deckY = U * 0.058;
      const phases = [2, 0.24, 0.5, 0.76, 1, 0.62, 0.36]; // 2 stands for the sun

      const rider = (i: number) => {
        const th = spin + (i / phases.length) * TAU;
        const d = Math.sin(th); // 1 near, -1 far
        const k = 0.86 + 0.14 * d;
        const x = cx + Math.cos(th) * RX * 0.76;
        const yb = deck + d * deckY * 0.74;
        const yt = eave - d * rimY * 0.74;
        const y = h * 0.565 + d * h * 0.018 + Math.sin(t * 0.9 + i * 1.8) * h * 0.04;
        const R = U * 0.078 * k;
        const face = d / Math.sqrt(d * d + 0.05); // cut-out moons turn with the ride
        const p = phases[i];
        ctx.strokeStyle = DUSK.apricot;
        ctx.lineWidth = U * 0.009 * k;
        ctx.beginPath();
        ctx.moveTo(x, yt);
        ctx.lineTo(x, yb);
        ctx.stroke();
        glow(x, y, R * 0.6, R * 2.1, p === 2 ? '242,166,90' : '255,244,220', 0.3);
        ctx.save();
        ctx.translate(x, y);
        if (p === 2) {
          ctx.fillStyle = DUSK.apricot;
          for (let j = 0; j < 12; j++) {
            ctx.save();
            ctx.rotate((j / 12) * TAU + t * 0.15);
            ctx.beginPath();
            ctx.moveTo(R * 1.02, -R * 0.15);
            ctx.lineTo(R * (j % 2 ? 1.28 : 1.45), 0);
            ctx.lineTo(R * 1.02, R * 0.15);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.moon], [0.5, DUSK.apricot], [1, DUSK.rose]]);
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.95, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.moon], [0.45, DUSK.moon], [1, DUSK.sand]]);
          if (p < 1) ctx.scale(face, 1);
          if (i === 1) {
            ctx.rotate(-0.62);
            ctx.scale(1.25, 1.25);
          }
          phaseMoon(ctx, R, p);
          // moons on the far side sink into the dusk, so near ones stay readable
          ctx.fillStyle = `rgba(61,42,92,${(0.3 - 0.3 * Math.min(1, Math.max(-1, d * 2.5))).toFixed(3)})`;
          ctx.fill();
          if (p >= 0.5) {
            ctx.fillStyle = 'rgba(181,101,79,0.22)';
            for (const [a, b, c] of [[-0.45, -0.3, 0.17], [-0.62, 0.2, 0.1], [-0.2, 0.42, 0.14]]) {
              ctx.beginPath();
              ctx.ellipse(a * R, b * R, c * R, c * R * 0.85, 0, 0, TAU);
              ctx.fill();
            }
          }
        }
        ctx.restore();
        if (i === 1) {
          // the child sits in the crook of the crescent, holding the pole
          ctx.save();
          ctx.translate(x, y + U * 0.024 * k);
          ctx.scale(face * k, k);
          const q = U * 0.01;
          ctx.fillStyle = DUSK.rose;
          ctx.beginPath(); // scarf, streaming behind
          const f = Math.sin(t * 3) * q * 0.7;
          ctx.moveTo(q * 1.6, -q * 5.4);
          ctx.quadraticCurveTo(q * 5, -q * 7 + f, q * 8.6, -q * 5.6 - f);
          ctx.lineTo(q * 8.2, -q * 4 - f);
          ctx.quadraticCurveTo(q * 5, -q * 5 + f, q * 1.6, -q * 3.9);
          ctx.fill();
          ctx.strokeStyle = DUSK.ink;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.fillStyle = DUSK.ink;
          ctx.lineWidth = q * 1.7;
          ctx.beginPath(); // legs, then the arm to the pole
          ctx.moveTo(q * 2, q * 2);
          ctx.lineTo(-q * 1.8, q * 2.2);
          ctx.lineTo(-q * 2.6, q * 5.6);
          ctx.lineTo(-q * 3.6, q * 5.7);
          ctx.stroke();
          ctx.lineWidth = q * 1.2;
          ctx.beginPath();
          ctx.moveTo(q * 1.2, -q * 3.2);
          ctx.lineTo(0, -q * 4.6);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(q * 0.4, -q * 4.4);
          ctx.lineTo(q * 2.6, -q * 4.4);
          ctx.lineTo(q * 3.4, q * 2.8);
          ctx.lineTo(-q * 0.2, q * 2.8);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(q * 1.3, -q * 7, q * 2, 0, TAU);
          ctx.arc(q * 3.1, -q * 8.4, q * 1.05, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        if (p === 1) {
          // a cat asleep on top of the full moon
          ctx.save();
          ctx.translate(x, y - R);
          ctx.scale(face * k, k);
          const q = U * 0.01;
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.ellipse(q * 0.8, -q * 0.7, q * 3.7, q * 2.1, 0.06, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-q * 2.9, -q * 0.7, q * 1.6, 0, TAU);
          ctx.moveTo(-q * 4.3, -q * 1.2);
          ctx.lineTo(-q * 4, -q * 3.3);
          ctx.lineTo(-q * 2.9, -q * 2.1);
          ctx.lineTo(-q * 1.9, -q * 3.2);
          ctx.lineTo(-q * 1.5, -q * 1);
          ctx.fill();
          ctx.strokeStyle = DUSK.ink;
          ctx.lineCap = 'round';
          ctx.lineWidth = q * 1.1;
          ctx.beginPath();
          ctx.moveTo(q * 4, -q * 0.2);
          ctx.quadraticCurveTo(q * 7, q * 1.4, q * 6.2 + Math.sin(t * 1.2) * q * 0.7, q * 4.4);
          ctx.stroke();
          ctx.restore();
        }
      };

      const order = phases.map((_, i) => i).sort((a, b) => Math.sin(spin + (a / phases.length) * TAU) - Math.sin(spin + (b / phases.length) * TAU));

      const carousel = (mirrored: boolean) => {
        // underside of the canopy, lit from within
        const ug = ctx.createRadialGradient(cx, eave, RX * 0.1, cx, eave, RX);
        ug.addColorStop(0, DUSK.apricot);
        ug.addColorStop(0.55, DUSK.clay);
        ug.addColorStop(1, DUSK.violet);
        ctx.fillStyle = ug;
        ctx.beginPath();
        ctx.ellipse(cx, eave, RX, rimY, 0, 0, TAU);
        ctx.fill();
        // platform
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.ellipse(cx, deck, RX, deckY, 0, Math.PI, 0);
        ctx.lineTo(cx + RX, deck + h * 0.034);
        ctx.ellipse(cx, deck + h * 0.034, RX, deckY, 0, 0, Math.PI);
        ctx.fill();
        const side = ctx.createLinearGradient(cx - RX, 0, cx + RX, 0);
        side.addColorStop(0, DUSK.violet);
        side.addColorStop(0.5, DUSK.rose);
        side.addColorStop(1, DUSK.violet);
        ctx.fillStyle = side;
        ctx.beginPath();
        ctx.ellipse(cx, deck, RX, deckY, 0, Math.PI, 0, true);
        ctx.lineTo(cx + RX, deck + h * 0.026);
        ctx.ellipse(cx, deck + h * 0.026, RX, deckY, 0, 0, Math.PI);
        ctx.fill();
        const dg = ctx.createRadialGradient(cx, deck, RX * 0.1, cx, deck, RX);
        dg.addColorStop(0, DUSK.apricot);
        dg.addColorStop(0.5, DUSK.clay);
        dg.addColorStop(1, DUSK.violet);
        // from the water you never see the top of the deck
        ctx.fillStyle = mirrored ? DUSK.night : dg;
        ctx.beginPath();
        ctx.ellipse(cx, deck, RX, deckY, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = DUSK.apricot;
        ctx.lineWidth = U * 0.005;
        if (!mirrored) ctx.stroke();
        glow(cx, h * 0.54, U * 0.05, U * 0.42, '242,166,90', 0.3);

        order.filter((i) => Math.sin(spin + (i / phases.length) * TAU) < 0).forEach(rider);
        // the drum in the middle, panelled with little dusks
        const dr = RX * 0.2;
        ctx.fillStyle = DUSK.night;
        ctx.beginPath();
        ctx.ellipse(cx, eave + h * 0.01, dr, rimY * 0.24, 0, Math.PI, 0);
        ctx.ellipse(cx, deck, dr, deckY * 0.24, 0, 0, Math.PI);
        ctx.fill();
        for (let i = 0; i < 10; i++) {
          const a0 = spin + (i / 10) * TAU;
          const a1 = a0 + TAU / 10;
          const m = Math.sin((a0 + a1) / 2);
          if (m <= 0.12) continue;
          const xa = cx + Math.cos(a1 - 0.07) * dr;
          const xb = cx + Math.cos(a0 + 0.07) * dr;
          const yt = eave + h * 0.045;
          const yb = deck - h * 0.03;
          ctx.fillStyle = vgrad(ctx, yt, yb, [[0, DUSK.violet], [0.5, DUSK.rose], [0.72, DUSK.apricot], [0.73, DUSK.violet], [1, DUSK.night]]);
          const ww = xb - xa;
          ctx.beginPath();
          ctx.moveTo(xa, yb);
          ctx.lineTo(xa, yt + h * 0.03);
          ctx.ellipse(xa + ww / 2, yt + h * 0.03, Math.abs(ww / 2), h * 0.03, 0, Math.PI, 0);
          ctx.lineTo(xb, yb);
          ctx.closePath();
          ctx.fill();
        }
        order.filter((i) => Math.sin(spin + (i / phases.length) * TAU) >= 0).forEach(rider);

        // canopy: a cone of stripes, each one an hour of the day
        const M = 20;
        const sag = (x: number, y: number): [number, number] => [cx + (x - cx) * 0.42, apex + (y - apex) * 0.62];
        for (let i = 0; i < M; i++) {
          const a0 = spin + (i / M) * TAU;
          const lo = ((a0 % TAU) + TAU) % TAU;
          for (const o of [lo, lo - TAU]) {
            const b0 = Math.max(0, o);
            const b1 = Math.min(Math.PI, o + TAU / M + 0.004);
            if (b1 <= b0) continue;
            const xa = cx + Math.cos(b0) * RX;
            const ya = eave - Math.sin(b0) * rimY;
            const xb = cx + Math.cos(b1) * RX;
            const yb = eave - Math.sin(b1) * rimY;
            ctx.fillStyle = hours[i % hours.length];
            ctx.beginPath();
            ctx.moveTo(cx, apex);
            ctx.quadraticCurveTo(...sag(xa, ya), xa, ya);
            ctx.lineTo(xb, yb);
            ctx.quadraticCurveTo(...sag(xb, yb), cx, apex);
            ctx.fill();
            // its scallop on the valance
            const vd = h * 0.03;
            ctx.beginPath();
            ctx.moveTo(xa, ya - 0.5);
            ctx.lineTo(xa, ya + vd * 0.5);
            ctx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 + vd * 1.7, xb, yb + vd * 0.5);
            ctx.lineTo(xb, yb - 0.5);
            ctx.fill();
          }
        }
        // roundness, then a string of bulbs along the rim
        const sh = ctx.createLinearGradient(cx - RX, 0, cx + RX, 0);
        sh.addColorStop(0, 'rgba(18,11,25,0.62)');
        sh.addColorStop(0.36, 'rgba(18,11,25,0.04)');
        sh.addColorStop(0.55, 'rgba(18,11,25,0)');
        sh.addColorStop(1, 'rgba(18,11,25,0.68)');
        ctx.fillStyle = sh;
        ctx.beginPath();
        ctx.moveTo(cx, apex);
        ctx.quadraticCurveTo(...sag(cx - RX, eave), cx - RX, eave);
        ctx.lineTo(cx - RX, eave + h * 0.02);
        ctx.ellipse(cx, eave + h * 0.032, RX, rimY, 0, Math.PI, 0);
        ctx.lineTo(cx + RX, eave);
        ctx.quadraticCurveTo(...sag(cx + RX, eave), cx, apex);
        ctx.fill();
        for (let i = 0; i < 40; i++) {
          const a = (((spin + (i / 40) * TAU) % TAU) + TAU) % TAU;
          const on = Math.sin(t * 2.2 + i * 2.1) > 0;
          if (a < Math.PI) {
            bulb(cx + Math.cos(a) * RX, eave - Math.sin(a) * rimY, on, U * 0.0052);
            bulb(cx + Math.cos(a) * RX, deck + h * 0.014 + Math.sin(a) * deckY, !on, U * 0.0048);
          }
        }
        // finial
        ctx.fillStyle = DUSK.apricot;
        ctx.fillRect(cx - U * 0.004, apex - U * 0.035, U * 0.008, U * 0.05);
        ctx.fillStyle = DUSK.moon;
        twinkle(ctx, cx, apex - U * 0.045, U * 0.034);
      };

      // light around the ride, its reflection, then the ride itself
      glow(cx, h * 0.52, U * 0.1, U * 0.7, '217,108,117', 0.16);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, water, w, h - water);
      ctx.clip();
      ctx.translate(0, water * 2 + h * 0.008);
      ctx.scale(1, -1);
      carousel(true);
      ctx.restore();
      ctx.fillStyle = vgrad(ctx, water, h, [[0, 'rgba(27,16,40,0)'], [0.35, 'rgba(27,16,40,0.5)'], [1, 'rgba(18,11,25,0.8)']]);
      ctx.fillRect(0, water, w, h - water);
      for (const [a, b, c] of s.glints) {
        const v = b;
        const y = hz + h * 0.02 + v * (h - hz) * 0.96;
        const x = cx + (a - 0.5) * RX * (2.9 + v * 1.2);
        const l = w * (0.012 + c * 0.03) * (0.4 + v);
        ctx.globalAlpha = 0.5 * (0.2 + 0.8 * Math.sin(t * 0.9 + c * 40) ** 2) * (1 - Math.abs(a - 0.5) * 1.5);
        ctx.fillStyle = c > 0.55 ? DUSK.apricot : c > 0.25 ? DUSK.moon : DUSK.rose;
        ctx.fillRect(x - l / 2 + Math.sin(t + c * 9) * 3, y, l, Math.max(1, h * 0.0034));
      }
      ctx.globalAlpha = 1;
      carousel(false);

      // someone waiting for a turn, lantern on the bow
      const bob = Math.sin(t * 0.8) * h * 0.004;
      ctx.save();
      ctx.translate(cx - RX * 1.0 - U * 0.2, h * 0.8 + bob);
      ctx.rotate(Math.sin(t * 0.6) * 0.015);
      const q = U * 0.0125;
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, q * 3.4, q * 9.5, q * 1.3, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.fillStyle = DUSK.ink;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = q * 1.7;
      ctx.beginPath(); // knees up, looking at the lights
      ctx.moveTo(-q * 2.4, -q * 0.2);
      ctx.lineTo(q * 0.4, -q * 2.4);
      ctx.lineTo(q * 1.4, q * 0.6);
      ctx.stroke();
      ctx.lineWidth = q * 1.1;
      ctx.beginPath();
      ctx.moveTo(-q * 2.2, -q * 4.6);
      ctx.lineTo(-q * 0.4, -q * 2.6);
      ctx.lineTo(q * 0.9, -q * 2.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-q * 3.2, -q * 5.6);
      ctx.quadraticCurveTo(-q * 1.2, -q * 5.8, -q * 1.3, -q * 3.6);
      ctx.lineTo(-q * 1.2, q * 0.6);
      ctx.lineTo(-q * 4, q * 0.6);
      ctx.quadraticCurveTo(-q * 4.4, -q * 3.4, -q * 3.2, -q * 5.6);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-q * 1.9, -q * 7.3, q * 1.65, 0, TAU);
      ctx.arc(-q * 3.5, -q * 8.2, q * 0.95, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.apricot; // rim light from the ride
      ctx.lineWidth = q * 0.35;
      ctx.beginPath();
      ctx.arc(-q * 1.9, -q * 7.3, q * 1.5, -0.9, 0.8);
      ctx.stroke();
      ctx.fillStyle = vgrad(ctx, -q, q * 3.4, [[0, DUSK.clay], [1, DUSK.ink]]);
      ctx.beginPath();
      ctx.moveTo(-q * 9, -q * 1.1);
      ctx.quadraticCurveTo(0, q * 1.3, q * 9, -q * 1.4);
      ctx.quadraticCurveTo(q * 7.4, q * 3.4, q * 4.6, q * 3.4);
      ctx.lineTo(-q * 5, q * 3.4);
      ctx.quadraticCurveTo(-q * 7.8, q * 3.2, -q * 9, -q * 1.1);
      ctx.fill();
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = q * 0.4;
      ctx.beginPath();
      ctx.moveTo(-q * 9, -q * 1.1);
      ctx.quadraticCurveTo(0, q * 1.3, q * 9, -q * 1.4);
      ctx.stroke();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = q * 0.5;
      ctx.beginPath();
      ctx.moveTo(-q * 7.6, -q * 0.8);
      ctx.lineTo(-q * 7.6, -q * 5.4);
      ctx.lineTo(-q * 9.2, -q * 5.4);
      ctx.stroke();
      glow(-q * 9.2, -q * 4, q * 0.4, q * 5, '255,244,220', 0.5);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.ellipse(-q * 9.2, -q * 4.1, q * 0.75, q * 1.05, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    },
  },
  {
    id: 'unzipped-day',
    label: 'Unzipped: the pale afternoon sky is a cloth with a long brass zip down the middle, and a small figure in a scarf hangs from the pull, opening it by their own weight; behind the day there is deep night with a crescent moon, and a few stars slip out through the gap and drift down to the sand. Move over it to work the zip',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: [r() * 6, r() * 6, r() * 6],
      side: r() < 0.5 ? -1 : 1,
      open: 0.46 + r() * 0.05,
      fall: Array.from({ length: 11 }, () => [r(), r(), r()]),
      gulls: Array.from({ length: 3 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, _t, s, p) => {
      const TAU = Math.PI * 2;
      const hz = h * 0.8;
      const cx = w * 0.5;
      const zy = h * (p.active ? Math.max(0.24, Math.min(0.56, p.y / h)) : s.open); // where the slider is
      const half = (y: number) => (y >= zy ? 0 : w * 0.36 * Math.pow((zy - y) / (h * 0.5), 1.35));
      const side = s.side as number;

      // the day
      ctx.fillStyle = vgrad(ctx, 0, hz, [[0, DUSK.sky], [0.55, DUSK.sky], [0.84, DUSK.moon], [1, DUSK.sand]]);
      ctx.fillRect(0, 0, w, hz);
      cloud(ctx, w * 0.17, h * 0.5, w * 0.075, DUSK.moon, 0.95);
      cloud(ctx, w * 0.86, h * 0.42, w * 0.06, DUSK.moon, 0.95);
      cloud(ctx, w * 0.8, h * 0.64, w * 0.042, DUSK.moon, 0.9);
      ridge(ctx, w, h, hz - h * 0.03, h * 0.016, 8 / w, s.ph[0], DUSK.apricot);
      ridge(ctx, w, h, hz + h * 0.02, h * 0.014, 7 / w, s.ph[1], DUSK.rose);
      ridge(ctx, w, h, hz + h * 0.085, h * 0.012, 6 / w, s.ph[2], DUSK.clay);

      // cloth pulled toward the slider: soft creases fanning out of it
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz - h * 0.05);
      ctx.clip();
      for (const d of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const a = 0.42 + i * 0.36;
          const L = w * (0.36 - i * 0.045);
          const ex = cx + d * Math.sin(a) * L;
          const ey = zy - Math.cos(a) * L;
          const nx = Math.cos(a) * d;
          const ny = Math.sin(a);
          const g = ctx.createLinearGradient(cx, zy, ex, ey);
          g.addColorStop(0, 'rgba(61,42,92,0.3)');
          g.addColorStop(1, 'rgba(61,42,92,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(cx + d * w * 0.02, zy);
          ctx.quadraticCurveTo((cx + ex) / 2 + nx * w * 0.012, (zy + ey) / 2 + ny * w * 0.012, ex, ey);
          ctx.quadraticCurveTo((cx + ex) / 2 - nx * w * 0.012, (zy + ey) / 2 - ny * w * 0.012, cx + d * w * 0.02, zy);
          ctx.fill();
        }
      }
      ctx.restore();

      const N = 60;
      const edge = (d: number, off: (y: number) => number, back = false) => {
        for (let i = 0; i <= N; i++) {
          const k = back ? 1 - i / N : i / N;
          const y = -h * 0.02 + k * (zy + h * 0.02);
          ctx.lineTo(cx + d * (half(y) + off(y)), y);
        }
      };
      const taper = (y: number) => 1 - Math.exp(-Math.max(0, zy - y) / (h * 0.09));
      const tape = w * 0.03;

      // the night behind it
      ctx.save();
      ctx.beginPath();
      edge(-1, () => 0);
      edge(1, () => 0, true);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, 0, h * 0.5, [[0, DUSK.ink], [0.6, DUSK.night], [1, DUSK.violet]]);
      ctx.fill();
      ctx.clip();
      stars(ctx, w, h * 0.55, 230, rng(s.starSeed));
      const mx = cx - side * w * 0.07;
      const my = h * 0.13;
      const mg = ctx.createRadialGradient(mx, my, w * 0.04, mx, my, w * 0.26);
      mg.addColorStop(0, 'rgba(255,244,220,0.34)');
      mg.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, w * 0.075, mx + side * w * 0.036, my - w * 0.018, w * 0.064);
      twinkle(ctx, cx + side * w * 0.12, h * 0.07, w * 0.022);
      twinkle(ctx, cx + side * w * 0.035, h * 0.235, w * 0.016);
      twinkle(ctx, cx - side * w * 0.19, h * 0.045, w * 0.014);
      // the cloth throws a shadow onto the night
      for (const d of [-1, 1]) {
        ctx.fillStyle = 'rgba(18,11,25,0.5)';
        ctx.beginPath();
        edge(d, () => 0);
        edge(d, (y) => -w * 0.03 * taper(y), true);
        ctx.fill();
      }
      ctx.restore();

      // folded lining and zip tape on each side, brass teeth along the edge
      const pitch = h * 0.0135;
      const tooth = (x: number, y: number, a: number, d: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = DUSK.clay;
        ctx.fillRect(d > 0 ? -w * 0.011 : -w * 0.013, -pitch * 0.27, w * 0.024, pitch * 0.66);
        ctx.fillStyle = DUSK.apricot;
        ctx.fillRect(d > 0 ? -w * 0.011 : -w * 0.013, -pitch * 0.3, w * 0.024, pitch * 0.42);
        ctx.restore();
      };
      for (const d of [-1, 1]) {
        ctx.fillStyle = 'rgba(61,42,92,0.22)';
        ctx.beginPath();
        edge(d, (y) => tape + w * 0.075 * taper(y));
        edge(d, () => tape, true);
        ctx.fill();
        const lg = ctx.createLinearGradient(cx, 0, cx + d * w * 0.5, 0);
        lg.addColorStop(0, DUSK.rose);
        lg.addColorStop(1, DUSK.clay);
        ctx.fillStyle = lg;
        ctx.beginPath();
        edge(d, (y) => tape + w * 0.05 * taper(y));
        edge(d, () => 0, true);
        ctx.fill();
        ctx.fillStyle = DUSK.violet;
        ctx.beginPath();
        edge(d, () => tape);
        edge(d, () => 0, true);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,244,220,0.6)'; // stitching
        ctx.lineWidth = Math.max(0.8, w * 0.0028);
        ctx.setLineDash([w * 0.012, w * 0.009]);
        ctx.beginPath();
        edge(d, () => tape * 0.78);
        ctx.stroke();
        ctx.setLineDash([]);
        let y = zy - h * 0.02;
        while (y > -h * 0.02) {
          const slope = (half(y - 1) - half(y + 1)) / 2;
          const a = Math.atan(slope);
          tooth(cx + d * half(y), y, d * a, d);
          y -= pitch * Math.cos(a);
        }
      }

      // still zipped: straight on down, over the horizon and the dunes
      ctx.fillStyle = DUSK.violet;
      ctx.fillRect(cx - tape, zy, tape * 2, h - zy);
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = Math.max(0.8, w * 0.0028);
      ctx.setLineDash([w * 0.012, w * 0.009]);
      ctx.beginPath();
      for (const d of [-1, 1]) {
        ctx.moveTo(cx + d * tape * 0.78, zy);
        ctx.lineTo(cx + d * tape * 0.78, h);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let y = zy, i = 0; y < h + pitch; y += pitch / 2, i++) tooth(cx + (i % 2 ? 1 : -1) * w * 0.0055, y, 0, i % 2 ? 1 : -1);

      // stars that got out
      for (const [a, b, c] of s.fall) {
        const y = zy + h * 0.05 + b * (h * 0.92 - zy);
        const x = cx - side * w * (0.075 + a * 0.24 * (0.35 + b));
        ctx.fillStyle = y > hz - h * 0.03 ? DUSK.moon : c > 0.5 ? DUSK.violet : DUSK.rose;
        twinkle(ctx, x, y, w * (0.012 + c * 0.014));
      }
      // gulls
      ctx.strokeStyle = DUSK.violet;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = w * 0.006;
      for (const [a, b, c] of s.gulls) {
        const x = cx + side * w * (0.24 + a * 0.2);
        const y = h * (0.57 + b * 0.09);
        const f = w * (0.014 + c * 0.008);
        ctx.beginPath();
        ctx.moveTo(x - f * 1.4, y - f * 0.6);
        ctx.quadraticCurveTo(x - f * 0.5, y - f * 0.8, x, y);
        ctx.quadraticCurveTo(x + f * 0.5, y - f * 0.8, x + f * 1.4, y - f * 0.6);
        ctx.stroke();
      }

      // slider
      ctx.fillStyle = vgrad(ctx, zy - h * 0.035, zy + h * 0.035, [[0, DUSK.moon], [0.4, DUSK.apricot], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.052, zy - h * 0.034);
      ctx.quadraticCurveTo(cx, zy - h * 0.05, cx + w * 0.052, zy - h * 0.034);
      ctx.quadraticCurveTo(cx + w * 0.05, zy, cx + w * 0.034, zy + h * 0.032);
      ctx.quadraticCurveTo(cx, zy + h * 0.04, cx - w * 0.034, zy + h * 0.032);
      ctx.quadraticCurveTo(cx - w * 0.05, zy, cx - w * 0.052, zy - h * 0.034);
      ctx.fill();
      // the pull, and the figure swinging from it
      ctx.save();
      ctx.translate(cx, zy);
      ctx.rotate(-side * 0.42);
      const q = w * 0.0115;
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.moveTo(-w * 0.012, 0);
      ctx.lineTo(w * 0.012, 0);
      ctx.lineTo(w * 0.024, h * 0.085);
      ctx.arc(0, h * 0.085, w * 0.024, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.moveTo(-w * 0.012, 0);
      ctx.lineTo(w * 0.006, 0);
      ctx.lineTo(w * 0.014, h * 0.085);
      ctx.arc(-w * 0.004, h * 0.085, w * 0.02, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.014, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, h * 0.083, w * 0.011, w * 0.009, 0, 0, TAU);
      ctx.fill();
      ctx.translate(0, h * 0.086 + q * 2.4);
      ctx.scale(side, 1);
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = q * 1.15;
      ctx.beginPath(); // arms
      ctx.moveTo(-q * 1.2, q * 7);
      ctx.quadraticCurveTo(-q * 3.8, q * 2.6, -q * 0.3, -q * 2.4);
      ctx.moveTo(q * 1.2, q * 7);
      ctx.quadraticCurveTo(q * 3.8, q * 2.6, q * 0.3, -q * 2.4);
      ctx.stroke();
      ctx.fillStyle = DUSK.rose; // scarf
      ctx.beginPath();
      ctx.moveTo(-q * 0.6, q * 5.6);
      ctx.bezierCurveTo(-q * 4, q * 4.6, -q * 5, q * 8, -q * 9, q * 6.4);
      ctx.lineTo(-q * 9.2, q * 8.2);
      ctx.bezierCurveTo(-q * 5, q * 9.8, -q * 4, q * 6.6, -q * 0.6, q * 7.2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // coat
      ctx.moveTo(-q * 1.7, q * 6.4);
      ctx.lineTo(q * 1.7, q * 6.4);
      ctx.quadraticCurveTo(q * 1.8, q * 10, q * 2.6, q * 13.4);
      ctx.quadraticCurveTo(0, q * 14.4, -q * 3.2, q * 13);
      ctx.quadraticCurveTo(-q * 1.7, q * 10, -q * 1.7, q * 6.4);
      ctx.fill();
      ctx.lineWidth = q * 1.4;
      ctx.beginPath(); // legs, kicking
      ctx.moveTo(-q * 0.9, q * 13);
      ctx.lineTo(-q * 2, q * 16.4);
      ctx.lineTo(-q * 4.6, q * 18.6);
      ctx.lineTo(-q * 5.2, q * 19.8);
      ctx.moveTo(q * 1, q * 13);
      ctx.lineTo(q * 1.5, q * 17);
      ctx.lineTo(q * 0.2, q * 20.6);
      ctx.lineTo(q * 1.4, q * 21.2);
      ctx.stroke();
      ctx.beginPath(); // head thrown back, bun
      ctx.arc(q * 0.1, q * 3.9, q * 1.75, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-q * 3.1, q * 5, q * 1.05, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.fillRect(-q * 1.6, q * 5.5, q * 3.2, q * 1.5);
      ctx.restore();

      // their small shadow, a long way down
      ctx.fillStyle = 'rgba(18,11,25,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + side * w * 0.19, h * 0.93, w * 0.075, h * 0.009, 0, 0, TAU);
      ctx.fill();
    },
  },
];

const GRAMOPHONE_PIECES: Piece[] = [
  {
    id: 'night-record',
    label: 'The night, on record: on the dunes at sunset an enormous gramophone turns a record cut from the starry sky, the moon for its label, and what comes out of the horn is the night itself, a long dark plume of stars and a crescent moon unrolling across the evening, while other skies lean in their sleeves against the box and someone sits listening with a cat',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      ph: [r() * 6, r() * 6, r() * 6],
      tracks: Array.from({ length: 84 }, () => [0.36 + r() * 0.61, r() * Math.PI * 2, 0.12 + r() * 0.75, r()]),
      craters: Array.from({ length: 6 }, (_, i) => [0.35 + r() * 0.45, i * 1.05 + r() * 0.5, 0.09 + r() * 0.1]),
      plume: Array.from({ length: 150 }, () => [r(), (r() - 0.5) * 1.9, r(), r() * 6]),
      big: Array.from({ length: 9 }, (_, i) => [(i + r() * 0.7) / 9, (r() - 0.5) * 1.3, 3.4 + r() * 3.4, r() * 6]),
      birds: Array.from({ length: 4 }, () => [r(), r(), r()]),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 742 x 451 sheet, kept whole at any tile shape
      const u = Math.min(w / 742, h / 451);
      const left = (w - 742 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const x1 = x0 + w / u;
      const y0 = -top / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      const W = x1 - x0;

      // the evening
      ctx.fillStyle = vgrad(ctx, y0, 372, [[0, DUSK.violet], [0.3, DUSK.rose], [0.68, DUSK.apricot], [1, DUSK.moon]]);
      ctx.fillRect(x0, y0, W, 451 - y0);
      const sun = ctx.createRadialGradient(58, 318, 20, 58, 318, 190);
      sun.addColorStop(0, 'rgba(255,244,220,0.75)');
      sun.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(x0, y0, W, 451 - y0);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(58, 318, 40, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.violet;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      s.birds.forEach(([a, b, c]: number[], i: number) => {
        const x = 40 + i * 42 + a * 22 + Math.sin(t * 0.2 + i) * 8;
        const y = 92 + b * 70;
        const f = 6 + c * 3;
        const lift = Math.sin(t * 3 + a * 9) * f * 0.35;
        ctx.beginPath();
        ctx.moveTo(x - f * 1.5, y - f * 0.5 - lift);
        ctx.quadraticCurveTo(x - f * 0.5, y - f * 0.8, x, y);
        ctx.quadraticCurveTo(x + f * 0.5, y - f * 0.8, x + f * 1.5, y - f * 0.5 - lift);
        ctx.stroke();
      });

      // the horn's spine: up from the box, then out toward the right
      const swell = 1 + Math.sin(t * 2.2) * 0.008;
      const A = [[352, 282], [366, 196], [330, 158], [486, 138]];
      const spine = (k: number) => {
        const m = 1 - k;
        const c = [m * m * m, 3 * m * m * k, 3 * m * k * k, k * k * k];
        const d = [-3 * m * m, 3 * m * m - 6 * m * k, 6 * m * k - 3 * k * k, 3 * k * k];
        const x = A.reduce((v, q, i) => v + q[0] * c[i], 0);
        const y = A.reduce((v, q, i) => v + q[1] * c[i], 0);
        const dx = A.reduce((v, q, i) => v + q[0] * d[i], 0);
        const dy = A.reduce((v, q, i) => v + q[1] * d[i], 0);
        const L = Math.hypot(dx, dy) || 1;
        return [x, y, -dy / L, dx / L];
      };
      const flare = (k: number) => 7 + 13 * k + 86 * Math.pow(k, 4.2) * swell;
      const R = flare(1);
      const [bx, by, bnx, bny] = spine(1);
      const tilt = Math.atan2(bny, bnx) - Math.PI / 2;

      // the plume of night, widening until it is most of the sky
      const reach = Math.max(330, x1 - bx + 30);
      const mid = (k: number) => by - 12 * k - 34 * k * k + Math.sin(k * 5 - t * 0.35) * 14 * k;
      const wide = (k: number) => R * 0.8 + (k * 0.5 + k * k * 0.5) * 116;
      const plume = (grow: number, wob: number, seed: number) => {
        const edge = (d: number, k: number): [number, number] => [
          bx - 4 + k * reach,
          mid(k) + d * (wide(k) + grow * Math.min(1, k * 3)) + Math.sin(k * 11 - t * 0.7 + seed + d) * wob * k + Math.sin(k * 23 - t * 1.1 + seed * 2) * wob * 0.3 * k,
        ];
        ctx.beginPath();
        for (let i = 0; i <= 44; i++) ctx.lineTo(...edge(-1, i / 44));
        for (let i = 44; i >= 0; i--) ctx.lineTo(...edge(1, i / 44));
        ctx.closePath();
      };
      const layers: [number, number, number, string, number][] = [
        [46, 17, 0.4, DUSK.rose, 0.5],
        [28, 15, 1.7, DUSK.violet, 0.55],
        [12, 13, 2.9, DUSK.violet, 1],
        [-8, 11, 4.1, DUSK.night, 1],
        [-34, 10, 5.2, DUSK.ink, 0.75],
      ];
      for (const [g, wob, sd, c, a] of layers) {
        ctx.globalAlpha = a;
        ctx.fillStyle = c;
        plume(g, wob, sd);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      plume(2, 13, 2.9);
      ctx.clip();
      for (const [k0, v, c, ph] of s.plume) {
        const k = (k0 + t * 0.012) % 1;
        ctx.globalAlpha = Math.min(1, k * 6) * (0.35 + 0.6 * c) * (0.75 + 0.25 * Math.sin(t * 2 + ph));
        ctx.fillStyle = c > 0.86 ? DUSK.apricot : DUSK.moon;
        const z = 0.7 + c * 1;
        ctx.beginPath();
        ctx.arc(bx + k * reach, mid(k) + v * wide(k), z, 0, TAU);
        ctx.fill();
      }
      for (const [k0, v, z, ph] of s.big) {
        const k = (k0 + t * 0.012) % 1;
        ctx.globalAlpha = Math.min(1, k * 5, (1 - k) * 12);
        ctx.fillStyle = DUSK.moon;
        twinkle(ctx, bx + k * reach, mid(k) + v * wide(k), z * (0.85 + 0.2 * Math.sin(t * 1.8 + ph)));
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      const mk = 0.56;
      const mx = bx + mk * 262;
      const my = by - 30 + Math.sin(t * 0.5) * 5 + (p.active ? (p.y / h - 0.5) * 14 : 0);
      const mg = ctx.createRadialGradient(mx, my, 14, mx, my, 92);
      mg.addColorStop(0, 'rgba(255,244,220,0.36)');
      mg.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - 92, my - 92, 184, 184);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, mx, my, 32, mx - 14, my - 8, 27);

      // dunes
      const dune = (base: number, amp: number, f: number, ph: number, fill: string | CanvasGradient) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(x0, 452);
        for (let x = x0; x <= x1 + 6; x += 6) ctx.lineTo(x, base + Math.sin(x * f + ph) * amp);
        ctx.lineTo(x1 + 6, 452);
        ctx.fill();
      };
      const across = (a: string, b: string) => {
        const g = ctx.createLinearGradient(60, 0, 700, 0);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        return g;
      };
      dune(346, 8, 0.011, s.ph[0], across(DUSK.apricot, DUSK.rose));
      dune(362, 7, 0.009, s.ph[1], across(DUSK.rose, DUSK.violet));
      dune(384, 5, 0.007, s.ph[2], across(DUSK.clay, DUSK.night));

      // long shadow of the box
      ctx.fillStyle = 'rgba(18,11,25,0.42)';
      ctx.beginPath();
      ctx.moveTo(84, 414);
      ctx.lineTo(352, 414);
      ctx.lineTo(620, 440);
      ctx.lineTo(300, 440);
      ctx.fill();

      // crank, winding itself
      const ca = t * 1.1;
      const hx = 46 + Math.cos(ca) * 5;
      const hy = 352 + Math.sin(ca) * 26;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(80, 352);
      ctx.lineTo(46, 352);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - 15, hy);
      ctx.stroke();

      // the box
      const box = (x: number, y: number, bw: number, bh: number, r: number, fill: string | CanvasGradient) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, r);
        ctx.fill();
      };
      const wood = ctx.createLinearGradient(76, 0, 360, 0);
      wood.addColorStop(0, DUSK.apricot);
      wood.addColorStop(0.22, DUSK.clay);
      wood.addColorStop(1, '#5f3440');
      for (const x of [88, 326]) box(x, 402, 24, 13, 4, DUSK.ink);
      box(82, 306, 274, 98, 3, wood);
      box(72, 394, 294, 12, 4, wood);
      box(72, 296, 294, 14, 4, wood);
      ctx.fillStyle = 'rgba(255,244,220,0.4)';
      ctx.fillRect(74, 297, 290, 2);
      ctx.fillStyle = 'rgba(18,11,25,0.3)';
      ctx.fillRect(82, 310, 274, 5);
      // grille: five small arches of dark
      for (let i = 0; i < 5; i++) {
        const gx = 122 + i * 41;
        ctx.fillStyle = 'rgba(18,11,25,0.85)';
        ctx.beginPath();
        ctx.moveTo(gx, 386);
        ctx.lineTo(gx, 345);
        ctx.arc(gx + 15, 345, 15, Math.PI, 0);
        ctx.lineTo(gx + 30, 386);
        ctx.fill();
        ctx.strokeStyle = 'rgba(242,166,90,0.75)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = DUSK.apricot;
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 1.4 + i * 1.3);
        twinkle(ctx, gx + 15, 354, 5);
        ctx.globalAlpha = 1;
      }

      // the record: a disc of night, its grooves star trails
      const cx = 212;
      const cy = 276;
      const rx = 152;
      const ry = 39;
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 17, rx * 0.93, ry * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, rx, ry, 0, 0, TAU);
      ctx.fill();
      const disc = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      disc.addColorStop(0, DUSK.violet);
      disc.addColorStop(0.4, DUSK.night);
      disc.addColorStop(1, DUSK.ink);
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (const [a0, a1] of [[3.5, 3.95], [0.35, 0.8]]) {
        ctx.fillStyle = 'rgba(255,244,220,0.1)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * rx * 1.6, cy + Math.sin(a0) * ry * 1.6);
        ctx.lineTo(cx + Math.cos(a1) * rx * 1.6, cy + Math.sin(a1) * ry * 1.6);
        ctx.fill();
      }
      ctx.restore();
      const spin = t * 0.32;
      for (const [q, a, len, c] of s.tracks) {
        const e = a + spin;
        ctx.strokeStyle = c > 0.84 ? DUSK.apricot : c > 0.68 ? DUSK.sky : DUSK.moon;
        ctx.globalAlpha = 0.25 + c * 0.55;
        ctx.lineWidth = 0.7 + c * 0.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * q, ry * q, 0, e - len, e);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(e) * rx * q, cy + Math.sin(e) * ry * q, 0.8 + c * 0.8, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(181,101,79,0.32)';
      for (const [q, a, z] of s.craters) {
        ctx.beginPath();
        ctx.arc(Math.cos(a + spin) * rx * 0.3 * q, Math.sin(a + spin) * rx * 0.3 * q, z * rx * 0.3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(cx - 1.5, cy - 8, 3, 9);

      // horn, fluted, with the bell drawn as a flower of brass
      const brass = ctx.createLinearGradient(bx - 90, by - 100, bx - 10, by + 100);
      brass.addColorStop(0, DUSK.moon);
      brass.addColorStop(0.3, DUSK.apricot);
      brass.addColorStop(0.7, DUSK.clay);
      brass.addColorStop(1, DUSK.violet);
      const K = 48;
      const side = (a: number, b: number) => {
        ctx.beginPath();
        for (let i = 0; i <= K; i++) {
          const [x, y, nx, ny] = spine(i / K);
          ctx.lineTo(x + nx * flare(i / K) * a, y + ny * flare(i / K) * a);
        }
        for (let i = K; i >= 0; i--) {
          const [x, y, nx, ny] = spine(i / K);
          ctx.lineTo(x + nx * flare(i / K) * b, y + ny * flare(i / K) * b);
        }
        ctx.closePath();
      };
      ctx.fillStyle = brass;
      side(-1, 1);
      ctx.fill();
      const flutes = [-1, -0.76, -0.42, 0, 0.42, 0.76, 1];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(18,11,25,0.2)' : 'rgba(255,244,220,0.12)';
        side(flutes[i], flutes[i + 1]);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      const petals = 11;
      const rim = (m: number, sc: number) => {
        ctx.beginPath();
        for (let i = 0; i <= 176; i++) {
          const a = (i / 176) * TAU;
          const lobe = 1 + sc * Math.abs(Math.sin((a * petals) / 2));
          ctx.lineTo(Math.cos(a) * R * 0.4 * m * lobe, Math.sin(a) * R * m * lobe);
        }
        ctx.closePath();
      };
      ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.moon], [0.45, DUSK.apricot], [1, DUSK.clay]]);
      rim(0.97, 0.1);
      ctx.fill();
      const throat = ctx.createRadialGradient(-R * 0.1, 0, 4, 0, 0, R);
      throat.addColorStop(0, DUSK.ink);
      throat.addColorStop(0.55, DUSK.night);
      throat.addColorStop(1, DUSK.violet);
      ctx.fillStyle = throat;
      rim(0.88, 0.09);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217,108,117,0.45)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * TAU;
        ctx.beginPath();
        ctx.moveTo(-R * 0.1 + Math.cos(a) * R * 0.1, Math.sin(a) * R * 0.26);
        ctx.lineTo(Math.cos(a) * R * 0.352, Math.sin(a) * R * 0.88);
        ctx.stroke();
      }
      ctx.restore();
      // stars leaving from deep inside the bell
      ctx.fillStyle = DUSK.moon;
      for (const [k0, v, c] of s.plume.slice(0, 26)) {
        const k = (k0 + t * 0.05) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI) * (0.4 + c * 0.6);
        ctx.beginPath();
        ctx.arc(bx - 10 + k * 72, by + v * R * 0.55 * (0.5 + k * 0.5), 0.8 + c, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // tone arm and needle
      const nx = 268 + Math.sin(t * 0.5) * 1.5;
      const ny = 293;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.roundRect(338, 274, 28, 24, 5);
      ctx.fill();
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(352, 270);
      ctx.quadraticCurveTo(322, 250, nx + 8, ny - 18);
      ctx.stroke();
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.ellipse(nx + 4, ny - 15, 12, 10, -0.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.ellipse(nx + 4, ny - 15, 5.5, 4.6, -0.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nx, ny - 7);
      ctx.lineTo(nx - 4, ny + 1);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      twinkle(ctx, nx - 4, ny + 1, 6 + Math.sin(t * 9) * 1.6);

      // other skies, waiting in their sleeves
      const sleeve = (x: number, y: number, z: number, a: number, paint: () => void) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(z * 0.78, -z * 0.5, z * 0.45, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.rect(0, -z, z, z);
        ctx.save();
        ctx.clip();
        paint();
        ctx.restore();
        ctx.strokeStyle = DUSK.sand;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -z, z, z);
        ctx.restore();
      };
      sleeve(372, 412, 62, -0.16, () => {
        ctx.fillStyle = vgrad(ctx, -62, 0, [[0, DUSK.rose], [0.64, DUSK.apricot], [0.65, DUSK.violet], [1, DUSK.night]]);
        ctx.fillRect(0, -62, 62, 62);
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(34, -22, 13, Math.PI, 0);
        ctx.fill();
      });
      sleeve(402, 420, 56, -0.08, () => {
        ctx.fillStyle = vgrad(ctx, -56, 0, [[0, DUSK.sky], [1, DUSK.moon]]);
        ctx.fillRect(0, -56, 56, 56);
        cloud(ctx, 29, -29, 13, DUSK.moon, 1);
      });

      // someone listening, and a cat
      const gx = 604;
      const gy = 408;
      ctx.fillStyle = 'rgba(18,11,25,0.5)';
      ctx.beginPath();
      ctx.ellipse(gx + 16, gy + 2, 62, 6, 0, 0, TAU);
      ctx.fill();
      // blanket
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(gx - 40, gy - 2);
      ctx.lineTo(gx + 58, gy - 2);
      ctx.lineTo(gx + 68, gy + 7);
      ctx.lineTo(gx - 48, gy + 7);
      ctx.fill();
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.sin(t * 1.1) * 0.018);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // back leaning, seated
      ctx.moveTo(17, 1);
      ctx.quadraticCurveTo(24, -20, 12, -38);
      ctx.quadraticCurveTo(4, -42, 0, -36);
      ctx.quadraticCurveTo(-4, -22, -3, -10);
      ctx.lineTo(-3, 1);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 8;
      ctx.beginPath(); // knees up
      ctx.moveTo(8, -5);
      ctx.lineTo(-14, -21);
      ctx.lineTo(-23, -2);
      ctx.lineTo(-30, -2);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath(); // arms round the knees
      ctx.moveTo(6, -33);
      ctx.lineTo(-3, -20);
      ctx.lineTo(-17, -17);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3, -49, 9.5, 0, TAU);
      ctx.arc(12.5, -58, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.roundRect(-3, -41.5, 15, 5.5, 2.5);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = DUSK.ink; // cat
      ctx.beginPath();
      ctx.moveTo(gx + 32, gy + 1);
      ctx.quadraticCurveTo(gx + 31, gy - 17, gx + 38, gy - 20);
      ctx.quadraticCurveTo(gx + 52, gy - 15, gx + 51, gy + 1);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + 37, gy - 22, 6.4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(gx + 31.2, gy - 24);
      ctx.lineTo(gx + 31.5, gy - 32.5);
      ctx.lineTo(gx + 37, gy - 28);
      ctx.lineTo(gx + 42.4, gy - 32.5);
      ctx.lineTo(gx + 43, gy - 24);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 3.4;
      const wag = Math.sin(t * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(gx + 49, gy - 1);
      ctx.bezierCurveTo(gx + 66, gy + 1, gx + 60, gy - 14, gx + 67 + wag, gy - 19);
      ctx.stroke();
    },
  },
  {
    id: 'dusk-moth',
    label: 'The moth that carries the sunset: in the middle of the night a vast moth hangs over the dunes, and spread across its four wings is one whole evening, blue sky and clouds at the top, a sun in each wing for an eyespot, and the sea with a small sailboat below; it has come to a lantern held up by a tiny figure. Move across it to fold the wings',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: [r() * 6, r() * 6, r() * 6],
      lean: (r() - 0.5) * 0.12,
      boat: r() < 0.5 ? -1 : 1,
      glitter: Array.from({ length: 46 }, () => [r(), r(), r()]),
      dust: Array.from({ length: 34 }, (_, i) => [((i * 0.618) % 1) * 0.8 + r() * 0.2, r(), r()]),
    }),
    draw: (ctx, w, h, _t, s, p) => {
      const TAU = Math.PI * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = vgrad(ctx, 0, h * 0.9, [[0, DUSK.ink], [0.5, DUSK.night], [0.85, DUSK.violet], [1, '#6a3f6b']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, w, h * 0.8, 190, rng(s.starSeed));

      const q = Math.min(w / 360, h / 451);
      const cx = w / 2;
      const cy = h * 0.4;
      const lx = cx + 13 * q; // the lantern
      const ly = h * 0.79;

      // the evening glows through onto the night around it
      const aura = ctx.createRadialGradient(cx, cy, 40 * q, cx, cy, 235 * q);
      aura.addColorStop(0, 'rgba(242,166,90,0.36)');
      aura.addColorStop(0.55, 'rgba(217,108,117,0.16)');
      aura.addColorStop(1, 'rgba(217,108,117,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);

      ridge(ctx, w, h, h * 0.855, h * 0.012, 7 / w, s.ph[0], '#4d3264');
      ridge(ctx, w, h, h * 0.895, h * 0.01, 6 / w, s.ph[1], DUSK.night);

      const fold = p.active ? 0.42 + 0.58 * Math.min(1, Math.abs(p.x - cx) / (w * 0.4)) : 1;

      const fore = () => {
        ctx.beginPath();
        ctx.moveTo(4, -40);
        ctx.bezierCurveTo(44, -92, 104, -128, 160, -122);
        ctx.bezierCurveTo(171, -118, 168, -106, 160, -96);
        ctx.bezierCurveTo(144, -72, 148, -46, 142, -22);
        ctx.bezierCurveTo(134, 4, 104, 14, 72, 12);
        ctx.bezierCurveTo(44, 10, 22, 4, 4, -4);
        ctx.closePath();
      };
      const hind = () => {
        ctx.beginPath();
        ctx.moveTo(4, -14);
        ctx.bezierCurveTo(50, -6, 98, -8, 124, 8);
        ctx.bezierCurveTo(140, 28, 126, 62, 106, 82);
        ctx.bezierCurveTo(92, 98, 88, 120, 96, 146);
        ctx.bezierCurveTo(104, 166, 98, 182, 86, 184);
        ctx.bezierCurveTo(70, 184, 68, 164, 70, 146);
        ctx.bezierCurveTo(70, 122, 60, 104, 42, 92);
        ctx.bezierCurveTo(20, 80, 8, 56, 4, 26);
        ctx.closePath();
      };
      const SEA = 52;
      const evening = (d: number) => {
        ctx.fillStyle = vgrad(ctx, -125, SEA, [[0, DUSK.sky], [0.3, DUSK.sky], [0.56, DUSK.moon], [0.78, DUSK.apricot], [1, DUSK.rose]]);
        ctx.fillRect(-2, -130, 180, 130 + SEA);
        ctx.fillStyle = vgrad(ctx, SEA, 185, [[0, DUSK.rose], [0.16, '#7b4672'], [0.5, DUSK.violet], [1, '#2b1c46']]);
        ctx.fillRect(-2, SEA, 180, 140);
        for (const [a, b, c] of s.glitter) {
          const y = SEA + 3 + b * b * 122;
          const z = (5 + c * 14) * (1 - b * 0.4);
          ctx.globalAlpha = 0.85 - b * 0.45;
          ctx.fillStyle = c > 0.6 ? DUSK.moon : DUSK.apricot;
          ctx.fillRect(74 + (a - 0.5) * 62 - z / 2, y, z, 1.5);
        }
        ctx.globalAlpha = 1;
        if (d === s.boat) {
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.moveTo(29, SEA + 5);
          ctx.lineTo(53, SEA + 5);
          ctx.quadraticCurveTo(49, SEA + 12, 45, SEA + 12);
          ctx.lineTo(36, SEA + 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.moveTo(41, SEA + 3);
          ctx.lineTo(41, SEA - 21);
          ctx.quadraticCurveTo(52, SEA - 8, 53, SEA + 3);
          ctx.closePath();
          ctx.fill();
        }
      };
      const veins = (list: number[][]) => {
        ctx.strokeStyle = 'rgba(61,42,92,0.34)';
        ctx.lineWidth = 1.3;
        for (const [ax, ay, bx, by, ex, ey] of list) {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo(bx, by, ex, ey);
          ctx.stroke();
        }
      };
      const border = (path: () => void) => {
        path();
        ctx.save();
        ctx.clip();
        path();
        ctx.strokeStyle = DUSK.night;
        ctx.lineWidth = 15;
        ctx.stroke();
        path();
        ctx.strokeStyle = DUSK.sand;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      };
      // round marks along the outer margin, like the lights of a coast
      const beads = (pts: number[][]) => {
        ctx.fillStyle = DUSK.apricot;
        for (const [x, y, z] of pts) {
          ctx.beginPath();
          ctx.arc(x, y, z, 0, TAU);
          ctx.fill();
        }
      };
      const eyespot = (x: number, y: number, z: number, core: () => void) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = DUSK.night;
        ctx.beginPath();
        ctx.ellipse(0, 0, z * 1.55, z * 1.32, -0.35, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.rose;
        ctx.beginPath();
        ctx.arc(0, 0, z * 1.16, 0, TAU);
        ctx.fill();
        core();
        ctx.restore();
      };

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.lean);
      ctx.scale(q, q);
      for (const d of [-1, 1]) {
        ctx.save();
        ctx.scale(d * fold, 1);
        hind();
        ctx.save();
        ctx.clip();
        evening(d);
        veins([[6, 6, 60, 12, 126, 30], [6, 14, 56, 30, 118, 62], [6, 22, 48, 48, 92, 104], [6, 28, 40, 66, 78, 168]]);
        ctx.fillStyle = 'rgba(18,11,25,0.3)'; // shade under the forewing
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(150, -20);
        ctx.lineTo(146, 6);
        ctx.quadraticCurveTo(80, 34, 0, 8);
        ctx.fill();
        ctx.restore();
        border(hind);
        eyespot(88, 34, 11, () => {
          ctx.fillStyle = DUSK.moon;
          if (d < 0) ctx.scale(-1, 1);
          crescent(ctx, 0, 0, 9, 4.2, -2.6, 7.6);
        });

        fore();
        ctx.save();
        ctx.clip();
        evening(d);
        cloud(ctx, 62, -66, 13, DUSK.moon, 0.95);
        cloud(ctx, 126, -88, 11, DUSK.moon, 0.95);
        cloud(ctx, 44, -34, 8, DUSK.moon, 0.8);
        veins([[6, -34, 66, -84, 158, -112], [6, -28, 74, -58, 152, -78], [6, -22, 72, -34, 144, -44], [6, -16, 66, -10, 138, -12]]);
        ctx.restore();
        border(fore);
        beads([[149, -88, 1.9], [143.5, -70, 2], [141, -51, 2], [137.5, -32, 1.9], [129, -13, 1.8]]);
        eyespot(101, -44, 17, () => {
          const g = ctx.createLinearGradient(0, -16, 0, 16);
          g.addColorStop(0, DUSK.moon);
          g.addColorStop(1, DUSK.apricot);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, TAU);
          ctx.fill();
        });
        ctx.restore();
      }

      // feathered antennae
      for (const d of [-1, 1]) {
        ctx.save();
        ctx.scale(d, 1);
        const at = (k: number) => [4 + 40 * k * (1.25 - 0.35 * k), -58 - 52 * k + 12 * k * k];
        ctx.strokeStyle = DUSK.sand;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) ctx.lineTo(at(i / 16)[0], at(i / 16)[1]);
        ctx.stroke();
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 2; i <= 16; i++) {
          const [x, y] = at(i / 16);
          const L = 9 * Math.sin((i / 17) * Math.PI) + 2;
          ctx.moveTo(x, y);
          ctx.lineTo(x + L * 0.15, y - L);
          ctx.moveTo(x, y);
          ctx.lineTo(x + L * 0.95, y + L * 0.1);
        }
        ctx.stroke();
        ctx.restore();
      }
      // body: banded abdomen, furred thorax, head
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.bezierCurveTo(-15, 30, -9, 62, 0, 78);
      ctx.bezierCurveTo(9, 62, 15, 30, 10, -10);
      ctx.closePath();
      ctx.fillStyle = DUSK.sand;
      ctx.fill();
      ctx.clip();
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? DUSK.rose : DUSK.clay;
        ctx.beginPath();
        ctx.ellipse(0, 6 + i * 11, 16, 3.6, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(18,11,25,0.22)';
      ctx.fillRect(4, -12, 14, 92);
      ctx.restore();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      for (let i = 0; i <= 52; i++) {
        const a = (i / 52) * TAU;
        const f = i % 2 ? 1 : 0.88;
        ctx.lineTo(Math.cos(a) * 17 * f, -26 + Math.sin(a) * 25 * f);
      }
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * TAU;
        const f = i % 2 ? 1 : 0.84;
        ctx.lineTo(Math.cos(a) * 10 * f, -20 + Math.sin(a) * 15 * f);
      }
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.arc(0, -55, 9.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(d * 7.4, -57, 3.6, 4.6, d * 0.3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // wing dust falling toward the lantern
      for (const [a, b, c] of s.dust) {
        const k = b;
        const y = cy + 92 * q + k * (h * 0.4);
        const x = cx + (a - 0.5) * 190 * q * (1 - k * 0.45);
        ctx.globalAlpha = 0.9 - k * 0.35;
        ctx.fillStyle = c > 0.6 ? DUSK.moon : DUSK.apricot;
        if (c > 0.72) twinkle(ctx, x, y, (3 + c * 2.6) * q);
        else {
          ctx.beginPath();
          ctx.arc(x, y, (0.8 + c) * q, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // lantern light on the sand, and the figure holding it up
      const lg = ctx.createRadialGradient(lx, ly, 3 * q, lx, ly, 88 * q);
      lg.addColorStop(0, 'rgba(255,244,220,0.75)');
      lg.addColorStop(0.3, 'rgba(242,166,90,0.32)');
      lg.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 90 * q, ly - 90 * q, 180 * q, 180 * q);
      const gy = h * 0.925;
      ctx.save();
      ctx.translate(cx + 2 * q, gy);
      ctx.scale(1, 0.15);
      const pool = ctx.createRadialGradient(0, 0, 8 * q, 0, 0, 84 * q);
      pool.addColorStop(0, 'rgba(242,166,90,0.6)');
      pool.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(0, 0, 84 * q, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(cx - 6 * q, gy);
      ctx.scale(q * 1.12, q * 1.12);
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 4.2;
      ctx.beginPath(); // legs
      ctx.moveTo(-3, -14);
      ctx.lineTo(-3.6, -1);
      ctx.moveTo(3, -14);
      ctx.lineTo(3.6, -1);
      ctx.stroke();
      ctx.beginPath(); // coat
      ctx.moveTo(-4.6, -33);
      ctx.lineTo(4.6, -33);
      ctx.quadraticCurveTo(6, -20, 9, -10);
      ctx.quadraticCurveTo(0, -7.5, -9.5, -10);
      ctx.quadraticCurveTo(-6, -20, -4.6, -33);
      ctx.fill();
      ctx.lineWidth = 3.4;
      ctx.beginPath(); // arms
      ctx.moveTo(3, -31);
      ctx.lineTo(11, -38);
      ctx.lineTo((lx - cx + 6 * q) / (q * 1.12), (ly - gy) / (q * 1.12) - 7);
      ctx.moveTo(-4, -31);
      ctx.lineTo(-9, -20);
      ctx.stroke();
      ctx.beginPath(); // face lifted, bun
      ctx.arc(-0.6, -39.5, 6, 0, TAU);
      ctx.arc(-7.4, -40.5, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(-5, -34.6);
      ctx.lineTo(5, -34.6);
      ctx.lineTo(5, -31);
      ctx.lineTo(-4, -31);
      ctx.quadraticCurveTo(-11, -28, -17, -31);
      ctx.quadraticCurveTo(-11, -32, -5, -34.6);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.4 * q;
      ctx.beginPath();
      ctx.arc(lx, ly - 5 * q, 3.4 * q, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.roundRect(lx - 4.4 * q, ly - 5 * q, 8.8 * q, 12 * q, 2 * q);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(lx - 5.4 * q, ly - 6 * q, 10.8 * q, 2.4 * q);
      ctx.fillRect(lx - 5.4 * q, ly + 6 * q, 10.8 * q, 2.4 * q);
    },
  },
];

const GARDEN_PIECES: Piece[] = [
  {
    id: 'night-cat',
    label: 'The night is a cat: at sunset an enormous cat made of starry sky sits down behind the rooftops, its two eyes full moons, the sun hung on its collar for a bell and a fish drawn in constellations on its chest, while a small figure on a roof holds up a bowl of milk; its gaze follows your cursor',
    layout: 'portrait',
    still: true,
    interactive: true,
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      band: Array.from({ length: 170 }, () => [r(), (r() + r() + r()) / 1.5 - 1, r()]),
      big: Array.from({ length: 9 }, (_, i) => [84 + ((i * 0.618) % 1) * 200, 270 + (i / 9) * 130 + r() * 12, 2.6 + r() * 2.6]),
      craters: Array.from({ length: 10 }, (_, i) => [0.3 + r() * 0.5, i * 1.26 + r() * 0.6, 0.09 + r() * 0.12]),
      lit: Array.from({ length: 60 }, () => r()),
      clouds: [r() * 14, r() * 14],
    }),
    draw: (ctx, w, h, _t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 360 x 451 sheet
      const u = Math.min(w / 360, h / 451);
      const left = (w - 360 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const x1 = x0 + w / u;
      const y0 = -top / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // the evening, with the last of the light behind the cat
      ctx.fillStyle = vgrad(ctx, y0, 420, [[0, DUSK.violet], [0.38, DUSK.rose], [0.8, DUSK.apricot], [1, DUSK.moon]]);
      ctx.fillRect(x0, y0, x1 - x0, 452 - y0);
      const halo = ctx.createRadialGradient(186, 222, 120, 186, 222, 250);
      halo.addColorStop(0, 'rgba(255,244,220,0.5)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x0, y0, x1 - x0, 452 - y0);
      ctx.fillStyle = vgrad(ctx, 70, 372, [[0, DUSK.moon], [0.55, DUSK.sand], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(186, 222, 150, 0, TAU);
      ctx.fill();
      cloud(ctx, 40 + s.clouds[0], 96, 15, DUSK.moon, 0.85);
      cloud(ctx, 318 - s.clouds[1], 58, 11, DUSK.moon, 0.7);
      cloud(ctx, 338, 214, 17, DUSK.moon, 0.9);
      ctx.strokeStyle = DUSK.violet;
      ctx.lineWidth = 1.9;
      for (const [x, y, f] of [[36, 178, 6], [54, 166, 5], [28, 158, 4.4]]) {
        ctx.beginPath();
        ctx.moveTo(x - f * 1.5, y - f * 0.6);
        ctx.quadraticCurveTo(x - f * 0.5, y - f * 0.9, x, y);
        ctx.quadraticCurveTo(x + f * 0.5, y - f * 0.9, x + f * 1.5, y - f * 0.6);
        ctx.stroke();
      }

      // the cat, cut out of the night
      const fur = vgrad(ctx, 76, 440, [[0, DUSK.ink], [0.4, DUSK.night], [1, DUSK.violet]]);
      const tail = () => {
        ctx.beginPath();
        ctx.moveTo(262, 436);
        ctx.bezierCurveTo(350, 440, 352, 352, 318, 326);
        ctx.bezierCurveTo(296, 308, 300, 278, 324, 282);
      };
      ctx.strokeStyle = fur;
      ctx.lineWidth = 24;
      tail();
      ctx.stroke();
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(90, 452);
        ctx.bezierCurveTo(74, 384, 100, 300, 132, 246);
        ctx.bezierCurveTo(100, 230, 92, 190, 104, 158);
        ctx.quadraticCurveTo(100, 112, 110, 76);
        ctx.quadraticCurveTo(134, 88, 152, 112);
        ctx.quadraticCurveTo(186, 102, 220, 112);
        ctx.quadraticCurveTo(238, 88, 262, 76);
        ctx.quadraticCurveTo(272, 112, 268, 158);
        ctx.bezierCurveTo(280, 190, 272, 230, 240, 246);
        ctx.bezierCurveTo(272, 300, 298, 384, 282, 452);
        ctx.closePath();
      };
      body();
      ctx.fillStyle = fur;
      ctx.fill();
      ctx.save();
      body();
      ctx.clip();
      // milky way over one shoulder, then scattered stars
      const haze = ctx.createLinearGradient(110, 280, 250, 420);
      haze.addColorStop(0.2, 'rgba(217,108,117,0)');
      haze.addColorStop(0.5, 'rgba(217,108,117,0.3)');
      haze.addColorStop(0.8, 'rgba(217,108,117,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(60, 240, 250, 212);
      const sr = rng(s.starSeed);
      ctx.fillStyle = DUSK.moon;
      for (let i = 0; i < 150; i++) {
        ctx.globalAlpha = 0.3 + sr() * 0.6;
        ctx.beginPath();
        ctx.arc(76 + sr() * 220, 80 + sr() * 370, 0.4 + sr() * 0.8, 0, TAU);
        ctx.fill();
      }
      for (const [k, d, c] of s.band) {
        ctx.globalAlpha = 0.3 + c * 0.5;
        ctx.fillStyle = c > 0.85 ? DUSK.apricot : DUSK.moon;
        ctx.beginPath();
        ctx.arc(78 + k * 216 + d * 26, 452 - k * 200 + d * 26, 0.4 + c * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // light from the sun behind, caught along the edge of the fur
      body();
      ctx.strokeStyle = 'rgba(217,108,117,0.55)';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = DUSK.moon;
      for (const [x, y, z] of s.big) {
        if (Math.abs(x - 186) > 52 && Math.abs(x - 186) < 84) twinkle(ctx, x, y, z);
      }
      // ears
      for (const m of [-1, 1]) {
        ctx.fillStyle = vgrad(ctx, 88, 140, [[0, DUSK.rose], [1, DUSK.violet]]);
        ctx.beginPath();
        ctx.moveTo(186 + m * 69, 91);
        ctx.quadraticCurveTo(186 + m * 52, 100, 186 + m * 43, 116);
        ctx.quadraticCurveTo(186 + m * 58, 122, 186 + m * 72, 138);
        ctx.quadraticCurveTo(186 + m * 74, 112, 186 + m * 69, 91);
        ctx.fill();
      }

      // eyes: two full moons, watching the milk or your cursor
      const lookX = p.active ? p.x / u + x0 : 66;
      const lookY = p.active ? p.y / u + y0 : 346;
      for (const m of [-1, 1]) {
        const ex = 186 + m * 36;
        const ey = 174;
        const glow = ctx.createRadialGradient(ex, ey, 14, ex, ey, 42);
        glow.addColorStop(0, 'rgba(255,244,220,0.42)');
        glow.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, ey, 42, 0, TAU);
        ctx.fill();
        ctx.save();
        ctx.beginPath(); // the lids: an almond, tilted up at the outer corner
        ctx.moveTo(ex - m * 23, ey + 7);
        ctx.quadraticCurveTo(ex - m * 5, ey - 27, ex + m * 25, ey - 11);
        ctx.quadraticCurveTo(ex + m * 17, ey + 27, ex - m * 23, ey + 7);
        ctx.clip();
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(ex - 30, ey - 30, 60, 60);
        ctx.fillStyle = 'rgba(181,101,79,0.3)';
        for (const [q, a, z] of s.craters.slice(m < 0 ? 0 : 5, m < 0 ? 5 : 10)) {
          ctx.beginPath();
          ctx.arc(ex + Math.cos(a) * 21 * q, ey + Math.sin(a) * 18 * q, z * 20, 0, TAU);
          ctx.fill();
        }
        const dx = lookX - ex;
        const dy = lookY - ey;
        const reach = Math.min(1, Math.hypot(dx, dy) / 90) / (Math.hypot(dx, dy) || 1);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.ellipse(ex + dx * reach * 9, ey - 1 + dy * reach * 4, 5.4, 13.5, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(ex + dx * reach * 9 + 1.6, ey - 7 + dy * reach * 4, 1.7, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      // nose, mouth, whiskers
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(179, 202);
      ctx.quadraticCurveTo(186, 199, 193, 202);
      ctx.quadraticCurveTo(191, 208, 186, 210);
      ctx.quadraticCurveTo(181, 208, 179, 202);
      ctx.fill();
      ctx.strokeStyle = DUSK.rose;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(172, 217);
      ctx.quadraticCurveTo(182, 224, 186, 215);
      ctx.quadraticCurveTo(190, 224, 200, 217);
      ctx.moveTo(186, 210);
      ctx.lineTo(186, 215);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,220,0.85)';
      ctx.lineWidth = 1.1;
      for (const m of [-1, 1]) {
        for (const [a, b] of [[206, 200], [211, 212], [216, 224]]) {
          ctx.beginPath();
          ctx.moveTo(186 + m * 28, a);
          ctx.quadraticCurveTo(186 + m * 50, a - 3, 186 + m * 72, b);
          ctx.stroke();
        }
      }

      // collar, and the sun for a bell
      ctx.strokeStyle = DUSK.rose;
      ctx.lineWidth = 8;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(129.5, 249);
      ctx.quadraticCurveTo(186, 277, 242.5, 249);
      ctx.stroke();
      ctx.lineCap = 'round';
      const warm = ctx.createRadialGradient(186, 275, 6, 186, 275, 44);
      warm.addColorStop(0, 'rgba(242,166,90,0.6)');
      warm.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(142, 231, 88, 88);
      ctx.fillStyle = DUSK.apricot;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(186 + Math.cos(a - 0.17) * 13, 275 + Math.sin(a - 0.17) * 13);
        ctx.lineTo(186 + Math.cos(a) * 19, 275 + Math.sin(a) * 19);
        ctx.lineTo(186 + Math.cos(a + 0.17) * 13, 275 + Math.sin(a + 0.17) * 13);
        ctx.fill();
      }
      ctx.fillStyle = vgrad(ctx, 263, 287, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.arc(186, 275, 11.5, 0, TAU);
      ctx.fill();

      // the only constellation it knows
      const fish = [[142, 336], [160, 321], [184, 318], [208, 330], [231, 317], [228, 351], [208, 339], [184, 353], [160, 350], [142, 336]];
      ctx.strokeStyle = 'rgba(127,183,190,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      fish.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      fish.forEach(([x, y], i) => twinkle(ctx, x, y, i % 3 ? 4.4 : 6));
      ctx.beginPath();
      ctx.arc(158, 333, 1.7, 0, TAU);
      ctx.fill();

      // the town at its feet
      let n = 0;
      const house = (x: number, bw: number, y: number, roof: number, wall: string, tiles: string, cols: number) => {
        ctx.fillStyle = wall;
        ctx.fillRect(x, y, bw, 452 - y);
        ctx.fillStyle = tiles;
        ctx.beginPath();
        if (roof > 0) {
          ctx.moveTo(x - 4, y + 1);
          ctx.lineTo(x + bw / 2, y - roof);
          ctx.lineTo(x + bw + 4, y + 1);
        } else {
          ctx.rect(x - 3, y - 4, bw + 6, 5);
        }
        ctx.fill();
        const gap = bw / cols;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < cols; c++) {
            const on = s.lit[n++ % 60] > 0.38;
            ctx.fillStyle = on ? DUSK.apricot : 'rgba(18,11,25,0.55)';
            ctx.beginPath();
            ctx.roundRect(x + gap * (c + 0.5) - 3, y + 10 + r * 17, 6, 9, [3, 3, 0, 0]);
            ctx.fill();
          }
        }
      };
      house(x0 - 6, 48 - x0, 398, 20, DUSK.clay, DUSK.violet, 2);
      house(112, 36, 412, 20, DUSK.clay, DUSK.night, 2);
      house(196, 42, 404, 24, DUSK.clay, DUSK.night, 2);
      house(276, 40, 402, 22, DUSK.clay, DUSK.night, 2);
      house(40, 58, 386, 0, '#6b3a4e', DUSK.night, 3);
      house(146, 46, 424, 18, '#6b3a4e', DUSK.rose, 3);
      house(236, 44, 420, 20, '#6b3a4e', DUSK.rose, 3);
      house(314, x1 - 306, 410, 22, '#6b3a4e', DUSK.rose, 3);
      house(94, 28, 432, 14, DUSK.night, DUSK.violet, 2);
      house(190, 48, 438, 14, DUSK.night, DUSK.violet, 3);
      ctx.fillStyle = DUSK.night;
      ctx.fillRect(86, 368, 8, 15);
      ctx.fillRect(84, 366, 12, 4);

      // someone who thought to bring milk
      ctx.save();
      ctx.translate(58, 382);
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-3, -12);
      ctx.lineTo(-3.4, -1.5);
      ctx.moveTo(3.4, -12);
      ctx.lineTo(3.8, -1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.lineTo(4.4, -32);
      ctx.quadraticCurveTo(5.4, -20, 9, -10);
      ctx.quadraticCurveTo(0, -7, -8.6, -10);
      ctx.quadraticCurveTo(-5.4, -20, -4, -32);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(3, -29.5);
      ctx.lineTo(11, -34);
      ctx.lineTo(13, -43);
      ctx.moveTo(-1, -29.5);
      ctx.lineTo(5, -36);
      ctx.lineTo(7, -43);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-1.6, -38, 5.8, 0, TAU);
      ctx.arc(-8.2, -38.6, 3.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(-5, -33.4);
      ctx.lineTo(4.6, -33.4);
      ctx.lineTo(4.6, -30);
      ctx.lineTo(-4, -30);
      ctx.quadraticCurveTo(-11, -26, -17, -29);
      ctx.quadraticCurveTo(-11, -31, -5, -33.4);
      ctx.fill();
      ctx.fillStyle = DUSK.sky;
      ctx.beginPath();
      ctx.moveTo(1, -50);
      ctx.quadraticCurveTo(3, -42, 10, -42);
      ctx.quadraticCurveTo(17, -42, 19, -50);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.ellipse(10, -50, 9, 2.4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    },
  },
  {
    id: 'moon-garden',
    label: 'The moon garden: under a moonless night a gardener in a wide hat waters a row of seedlings with stars, and each stalk down the row carries a riper moon than the last, a sprout, a crescent, a half, and at the end one full moon bending its stem; a scarecrow with the setting sun for a head minds the field, a wheelbarrow holds the harvest, and one moon that nobody picked has floated off with its leaves still on',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: Array.from({ length: 8 }, () => r() * 6),
      far: [0, 1].map((row) => Array.from({ length: 22 }, (_, i) => [i + r() * 0.35, 0.12 + r() * 0.88, 0.75 + r() * 0.4, r() * 6, row])),
      drops: Array.from({ length: 20 }, (_, i) => [i / 20, r() - 0.5, r()]),
      craters: Array.from({ length: 30 }, (_, i) => [0.2 + r() * 0.62, i * 1.26 + r() * 0.5, 0.08 + r() * 0.11]),
      flies: Array.from({ length: 16 }, () => [r(), r(), r() * 6]),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 742 x 451 sheet, kept whole at any tile shape
      const u = Math.min(w / 742, h / 451);
      const left = (w - 742 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const x1 = x0 + w / u;
      const y0 = -top / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const W = x1 - x0;

      ctx.fillStyle = vgrad(ctx, y0, 304, [[0, DUSK.ink], [0.4, DUSK.night], [0.7, DUSK.violet], [0.9, DUSK.rose], [1, DUSK.apricot]]);
      ctx.fillRect(x0, y0, W, 452 - y0);
      ctx.save();
      ctx.translate(x0, y0);
      stars(ctx, W, 200 - y0, 210, rng(s.starSeed));
      ctx.restore();

      const glow = (x: number, y: number, r: number, a: number, rgb = '255,244,220') => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      const moonAt = (r: number, k: number, id: number) => {
        ctx.fillStyle = DUSK.violet;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        if (k >= 1) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
        } else phaseMoon(ctx, r, k);
        if (r < 14) return;
        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(181,101,79,0.26)';
        for (const [q, a, z] of s.craters.slice(id * 5, id * 5 + 5)) {
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * q, Math.sin(a) * r * q, z * r * 1.3, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      };
      const leaf = (x: number, y: number, len: number, a: number, fill: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.4, -len * 0.36, len, 0);
        ctx.quadraticCurveTo(len * 0.45, len * 0.24, 0, 0);
        ctx.fill();
        ctx.restore();
      };

      // hills, then the field with its furrows running to one point
      ridge(ctx, x1, 310, 292, 8, 0.012, s.ph[0], DUSK.violet);
      if (x0 < 0) {
        ctx.fillStyle = DUSK.violet;
        ctx.fillRect(x0, 292, -x0, 20);
      }
      ctx.fillStyle = vgrad(ctx, 304, 451, [[0, '#6a3f6b'], [0.35, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(x0, 304, W, 148);
      for (let i = -24; i <= 24; i++) {
        ctx.fillStyle = 'rgba(18,11,25,0.34)';
        ctx.beginPath();
        ctx.moveTo(371 + i * 9, 304);
        ctx.lineTo(371 + i * 9 + 3.6, 304);
        ctx.lineTo(371 + (i + 0.4) * 78, 452);
        ctx.lineTo(371 + i * 78, 452);
        ctx.fill();
      }

      // the rest of the crop, far off
      const rows: [number, number, number][] = [[318, 40, 0.24], [340, 66, 0.4]];
      rows.forEach(([gy, gap, z], ri) => {
        for (const [i, k, tall, ph] of s.far[ri]) {
          const x = x0 - 10 + i * gap;
          if (x > x1 + 20) continue;
          const H = 104 * z * tall;
          const mx = x + Math.sin(t * 0.8 + ph) * 3 * z;
          ctx.strokeStyle = '#4c6f80';
          ctx.lineWidth = 5 * z;
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.quadraticCurveTo(x - 6 * z, gy - H * 0.5, mx, gy - H);
          ctx.stroke();
          leaf(x, gy - H * 0.3, 26 * z, -0.5, '#4c6f80');
          leaf(x, gy - H * 0.3, 26 * z, Math.PI + 0.5, '#4c6f80');
          const R = 27 * z;
          glow(mx, gy - H - R * 0.6, R * 3, 0.24 * k);
          ctx.save();
          ctx.translate(mx, gy - H - R * 0.6);
          ctx.rotate(0.35);
          moonAt(R, k > 0.9 ? 1 : k, 0);
          ctx.restore();
        }
      });

      // the scarecrow, with the evening for a head
      const sx = 668;
      const sway = Math.sin(t * 0.9) * 0.03;
      ctx.save();
      ctx.translate(sx, 366);
      ctx.rotate(sway);
      glow(0, -98, 74, 0.6, '242,166,90');
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -84);
      ctx.moveTo(-42, -66);
      ctx.lineTo(42, -66);
      ctx.stroke();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // coat with ragged hem
      ctx.moveTo(-34, -72);
      ctx.lineTo(34, -72);
      ctx.lineTo(35, -57);
      ctx.lineTo(13, -57);
      ctx.lineTo(18, -18);
      ctx.lineTo(10, -24);
      ctx.lineTo(4, -15);
      ctx.lineTo(-3, -23);
      ctx.lineTo(-10, -15);
      ctx.lineTo(-17, -22);
      ctx.lineTo(-13, -57);
      ctx.lineTo(-35, -57);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.roundRect(-10, -79, 20, 7, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -76);
      ctx.quadraticCurveTo(20, -70 + Math.sin(t * 2) * 2, 27, -52 + Math.sin(t * 2.2) * 3);
      ctx.lineTo(19, -50 + Math.sin(t * 2.2) * 3);
      ctx.quadraticCurveTo(13, -64, 2, -73);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + t * 0.08;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * 19, -98 + Math.sin(a - 0.15) * 19);
        ctx.lineTo(Math.cos(a) * 28, -98 + Math.sin(a) * 28);
        ctx.lineTo(Math.cos(a + 0.15) * 19, -98 + Math.sin(a + 0.15) * 19);
        ctx.fill();
      }
      ctx.fillStyle = vgrad(ctx, -117, -79, [[0, DUSK.moon], [0.6, DUSK.apricot], [1, DUSK.rose]]);
      ctx.beginPath();
      ctx.arc(0, -98, 18.5, 0, TAU);
      ctx.fill();
      // a bird that is not afraid of it
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.moveTo(-42, -72);
      ctx.quadraticCurveTo(-44, -84, -34, -83);
      ctx.quadraticCurveTo(-30, -87, -27, -82);
      ctx.lineTo(-22.5, -80);
      ctx.lineTo(-27, -78.5);
      ctx.quadraticCurveTo(-28, -72, -37, -72);
      ctx.lineTo(-50, -68);
      ctx.fill();
      ctx.restore();

      // one that nobody picked in time
      const fx = 318 + Math.sin(t * 0.23) * 16;
      const fy = 84 + Math.sin(t * 0.41) * 7;
      glow(fx, fy, 110, 0.34);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(Math.sin(t * 0.35) * 0.1);
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.bezierCurveTo(-3, 48, 9, 58, 3 + Math.sin(t) * 3, 80);
      ctx.stroke();
      leaf(2, 52, 21, 0.45 + Math.sin(t * 1.1) * 0.08, DUSK.sky);
      leaf(4, 62, 17, Math.PI - 0.45, DUSK.sky);
      moonAt(30, 1, 5);
      leaf(0, 32, 19, -2.5, DUSK.sky);
      leaf(0, 32, 19, -0.64, DUSK.sky);
      ctx.restore();

      // the front row, riper to the right
      const crop: [number, number, number, number, number][] = [
        [228, 398, 24, 7, 0.16],
        [302, 394, 74, 17, 0.2],
        [380, 400, 116, 25, 0.5],
        [464, 395, 156, 33, 0.78],
        [556, 400, 184, 45, 1],
      ];
      ctx.fillStyle = 'rgba(18,11,25,0.5)';
      ctx.beginPath();
      ctx.moveTo(196, 410);
      ctx.bezierCurveTo(240, 388, 560, 386, 604, 410);
      ctx.bezierCurveTo(560, 420, 240, 420, 196, 410);
      ctx.fill();
      crop.forEach(([x, gy, H, R, k], i) => {
        const push = p.active ? Math.max(-1, Math.min(1, (x - ((p.x - left) / u)) / 120)) * Math.max(0, 1 - Math.abs(x - (p.x - left) / u) / 160) * 12 : 0;
        const lean = Math.sin(t * 0.7 + s.ph[i]) * (2 + H * 0.02) + push + (i === 4 ? 12 : 3);
        const hx = x + lean;
        const hy = gy - H;
        ctx.save();
        ctx.translate(x, gy + 3);
        ctx.scale(1, 0.2);
        glow(0, 0, 26 + R * 2, 0.4 * Math.max(k, 0.3));
        ctx.restore();
        ctx.strokeStyle = DUSK.sky;
        ctx.lineWidth = 2.6 + i * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x - 9, gy - H * 0.4, x - 5, gy - H * 0.75, hx, hy);
        ctx.stroke();
        if (i > 0) {
          for (let j = 0; j < i + 1; j++) {
            const f = 0.14 + j * 0.17;
            const m = j % 2 ? 1 : -1;
            const len = 19 + i * 4 - j * 3;
            const n = 1 - f; // on the stem's own curve
            const bx = n * n * n * x + 3 * n * n * f * (x - 9) + 3 * n * f * f * (x - 5) + f * f * f * hx;
            const by = gy - H * (1.2 * n * n * f + 2.25 * n * f * f + f * f * f);
            leaf(bx, by, len, m > 0 ? -0.45 + Math.sin(t + j) * 0.05 : Math.PI + 0.45 + Math.sin(t + j) * 0.05, j % 2 ? DUSK.sky : '#5a8d98');
          }
        } else {
          leaf(x, gy - 9, 14, -0.5, DUSK.sky);
          leaf(x, gy - 9, 14, Math.PI + 0.5, DUSK.sky);
        }
        const cy = hy - R * 0.82;
        glow(hx, cy, R * 3.1, 0.18 + k * 0.26);
        ctx.save();
        ctx.translate(hx, cy);
        ctx.rotate(lean * 0.008);
        ctx.save();
        ctx.rotate(0.3);
        moonAt(R, k, i);
        ctx.restore();
        // sepals cupping it
        const z = 6 + R * 0.62;
        leaf(0, R * 0.98, z, -2.55, DUSK.sky);
        leaf(0, R * 0.98, z, -0.59, DUSK.sky);
        leaf(0, R * 1.02, z * 0.7, -Math.PI / 2, '#5a8d98');
        ctx.restore();
        ctx.fillStyle = DUSK.ink; // turned soil
        ctx.beginPath();
        ctx.ellipse(x, gy + 4, 15 + i * 2, 5, 0, Math.PI, 0);
        ctx.ellipse(x, gy + 4, 15 + i * 2, 3, 0, 0, Math.PI);
        ctx.fill();
      });

      // the gardener
      const gx = 112;
      const gy = 402;
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.beginPath();
      ctx.ellipse(gx + 4, gy + 2, 40, 5, 0, 0, TAU);
      ctx.fill();
      const tip = 0.3 + Math.sin(t * 0.8) * 0.05;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 10;
      ctx.beginPath(); // legs, boots
      ctx.moveTo(-6, -40);
      ctx.lineTo(-9, -5);
      ctx.moveTo(6, -40);
      ctx.lineTo(10, -5);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-14, -9, 18, 10, [3, 6, 2, 2]);
      ctx.roundRect(5, -9, 18, 10, [3, 6, 2, 2]);
      ctx.fill();
      ctx.beginPath(); // smock
      ctx.moveTo(-9, -80);
      ctx.quadraticCurveTo(2, -85, 11, -79);
      ctx.quadraticCurveTo(13, -58, 19, -32);
      ctx.quadraticCurveTo(2, -26, -17, -32);
      ctx.quadraticCurveTo(-12, -58, -9, -80);
      ctx.fill();
      ctx.fillStyle = DUSK.clay; // apron
      ctx.beginPath();
      ctx.moveTo(4, -66);
      ctx.lineTo(12.6, -66);
      ctx.quadraticCurveTo(14, -52, 18.4, -35);
      ctx.quadraticCurveTo(12, -31, 4, -31);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath(); // head, plait
      ctx.arc(3, -92, 10, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-5, -90);
      ctx.quadraticCurveTo(-15, -82, -13, -66);
      ctx.stroke();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.arc(-13, -67, 3, 0, TAU);
      ctx.roundRect(-7, -84, 17, 6, 3);
      ctx.fill();
      ctx.save(); // hat
      ctx.translate(3, -98);
      ctx.rotate(0.1);
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.ellipse(0, 0, 23, 5, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(-10, -15, 0, -15);
      ctx.quadraticCurveTo(10, -15, 11, 0);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.moveTo(-11.2, -4);
      ctx.quadraticCurveTo(0, -1, 11.2, -4);
      ctx.lineTo(11.2, 0);
      ctx.quadraticCurveTo(0, 3, -11.2, 0);
      ctx.fill();
      ctx.restore();
      // the can
      ctx.save();
      ctx.translate(50, -58);
      ctx.rotate(tip);
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, 2, 12, Math.PI, 0);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, 18);
      ctx.lineTo(36, -2);
      ctx.stroke();
      ctx.fillStyle = vgrad(ctx, 0, 27, [[0, DUSK.apricot], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(-14, 1);
      ctx.lineTo(14, 1);
      ctx.lineTo(17, 27);
      ctx.lineTo(-17, 27);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      twinkle(ctx, 0, 14, 7);
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.moveTo(32, -7);
      ctx.lineTo(41, 3);
      ctx.lineTo(45, -6);
      ctx.lineTo(39, -13);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 6.5;
      ctx.beginPath(); // arms
      ctx.moveTo(6, -76);
      ctx.lineTo(24, -60);
      ctx.lineTo(50, -67);
      ctx.moveTo(0, -75);
      ctx.lineTo(17, -48);
      ctx.lineTo(36, -44);
      ctx.stroke();
      ctx.restore();
      // starlight, poured
      const rx = gx + 50 + 43 * Math.cos(tip) + 5 * Math.sin(tip);
      const ry = gy - 58 + 43 * Math.sin(tip) - 5 * Math.cos(tip);
      for (const [k0, v, c] of s.drops) {
        const k = (k0 + t * 0.55) % 1;
        ctx.globalAlpha = Math.min(1, k * 8, (1 - k) * 6);
        ctx.fillStyle = c > 0.7 ? DUSK.apricot : DUSK.moon;
        twinkle(ctx, rx + k * (18 + v * 20) + v * 7, ry + k * 8 + k * k * (gy - ry - 14), 2.6 + c * 2.8);
      }
      ctx.globalAlpha = 1;

      // the harvest
      ctx.save();
      ctx.translate(664, 420);
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      ctx.beginPath();
      ctx.ellipse(4, 14, 62, 6, 0, 0, TAU);
      ctx.fill();
      glow(-4, -30, 52, 0.3);
      for (const [mx, my, r, k, id] of [[-20, -32, 15, 1, 1], [14, -31, 14, 1, 2], [-3, -46, 14, 0.62, 3]]) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(0.3);
        moonAt(r, k, id);
        ctx.restore();
      }
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.lineTo(22, -8);
      ctx.lineTo(62, -24);
      ctx.moveTo(24, -8);
      ctx.lineTo(30, 11);
      ctx.stroke();
      ctx.fillStyle = vgrad(ctx, -30, -4, [[0, DUSK.rose], [1, DUSK.clay]]);
      ctx.beginPath();
      ctx.moveTo(-46, -30);
      ctx.lineTo(38, -30);
      ctx.lineTo(24, -5);
      ctx.lineTo(-26, -5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,220,0.4)';
      ctx.fillRect(-46, -30, 84, 2);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(-32, 3, 11.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.arc(-32, 3, 4, 0, TAU);
      ctx.fill();
      ctx.restore();

      // fireflies
      ctx.fillStyle = DUSK.apricot;
      for (const [a, b, ph] of s.flies) {
        ctx.globalAlpha = Math.max(0, Math.sin(t * 1.3 + ph * 2)) * 0.9;
        ctx.beginPath();
        ctx.arc(x0 + a * W + Math.sin(t * 0.4 + ph) * 14, 330 + b * 100 + Math.cos(t * 0.5 + ph) * 8, 1.7, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  },
];

// A telephone handset lying along the x axis, cups facing down.
function handset(ctx: CanvasRenderingContext2D, len: number, color: string) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = len * 0.17;
  ctx.beginPath();
  ctx.moveTo(-len * 0.4, 0);
  ctx.quadraticCurveTo(0, -len * 0.34, len * 0.4, 0);
  ctx.stroke();
  for (const m of [-1, 1]) {
    ctx.save();
    ctx.translate(m * len * 0.42, len * 0.06);
    ctx.rotate(m * 0.35);
    ctx.beginPath();
    ctx.roundRect(-len * 0.15, -len * 0.09, len * 0.3, len * 0.2, len * 0.06);
    ctx.fill();
    ctx.restore();
  }
}

const LAUNDRY_PIECES: Piece[] = [
  {
    id: 'sky-laundry',
    label: 'Laundry day for the skies: four washing machines stand in a row on the dunes and the sky above them is blank paper, with only dotted outlines where the sun, the moon and a cloud belong, because every sky is in the wash; one drum turns a blue noon, one a sunset, one a thunderstorm, and from the last a small figure pulls out a long wet night full of stars and folds it into a basket, while a cat sleeps on the warm lid and the suds drift off with little evenings inside them',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      ph: Array.from({ length: 4 }, () => r() * 6),
      spin: Array.from({ length: 3 }, () => r() * 6),
      suds: Array.from({ length: 24 }, (_, i) => [i / 24, r(), r(), r() * 6]),
      cloth: Array.from({ length: 46 }, () => [r(), r(), r()]),
      rain: Array.from({ length: 22 }, () => [r() * 2 - 1, r()]),
      marks: Array.from({ length: 11 }, (_, i) => [(i + 0.2 + r() * 0.6) / 11, r(), 3 + r() * 3]),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 742 x 451 sheet, kept whole at any tile shape
      const u = Math.min(w / 742, h / 451);
      const left = (w - 742 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const x1 = x0 + w / u;
      const y0 = -top / u;
      const W = x1 - x0;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // the sky, washed out
      ctx.fillStyle = vgrad(ctx, y0, 312, [[0, DUSK.sand], [0.55, DUSK.moon], [1, DUSK.moon]]);
      ctx.fillRect(x0, y0, W, 452 - y0);

      // where everything goes back
      ctx.strokeStyle = 'rgba(181,101,79,0.6)';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([1, 5.5]);
      ctx.beginPath();
      ctx.arc(140, 92, 37, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(140 + Math.cos(a) * 46, 92 + Math.sin(a) * 46);
        ctx.lineTo(140 + Math.cos(a) * 59, 92 + Math.sin(a) * 59);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(612, 84, 38, 0.62, 4.62);
      ctx.quadraticCurveTo(582, 92, 643, 106);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(322, 104);
      ctx.arc(326, 88, 17, 2.1, 4.9);
      ctx.arc(352, 70, 24, 3.4, 6.0);
      ctx.arc(384, 85, 19, 4.7, 7.6);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1.2;
      for (const [a, b, z] of s.marks) {
        const mx = 20 + a * 702;
        const my = 24 + b * 130;
        if (Math.hypot(mx - 140, my - 92) < 72 || Math.hypot(mx - 612, my - 84) < 54 || (mx > 296 && mx < 416 && my > 34 && my < 116)) continue;
        ctx.beginPath();
        ctx.moveTo(mx - z, my);
        ctx.lineTo(mx + z, my);
        ctx.moveTo(mx, my - z);
        ctx.lineTo(mx, my + z);
        ctx.stroke();
      }

      // dunes, still carrying the colour the sky has lost
      ctx.save();
      ctx.translate(x0, 0);
      ridge(ctx, W, 452, 288, 9, 0.011, s.ph[0], '#e8b48c');
      ridge(ctx, W, 452, 308, 8, 0.014, s.ph[1], DUSK.rose);
      ridge(ctx, W, 452, 336, 5, 0.012, s.ph[2], vgrad(ctx, 330, 451, [[0, DUSK.clay], [1, '#7d4450']]));
      ctx.restore();

      const top0 = 214;
      const base = 384;
      const MW = 124;
      const machines: [number, string, string][] = [
        [66, DUSK.rose, '#b8525f'],
        [200, DUSK.violet, '#2d1f47'],
        [334, DUSK.sky, '#5a8d98'],
        [468, DUSK.apricot, '#cf8147'],
      ];
      // one long shadow for the row
      ctx.fillStyle = 'rgba(18,11,25,0.3)';
      ctx.beginPath();
      ctx.moveTo(66, base + 3);
      ctx.lineTo(592, base + 3);
      ctx.lineTo(558, base + 28);
      ctx.lineTo(12, base + 28);
      ctx.fill();

      const R = 43;
      const cy = 316;
      machines.forEach(([mx, body, shade], i) => {
        // each one shivers on its own spin
        const buzz = i < 3 ? Math.sin(t * 19 + i * 2) * 0.45 : 0;
        const cx = mx + MW / 2;
        ctx.save();
        ctx.translate(buzz, 0);
        ctx.fillStyle = DUSK.ink;
        ctx.fillRect(mx + 10, base - 4, 16, 9);
        ctx.fillRect(mx + MW - 26, base - 4, 16, 9);
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(mx, top0, MW, base - top0, 8);
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = shade;
        ctx.fillRect(mx + MW - 13, top0, 13, base - top0);
        ctx.fillRect(mx, base - 12, MW, 12);
        ctx.fillStyle = 'rgba(255,244,220,0.32)';
        ctx.fillRect(mx, top0, MW, 4);
        ctx.fillStyle = shade;
        ctx.fillRect(mx, top0 + 37, MW, 2);
        ctx.restore();
        // soap drawer, lamps, and a dial that is the moon counting the cycle
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.roundRect(mx + 11, top0 + 13, 36, 15, 3);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.roundRect(mx + 22, top0 + 18, 14, 3.4, 1.7);
        ctx.fill();
        for (let j = 0; j < 3; j++) {
          ctx.globalAlpha = i < 3 && Math.floor(t * 1.5 + i) % 3 === j ? 1 : 0.35;
          ctx.beginPath();
          ctx.arc(mx + 60 + j * 9, top0 + 20.5, 2.3, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(mx + 99, top0 + 20.5);
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        const phase = i === 3 ? 1 : (t * 0.03 + 0.2 + i * 0.27) % 1;
        if (phase > 0.97) {
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, TAU);
          ctx.fill();
        } else phaseMoon(ctx, 8, phase);
        ctx.restore();

        // porthole
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, R + 11, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(cx, cy, R + 9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(cx, cy, R + 3, 0, TAU);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.clip();
        ctx.translate(cx, cy);
        if (i < 3) {
          ctx.save();
          ctx.rotate(s.spin[i] + t * [0.55, -0.4, 0.75][i]);
          if (i === 0) {
            ctx.fillStyle = vgrad(ctx, -R, R, [[0, '#5a9fae'], [0.55, DUSK.sky], [1, DUSK.moon]]);
            ctx.fillRect(-R, -R, R * 2, R * 2);
            cloud(ctx, -7, -14, 14, DUSK.moon, 1);
            cloud(ctx, 19, 17, 9, DUSK.moon, 0.95);
            ctx.strokeStyle = DUSK.violet;
            ctx.lineWidth = 1.8;
            for (const [bx, by] of [[-22, 14], [-10, 22]]) {
              ctx.beginPath();
              ctx.moveTo(bx - 6, by - 3);
              ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
              ctx.quadraticCurveTo(bx + 3, by - 4, bx + 6, by - 3);
              ctx.stroke();
            }
          } else if (i === 1) {
            ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.violet], [0.3, DUSK.rose], [0.62, DUSK.apricot], [0.63, DUSK.violet], [1, DUSK.night]]);
            ctx.fillRect(-R, -R, R * 2, R * 2);
            ctx.fillStyle = DUSK.moon;
            ctx.beginPath();
            ctx.arc(0, R * 0.26, 18, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = DUSK.apricot;
            for (let j = 0; j < 4; j++) ctx.fillRect(-15 + j * 4, R * 0.26 + 4 + j * 6, 30 - j * 8, 2);
          } else {
            ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.night], [1, DUSK.violet]]);
            ctx.fillRect(-R, -R, R * 2, R * 2);
            ctx.strokeStyle = DUSK.sky;
            ctx.lineWidth = 1.4;
            for (const [a, b] of s.rain) {
              const ry = -4 + ((b + t * 0.9) % 1) * 48;
              ctx.beginPath();
              ctx.moveTo(a * 30, ry);
              ctx.lineTo(a * 30 - 2, ry + 6);
              ctx.stroke();
            }
            const flash = Math.sin(t * 1.7) > 0.55;
            ctx.fillStyle = flash ? DUSK.moon : DUSK.apricot;
            ctx.beginPath();
            ctx.moveTo(4, -8);
            ctx.lineTo(-8, 13);
            ctx.lineTo(0, 13);
            ctx.lineTo(-5, 31);
            ctx.lineTo(12, 7);
            ctx.lineTo(3, 7);
            ctx.lineTo(11, -8);
            ctx.fill();
            cloud(ctx, 0, -14, 18, flash ? DUSK.moon : DUSK.sand, 1);
          }
          ctx.restore();
          // suds settle at the bottom whatever the sky is doing
          ctx.fillStyle = 'rgba(255,244,220,0.88)';
          for (let j = 0; j < 11; j++) {
            ctx.beginPath();
            ctx.arc(-R + 4 + j * 8, R - 5 - Math.abs(j - 5) * 1.7 + Math.sin(t * 2.4 + j * 1.9 + i) * 1.8, 6.5 + (j % 3) * 1.7, 0, TAU);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,244,220,0.6)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, R - 8, 3.5, 4.35);
          ctx.stroke();
        } else {
          ctx.fillStyle = vgrad(ctx, -R, R, [[0, DUSK.ink], [1, DUSK.night]]);
          ctx.fillRect(-R, -R, R * 2, R * 2);
          ctx.fillStyle = 'rgba(127,183,190,0.35)';
          for (let a = 0; a < 3; a++) for (let j = 0; j < 14; j++) {
            const q = (j / 14) * TAU + a * 0.2;
            ctx.beginPath();
            ctx.arc(Math.cos(q) * (14 + a * 10), Math.sin(q) * (14 + a * 10), 1.3, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
        ctx.restore();
      });

      // the last door, swung open on its hinge
      ctx.save();
      ctx.translate(470, cy);
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, R + 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#a9d4d6';
      ctx.beginPath();
      ctx.ellipse(-1.5, 0, 9, R, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,220,0.7)';
      ctx.beginPath();
      ctx.ellipse(-4, -12, 2, 18, 0.08, 0, TAU);
      ctx.fill();
      ctx.restore();

      // the basket, back half first
      const bx = 632;
      const by = 412;
      ctx.fillStyle = 'rgba(18,11,25,0.32)';
      ctx.beginPath();
      ctx.ellipse(bx + 16, by + 2, 84, 8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#7d4450';
      ctx.beginPath();
      ctx.ellipse(bx, by - 42, 42, 9, 0, 0, TAU);
      ctx.fill();

      // the figure
      const tug = Math.sin(t * 1.1);
      const hx = 645 + tug * 3;
      const hy = 292 - tug * 2;
      ctx.save();
      ctx.translate(692, 412);
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-4, -46);
      ctx.lineTo(-10, -5);
      ctx.moveTo(8, -46);
      ctx.lineTo(13, -5);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-24, -9, 20, 10, [6, 3, 2, 2]);
      ctx.roundRect(0, -9, 20, 10, [6, 3, 2, 2]);
      ctx.fill();
      ctx.rotate(0.04 + tug * 0.012);
      ctx.beginPath(); // coat
      ctx.moveTo(-9, -106);
      ctx.quadraticCurveTo(4, -111, 14, -104);
      ctx.quadraticCurveTo(18, -72, 25, -36);
      ctx.quadraticCurveTo(4, -30, -19, -37);
      ctx.quadraticCurveTo(-12, -70, -9, -106);
      ctx.fill();
      ctx.beginPath(); // head and bun
      ctx.arc(0, -121, 13, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, -134, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath(); // headscarf knot, collar
      ctx.roundRect(-10, -111, 23, 8, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, -108);
      ctx.quadraticCurveTo(24, -104 + Math.sin(t * 1.8) * 2, 32, -88 + Math.sin(t * 2) * 3);
      ctx.lineTo(23, -85 + Math.sin(t * 2) * 3);
      ctx.quadraticCurveTo(17, -98, 5, -102);
      ctx.fill();
      ctx.restore();

      // the night, coming out wet: drum, hands, basket
      const sag = 352 + Math.sin(t * 0.9) * 4;
      const cloth = () => {
        ctx.beginPath();
        ctx.moveTo(500, 301);
        ctx.bezierCurveTo(536, 290, 556, 330, 592, 322);
        ctx.bezierCurveTo(616, 316, 624, 298, hx - 6, hy - 6);
        ctx.quadraticCurveTo(hx + 6, hy - 8, hx + 9, hy + 6);
        ctx.bezierCurveTo(672, 322, 652, 344, 667, 376);
        ctx.lineTo(601, 376);
        ctx.bezierCurveTo(594, 366, 606, 356, 597, sag + 6);
        ctx.bezierCurveTo(572, sag + 14, 540, sag + 4, 514, 350);
        ctx.quadraticCurveTo(494, 336, 500, 301);
        ctx.closePath();
      };
      cloth();
      const cg = ctx.createLinearGradient(496, 0, 670, 0);
      cg.addColorStop(0, DUSK.ink);
      cg.addColorStop(0.5, DUSK.night);
      cg.addColorStop(1, DUSK.violet);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (const [a, b, c] of s.cloth) {
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.2 + c * 9));
        ctx.fillStyle = c > 0.8 ? DUSK.apricot : DUSK.moon;
        const qx = 500 + a * 170;
        const qy = 292 + b * 84;
        if (c > 0.72) twinkle(ctx, qx, qy, 3.6);
        else ctx.fillRect(qx, qy, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, 628, 334, 13, 634, 330, 11);
      // folds
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(217,108,117,0.4)';
      for (const k of [0.3, 0.62]) {
        ctx.beginPath();
        ctx.moveTo(500, 301 + k * 46);
        ctx.bezierCurveTo(540, 300 + k * 56, 566, 330 + k * 34, 600, 326 + k * 26);
        ctx.quadraticCurveTo(630, 314 + k * 10, hx, hy);
        ctx.stroke();
      }
      ctx.restore();
      cloth();
      ctx.strokeStyle = DUSK.rose;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // the rubber lip of the drum, in front of the cloth
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(530, cy, R + 6, 1.95, 3.6);
      ctx.stroke();

      // arms over the cloth
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(692, 312);
      ctx.quadraticCurveTo(672, 322, hx + 1, hy + 2);
      ctx.moveTo(696, 316);
      ctx.quadraticCurveTo(686, 342, 659, 332);
      ctx.stroke();

      // the basket, front
      ctx.fillStyle = vgrad(ctx, by - 42, by, [[0, DUSK.sand], [1, DUSK.apricot]]);
      ctx.beginPath();
      ctx.moveTo(bx - 42, by - 42);
      ctx.quadraticCurveTo(bx, by - 26, bx + 42, by - 42);
      ctx.lineTo(bx + 34, by - 2);
      ctx.quadraticCurveTo(bx, by + 6, bx - 34, by - 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(125,68,80,0.55)';
      ctx.lineWidth = 1.6;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * 7.5 - 9, by - 46);
        ctx.lineTo(bx + i * 6 + 8, by + 6);
        ctx.moveTo(bx + i * 7.5 + 9, by - 46);
        ctx.lineTo(bx + i * 6 - 8, by + 6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = DUSK.clay;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 42, by - 42);
      ctx.quadraticCurveTo(bx, by - 26, bx + 42, by - 42);
      ctx.stroke();
      // drips: the stars not wrung out yet
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.45 + i / 4) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = i % 2 ? DUSK.apricot : DUSK.moon;
        twinkle(ctx, 540 + i * 15, sag + 6 + k * k * (402 - sag), 3.6);
      }
      ctx.globalAlpha = 1;

      // suds, each with a small evening in it
      for (const [k0, a, c, ph] of s.suds) {
        const k = (k0 + t * 0.028) % 1;
        const r = 3.5 + c * c * 13;
        let qx = 90 + a * 480 + Math.sin(t * 0.6 + ph) * 12;
        const qy = 206 - k * 220;
        if (p.active) {
          const dx = qx - (p.x - left) / u;
          const near = Math.max(0, 1 - Math.hypot(dx, qy - (p.y - top) / u) / 110);
          qx += Math.sign(dx || 1) * near * 34;
        }
        ctx.save();
        ctx.translate(qx, qy);
        ctx.globalAlpha = Math.min(1, k * 7, (1 - k) * 5);
        ctx.fillStyle = vgrad(ctx, -r, r, [[0, DUSK.violet], [0.5, DUSK.rose], [1, DUSK.apricot]]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, TAU);
        ctx.fill();
        if (r > 7) {
          ctx.fillStyle = DUSK.moon;
          ctx.beginPath();
          ctx.arc(r * 0.2, r * 0.3, r * 0.26, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,244,220,0.85)';
        ctx.lineWidth = Math.max(1, r * 0.13);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.7, 3.4, 4.5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // the cat, on the warm one
      const breath = Math.sin(t * 1.4) * 0.8;
      ctx.save();
      ctx.translate(282, top0);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.bezierCurveTo(-38, -20, -14, -29 - breath, 6, -25 - breath);
      ctx.bezierCurveTo(28, -23, 37, -12, 33, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-26, -10, 13, 10.5, -0.1, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-37, -14);
      ctx.lineTo(-36, -27);
      ctx.lineTo(-27, -19);
      ctx.lineTo(-17, -27);
      ctx.lineTo(-15, -13);
      ctx.fill();
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(28, -4);
      ctx.bezierCurveTo(52, -6, 47, 16, 49 + Math.sin(t * 0.9) * 2.5, 30);
      ctx.stroke();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 1.3;
      for (const ex of [-31, -21]) {
        ctx.beginPath();
        ctx.arc(ex, -11, 2.8, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
      ctx.restore();

      // a box of stars for soap
      ctx.save();
      ctx.translate(110, top0);
      ctx.fillStyle = DUSK.violet;
      ctx.fillRect(-15, -44, 31, 44);
      ctx.fillStyle = DUSK.night;
      ctx.fillRect(10, -44, 6, 44);
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.arc(-2.5, -21, 9.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      twinkle(ctx, -2.5, -21, 8);
      twinkle(ctx, 27, -5, 4.5);
      twinkle(ctx, 36, -3, 3);
      ctx.fillStyle = DUSK.rose;
      ctx.fillRect(-15, -44, 31, 5);
      ctx.restore();

      // skies already dry, folded
      const pile = [DUSK.violet, DUSK.rose, DUSK.apricot, '#a9d4d6', DUSK.sky];
      pile.forEach((c, i) => {
        const pw = 72 - (i % 2) * 5;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.roundRect(396 - pw / 2 + (i % 3) * 1.5, top0 - 10 - i * 10, pw, 10, [5, 2, 2, 5]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(18,11,25,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(396 - pw / 2 + 6, top0 - 5 - i * 10);
        ctx.lineTo(396 + pw / 2 - 2, top0 - 5 - i * 10);
        ctx.stroke();
      });

    },
  },
  {
    id: 'sea-call',
    label: 'Long distance: in the night desert stands a lit telephone booth filled with the sea, fish drifting behind its panes and the handset floating on its cord while a fish listens; the wire runs from the roof up to a crescent moon with a handset of its own hanging from its horn, the tide in the booth slowly rises and falls as they talk, and a small figure waits outside with a hand on the door',
    layout: 'portrait',
    setup: (_w, _h, r) => ({
      starSeed: Math.floor(r() * 1e9),
      ph: Array.from({ length: 4 }, () => r() * 6),
      fish: Array.from({ length: 7 }, (_, i) => [r(), (i + 0.5) / 7, r(), r() * 6]),
      bub: Array.from({ length: 16 }, (_, i) => [i / 16, r(), r()]),
      weed: Array.from({ length: 9 }, (_, i) => [(i + 0.2 + r() * 0.6) / 9, 26 + r() * 52, r() * 6]),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 360 x 451 sheet
      const u = Math.min(w / 360, h / 451);
      const left = (w - 360 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const x1 = x0 + w / u;
      const y0 = -top / u;
      const W = x1 - x0;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const glow = (x: number, y: number, r: number, a: number, rgb = '255,244,220') => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };

      ctx.fillStyle = vgrad(ctx, y0, 352, [[0, DUSK.ink], [0.45, DUSK.night], [0.85, DUSK.violet], [1, '#6a3f6b']]);
      ctx.fillRect(x0, y0, W, 452 - y0);
      ctx.save();
      ctx.translate(x0, y0);
      stars(ctx, W, 320 - y0, 170, rng(s.starSeed));
      ctx.restore();

      // the moon, on the line
      const talk = Math.max(0, Math.sin(t * 0.5)); // who is speaking
      glow(290, 64, 120, 0.26 + talk * 0.12);
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, 290, 64, 38, 274, 56, 32);

      ctx.save();
      ctx.translate(x0, 0);
      ridge(ctx, W, 452, 334, 9, 0.014, s.ph[0], DUSK.violet);
      ridge(ctx, W, 452, 354, 7, 0.018, s.ph[1], '#2d1f47');
      ridge(ctx, W, 452, 378, 4, 0.02, s.ph[2], DUSK.night);
      ctx.restore();

      // light from the sea, on the sand
      const BX = 76;
      const BW = 150;
      const mid = BX + BW / 2;
      const T = 122;
      const B = 396;
      glow(mid, 260, 210, 0.3, '127,183,190');
      ctx.save();
      ctx.translate(mid + 14, 408);
      ctx.scale(1, 0.17);
      glow(0, 0, 178, 0.75, '127,183,190');
      ctx.restore();

      // booth: roof, glass, sea
      const side = '#8f3f55';
      ctx.fillStyle = side;
      ctx.beginPath();
      ctx.moveTo(BX + 4, 100);
      ctx.quadraticCurveTo(mid, 62, BX + BW - 4, 100);
      ctx.fill();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.roundRect(BX - 7, 96, BW + 14, 25, 4);
      ctx.fill();
      ctx.fillRect(BX, T - 4, BW, B - T + 4);
      ctx.fillStyle = side;
      ctx.fillRect(BX + BW - 6, T - 1, 6, B - T + 1);
      ctx.fillRect(BX, T - 1, BW, 3);
      ctx.beginPath();
      ctx.roundRect(BX - 7, B - 4, BW + 14, 13, 3);
      ctx.fill();
      // lamp panel: a wave instead of a word
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.roundRect(BX + 21, 101, BW - 42, 15, 3);
      ctx.fill();
      ctx.strokeStyle = '#5a8d98';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 0; x <= 84; x += 3) {
        const y = 108.5 + Math.sin(x * 0.3 + t * 1.2) * 2.6;
        if (x) ctx.lineTo(mid - 42 + x, y);
        else ctx.moveTo(mid - 42, y);
      }
      ctx.stroke();

      const gl = BX + 13;
      const gr = BX + BW - 13;
      const gt = T + 11;
      const gb = B - 16;
      const GW = gr - gl;
      const tide = gt + 27 + Math.sin(t * 0.35) * 13;
      ctx.save();
      ctx.beginPath();
      ctx.rect(gl, gt, GW, gb - gt);
      ctx.clip();
      ctx.fillStyle = vgrad(ctx, gt, gt + 60, [[0, DUSK.night], [1, DUSK.violet]]);
      ctx.fillRect(gl, gt, GW, gb - gt);
      const surf = (x: number) => tide + Math.sin(x * 0.07 + t * 1.5) * 2.6 + Math.sin(x * 0.031 - t) * 2;
      ctx.beginPath();
      ctx.moveTo(gl, gb);
      for (let x = gl; x <= gr; x += 3) ctx.lineTo(x, surf(x));
      ctx.lineTo(gr, surf(gr));
      ctx.lineTo(gr, gb);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, gt, gb, [[0, '#c9e3dc'], [0.35, DUSK.sky], [1, '#2f6f7a']]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,244,220,0.16)'; // light shafts
      for (const [a, z] of [[0.15, 13], [0.42, 22], [0.76, 15]]) {
        const lx = gl + a * GW + Math.sin(t * 0.4 + a * 9) * 5;
        ctx.beginPath();
        ctx.moveTo(lx, gt);
        ctx.lineTo(lx + z, gt);
        ctx.lineTo(lx + z * 2 - 34, gb);
        ctx.lineTo(lx - 48, gb);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = gl; x <= gr; x += 3) {
        if (x === gl) ctx.moveTo(x, surf(x));
        else ctx.lineTo(x, surf(x));
      }
      ctx.stroke();

      // seabed
      for (const [a, H, ph] of s.weed) {
        const wx = gl + a * GW;
        ctx.strokeStyle = ph > 3 ? '#2d1f47' : '#285a66';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wx, gb);
        ctx.bezierCurveTo(wx - 7, gb - H * 0.35, wx + 9 + Math.sin(t + ph) * 3, gb - H * 0.6, wx + Math.sin(t * 0.9 + ph) * 8, gb - H);
        ctx.stroke();
      }
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.moveTo(gl, gb);
      ctx.lineTo(gl, gb - 10);
      ctx.quadraticCurveTo(gl + 34, gb - 19, gl + 70, gb - 9);
      ctx.quadraticCurveTo(gl + 100, gb - 3, gr, gb - 13);
      ctx.lineTo(gr, gb);
      ctx.fill();
      ctx.fillStyle = DUSK.rose; // starfish
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * TAU + 0.2;
        const q = i % 2 ? 3.6 : 9;
        ctx.lineTo(gl + 30 + Math.cos(a) * q, gb - 13 + Math.sin(a) * q * 0.8);
      }
      ctx.closePath();
      ctx.fill();

      // the telephone, bolted to the back wall
      const px = gl + 28;
      const py = 232;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.roundRect(px - 19, py - 30, 38, 62, 5);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(px, py - 7, 13, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      for (let i = 0; i < 9; i++) {
        const a = 0.9 + (i / 10) * TAU;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * 9, py - 7 + Math.sin(a) * 9, 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.arc(px, py - 7, 4, 0, TAU);
      ctx.roundRect(px - 8, py + 15, 16, 7, 2);
      ctx.fill();
      // its handset, afloat
      const rx = gl + 80 + Math.sin(t * 0.6) * 4;
      const ry = 210 + Math.sin(t * 0.8) * 5;
      const tilt = -0.75 + Math.sin(t * 0.5) * 0.1;
      const ex = rx - Math.cos(tilt) * 17;
      const ey = ry - Math.sin(tilt) * 17;
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 2;
      ctx.beginPath(); // curly cord
      for (let i = 0; i <= 90; i++) {
        const k = i / 90;
        const cx = (1 - k) * (1 - k) * px + 2 * k * (1 - k) * (px + 36) + k * k * ex;
        const cyy = (1 - k) * (1 - k) * (py + 32) + 2 * k * (1 - k) * (py + 86) + k * k * ey;
        const qx = cx + Math.cos(k * 82) * 3.6;
        const qy = cyy + Math.sin(k * 82) * 3.6;
        if (i) ctx.lineTo(qx, qy);
        else ctx.moveTo(px, py + 32);
      }
      ctx.stroke();
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(tilt);
      handset(ctx, 40, DUSK.ink);
      ctx.restore();

      const fish = (x: number, y: number, z: number, dir: number, c: string, wag: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(-z * 0.7, 0);
        ctx.lineTo(-z * 1.55, -z * 0.5 + wag * z * 0.3);
        ctx.quadraticCurveTo(-z * 1.2, 0, -z * 1.55, z * 0.5 + wag * z * 0.3);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 0, z, z * 0.52, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,244,220,0.5)';
        ctx.beginPath();
        ctx.ellipse(-z * 0.05, 0, z * 0.13, z * 0.44, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = DUSK.ink;
        ctx.beginPath();
        ctx.arc(z * 0.56, -z * 0.1, Math.max(1.1, z * 0.11), 0, TAU);
        ctx.fill();
        ctx.restore();
      };
      // the others mind their own business
      s.fish.forEach(([a, b, c, ph]: number[], i: number) => {
        const dir = i % 2 ? 1 : -1;
        const k = (a + t * (0.03 + c * 0.03)) % 1;
        const fx = dir > 0 ? gl - 20 + k * (GW + 40) : gr + 20 - k * (GW + 40);
        const fy = 262 + b * 92 + Math.sin(t + ph) * 4;
        fish(fx, fy, 6 + c * 5, dir, [DUSK.moon, DUSK.apricot, DUSK.rose][i % 3], Math.sin(t * 6 + ph));
      });
      // the one on the call
      fish(gl + 98, ry - 21 + Math.sin(t * 1.1) * 2 + 34, 15, -1, DUSK.apricot, Math.sin(t * 4));
      ctx.strokeStyle = 'rgba(255,244,220,0.85)';
      ctx.lineWidth = 1.2;
      for (const [k0, a, c] of s.bub) {
        const k = (k0 + t * 0.09) % 1;
        const sy = ry + 8 - k * (ry - tide + 4);
        if (sy < tide + 5) continue;
        ctx.beginPath();
        ctx.arc(rx + 16 + (a - 0.5) * 20 * k + Math.sin(t * 2 + a * 9) * 2, sy, 1.5 + c * 2.6, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      // glazing bars and a gleam
      ctx.fillStyle = DUSK.rose;
      for (const k of [1, 2]) ctx.fillRect(gl + (GW * k) / 3 - 1.4, gt, 2.8, gb - gt);
      for (const k of [1, 2, 3, 4]) ctx.fillRect(gl, gt + ((gb - gt) * k) / 5 - 1.4, GW, 2.8);
      ctx.fillStyle = 'rgba(255,244,220,0.13)';
      ctx.beginPath();
      ctx.moveTo(gl + 62, gt);
      ctx.lineTo(gl + 92, gt);
      ctx.lineTo(gl + 30, gb);
      ctx.lineTo(gl, gb);
      ctx.lineTo(gl, gb - 24);
      ctx.fill();
      ctx.fillStyle = DUSK.moon; // handle
      ctx.beginPath();
      ctx.roundRect(gr + 2.5, 262, 4, 26, 2);
      ctx.fill();

      // the wire, and those who listen in
      const wire = (k: number) => {
        const n = 1 - k;
        return [n * n * mid + 2 * n * k * 200 + k * k * 262, n * n * 42 + 2 * n * k * 86 + k * k * 88];
      };
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mid, 42);
      ctx.quadraticCurveTo(200, 86, 262, 88);
      ctx.stroke();
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.roundRect(mid - 2, 42, 4, 40, 2);
      ctx.roundRect(mid - 5, 38, 10, 8, 4);
      ctx.roundRect(mid - 7, 77, 14, 6, 3);
      ctx.fill();
      // words, travelling
      const dirn = Math.sin(t * 0.5) > 0 ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const k = (((dirn * t * 0.22 + i * 0.09) % 1) + 1) % 1;
        const [qx, qy] = wire(k);
        glow(qx, qy, 10, 0.7);
        ctx.fillStyle = DUSK.moon;
        twinkle(ctx, qx, qy, 4.5 - i * 0.8);
      }
      for (const [k, m] of [[0.42, 1], [0.62, -1]]) {
        const [qx, qy] = wire(k);
        ctx.save();
        ctx.translate(qx, qy - 0.5);
        ctx.scale(m, 1);
        ctx.fillStyle = DUSK.sky;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-5, -10, 3, -11);
        ctx.quadraticCurveTo(8, -11.5, 8, -7);
        ctx.lineTo(11, -5.6);
        ctx.lineTo(7.6, -4.6);
        ctx.quadraticCurveTo(6, 0, 0, 0);
        ctx.lineTo(-11, 5);
        ctx.fill();
        ctx.restore();
      }
      // the moon's own handset
      ctx.save();
      ctx.translate(256, 82);
      ctx.rotate(Math.sin(t * 0.9) * 0.12);
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6, 6);
      ctx.quadraticCurveTo(-6, 0, -8, 14);
      ctx.stroke();
      ctx.translate(-8, 24);
      ctx.rotate(-1.4);
      handset(ctx, 24, DUSK.apricot);
      ctx.restore();

      // the figure at the glass
      const fgx = 263;
      const fgy = 412;
      ctx.fillStyle = 'rgba(18,11,25,0.6)';
      ctx.beginPath();
      ctx.moveTo(fgx - 14, fgy);
      ctx.lineTo(fgx + 14, fgy - 1);
      ctx.lineTo(fgx + 74, fgy + 17);
      ctx.lineTo(fgx + 34, fgy + 19);
      ctx.fill();
      ctx.save();
      ctx.translate(fgx, fgy);
      const paintFigure = () => {
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-4, -30);
        ctx.lineTo(-5, -3);
        ctx.moveTo(6, -30);
        ctx.lineTo(7, -3);
        ctx.stroke();
        ctx.lineWidth = 6.5;
        ctx.beginPath(); // the hand on the glass
        ctx.moveTo(-2, -68);
        ctx.quadraticCurveTo(-16, -68, -38, -84);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8, -72);
        ctx.quadraticCurveTo(1, -77, 9, -71);
        ctx.quadraticCurveTo(12, -48, 17, -23);
        ctx.quadraticCurveTo(1, -18, -14, -23);
        ctx.quadraticCurveTo(-9, -48, -8, -72);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -84, 10.5, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(9, -93, 5.6, 0, TAU);
        ctx.fill();
      };
      ctx.save(); // sea light along the near edge
      ctx.translate(-1.6, -0.6);
      ctx.fillStyle = DUSK.sky;
      ctx.strokeStyle = DUSK.sky;
      paintFigure();
      ctx.restore();
      ctx.fillStyle = DUSK.ink;
      ctx.strokeStyle = DUSK.ink;
      paintFigure();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.roundRect(-9, -76, 18, 6.4, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5, -74);
      ctx.quadraticCurveTo(18, -72 + Math.sin(t * 1.7) * 2, 27, -60 + Math.sin(t * 2) * 3);
      ctx.lineTo(19, -56 + Math.sin(t * 2) * 3);
      ctx.quadraticCurveTo(13, -67, 2, -70);
      ctx.fill();
      ctx.restore();

      // a leak under the door, already a small tide
      ctx.fillStyle = '#5a8d98';
      ctx.beginPath();
      ctx.moveTo(98, 406);
      ctx.bezierCurveTo(60, 410, 72, 428, 118, 427);
      ctx.bezierCurveTo(150, 438, 214, 434, 206, 420);
      ctx.bezierCurveTo(226, 412, 204, 405, 190, 406);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        const q = ((t * 0.22 + i / 3) % 1) * 46;
        ctx.globalAlpha = 1 - q / 46;
        ctx.beginPath();
        ctx.ellipse(154, 418, q, q * 0.24, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      if (p.active) { // it knows you are there
        const qx = Math.max(86, Math.min(198, (p.x - left) / u));
        fish(qx, 418 + Math.sin(t * 2) * 1.5, 7, qx > 142 ? 1 : -1, DUSK.apricot, Math.sin(t * 7));
      } else fish(142 + Math.sin(t * 0.5) * 34, 418 + Math.sin(t) * 1.5, 7, Math.cos(t * 0.5) > 0 ? 1 : -1, DUSK.apricot, Math.sin(t * 7));
    },
  },
];

// A firework that is also a dandelion clock: filaments, each ending in a tuft.
function seedBurst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, rot: number, color: string, tip: string, droop: number) {
  ctx.lineCap = 'round';
  for (const [k, m, off] of [[1, n, 0], [0.64, Math.round(n * 0.7), 0.13], [0.34, Math.round(n * 0.4), 0.3]]) {
    for (let i = 0; i < m; i++) {
      const a = rot + off + (i / m) * Math.PI * 2;
      const ex = x + Math.cos(a) * r * k;
      const ey = y + Math.sin(a) * r * k + droop * k * k;
      const sx = x + Math.cos(a) * r * k * 0.28;
      const sy = y + Math.sin(a) * r * k * 0.28;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.6, r * 0.013);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - droop * 0.2 * k, ex, ey);
      const f = r * 0.115;
      for (const q of [-0.75, -0.38, 0, 0.38, 0.75]) {
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(a + q) * f, ey + Math.sin(a + q) * f);
      }
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(0.8, r * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const MIDNIGHT_PIECES: Piece[] = [
  {
    id: 'dandelion-midnight',
    label: 'Dandelion midnight: on a dark hill above a harbour town someone in a scarf blows on a dandelion as big as an umbrella, and every seed that leaves it climbs into the night and goes off as a firework, each burst a dandelion clock made of light, rose, apricot and blue, doubled in the water below; a child sits in the grass with both hands over their ears, among other dandelions still waiting to be lit',
    layout: 'portrait',
    setup: (_w, _h, r) => ({
      stars: Array.from({ length: 90 }, () => [r(), r(), r()]),
      town: Array.from({ length: 17 }, (_, i) => [i, r(), r(), r()]),
      rot: Array.from({ length: 6 }, () => r() * 6),
      jig: Array.from({ length: 6 }, () => [r() - 0.5, r() - 0.5]),
      loose: Array.from({ length: 13 }, (_, i) => [i / 13, r(), r(), r() * 6]),
      grass: Array.from({ length: 90 }, () => [r(), r(), r()]),
      head: r() * 6,
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 361 x 451 sheet
      const u = Math.min(w / 361, h / 451);
      const left = (w - 361 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const y0 = -top / u;
      const W = w / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const hz = 318;

      ctx.fillStyle = vgrad(ctx, y0, hz, [[0, DUSK.ink], [0.5, DUSK.night], [0.85, DUSK.violet], [1, '#6b3f68']]);
      ctx.fillRect(x0, y0, W, hz - y0);
      for (const [a, b, c] of s.stars) {
        ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 0.7 + c * 20));
        ctx.fillStyle = DUSK.moon;
        ctx.fillRect(x0 + a * W, y0 + b * (hz - 40 - y0), 1 + (c > 0.9 ? 0.8 : 0), 1 + (c > 0.9 ? 0.8 : 0));
      }
      ctx.globalAlpha = 1;

      // six seeds on a loop: climb, burst, fade
      const HX = 158;
      const HY = 322;
      const shows: [number, number, number, string, string, string, number][] = [
        [118, 96, 78, DUSK.rose, DUSK.apricot, '217,108,117', 0.62],
        [262, 150, 70, DUSK.apricot, DUSK.moon, '242,166,90', 0.7],
        [254, 48, 44, DUSK.sky, DUSK.moon, '127,183,190', 0.56],
        [56, 204, 42, DUSK.moon, DUSK.apricot, '255,244,220', 0.82],
        [186, 226, 34, DUSK.sky, DUSK.moon, '127,183,190', 0.28],
        [318, 240, 32, DUSK.rose, DUSK.moon, '217,108,117', 0.12],
      ];
      const bursts = shows.map(([bx, by, br, c, tip, rgb, ph], i) => {
        const k = (ph + t / 9.5) % 1;
        const b = k < 0.42 ? -1 : (k - 0.42) / 0.58;
        return {
          x: bx + s.jig[i][0] * 16, y: by + s.jig[i][1] * 14, c, tip, rgb, k, b, i,
          r: br * (1 - Math.pow(1 - Math.min(1, Math.max(0, b) * 2.6), 3)),
          a: b < 0 ? 0 : Math.min(1, (1 - b) * 1.9),
          droop: Math.max(0, b - 0.3) * br * 0.45,
        };
      });
      for (const b of bursts) {
        if (b.a <= 0) continue;
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 1.7 + 1);
        g.addColorStop(0, `rgba(${b.rgb},${0.4 * b.a})`);
        g.addColorStop(1, `rgba(${b.rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x0, y0, W, hz - y0);
        ctx.globalAlpha = b.a;
        seedBurst(ctx, b.x, b.y, b.r, b.r > 55 ? 26 : 18, s.rot[b.i], b.c, b.tip, b.droop);
        ctx.fillStyle = b.tip;
        ctx.globalAlpha = b.a * Math.max(0, 1 - b.b * 1.4);
        twinkle(ctx, b.x, b.y, b.r * 0.3);
        ctx.globalAlpha = 1;
      }

      // harbour
      ctx.fillStyle = vgrad(ctx, hz, 410, [[0, '#5b3a6b'], [1, DUSK.violet]]);
      ctx.fillRect(x0, hz, W, 452 - hz);
      for (const b of bursts) { // the show again, in the water
        if (b.a <= 0) continue;
        ctx.fillStyle = b.c;
        for (let j = 0; j < 9; j++) {
          const ww = b.r * (0.75 - j * 0.05) * (0.6 + 0.4 * Math.sin(t * 2 + j * 2.1 + b.i));
          ctx.globalAlpha = b.a * 0.5 * (1 - j / 11);
          ctx.fillRect(b.x - ww / 2 + Math.sin(t * 1.3 + j * 1.7) * 4, hz + 5 + j * 7, ww, 1.8);
        }
      }
      ctx.globalAlpha = 1;
      const span = W / 17;
      for (const [i, a, b, c] of s.town) {
        const tw = span * (0.95 + a * 0.2);
        const th = 13 + b * 19;
        const tx = x0 + i * span;
        ctx.fillStyle = i % 3 ? DUSK.ink : '#24153a';
        ctx.fillRect(tx, hz - th, tw, th + 1);
        ctx.beginPath();
        if (c > 0.82) {
          ctx.moveTo(tx + tw * 0.2, hz - th);
          ctx.lineTo(tx + tw * 0.5, hz - th - 24);
          ctx.lineTo(tx + tw * 0.8, hz - th);
        } else {
          ctx.moveTo(tx - 1, hz - th);
          ctx.lineTo(tx + tw / 2, hz - th - 8);
          ctx.lineTo(tx + tw + 1, hz - th);
        }
        ctx.fill();
        ctx.fillStyle = DUSK.apricot;
        for (let q = 0; q < 4; q++) {
          if ((a * 97 + q * 31 + c * 13) % 5 < 2) continue;
          const wy = hz - th + 4 + (q >> 1) * 8;
          if (wy < hz - 5) ctx.fillRect(tx + tw * (q % 2 ? 0.6 : 0.24), wy, 2.6, 4);
        }
      }

      // the hill
      const hill = (x: number) => 392 - 26 * Math.cos((x - 90) * 0.0125) + (x > 90 ? (x - 90) * 0.03 : 0);
      ctx.fillStyle = vgrad(ctx, 360, 451, [[0, '#24153a'], [1, DUSK.ink]]);
      ctx.beginPath();
      ctx.moveTo(x0 - 2, 453);
      for (let x = x0 - 2; x <= x0 + W + 6; x += 5) ctx.lineTo(x, hill(x));
      ctx.lineTo(x0 + W + 6, 453);
      ctx.fill();
      ctx.strokeStyle = '#8a5578';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = x0 - 2; x <= x0 + W + 6; x += 5) ctx.lineTo(x, hill(x));
      ctx.stroke();
      ctx.strokeStyle = '#4a2f63';
      ctx.lineWidth = 1.2;
      for (const [a, b, c] of s.grass) {
        const gx = x0 + a * W;
        const gy = hill(gx) + b * b * 74;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 1);
        ctx.quadraticCurveTo(gx, gy - 4, gx + 2 + c * 3 + Math.sin(t + gx * 0.05), gy - 5 - c * 5);
        ctx.stroke();
      }

      // the ones still waiting
      const waiting: [number, number, number, number][] = [[16, 416, 34, 10], [226, 418, 40, 12], [262, 430, 26, 8], [306, 414, 46, 14], [340, 438, 30, 10], [198, 440, 22, 8]];
      for (const [fx, fy, fl, fr] of waiting) {
        const sw = Math.sin(t * 0.9 + fx) * 2;
        ctx.strokeStyle = '#5a8d98';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx - 1, fy - fl * 0.5, fx + sw, fy - fl);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,244,220,0.1)';
        ctx.beginPath();
        ctx.arc(fx + sw, fy - fl, fr * 1.25, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.8;
        seedBurst(ctx, fx + sw, fy - fl, fr, 13, fx, DUSK.sand, DUSK.moon, 0);
        ctx.globalAlpha = 1;
      }

      // the one being blown: full on the near side, bare where the wind took it
      const puff = Math.sin(t * 1.3);
      ctx.strokeStyle = '#5a8d98';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(126, 424);
      ctx.quadraticCurveTo(128, 366, HX, HY);
      ctx.stroke();
      const hg = ctx.createRadialGradient(HX, HY, 0, HX, HY, 74);
      hg.addColorStop(0, 'rgba(255,244,220,0.42)');
      hg.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(HX - 74, HY - 74, 148, 148);
      for (let ring = 0; ring < 3; ring++) {
        const rr = [38, 27, 16][ring];
        const m = [30, 22, 13][ring];
        for (let i = 0; i < m; i++) {
          const a = s.head + ring * 0.2 + (i / m) * TAU;
          const d = Math.atan2(Math.sin(a + 0.55), Math.cos(a + 0.55)); // 0 faces the way the breath goes
          if (Math.abs(d) < 0.85 - ring * 0.22) continue;
          const bend = -Math.sin(a + 0.55) * (0.07 + puff * 0.03);
          const ex = HX + Math.cos(a + bend) * rr;
          const ey = HY + Math.sin(a + bend) * rr;
          ctx.strokeStyle = ring === 1 ? DUSK.sand : DUSK.moon;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(HX, HY);
          ctx.lineTo(ex, ey);
          for (const q of [-0.9, -0.45, 0, 0.45, 0.9]) {
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex + Math.cos(a + q) * 6.5, ey + Math.sin(a + q) * 6.5);
          }
          ctx.stroke();
        }
      }
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.arc(HX, HY, 5.5, 0, TAU);
      ctx.fill();

      // a seed under its parachute
      const seed = (x: number, y: number, z: number, a: number, c: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.strokeStyle = c;
        ctx.lineWidth = Math.max(0.7, z * 0.1);
        ctx.beginPath();
        ctx.moveTo(0, z);
        ctx.lineTo(0, -z * 0.3);
        for (let q = -3; q <= 3; q++) {
          ctx.moveTo(0, -z * 0.3);
          ctx.lineTo(Math.sin(q * 0.4) * z * 0.95, -z * 0.3 - Math.cos(q * 0.4) * z * 0.8);
        }
        ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(0, z * 1.1, z * 0.12, z * 0.28, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      };
      for (const b of bursts) { // the ones on their way up, fuse lit
        if (b.b >= 0) continue;
        const k = b.k / 0.42;
        const at = (q: number): [number, number] => {
          const e = q * q * (3 - 2 * q);
          return [HX + 26 + (b.x - HX - 26) * e + Math.sin(q * 5 + b.i) * 12 * (1 - q) * q * 3, HY - 20 + (b.y - HY + 20) * (0.35 * q + 0.65 * e)];
        };
        ctx.fillStyle = b.c;
        for (let j = 1; j < 9; j++) {
          const q = k - j * 0.028;
          if (q <= 0) break;
          const [qx, qy] = at(q);
          ctx.globalAlpha = 1 - j / 9;
          ctx.fillRect(qx - 0.8, qy + 9, 1.8, 1.8);
        }
        ctx.globalAlpha = 1;
        const [qx, qy] = at(k);
        seed(qx, qy, 9, 0.35 * Math.sin(k * 6 + b.i), DUSK.moon);
        ctx.fillStyle = DUSK.apricot;
        twinkle(ctx, qx, qy + 11, 4 + Math.sin(t * 14 + b.i));
      }
      for (const [k0, a, c, ph] of s.loose) {
        const k = (k0 + t * 0.045) % 1;
        let qx = HX + 24 + k * (120 + a * 110) + Math.sin(t * 0.8 + ph) * 5;
        let qy = HY - 14 - k * (40 + c * 190) + Math.sin(k * 7 + ph) * 8;
        if (p.active) { // your cursor is a breath too
          const dx = qx - (p.x - left) / u;
          const dy = qy - (p.y - top) / u;
          const d = Math.hypot(dx, dy) || 1;
          const near = Math.max(0, 1 - d / 80) * 30;
          qx += (dx / d) * near;
          qy += (dy / d) * near;
        }
        ctx.globalAlpha = Math.min(1, k * 8, (1 - k) * 3) * 0.9;
        seed(qx, qy, 4.5 + c * 3, 0.5 + Math.sin(t + ph) * 0.3, DUSK.moon);
      }
      ctx.globalAlpha = 1;

      // the one who blows
      const person = (fill: string) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(82, 392);
        ctx.lineTo(79, 421);
        ctx.moveTo(93, 392);
        ctx.lineTo(97, 421);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(75, 418, 17, 8, [3, 5, 2, 2]);
        ctx.roundRect(93, 418, 17, 8, [3, 5, 2, 2]);
        ctx.fill();
        ctx.beginPath(); // coat, leaning into the breath
        ctx.moveTo(86, 338);
        ctx.quadraticCurveTo(96, 334, 105, 340);
        ctx.quadraticCurveTo(105, 368, 107, 399);
        ctx.quadraticCurveTo(88, 405, 69, 397);
        ctx.quadraticCurveTo(80, 366, 86, 338);
        ctx.fill();
        ctx.beginPath(); // head, bun, lips
        ctx.arc(100, 325, 11.5, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(86.5, 328, 6, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(109, 319);
        ctx.quadraticCurveTo(112, 322, 114.5, 325);
        ctx.quadraticCurveTo(112.5, 326, 114.5, 328.5);
        ctx.quadraticCurveTo(112, 332, 106, 334);
        ctx.fill();
        ctx.lineWidth = 6.4;
        ctx.beginPath(); // arms to the stem
        ctx.moveTo(96, 348);
        ctx.quadraticCurveTo(108, 372, 133, 370);
        ctx.moveTo(101, 346);
        ctx.quadraticCurveTo(116, 362, 137, 356);
        ctx.stroke();
      };
      ctx.save();
      ctx.translate(1.6, -1.2);
      person(DUSK.apricot);
      ctx.restore();
      person(DUSK.ink);
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.roundRect(87, 334, 20, 7, 3.5);
      ctx.fill();
      const f1 = Math.sin(t * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(90, 335);
      ctx.quadraticCurveTo(76, 334 + f1 * 0.5, 62, 344 + f1);
      ctx.lineTo(66, 353 + f1);
      ctx.quadraticCurveTo(78, 344, 91, 342);
      ctx.fill();
      // the breath
      ctx.strokeStyle = 'rgba(255,244,220,0.55)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.5 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.beginPath();
        ctx.moveTo(119 + k * 12, 324 + (i - 1) * 4);
        ctx.lineTo(127 + k * 12, 323 + (i - 1) * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // the child, ears covered, looking up
      const child = (fill: string) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.beginPath();
        ctx.moveTo(32, 436);
        ctx.quadraticCurveTo(31, 408, 41, 405);
        ctx.quadraticCurveTo(52, 407, 53, 436);
        ctx.fill();
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(44, 432);
        ctx.lineTo(58, 420);
        ctx.lineTo(65, 435);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(43, 396, 9.5, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(42, 413);
        ctx.lineTo(56, 411);
        ctx.lineTo(48, 399);
        ctx.stroke();
      };
      ctx.save();
      ctx.translate(1.4, -1.1);
      child(DUSK.apricot);
      ctx.restore();
      child('#6b3f68');
      ctx.fillStyle = DUSK.sky; // bobble hat
      ctx.beginPath();
      ctx.arc(42.5, 394, 10, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(41, 382.5, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot; // mitten
      ctx.beginPath();
      ctx.arc(46, 398, 3.6, 0, TAU);
      ctx.fill();
    },
  },
  {
    id: 'cuckoo-sun',
    label: 'The cuckoo sun: a carved cuckoo clock as big as a house hangs from a nail in the night sky over a calm sea, the moon and a ringed planet for its weights and a crescent for its pendulum; both hands have just met at the top, the little door has flown open and out on a long folding arm springs the sun, beak open, bringing a whole round patch of morning with it, while someone asleep in a bed afloat on the water sits up and shields their eyes and the cat at the foot of the bed arches its back',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      stars: Array.from({ length: 150 }, () => [r(), r(), r()]),
      ph: Array.from({ length: 4 }, () => r() * 6),
      glints: Array.from({ length: 46 }, () => [r(), r(), r()]),
      quilt: Array.from({ length: 60 }, () => r()),
      clouds: Array.from({ length: 3 }, () => r() * 10),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 742 x 451 sheet, kept whole at any tile shape
      const u = Math.min(w / 742, h / 451);
      const left = (w - 742 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const y0 = -top / u;
      const W = w / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const hz = 312;

      // the call: out with a bounce, a long look round, and back in
      const k = (t / 11 + 0.3) % 1;
      let e = 0;
      if (k < 0.14) {
        const q = k / 0.14;
        e = 1 - Math.pow(2, -8 * q) * Math.cos(q * 13);
      } else if (k < 0.74) e = 1 + Math.sin((k - 0.14) * 50) * 0.012;
      else if (k < 0.9) {
        const q = (k - 0.74) / 0.16;
        e = 1 - q * q * (3 - 2 * q);
      }
      const day = Math.max(0, Math.min(1, e));
      const sx = 262 + 236 * e;
      const sy = 113 - 5 * e;

      // night, hung like wallpaper
      ctx.fillStyle = vgrad(ctx, y0, hz, [[0, DUSK.ink], [0.45, DUSK.night], [0.85, DUSK.violet], [1, '#5b3a6b']]);
      ctx.fillRect(x0, y0, W, hz - y0);
      for (const [a, b, c] of s.stars) {
        const qx = x0 + a * W;
        const qy = y0 + b * (hz - 14 - y0);
        const lit = Math.min(1, Math.hypot(qx - sx, qy - sy) / (60 + 200 * day));
        ctx.globalAlpha = lit * lit * lit * (0.35 + 0.55 * Math.abs(Math.sin(t * 0.8 + c * 30)));
        ctx.fillStyle = c > 0.86 ? DUSK.apricot : DUSK.moon;
        if (c > 0.93) twinkle(ctx, qx, qy, 4.5);
        else ctx.fillRect(qx, qy, 1.3, 1.3);
      }
      ctx.globalAlpha = 1;

      // the morning it brings, in flat rings
      const rings: [number, string][] = [[1, '#5e3a6d'], [0.86, '#9c5273'], [0.73, DUSK.rose], [0.6, DUSK.apricot], [0.48, '#edc890'], [0.37, '#b9d3c4'], [0.27, DUSK.sky]];
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, W, hz - y0);
      ctx.clip();
      rings.forEach(([q, c], i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0, (24 + 258 * day) * q + Math.sin(t * 1.4 - i * 0.7) * 2), 0, TAU);
        ctx.fill();
      });
      // clouds caught in it
      ctx.beginPath();
      ctx.arc(sx, sy, 24 + 258 * day * 0.94, 0, TAU);
      ctx.clip();
      cloud(ctx, 648 + Math.sin(t * 0.13 + s.clouds[0]) * 12, 84, 20, DUSK.moon, 0.95);
      cloud(ctx, 408 + Math.sin(t * 0.11 + s.clouds[1]) * 10, 212, 15, DUSK.moon, 0.95);
      cloud(ctx, 648 + Math.sin(t * 0.09 + s.clouds[2]) * 10, 206, 13, DUSK.sand, 0.95);
      ctx.strokeStyle = DUSK.violet;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const bx = 520 + i * 17 + Math.sin(t * 0.4 + i) * 5;
        const by = 214 + Math.abs(i - 2) * 9 + Math.sin(t * 0.7 + i * 2) * 3;
        const f = 3 + Math.sin(t * 6 + i * 1.3) * 2.5;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - f);
        ctx.quadraticCurveTo(bx - 3, by - f, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - f, bx + 7, by - f);
        ctx.stroke();
      }
      ctx.restore();

      // sea
      ctx.fillStyle = vgrad(ctx, hz, 451, [[0, '#54365f'], [0.35, DUSK.violet], [1, DUSK.night]]);
      ctx.fillRect(x0, hz, W, 452 - hz);
      ctx.fillStyle = DUSK.night;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, hz - 30, W, 31);
      ctx.clip();
      for (const [ix, iw, ih] of [[40, 64, 15], [330, 46, 9], [715, 70, 19]]) {
        ctx.beginPath();
        ctx.ellipse(ix, hz + 1, iw, ih, 0, Math.PI, 0);
        ctx.fill();
      }
      ctx.restore();
      for (let i = 0; i < 15; i++) { // morning on the water
        const q = i / 14;
        const wd = (118 - q * 64) * day * (0.72 + 0.28 * Math.sin(t * 1.6 + i * 2.3));
        ctx.globalAlpha = (0.85 - q * 0.45) * day;
        ctx.fillStyle = [DUSK.apricot, DUSK.moon, DUSK.rose][i % 3];
        ctx.beginPath();
        ctx.roundRect(sx - wd + Math.sin(t + i * 1.9) * 9, hz + 4 + q * q * 74 + q * 46, wd * 2, 1.8 + q * 2.2, 2);
        ctx.fill();
      }
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = 1.2;
      for (const [a, b, c] of s.glints) {
        ctx.globalAlpha = 0.12 + 0.3 * Math.abs(Math.sin(t * 0.9 + c * 12));
        const gx = x0 + a * W;
        const gy = hz + 8 + b * 126;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 6 + b * 16, gy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // the clock
      const CX = 178;
      const roof = () => {
        ctx.beginPath();
        ctx.moveTo(CX, 44);
        ctx.lineTo(CX + 112, 142);
        ctx.lineTo(CX + 96, 156);
        ctx.lineTo(CX, 72);
        ctx.lineTo(CX - 96, 156);
        ctx.lineTo(CX - 112, 142);
        ctx.closePath();
      };
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(CX, 60);
        ctx.lineTo(CX + 82, 134);
        ctx.lineTo(CX + 82, 268);
        ctx.quadraticCurveTo(CX + 44, 270, CX + 30, 284);
        ctx.quadraticCurveTo(CX, 296, CX - 30, 284);
        ctx.quadraticCurveTo(CX - 44, 270, CX - 82, 268);
        ctx.lineTo(CX - 82, 134);
        ctx.closePath();
      };
      // its shadow falls on the sky as on a wall
      ctx.save();
      ctx.translate(-9 - 9 * day, 9);
      ctx.fillStyle = 'rgba(18,11,25,0.55)';
      body();
      ctx.fill();
      roof();
      ctx.fill();
      ctx.restore();
      // nail and loop
      ctx.strokeStyle = DUSK.sand;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(CX - 13, 52);
      ctx.lineTo(CX, 22);
      ctx.lineTo(CX + 13, 52);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(CX, 21, 5, 0, TAU);
      ctx.fill();

      // pendulum and weights hang behind the case
      const sway = Math.sin(t * 2.2) * 0.085;
      ctx.save();
      ctx.translate(CX, 262);
      ctx.rotate(sway);
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 101);
      ctx.stroke();
      ctx.fillStyle = DUSK.moon;
      crescent(ctx, 0, 92, 17, 0, 84, 14.5);
      ctx.restore();
      const pull = Math.sin(t * 0.25 + 0.6) * 9;
      const chain = (cx: number, end: number) => {
        ctx.strokeStyle = DUSK.sand;
        ctx.lineWidth = 1.5;
        for (let y = end - 4, i = 0; y > 266; y -= 7, i++) {
          ctx.beginPath();
          ctx.ellipse(cx, y, i % 2 ? 1 : 2.5, 4, 0, 0, TAU);
          ctx.stroke();
        }
      };
      const m1 = 350 + pull;
      chain(CX - 58, m1 - 25);
      const mg = ctx.createRadialGradient(CX - 58, m1, 10, CX - 58, m1, 62);
      mg.addColorStop(0, 'rgba(255,244,220,0.4)');
      mg.addColorStop(1, 'rgba(255,244,220,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(CX - 122, m1 - 64, 128, 128);
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(CX - 58, m1, 25, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      for (const [a, b, c] of [[-9, -7, 5.5], [7, 4, 7], [-6, 11, 3.6], [10, -12, 3]]) {
        ctx.beginPath();
        ctx.arc(CX - 58 + a, m1 + b, c, 0, TAU);
        ctx.fill();
      }
      const m2 = 338 - pull;
      chain(CX + 58, m2 - 17);
      ctx.save();
      ctx.translate(CX + 58, m2);
      ctx.rotate(-0.3);
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 8, 0, Math.PI, TAU);
      ctx.stroke();
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#b8525f';
      ctx.fillRect(-18, -9, 36, 4);
      ctx.fillRect(-18, 8, 36, 5);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 8, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      // where they almost touch the sea
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const q = (t * 0.2 + i / 3) % 1;
        ctx.globalAlpha = 1 - q;
        ctx.beginPath();
        ctx.ellipse(CX - 58, 400, 10 + q * 46, 2 + q * 8, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // case
      body();
      const cg = ctx.createLinearGradient(CX - 82, 0, CX + 82, 0);
      cg.addColorStop(0, '#7d4450');
      cg.addColorStop(1, day > 0.02 ? DUSK.clay : '#9a5450');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(18,11,25,0.2)';
      ctx.lineWidth = 1.5;
      for (let x = -70; x < 80; x += 20) {
        ctx.beginPath();
        ctx.moveTo(CX + x, 60);
        ctx.lineTo(CX + x, 300);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(242,166,90,${0.75 * day})`;
      ctx.fillRect(CX + 77, 120, 6, 160);
      ctx.restore();

      // carved leaves
      const leaf = (lx: number, ly: number, a: number, z: number, c: string) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a);
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(z * 0.5, -z * 0.45, z, 0);
        ctx.quadraticCurveTo(z * 0.5, z * 0.45, 0, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(18,11,25,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(z * 0.8, 0);
        ctx.stroke();
        ctx.restore();
      };
      for (const m of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const a = m > 0 ? 0 : Math.PI;
          leaf(CX + m * 58, 262 - i * 5, a - m * (0.9 - i * 0.62), 31 - i * 2, i % 2 ? '#5a8d98' : DUSK.sky);
        }
        ctx.fillStyle = DUSK.rose;
        for (const [a, b] of [[58, 262], [66, 268], [52, 270]]) {
          ctx.beginPath();
          ctx.arc(CX + m * a, b, 4.2, 0, TAU);
          ctx.fill();
        }
      }

      // dial: the day on one side, the night on the other
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(CX, 212, 55, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(CX, 212, 51, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.night;
      ctx.beginPath();
      ctx.arc(CX, 212, 35, Math.PI / 2, -Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = DUSK.sky;
      ctx.beginPath();
      ctx.arc(CX, 212, 35, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      for (const [a, b, c] of [[-20, -12, 3.6], [-12, 14, 3], [-25, 7, 2.4], [-9, -22, 2.4]]) twinkle(ctx, CX + a, 212 + b, c);
      cloud(ctx, CX + 17, 220, 7, DUSK.moon, 1);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.save();
        ctx.translate(CX + Math.cos(a) * 43, 212 + Math.sin(a) * 43);
        ctx.rotate(a);
        ctx.fillStyle = i % 3 ? DUSK.clay : DUSK.ink;
        ctx.beginPath();
        if (i % 3) ctx.arc(0, 0, 1.9, 0, TAU);
        else ctx.roundRect(-4.5, -1.7, 9, 3.4, 1.7);
        ctx.fill();
        ctx.restore();
      }
      const hand = (a: number, len: number, wd: number) => {
        ctx.save();
        ctx.translate(CX, 212);
        ctx.rotate(a);
        ctx.fillStyle = DUSK.rose;
        ctx.beginPath();
        ctx.moveTo(-wd * 0.5, 8);
        ctx.lineTo(-wd * 0.5, -len * 0.55);
        ctx.quadraticCurveTo(-wd * 1.8, -len * 0.72, 0, -len);
        ctx.quadraticCurveTo(wd * 1.8, -len * 0.72, wd * 0.5, -len * 0.55);
        ctx.lineTo(wd * 0.5, 8);
        ctx.fill();
        ctx.restore();
      };
      hand(0, 27, 5);
      hand(-0.13 * (1 - day) + Math.sin(t * 18) * 0.012 * (1 - day), 43, 3);
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(CX, 212, 4, 0, TAU);
      ctx.fill();

      // the little doorway
      const doorway = () => {
        ctx.beginPath();
        ctx.moveTo(CX - 22, 148);
        ctx.lineTo(CX - 22, 114);
        ctx.arc(CX, 114, 22, Math.PI, 0);
        ctx.lineTo(CX + 22, 148);
        ctx.closePath();
      };
      ctx.save();
      doorway();
      ctx.fillStyle = vgrad(ctx, 92, 148, [[0, DUSK.moon], [1, DUSK.apricot]]);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = DUSK.ink;
      ctx.stroke();
      ctx.restore();

      // roof boards, scalloped
      roof();
      ctx.fillStyle = '#5b3a6b';
      ctx.fill();
      for (const m of [-1, 1]) for (let i = 0; i < 8; i++) {
        const q = (i + 0.5) / 8;
        ctx.fillStyle = i % 2 ? DUSK.rose : DUSK.apricot;
        ctx.save();
        ctx.translate(CX + m * (4 + q * 98), 65 + q * 86);
        ctx.rotate(m * 0.72);
        ctx.beginPath();
        ctx.arc(0, 0, 6.6, 0, Math.PI);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(CX - 111, 141);
      ctx.lineTo(CX, 44);
      ctx.lineTo(CX + 111, 141);
      ctx.stroke();
      leaf(CX, 50, -0.5, 30, DUSK.sky);
      leaf(CX, 50, Math.PI + 0.5, 30, DUSK.sky);
      leaf(CX, 52, -Math.PI / 2, 24, '#5a8d98');

      // shutters, thrown wide
      for (const m of [-1, 1]) {
        const wd = 7 + 13 * Math.min(1, e * 1.6 + 0.35);
        ctx.fillStyle = m < 0 ? '#5a8d98' : DUSK.sky;
        ctx.beginPath();
        ctx.moveTo(CX + m * 23, 149);
        ctx.lineTo(CX + m * 23, 108);
        ctx.lineTo(CX + m * (23 + wd), 100);
        ctx.lineTo(CX + m * (23 + wd), 155);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = DUSK.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // the folding arm
      const ax = CX + 4;
      const ay = 124;
      const len = sx - ax - 30;
      const n = 8;
      const step = len / n;
      const bar = 41;
      const half = Math.sqrt(Math.max(60, bar * bar - step * step)) / 2;
      const ang = Math.atan2(sy - ay, sx - ax);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? DUSK.sand : '#7d4450';
        ctx.lineWidth = 4.6;
        for (let i = 0; i < n; i++) {
          const up = pass ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(i * step, half * up);
          ctx.lineTo((i + 1) * step, -half * up);
          ctx.stroke();
        }
      }
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.roundRect(-5, -half - 5, 7, half * 2 + 10, 3);
      ctx.fill();
      for (let i = 0; i < n; i++) {
        for (const [a, b] of [[i + 0.5, 0], [i + 1, half], [i + 1, -half]]) {
          ctx.beginPath();
          ctx.arc(a * step, b, 2.1, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();

      // the cuckoo
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(t * 2.4) * 0.04 * day);
      const call = 0.5 + 0.5 * Math.sin(t * 4.2);
      for (const [q, c] of [[0, DUSK.rose], [0.5, DUSK.apricot]] as [number, string][]) {
        ctx.fillStyle = c;
        for (let i = 0; i < 14; i++) {
          const a = ((i + q) / 14) * TAU + t * 0.12;
          if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue; // room for the beak
          const l = q ? 57 + call * 3 : 64;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.17) * 36, Math.sin(a - 0.17) * 36);
          ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l);
          ctx.lineTo(Math.cos(a + 0.17) * 36, Math.sin(a + 0.17) * 36);
          ctx.fill();
        }
      }
      // beak behind the face
      const gape = 0.1 + (0.12 + call * 0.2) * day;
      for (const m of [-1, 1]) {
        ctx.save();
        ctx.translate(38, 2);
        ctx.rotate(m * gape);
        ctx.fillStyle = m < 0 ? DUSK.violet : '#5b3a6b';
        ctx.beginPath();
        ctx.moveTo(-8, m * 15);
        ctx.quadraticCurveTo(16, m * 15, 36, 0);
        ctx.lineTo(-4, 0);
        ctx.fill();
        ctx.restore();
      }
      const sg = ctx.createRadialGradient(8, -10, 4, 0, 0, 40);
      sg.addColorStop(0, DUSK.moon);
      sg.addColorStop(1, '#f8c987');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.ink; // eye follows you
      let lx = 1.4;
      let ly = 1;
      if (p.active) {
        const d = Math.atan2((p.y - top) / u - sy, (p.x - left) / u - sx);
        lx = Math.cos(d) * 2;
        ly = Math.sin(d) * 2;
      }
      ctx.beginPath();
      ctx.arc(17, -9, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(17 + lx, -9 + ly, 2.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(217,108,117,0.55)';
      ctx.beginPath();
      ctx.arc(14, 9, 6, 0, TAU);
      ctx.fill();
      // wing
      ctx.save();
      ctx.translate(-4, 6);
      ctx.rotate(-0.25 - call * 0.5 * day);
      ctx.fillStyle = DUSK.apricot;
      ctx.beginPath();
      ctx.moveTo(6, -6);
      ctx.quadraticCurveTo(-14, -16, -40, -5);
      ctx.lineTo(-29, -1);
      ctx.lineTo(-33, 6);
      ctx.lineTo(-20, 6);
      ctx.lineTo(-20, 13);
      ctx.quadraticCurveTo(2, 13, 6, -6);
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // the bed
      const bob = Math.sin(t * 1.1 + s.ph[0]) * 2;
      ctx.fillStyle = 'rgba(18,11,25,0.45)';
      ctx.beginPath();
      ctx.ellipse(612, 408, 112, 11, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(610, 380 + bob);
      ctx.rotate(Math.sin(t * 0.8 + s.ph[1]) * 0.014);
      // headboard with a cut-out star
      ctx.fillStyle = '#7d4450';
      ctx.beginPath();
      ctx.moveTo(72, 20);
      ctx.lineTo(72, -58);
      ctx.quadraticCurveTo(82, -78, 92, -58);
      ctx.lineTo(92, 20);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      twinkle(ctx, 82, -50, 7);
      ctx.fillStyle = DUSK.sand; // mattress
      ctx.beginPath();
      ctx.roundRect(-84, -12, 158, 16, 5);
      ctx.fill();
      // pillow
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.ellipse(62, -29, 13, 23, 0.22, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.sand;
      ctx.beginPath();
      ctx.ellipse(66, -25, 9, 18, 0.22, 0, TAU);
      ctx.fill();
      // sleeper, sitting up
      const sleeper = (c: string) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(18, -8);
        ctx.quadraticCurveTo(24, -46, 34, -50);
        ctx.quadraticCurveTo(47, -50, 52, -8);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(34, -64, 12.5, 0, TAU);
        ctx.fill();
        ctx.beginPath(); // slept-on hair
        ctx.moveTo(30, -76);
        ctx.quadraticCurveTo(50, -84, 52, -62);
        ctx.quadraticCurveTo(56, -46, 48, -34);
        ctx.quadraticCurveTo(42, -48, 36, -56);
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.beginPath(); // hand to brow, other hand on the quilt
        ctx.moveTo(33, -44);
        ctx.lineTo(9, -51);
        ctx.lineTo(20, -69);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(40, -42);
        ctx.quadraticCurveTo(30, -24, 14, -20);
        ctx.stroke();
      };
      ctx.save();
      ctx.globalAlpha = day;
      ctx.translate(-1.8, -0.8);
      sleeper(DUSK.apricot);
      ctx.restore();
      sleeper(DUSK.ink);
      ctx.fillStyle = DUSK.rose; // sleep mask pushed up
      ctx.save();
      ctx.translate(33, -72);
      ctx.rotate(-0.25);
      ctx.beginPath();
      ctx.roundRect(-14, -4, 27, 6.5, 3);
      ctx.fill();
      ctx.restore();
      // rail
      ctx.fillStyle = '#7d4450';
      ctx.fillRect(-86, 2, 172, 14);
      // quilt, patched, one corner in the sea
      ctx.beginPath();
      ctx.moveTo(-88, 24);
      ctx.lineTo(-84, -14);
      ctx.quadraticCurveTo(-66, -27, -50, -18);
      ctx.quadraticCurveTo(-28, -36, -6, -24);
      ctx.quadraticCurveTo(20, -20, 54, -14);
      ctx.lineTo(58, 12);
      ctx.quadraticCurveTo(38, 18, 24, 12);
      ctx.quadraticCurveTo(8, 22, -10, 15);
      ctx.quadraticCurveTo(-32, 26, -48, 18);
      ctx.quadraticCurveTo(-66, 32, -88, 24);
      ctx.closePath();
      ctx.fillStyle = DUSK.rose;
      ctx.fill();
      ctx.save();
      ctx.clip();
      const cols = [DUSK.rose, DUSK.apricot, DUSK.sky, DUSK.violet, DUSK.sand, DUSK.clay];
      for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) {
        const q = s.quilt[i * 5 + j];
        const ox = -92 + i * 15.5 + j * 1.6;
        const oy = -36 + j * 13.5 + Math.sin(i * 0.8) * 3;
        ctx.fillStyle = cols[(i + j * 2 + Math.floor(q * 2) * 3) % 6];
        ctx.fillRect(ox, oy, 15.7, 13.8);
        ctx.fillStyle = 'rgba(255,244,220,0.75)';
        if (q > 0.72) twinkle(ctx, ox + 7.8, oy + 6.8, 4);
        else if (q < 0.2) {
          ctx.beginPath();
          ctx.arc(ox + 7.8, oy + 6.8, 2.6, 0, TAU);
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(18,11,25,0.24)';
      ctx.fillRect(-100, 0, 170, 40);
      ctx.restore();
      // footboard
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.moveTo(-100, 22);
      ctx.lineTo(-100, -26);
      ctx.quadraticCurveTo(-92, -40, -84, -26);
      ctx.lineTo(-84, 22);
      ctx.fill();
      ctx.fillStyle = `rgba(242,166,90,${day})`;
      ctx.fillRect(-100, -25, 3, 46);
      // cat, not consulted
      const cat = (c: string) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        for (const [a, b] of [[-68, -69], [-61, -60], [-43, -44], [-36, -34]]) {
          ctx.moveTo(a, -42);
          ctx.lineTo(b, -22);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-72, -40);
        ctx.quadraticCurveTo(-54, -78, -32, -42);
        ctx.quadraticCurveTo(-34, -33, -42, -36);
        ctx.quadraticCurveTo(-52, -44, -62, -35);
        ctx.quadraticCurveTo(-70, -33, -72, -40);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-74, -46, 8.6, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-82, -48);
        ctx.lineTo(-83, -60);
        ctx.lineTo(-75, -54);
        ctx.lineTo(-68, -61);
        ctx.lineTo(-66, -48);
        ctx.fill();
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-35, -44);
        ctx.quadraticCurveTo(-22, -54, -27, -76 + Math.sin(t * 3) * 1.5);
        ctx.stroke();
      };
      ctx.save();
      ctx.globalAlpha = day;
      ctx.translate(-1.6, -0.9);
      cat(DUSK.apricot);
      ctx.restore();
      cat(DUSK.ink);
      ctx.fillStyle = DUSK.moon;
      for (const a of [-78, -71]) {
        ctx.beginPath();
        ctx.arc(a, -47, 2.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // waterline over the bed's feet
      ctx.fillStyle = '#2a1a40';
      ctx.beginPath();
      ctx.moveTo(494, 400);
      for (let x = 494; x <= 722; x += 6) ctx.lineTo(x, 400 + Math.sin(x * 0.09 + t * 1.4) * 1.8);
      ctx.quadraticCurveTo(700, 419, 608, 419);
      ctx.quadraticCurveTo(516, 419, 494, 400);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,220,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 500; x <= 716; x += 6) ctx.lineTo(x, 400 + Math.sin(x * 0.09 + t * 1.4) * 1.8);
      ctx.stroke();

      // slippers, already leaving
      for (const [qx, qy, a] of [[404, 414, 0.06], [438, 424, -0.08]]) {
        ctx.save();
        ctx.translate(qx + Math.sin(t * 0.4 + a * 9) * 6, qy + Math.sin(t * 1.3 + qx) * 1.4);
        ctx.rotate(a + Math.sin(t * 1.1 + qx) * 0.06);
        ctx.strokeStyle = 'rgba(255,244,220,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 5, 21, 3.4, 0, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = DUSK.clay;
        ctx.beginPath();
        ctx.roundRect(-14, 0, 29, 5, 2.5);
        ctx.fill();
        ctx.fillStyle = DUSK.rose;
        ctx.beginPath();
        ctx.moveTo(-14, 2);
        ctx.quadraticCurveTo(-13, -11, -1, -9);
        ctx.lineTo(4, 2);
        ctx.fill();
        ctx.fillStyle = DUSK.moon;
        ctx.beginPath();
        ctx.arc(-6, -9, 3.2, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    },
  },
];

// A profile facing right, head centred on 0,0, neck running off the bottom.
function profile(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(8, -45);
  ctx.bezierCurveTo(22, -44, 33, -33, 34, -19);
  ctx.quadraticCurveTo(33, -13, 34, -11);
  ctx.quadraticCurveTo(39, -2, 46, 5);
  ctx.quadraticCurveTo(46, 10, 37, 11);
  ctx.quadraticCurveTo(42, 14, 41, 17);
  ctx.quadraticCurveTo(39, 19, 36, 19.5);
  ctx.quadraticCurveTo(41, 22, 39, 26);
  ctx.quadraticCurveTo(34, 27, 35, 31);
  ctx.bezierCurveTo(39, 40, 31, 47, 21, 46);
  ctx.quadraticCurveTo(10, 46, 6, 48);
  ctx.quadraticCurveTo(6, 66, 18, 82);
  ctx.lineTo(-36, 82);
  ctx.quadraticCurveTo(-26, 56, -33, 34);
  ctx.bezierCurveTo(-56, 12, -48, -46, 8, -45);
  ctx.closePath();
}

// Chess pieces for the long game: 0 pawn, 1 lighthouse, 2 sailboat, 3 monarch.
function skyPiece(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, z: number, day: boolean) {
  const TAU = Math.PI * 2;
  const body = day ? DUSK.moon : DUSK.ink;
  const trim = day ? DUSK.rose : DUSK.sky;
  const lamp = day ? DUSK.apricot : DUSK.moon;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(-10, -3, 20, 3);
  ctx.beginPath();
  ctx.ellipse(0, -3, 10, 3.2, 0, 0, TAU);
  ctx.fill();
  const stem = (top: number, a: number, b: number) => {
    ctx.beginPath();
    ctx.moveTo(-a, -4);
    ctx.quadraticCurveTo(-b, -8, -b, -top);
    ctx.lineTo(b, -top);
    ctx.quadraticCurveTo(b, -8, a, -4);
    ctx.fill();
  };
  if (kind === 0) {
    stem(17, 7.5, 2.6);
    ctx.fillStyle = trim;
    ctx.fillRect(-4.6, -18, 9.2, 2.4);
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(0, -22.5, 5.2, 0, TAU);
    ctx.fill();
  } else if (kind === 1) {
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(-4.4, -32);
    ctx.lineTo(4.4, -32);
    ctx.lineTo(7, -4);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-6.3, -11);
    ctx.lineTo(-5.7, -17);
    ctx.lineTo(5.7, -17);
    ctx.lineTo(6.3, -11);
    ctx.fill();
    ctx.fillRect(-6.4, -34, 12.8, 2.6);
    ctx.fillStyle = lamp;
    ctx.fillRect(-3.4, -41, 6.8, 7);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-5.6, -41);
    ctx.lineTo(0, -47.5);
    ctx.lineTo(5.6, -41);
    ctx.fill();
  } else if (kind === 2) {
    stem(12, 7.5, 2.4);
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(10, -16);
    ctx.quadraticCurveTo(7, -10, 0, -10);
    ctx.quadraticCurveTo(-7, -10, -10, -16);
    ctx.fill();
    ctx.fillRect(-0.7, -38, 1.4, 22);
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.moveTo(1.5, -37);
    ctx.quadraticCurveTo(10, -27, 9, -18);
    ctx.lineTo(1.5, -18);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-1.5, -33);
    ctx.lineTo(-7.5, -18);
    ctx.lineTo(-1.5, -18);
    ctx.fill();
  } else {
    stem(30, 8, 3);
    ctx.fillStyle = trim;
    ctx.fillRect(-6, -14, 12, 2.2);
    ctx.fillRect(-7, -32, 14, 2.8);
    ctx.fillStyle = lamp;
    if (day) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13, -44 + Math.sin(a) * 13);
        ctx.lineTo(Math.cos(a + 0.3) * 8, -44 + Math.sin(a + 0.3) * 8);
        ctx.lineTo(Math.cos(a - 0.3) * 8, -44 + Math.sin(a - 0.3) * 8);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, -44, 8.4, 0, TAU);
      ctx.fill();
    } else crescent(ctx, 0, -44, 11, 5.5, -48, 9);
  }
  ctx.restore();
}

// The long game between night and day, and the first breakfast of the year.
const GAME_PIECES: Piece[] = [
  {
    id: 'long-game',
    label: 'The long game: two giants sit waist deep in the sea on either side of a chessboard, a woman made of starry night with the blue afternoon behind her and a figure made of daylight with clouds for hair and the night behind them; their pieces are lighthouses, sailboats, a crescent and a sun, and each time one of them moves, the edge between day and night slides a little way across the sky, while someone in a rowing boat holds up a lantern to follow the play',
    layout: 'wide',
    setup: (_w, _h, r) => ({
      stars: Array.from({ length: 170 }, () => [r(), r(), r()]),
      skin: Array.from({ length: 80 }, () => [r(), r(), r()]),
      glints: Array.from({ length: 70 }, () => [r(), r(), r()]),
      ph: Array.from({ length: 4 }, () => r() * 6),
      start: Math.floor(r() * 4),
    }),
    draw: (ctx, w, h, t, s, p) => {
      const TAU = Math.PI * 2;
      // composed on a 742 x 451 sheet, kept whole at any tile shape
      const u = Math.min(w / 742, h / 451);
      const left = (w - 742 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const y0 = -top / u;
      const W = w / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const hz = 292;
      const ease = (q: number) => {
        const c = Math.max(0, Math.min(1, q));
        return c * c * (3 - 2 * c);
      };

      // four moves to a round: night out, day out, night home, day home
      const clock = t / 5 + s.start + 0.42;
      const turn = Math.floor(clock) % 4;
      const q = clock % 1;
      const slide = ease((q - 0.36) / 0.28);
      const night = turn === 0 ? slide : turn === 1 ? 1 : turn === 2 ? 1 - slide : 0;
      const day = turn === 1 ? slide : turn === 2 ? 1 : turn === 3 ? 1 - slide : 0;
      const reach = ease(q / 0.24) * (1 - ease((q - 0.76) / 0.22));
      const lift = ease((q - 0.28) / 0.1) * (1 - ease((q - 0.62) / 0.1));

      // the two skies, and the evening that is the edge between them
      const edge = 366 - night * 46 + day * 46 + (p.active ? ((p.x - left) / u - 371) * 0.05 : 0);
      const bands = (ya: number, yb: number, cols: (string | CanvasGradient)[], step: number, wob: number) => {
        cols.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(x0 + W + 2, ya);
          for (let y = ya; y <= yb + 8; y += 8) {
            ctx.lineTo(edge + (i - (cols.length - 1) / 2) * step + Math.sin(y * 0.016 + 0.6 + t * 0.18 + i * 0.16) * 20 + Math.sin(y * 0.21 + t * 1.6 + i) * wob, Math.min(y, yb));
          }
          ctx.lineTo(x0 + W + 2, yb);
          ctx.fill();
        });
      };
      ctx.fillStyle = vgrad(ctx, y0, hz, [[0, '#5f9ba6'], [0.6, DUSK.sky], [1, '#c3d8c8']]);
      ctx.fillRect(x0, y0, W, hz - y0);
      cloud(ctx, 262 + Math.sin(t * 0.1 + s.ph[0]) * 9, 62, 17, DUSK.moon, 0.95);
      cloud(ctx, 40 + Math.sin(t * 0.12 + s.ph[1]) * 8, 96, 21, DUSK.moon, 0.9);
      cloud(ctx, 252 + Math.sin(t * 0.09 + s.ph[2]) * 8, 232, 12, DUSK.moon, 0.85);
      bands(y0, hz, ['#b9d3c4', '#edc890', DUSK.apricot, DUSK.rose, '#9c5273', '#5e3a6d', vgrad(ctx, y0, hz, [[0, DUSK.ink], [0.6, DUSK.night], [1, DUSK.violet]])], 19, 0);
      for (const [a, b, c] of s.stars) {
        const qx = x0 + a * W;
        const lit = ease((qx - edge - 78) / 40);
        if (lit <= 0) continue;
        ctx.globalAlpha = lit * (0.35 + 0.55 * Math.abs(Math.sin(t * 0.8 + c * 30)));
        ctx.fillStyle = c > 0.86 ? DUSK.apricot : DUSK.moon;
        const qy = y0 + b * (hz - 12 - y0);
        if (c > 0.92) twinkle(ctx, qx, qy, 4.5);
        else ctx.fillRect(qx, qy, 1.3, 1.3);
      }
      ctx.globalAlpha = 1;

      const sea = (ya: number) => {
        ctx.fillStyle = vgrad(ctx, hz, 451, [[0, '#4f8d99'], [1, '#2c5a6b']]);
        ctx.fillRect(x0, ya, W, 452 - ya);
        bands(ya, 452, ['#8fae9f', '#c98f5c', '#b5654f', '#8a4560', '#5b3a6b', vgrad(ctx, hz, 451, [[0, '#33234f'], [1, DUSK.ink]])], 21, 5);
      };
      sea(hz);

      const bodyFill = (isDay: boolean) => (isDay
        ? vgrad(ctx, 60, 400, [[0, DUSK.sky], [0.38, '#c3d8c8'], [0.62, '#edc890'], [1, DUSK.apricot]])
        : vgrad(ctx, 60, 400, [[0, DUSK.night], [0.5, DUSK.violet], [1, '#5b3a6b']]));

      // one giant, always drawn facing right; day is the same figure mirrored
      const giant = (isDay: boolean) => {
        const mine = isDay ? turn === 1 || turn === 3 : turn === 0 || turn === 2;
        const breathe = Math.sin(t * 0.7 + (isDay ? 2 : 0)) * 1.3;
        ctx.save();
        if (isDay) {
          ctx.translate(742, 0);
          ctx.scale(-1, 1);
        }
        const skin = bodyFill(isDay);
        const hx = 146 + (mine ? reach * 5 : 0);
        const hy = 124 + breathe;
        const torso = () => {
          ctx.beginPath();
          ctx.moveTo(122, 184 + breathe);
          ctx.bezierCurveTo(98, 196, 62, 198, 52, 236);
          ctx.bezierCurveTo(40, 290, 48, 340, 40, 430);
          ctx.lineTo(214, 430);
          ctx.bezierCurveTo(208, 360, 210, 300, 200, 250);
          ctx.bezierCurveTo(196, 214, 184, 200, 164, 188 + breathe);
          ctx.closePath();
        };
        // the far side of the hair
        if (!isDay) {
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.moveTo(hx - 50, hy - 20);
          ctx.bezierCurveTo(hx - 84, hy + 40, hx - 66, hy + 110, hx - 92, hy + 190);
          ctx.bezierCurveTo(hx - 60, hy + 180, hx - 24, hy + 130, hx - 22, hy + 30);
          ctx.fill();
        }
        torso();
        ctx.fillStyle = skin;
        ctx.fill();
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(1.12, 1.12);
        profile(ctx);
        ctx.restore();
        ctx.fill();
        // weather worn on the body
        ctx.save();
        torso();
        ctx.clip();
        if (isDay) {
          cloud(ctx, 92 + Math.sin(t * 0.15 + s.ph[3]) * 12, 262, 19, DUSK.moon, 0.95);
          cloud(ctx, 166 + Math.sin(t * 0.12 + s.ph[1]) * 9, 322, 14, DUSK.moon, 0.9);
          ctx.strokeStyle = DUSK.violet;
          ctx.lineWidth = 2;
          for (const [bx, by, bz] of [[78, 312, 6], [95, 322, 5], [72, 332, 4.5]]) {
            const f = Math.sin(t * 5 + bx) * 1.5;
            ctx.beginPath();
            ctx.moveTo(bx - bz, by - 2 - f);
            ctx.quadraticCurveTo(bx - bz * 0.4, by - 4, bx, by);
            ctx.quadraticCurveTo(bx + bz * 0.4, by - 4, bx + bz, by - 2 - f);
            ctx.stroke();
          }
        } else {
          for (const [a, b, c] of s.skin) {
            ctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(t * 0.9 + c * 20));
            ctx.fillStyle = c > 0.8 ? DUSK.apricot : DUSK.moon;
            if (c > 0.86) twinkle(ctx, 40 + a * 170, 196 + b * 200, 5);
            else ctx.fillRect(40 + a * 170, 196 + b * 200, 1.5, 1.5);
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = DUSK.moon;
          crescent(ctx, 104, 286, 19, 113, 279, 16);
        }
        ctx.restore();

        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(1.12, 1.12);
        // hair: a dark knot of night, or a bank of cloud
        if (isDay) {
          ctx.fillStyle = DUSK.sand;
          for (const [cx, cy, cr] of [[-45, 22, 15], [-52, 2, 17], [-36, 34, 11]]) {
            ctx.beginPath();
            ctx.arc(cx, cy, cr, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = DUSK.moon;
          for (const [cx, cy, cr] of [[17, -44, 13], [0, -52, 17], [-22, -50, 19], [-42, -34, 20], [-50, -12, 18], [-40, 10, 16], [-22, -24, 22], [-26, 0, 13], [-2, -38, 14]]) {
            ctx.beginPath();
            ctx.arc(cx, cy + Math.sin(t * 0.8 + cx) * 0.8, cr, 0, TAU);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = DUSK.ink;
          ctx.beginPath();
          ctx.arc(-50, -46, 21, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(20, -45);
          ctx.bezierCurveTo(-6, -68, -62, -56, -60, -4);
          ctx.bezierCurveTo(-59, 24, -48, 40, -30, 50);
          ctx.bezierCurveTo(-20, 40, -18, 28, -19, 14);
          ctx.bezierCurveTo(-8, 10, -3, 0, -1, -10);
          ctx.bezierCurveTo(8, -20, 22, -27, 33, -26);
          ctx.bezierCurveTo(32, -36, 27, -42, 20, -45);
          ctx.fill();
          ctx.fillStyle = DUSK.moon;
          for (const [cx, cy, cr] of [[-50, -50, 6], [-30, -38, 4], [-44, -8, 5], [-12, -36, 3], [-34, 16, 3.5]]) twinkle(ctx, cx, cy, cr);
        }
        // ear, earring, face
        ctx.fillStyle = isDay ? '#a9cdc6' : '#54397a';
        ctx.beginPath();
        ctx.ellipse(-9, 3, 5.5, 8, 0.15, 0, TAU);
        ctx.fill();
        ctx.fillStyle = isDay ? DUSK.apricot : DUSK.moon;
        ctx.beginPath();
        ctx.arc(-9, 17, 5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(217,108,117,0.6)';
        ctx.beginPath();
        ctx.arc(17, 13, 6.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = isDay ? DUSK.violet : DUSK.moon;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); // eyes down, on the board
        ctx.moveTo(15, -6);
        ctx.quadraticCurveTo(22, 0, 29, -5);
        ctx.moveTo(18, -3.5);
        ctx.lineTo(16, 0);
        ctx.moveTo(22.5, -2.4);
        ctx.lineTo(22.5, 1.8);
        ctx.moveTo(26.5, -3.4);
        ctx.lineTo(28.5, 0);
        ctx.moveTo(14, -17);
        ctx.quadraticCurveTo(21, -22, 29, -18);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      };
      giant(false);
      giant(true);

      // the table: a board on one turned leg, standing in the sea
      const P = (i: number, j: number): [number, number, number] => {
        const k = 1 / (1 + (j / 8) * 0.5);
        return [371 + (i / 8 - 0.5) * 322 * k, 172 + 176 * k, k];
      };
      const poly = (pts: number[][], c: string | CanvasGradient) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(350, 356);
      ctx.quadraticCurveTo(364, 372, 358, 384);
      ctx.quadraticCurveTo(344, 396, 340, 424);
      ctx.lineTo(402, 424);
      ctx.quadraticCurveTo(398, 396, 384, 384);
      ctx.quadraticCurveTo(378, 372, 392, 356);
      ctx.fill();
      poly([[193, 354], [549, 354], [543, 369], [199, 369]], DUSK.ink);
      poly([[193, 354], [549, 354], [488, 283], [254, 283]], '#7d4338');
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(193, 353, 356, 1.6);
      for (let j = 7; j >= 0; j--) {
        for (let i = 0; i < 8; i++) {
          poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], (i + j) % 2 ? '#eab879' : '#7a4a78');
        }
      }

      // the position: kind, file, rank, side
      const men: [number, number, number, boolean][] = [
        [1, 0, 7, false], [0, 1, 6, false], [3, 0, 4, false], [0, 1, 3, false], [2, 2, 1, false], [0, 1, 0, false],
        [1, 7, 7, true], [0, 6, 5, true], [3, 7, 3, true], [2, 5, 6, true], [0, 6, 2, true], [0, 6, 0, true],
      ];
      const at = men.map(([kind, i, j, d]) => {
        let fi = i;
        let fj = j;
        let up = 0;
        if (!d && kind === 2) { // the night boat sails two along, two up
          fi += 2 * night;
          fj += 2 * night;
          up = turn % 2 === 0 ? lift : 0;
        }
        if (d && kind === 2) {
          fi -= 2 * day;
          fj -= 2 * day;
          up = turn % 2 === 1 ? lift : 0;
        }
        const [x, y, k] = P(fi + 0.5, fj + 0.45);
        return { kind, d, x, y, k, up };
      }).sort((a, b) => a.y - b.y);
      for (const m of at) {
        ctx.fillStyle = `rgba(18,11,25,${0.4 - m.up * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(m.x + 4, m.y + 1, 13 * m.k, 4 * m.k, 0, 0, TAU);
        ctx.fill();
        skyPiece(ctx, m.kind, m.x, m.y - m.up * 20, 1.14 * m.k, m.d);
      }

      // the playing arms, over everything on the board
      const arm = (isDay: boolean) => {
        const m = at.find((a) => a.d === isDay && a.kind === 2)!;
        const go = (turn % 2 === 1) === isDay ? reach : 0;
        const mx = isDay ? 742 - m.x : m.x;
        const sx = 168;
        const sy = 232;
        const tx = 236 + (mx - 236) * go;
        const ty = 334 + (m.y - m.up * 20 - 46 * m.k - 334) * go - Math.sin(Math.min(1, go) * Math.PI) * 26;
        const dx = tx - sx;
        const dy = ty - sy;
        const d = Math.hypot(dx, dy);
        const L = Math.max(94, d / 2 + 1);
        const bend = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
        const ex = sx + dx / 2 - (dy / d) * bend;
        const ey = sy + dy / 2 + (dx / d) * bend;
        ctx.save();
        if (isDay) {
          ctx.translate(742, 0);
          ctx.scale(-1, 1);
        }
        const limb = (c: string | CanvasGradient, pad: number) => {
          ctx.strokeStyle = c;
          ctx.fillStyle = c;
          ctx.lineWidth = 31 + pad;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.lineWidth = 20 + pad;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(tx - 6, ty - 4);
          ctx.stroke();
          ctx.lineWidth = 6.5 + pad; // finger and thumb
          ctx.beginPath();
          ctx.moveTo(tx - 4, ty - 8);
          ctx.quadraticCurveTo(tx + 10, ty - 8, tx + 7, ty + 6);
          ctx.moveTo(tx - 6, ty);
          ctx.lineTo(tx - 5, ty + 9);
          ctx.stroke();
        };
        // the rim light fades out at the shoulder, so the arm grows from the body
        const rgb = isDay ? '251,227,186' : '138,106,168';
        const rim = ctx.createLinearGradient(sx, sy, ex, ey);
        rim.addColorStop(0.1, `rgba(${rgb},0)`);
        rim.addColorStop(0.8, `rgba(${rgb},1)`);
        limb(rim, 2.4);
        limb(bodyFill(isDay), 0);
        ctx.fillStyle = DUSK.moon;
        if (!isDay) {
          for (let i = 1; i < 6; i++) {
            const k = i / 6;
            twinkle(ctx, sx + (ex - sx) * k + (i % 2 ? 6 : -6), sy + (ey - sy) * k, 3.2);
            twinkle(ctx, ex + (tx - ex) * k * 0.85 + (i % 2 ? -3 : 3), ey + (ty - ey) * k * 0.85, 2.4);
          }
        }
        ctx.restore();
      };
      arm(false);
      arm(true);

      // the water closes over them at the waist
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, 453);
      for (let x = x0; x <= x0 + W + 6; x += 6) ctx.lineTo(x, 404 + Math.sin(x * 0.045 + t * 1.1) * 1.6);
      ctx.lineTo(x0 + W + 6, 453);
      ctx.clip();
      sea(398);
      ctx.restore();
      for (const [cx, rx, c] of [[128, 104, DUSK.moon], [614, 104, DUSK.apricot], [371, 46, DUSK.moon]] as [number, number, string][]) {
        for (let i = 0; i < 3; i++) {
          const g = (t * 0.16 + i / 3) % 1;
          ctx.globalAlpha = 0.5 * (1 - g) * Math.min(1, g * 6);
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(cx, 406, rx + g * 26, 5 + g * 9, 0, 0.1, Math.PI - 0.1);
          ctx.stroke();
        }
      }
      for (const [a, b, c] of s.glints) {
        const gx = x0 + a * W;
        const gy = b < 0.3 ? hz + 5 + b * 80 : 412 + b * 36;
        if (b < 0.3 && ((gx > 30 && gx < 235) || (gx > 505 && gx < 712))) continue;
        ctx.globalAlpha = 0.16 + 0.3 * Math.abs(Math.sin(t * 0.9 + c * 20));
        ctx.fillStyle = c > 0.6 ? DUSK.moon : DUSK.sky;
        ctx.fillRect(gx + Math.sin(t * 0.6 + c * 9) * 4, gy, 8 + c * 20, 1.3);
      }
      ctx.globalAlpha = 1;

      // the spectator
      ctx.save();
      ctx.translate(474, 430 + Math.sin(t * 1.1) * 1.4);
      ctx.rotate(Math.sin(t * 0.9) * 0.025);
      const gl = ctx.createRadialGradient(-27, -42, 0, -27, -42, 46);
      gl.addColorStop(0, 'rgba(242,166,90,0.6)');
      gl.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(-75, -90, 96, 96);
      const rower = (c: string) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.quadraticCurveTo(-8, -21, 1, -23);
        ctx.quadraticCurveTo(11, -20, 12, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -29, 6.6, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-1, -19);
        ctx.lineTo(-13, -24);
        ctx.lineTo(-25, -47);
        ctx.stroke();
      };
      ctx.save();
      ctx.translate(-1.4, -0.9);
      rower(DUSK.apricot);
      ctx.restore();
      rower(DUSK.ink);
      ctx.fillStyle = DUSK.rose;
      ctx.beginPath();
      ctx.arc(1, -31, 7, Math.PI * 1.02, Math.PI * 2.02);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.roundRect(-31, -45, 8.5, 11, 3);
      ctx.fill();
      ctx.fillStyle = DUSK.apricot;
      ctx.fillRect(-32, -46, 10.5, 2);
      ctx.fillRect(-32, -35, 10.5, 2);
      ctx.fillStyle = DUSK.clay;
      ctx.beginPath();
      ctx.moveTo(-36, -7);
      ctx.quadraticCurveTo(0, 0, 36, -7);
      ctx.quadraticCurveTo(30, 10, 18, 11);
      ctx.lineTo(-18, 11);
      ctx.quadraticCurveTo(-30, 10, -36, -7);
      ctx.fill();
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-36, -7);
      ctx.quadraticCurveTo(0, 0, 36, -7);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,244,220,0.35)';
      ctx.fillRect(438, 442, 74, 1.5);
    },
  },
  {
    id: 'moon-egg',
    label: 'First breakfast: over the night dunes the moon has cracked open like an egg, its two cratered half shells swinging apart, and out of it slides the sun, a round golden yolk wrapped in glowing white, falling toward a frying pan that a small figure holds out over a campfire; a cat with a napkin sits waiting by an empty plate, and on the sand lies an egg box full of moons for the days to come, one cup already empty',
    layout: 'portrait',
    still: true,
    setup: (_w, _h, r) => ({
      stars: Array.from({ length: 150 }, () => [r(), r(), r()]),
      craters: Array.from({ length: 9 }, () => [r(), r(), r()]),
      teeth: Array.from({ length: 11 }, () => r()),
      shards: Array.from({ length: 9 }, () => [r(), r(), r()]),
      tufts: Array.from({ length: 26 }, () => [r(), r(), r()]),
      tilt: 0.38 + r() * 0.07,
      ph: [r() * 6, r() * 6],
    }),
    draw: (ctx, w, h, _t, s) => {
      const TAU = Math.PI * 2;
      // composed on a 361 x 451 sheet
      const u = Math.min(w / 361, h / 451);
      const left = (w - 361 * u) / 2;
      const top = h - 451 * u;
      const x0 = -left / u;
      const y0 = -top / u;
      const W = w / u;
      ctx.translate(left, top);
      ctx.scale(u, u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const CX = 206;
      const YY = 246; // the yolk

      ctx.fillStyle = vgrad(ctx, y0, 372, [[0, DUSK.ink], [0.35, DUSK.night], [0.66, DUSK.violet], [0.88, '#9c5273'], [1, DUSK.rose]]);
      ctx.fillRect(x0, y0, W, 372 - y0);
      for (const [a, b, c] of s.stars) {
        ctx.globalAlpha = (0.35 + c * 0.6) * (1 - b * 0.6);
        ctx.fillStyle = c > 0.85 ? DUSK.apricot : DUSK.moon;
        const sx = x0 + a * W;
        const sy = y0 + b * (300 - y0);
        if (c > 0.93) twinkle(ctx, sx, sy, 4.5);
        else ctx.fillRect(sx, sy, 1.3, 1.3);
      }
      ctx.globalAlpha = 1;
      const halo = (x: number, y: number, r: number, c: string, a: number) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${c},${a})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      halo(CX, YY, 190, '242,166,90', 0.55);
      halo(CX, 105, 150, '255,244,220', 0.2);

      // dunes
      ridge(ctx, x0 + W + 2, 452, 338, 9, 0.014, s.ph[0], '#6b3f68');
      ridge(ctx, x0 + W + 2, 452, 358, 7, 0.017, s.ph[1], '#452c5e');
      const sand = (x: number) => 394 + Math.sin(x * 0.012 + 0.6) * 5;
      ctx.fillStyle = vgrad(ctx, 388, 451, [[0, '#3a2350'], [1, DUSK.ink]]);
      ctx.beginPath();
      ctx.moveTo(x0 - 2, 453);
      for (let x = x0 - 2; x <= x0 + W + 6; x += 5) ctx.lineTo(x, sand(x));
      ctx.lineTo(x0 + W + 6, 453);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.translate(CX, 404);
      ctx.scale(1, 0.24);
      halo(0, 0, 130, '242,166,90', 0.6);
      ctx.restore();

      // the shell: two halves hinged at the top, hollow and lit from inside
      const R = 72;
      const hingeY = 26;
      const teeth = (fn: (x: number, y: number) => void) => {
        for (let i = 0; i <= 11; i++) fn((i === 0 || i === 11 ? 0 : (i % 2 ? 1 : -1) * (4 + s.teeth[i % 11] * 6)), (i / 11) * 2 * R);
      };
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(CX + side * 3, hingeY);
        ctx.rotate(-side * s.tilt);
        ctx.scale(side, 1);
        const inner = ctx.createRadialGradient(0, R * 1.25, 4, 0, R, R);
        inner.addColorStop(0, DUSK.apricot);
        inner.addColorStop(0.6, DUSK.rose);
        inner.addColorStop(1, '#6b3f68');
        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.ellipse(0, R, 23, R - 1, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = DUSK.moon;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, R, 23, R - 1, 0, Math.PI / 2, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        teeth((x, y) => (y === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.arc(0, R, R, Math.PI / 2, -Math.PI / 2, true);
        ctx.closePath();
        const g = ctx.createRadialGradient(20, R * 0.7, 6, 14, R, R * 1.05);
        g.addColorStop(0, DUSK.moon);
        g.addColorStop(0.7, '#f4e6c6');
        g.addColorStop(1, '#cdb592');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        ctx.clip();
        s.craters.forEach(([a, b, c]: number[], i: number) => {
          if (i % 2 === (side > 0 ? 1 : 0)) return;
          const cx = ((i >> 1) % 2 ? 44 : 20) + a * 14;
          const cy = 16 + ((i / 9 + b * 0.1) % 1) * 112;
          const cr = 4 + c * 8;
          ctx.fillStyle = '#d9c39c';
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#e9d8b4';
          ctx.beginPath();
          ctx.arc(cx + 1.4, cy + 1.6, cr * 0.8, 0, TAU);
          ctx.fill();
        });
        ctx.restore();
        ctx.restore();
      }

      // the white, one long slow drop, with the sun inside it
      const white = (grow: number) => {
        ctx.beginPath();
        ctx.moveTo(CX - 31 - grow, 132);
        ctx.bezierCurveTo(CX - 20 - grow, 168, CX - 14 - grow, 184, CX - 32 - grow, 212);
        ctx.bezierCurveTo(CX - 56 - grow, 244, CX - 42 - grow, 284, CX - 19 - grow, 294);
        ctx.bezierCurveTo(CX - 9 - grow, 304, CX - 14 - grow, 322, CX - 12 - grow, 342);
        ctx.lineTo(CX + 14 + grow, 342);
        ctx.bezierCurveTo(CX + 12 + grow, 322, CX + 10 + grow, 306, CX + 24 + grow, 292);
        ctx.bezierCurveTo(CX + 46 + grow, 280, CX + 53 + grow, 240, CX + 31 + grow, 210);
        ctx.bezierCurveTo(CX + 14 + grow, 184, CX + 20 + grow, 166, CX + 31 + grow, 132);
        ctx.quadraticCurveTo(CX, 168, CX - 31 - grow, 132);
        ctx.closePath();
      };
      // the pan goes behind the drop
      const PY = 340;
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.moveTo(CX - 62, PY);
      ctx.quadraticCurveTo(CX - 54, PY + 21, CX - 40, PY + 22);
      ctx.lineTo(CX + 40, PY + 22);
      ctx.quadraticCurveTo(CX + 54, PY + 21, CX + 62, PY);
      ctx.fill();
      ctx.fillStyle = '#2c1b3f';
      ctx.beginPath();
      ctx.ellipse(CX, PY, 62, 12, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.apricot;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = DUSK.moon; // what has landed already
      ctx.beginPath();
      ctx.moveTo(CX - 44, PY + 1);
      ctx.bezierCurveTo(CX - 46, PY - 7, CX - 18, PY - 6, CX - 8, PY - 7);
      ctx.bezierCurveTo(CX + 20, PY - 9, CX + 30, PY - 4, CX + 42, PY - 3);
      ctx.bezierCurveTo(CX + 52, PY + 2, CX + 30, PY + 7, CX + 12, PY + 6);
      ctx.bezierCurveTo(CX - 6, PY + 10, CX - 40, PY + 8, CX - 44, PY + 1);
      ctx.fill();
      white(5);
      ctx.fillStyle = 'rgba(255,244,220,0.22)';
      ctx.fill();
      white(0);
      ctx.fillStyle = vgrad(ctx, 132, 342, [[0, 'rgba(255,244,220,0.96)'], [0.55, '#fbeacb'], [1, DUSK.moon]]);
      ctx.fill();
      const yolk = ctx.createRadialGradient(CX - 9, YY - 11, 3, CX, YY, 34);
      yolk.addColorStop(0, '#ffd99a');
      yolk.addColorStop(0.5, DUSK.apricot);
      yolk.addColorStop(1, DUSK.rose);
      ctx.fillStyle = 'rgba(242,166,90,0.4)';
      ctx.beginPath();
      ctx.arc(CX, YY, 37, 0, TAU);
      ctx.fill();
      ctx.fillStyle = yolk;
      ctx.beginPath();
      ctx.arc(CX, YY, 32, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = DUSK.moon;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX, YY, 24, Math.PI * 1.08, Math.PI * 1.38);
      ctx.stroke();

      // chips of shell
      for (const [a, b, c] of s.shards) {
        const sx = CX + (a < 0.5 ? -1 : 1) * (62 + b * 62);
        const sy = 196 + c * 112;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a * 20);
        ctx.fillStyle = b > 0.5 ? DUSK.moon : DUSK.sand;
        const z = 3 + c * 4;
        ctx.beginPath();
        ctx.moveTo(-z, z * 0.5);
        ctx.lineTo(z * 0.2, -z);
        ctx.lineTo(z, z * 0.7);
        ctx.fill();
        ctx.restore();
      }

      // the fire under the pan
      const flame = (x: number, y: number, fw: number, fh: number, lean: number, c: string) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x - fw * 1.3, y - fh * 0.1, x - fw * 0.7, y - fh * 0.55, x + lean, y - fh);
        ctx.bezierCurveTo(x + fw * 0.5, y - fh * 0.6, x + fw * 1.3, y - fh * 0.2, x, y);
        ctx.fill();
      };
      flame(CX - 13, 404, 11, 27, -4, DUSK.rose);
      flame(CX + 14, 404, 11, 25, 5, DUSK.rose);
      flame(CX, 405, 14, 36, 2, DUSK.rose);
      flame(CX - 8, 405, 8, 18, -2, DUSK.apricot);
      flame(CX + 9, 405, 8, 17, 3, DUSK.apricot);
      flame(CX, 406, 9, 25, 1, DUSK.apricot);
      flame(CX, 406, 5, 14, 1, DUSK.moon);
      ctx.lineWidth = 8;
      ctx.strokeStyle = DUSK.clay;
      ctx.beginPath();
      ctx.moveTo(CX - 27, 410);
      ctx.lineTo(CX + 21, 403);
      ctx.stroke();
      ctx.strokeStyle = '#7d4338';
      ctx.beginPath();
      ctx.moveTo(CX - 21, 403);
      ctx.lineTo(CX + 27, 410);
      ctx.stroke();
      ctx.fillStyle = DUSK.sand;
      for (const [lx, ly] of [[CX - 27, 410], [CX + 27, 410]]) {
        ctx.beginPath();
        ctx.arc(lx, ly, 2.8, 0, TAU);
        ctx.fill();
      }

      // the cook
      ctx.strokeStyle = DUSK.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(CX - 60, 343);
      ctx.lineTo(90, 353);
      ctx.stroke();
      const cook = (c: string) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(61, 388);
        ctx.lineTo(57, 416);
        ctx.moveTo(74, 388);
        ctx.lineTo(77, 416);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(52, 413, 18, 8, [3, 5, 2, 2]);
        ctx.roundRect(72, 413, 18, 8, [3, 5, 2, 2]);
        ctx.fill();
        ctx.beginPath(); // dress, leaning back from the heat
        ctx.moveTo(56, 327);
        ctx.quadraticCurveTo(66, 322, 76, 328);
        ctx.quadraticCurveTo(80, 358, 89, 393);
        ctx.quadraticCurveTo(68, 400, 46, 394);
        ctx.quadraticCurveTo(54, 358, 56, 327);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(67, 311, 12.5, 0, TAU);
        ctx.fill();
        ctx.beginPath(); // nose, turned up to look
        ctx.moveTo(77, 303);
        ctx.lineTo(83.5, 306);
        ctx.lineTo(78, 311);
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(62, 334);
        ctx.quadraticCurveTo(72, 360, 99, 353);
        ctx.moveTo(72, 333);
        ctx.quadraticCurveTo(86, 350, 110, 350);
        ctx.stroke();
      };
      ctx.save();
      ctx.translate(1.8, -1.2);
      cook(DUSK.apricot);
      ctx.restore();
      cook(DUSK.ink);
      ctx.fillStyle = DUSK.sky; // apron
      ctx.beginPath();
      ctx.moveTo(74, 358);
      ctx.quadraticCurveTo(80, 372, 84, 387);
      ctx.quadraticCurveTo(74, 391, 62, 390);
      ctx.quadraticCurveTo(66, 372, 65, 357);
      ctx.fill();
      ctx.strokeStyle = DUSK.sky;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(54, 356);
      ctx.lineTo(74, 358);
      ctx.moveTo(54, 356);
      ctx.quadraticCurveTo(43, 350, 45, 359);
      ctx.quadraticCurveTo(48, 362, 54, 356);
      ctx.lineTo(47, 372);
      ctx.stroke();
      ctx.fillStyle = DUSK.rose; // headscarf
      ctx.beginPath();
      ctx.arc(66, 310, 13.4, Math.PI * 0.86, Math.PI * 1.78);
      ctx.quadraticCurveTo(66, 305, 54, 316);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(55, 313);
      ctx.lineTo(41, 311);
      ctx.lineTo(45, 318);
      ctx.lineTo(40, 325);
      ctx.fill();

      // the cat, dressed for it
      const cat = (c: string) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(296, 418);
        ctx.bezierCurveTo(290, 396, 294, 376, 304, 370);
        ctx.bezierCurveTo(322, 372, 334, 396, 332, 418);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(303, 361, 14, 12, -0.15, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(290, 357);
        ctx.lineTo(291, 341);
        ctx.lineTo(302, 350);
        ctx.lineTo(312, 340);
        ctx.lineTo(316, 356);
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(328, 414);
        ctx.bezierCurveTo(352, 416, 350, 392, 342, 380);
        ctx.stroke();
      };
      ctx.save();
      ctx.translate(-1.7, -1);
      cat(DUSK.apricot);
      ctx.restore();
      cat(DUSK.ink);
      ctx.fillStyle = DUSK.moon;
      for (const ex of [295.5, 305.5]) {
        ctx.beginPath();
        ctx.arc(ex, 359, 3.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = DUSK.ink;
      for (const ex of [294.4, 304.4]) {
        ctx.beginPath();
        ctx.ellipse(ex, 357.8, 1.2, 2, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = DUSK.rose; // napkin
      ctx.beginPath();
      ctx.moveTo(293, 372);
      ctx.quadraticCurveTo(303, 377, 313, 371);
      ctx.lineTo(302, 393);
      ctx.fill();
      ctx.fillStyle = DUSK.sand; // plate
      ctx.beginPath();
      ctx.ellipse(272, 422, 21, 5.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.ellipse(272, 420.6, 21, 5.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e0cfae';
      ctx.beginPath();
      ctx.ellipse(272, 420.8, 13, 3, 0, 0, TAU);
      ctx.fill();

      // tomorrow's moons
      const bx = 108;
      const by = 433;
      ctx.fillStyle = '#54304a'; // lid
      ctx.beginPath();
      ctx.roundRect(bx - 2, by - 21, 116, 20, [6, 6, 0, 0]);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.fillRect(bx + 2, by - 9, 108, 10);
      for (let i = 0; i < 5; i++) {
        const mx = bx + 14 + i * 21;
        if (i === 3) continue;
        const mg = ctx.createRadialGradient(mx + 3, by - 7, 1, mx, by - 3, 11);
        mg.addColorStop(0, DUSK.moon);
        mg.addColorStop(1, '#d9c39c');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(mx, by - 3, 8.6, 10.4, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(181,101,79,0.3)';
        ctx.beginPath();
        ctx.arc(mx - 3, by - 6 + (i % 2) * 2, 2, 0, TAU);
        ctx.arc(mx + 3, by - 2 - (i % 3), 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = DUSK.clay; // tray, scalloped
      ctx.beginPath();
      ctx.moveTo(bx - 2, by - 2);
      for (let i = 0; i < 5; i++) {
        const mx = bx + 14 + i * 21;
        ctx.quadraticCurveTo(mx, by + 7, mx + 10.5, by - 2);
      }
      ctx.lineTo(bx + 114, by - 2);
      ctx.lineTo(bx + 108, by + 15);
      ctx.lineTo(bx + 4, by + 15);
      ctx.fill();
      ctx.strokeStyle = '#8f4c40';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(bx + 24.5 + i * 21, by + 2);
        ctx.lineTo(bx + 24.5 + i * 21, by + 13);
      }
      ctx.stroke();
      // pebbles
      ctx.fillStyle = '#5a3a6a';
      for (const [a, b, c] of s.tufts) {
        const gx = x0 + a * W;
        const gy = 426 + b * 22;
        if (gx > 100 && gx < 300) continue;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 1.2 + c * 2, 0.8 + c, 0, 0, TAU);
        ctx.fill();
      }
    },
  },
];

// Hanging order: rows are hero | 3 portraits | portrait+wide | wide+portrait.
const ORDER = [
  'melting-sun',
  'door', 'stones', 'ladder',
  'cloud-room', 'eye-sun',
  'py-halftone',
  'pool', 'corridor',
  'py-topography', 'arches', 'py-attractor',
  'day-beacon', 'night-tree',
  'sky-line',
  'moon-balloon', 'sky-stair',
  'night-beam', 'umbrella-rain',
  'moon-cage', 'sand-up',
  'sea-above', 'peeled-dusk',
  'bottled-dusk', 'window-flock',
  'sky-drawers', 'star-glass',
  'moon-catch', 'cloud-train',
  'moon-swing', 'noon-well',
  'night-kite', 'dusk-pour',
  'sleeping-range', 'struck-sun',
  'night-is-a-door', 'whale-town',
  'noon-skater', 'knitted-night',
  'sun-hearth', 'piano-tide',
  'sea-book', 'peeled-sun',
  'unzipped-day', 'moon-carousel',
  'night-record', 'dusk-moth',
  'night-cat', 'moon-garden',
  'sky-laundry', 'sea-call',
  'dandelion-midnight', 'cuckoo-sun',
  'long-game', 'moon-egg',
  'sky-fish',
];
const ALL = [...PIECES, ...NEW_PIECES, ...BEACON_PIECES, ...STAIR_PIECES, ...LINE_PIECES, ...BEAM_PIECES, ...CAGE_PIECES, ...SEA_PIECES, ...JAR_PIECES, ...DRAWER_PIECES, ...TRAIN_PIECES, ...SWING_PIECES, ...POUR_PIECES, ...SLEEPER_PIECES, ...WHALE_PIECES, ...SKATE_PIECES, ...PIANO_PIECES, ...BOOK_PIECES, ...CAROUSEL_PIECES, ...GRAMOPHONE_PIECES, ...GARDEN_PIECES, ...LAUNDRY_PIECES, ...MIDNIGHT_PIECES, ...GAME_PIECES];
const GALLERY: Piece[] = ORDER.map((id) => ALL.find((p) => p.id === id)!).filter(Boolean);

/* ───────── tile ───────── */

function makeGrain(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(w));
  c.height = Math.max(1, Math.floor(h));
  const g = c.getContext('2d');
  if (!g) return c;
  const img = g.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 18;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Cursor tilt: every frame leans toward the pointer like a print on a wire.
function useTilt() {
  const ref = useRef<HTMLButtonElement>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-ny * 6).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(nx * 8).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${((nx + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${((ny + 0.5) * 100).toFixed(1)}%`);
  };
  const onPointerLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  return { ref, onPointerMove, onPointerLeave };
}

function ImageTile({ piece }: { piece: Piece }) {
  const tilt = useTilt();
  return (
    <button type="button" className="vg-tile vg-tile-image" aria-label={piece.label} {...tilt}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={piece.src} alt="" loading="lazy" decoding="async" />
    </button>
  );
}

function CanvasTile({ piece }: { piece: Piece }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const tilt = useTilt();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !piece.draw || !piece.setup) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = piece.draw;
    const setup = piece.setup;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let state: any;
    let grain: HTMLCanvasElement | null = null;
    const pointer: Pointer = { x: 0, y: 0, active: false };
    let visible = false;
    let raf = 0;
    let pending = 0;
    let t = 0;

    function paint() {
      if (!ctx || w === 0 || h === 0) return;
      ctx.save();
      draw(ctx, w, h, t, state, pointer);
      ctx.restore();
      if (grain) {
        ctx.globalCompositeOperation = 'overlay';
        ctx.drawImage(grain, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    function size() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === w && rect.height === h) return;
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state = setup(w, h, rng(seed));
      grain = makeGrain(w, h);
      paint();
    }

    function frame() {
      t += 0.016;
      paint();
      if (visible) raf = requestAnimationFrame(frame);
    }

    const animated = !piece.still && !reduceMotion;
    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (animated && visible && !was) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => size());
    ro.observe(canvas);
    size();

    // Interactive stills repaint once per frame while the cursor moves.
    const repaintStill = () => {
      if (!piece.still || !piece.interactive || pending) return;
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
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pending);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, [piece, seed]);

  return (
    <button
      type="button"
      className="vg-tile"
      aria-label={`${piece.label}. Activate to re-dream it.`}
      onClick={() => setSeed(Math.floor(Math.random() * 1e9))}
      {...tilt}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </button>
  );
}

function Tile({ piece }: { piece: Piece }) {
  return piece.src ? <ImageTile piece={piece} /> : <CanvasTile piece={piece} />;
}

export default function VisualGallery() {
  return (
    <ul className="vg-grid">
      {GALLERY.map((p) => (
        <li key={p.id} className={`vg-cell vg-${p.layout}`}>
          <Tile piece={p} />
        </li>
      ))}
    </ul>
  );
}
