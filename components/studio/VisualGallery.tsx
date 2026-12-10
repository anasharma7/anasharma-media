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
  still?: boolean;
  setup: (w: number, h: number, r: Rand) => any;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, s: any, p: Pointer) => void;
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
    setup: (_w, _h, r) => ({ r, dx: 0.3 + r() * 0.25, spheres: Array.from({ length: 3 }, () => [r(), r(), r()]) }),
    draw: (ctx, w, h, _t, s) => {
      const r: Rand = s.r;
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
      stars(ctx, w, h, 160, r);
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
    setup: (_w, _h, r) => ({ ax: 0.15 + r() * 0.2, look: (r() - 0.5) * 0.5 }),
    draw: (ctx, w, h, _t, s) => {
      const hz = h * 0.56;
      ctx.fillStyle = vgrad(ctx, 0, hz, [
        [0, DUSK.rose],
        [0.7, DUSK.apricot],
        [1, DUSK.moon],
      ]);
      ctx.fillRect(0, 0, w, hz);
      // checkerboard in one-point perspective
      const vpx = w / 2;
      const rows = 14;
      const cols = 16;
      for (let i = 0; i < rows; i++) {
        const y0 = hz + (h - hz) * Math.pow(i / rows, 2);
        const y1 = hz + (h - hz) * Math.pow((i + 1) / rows, 2);
        const k0 = (y0 - hz) / (h - hz);
        const k1 = (y1 - hz) / (h - hz);
        for (let j = -cols; j < cols; j++) {
          const u0 = (j / cols) * w * 2.2;
          const u1 = ((j + 1) / cols) * w * 2.2;
          ctx.fillStyle = (i + j) % 2 === 0 ? DUSK.sand : DUSK.clay;
          ctx.beginPath();
          ctx.moveTo(vpx + u0 * k0, y0);
          ctx.lineTo(vpx + u1 * k0, y0);
          ctx.lineTo(vpx + u1 * k1, y1);
          ctx.lineTo(vpx + u0 * k1, y1);
          ctx.closePath();
          ctx.fill();
        }
      }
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
      const ix = ex + s.look * ew;
      const ig = ctx.createRadialGradient(ix, ey, 2, ix, ey, eh * 0.95);
      ig.addColorStop(0, DUSK.night);
      ig.addColorStop(0.35, DUSK.sky);
      ig.addColorStop(1, '#3f7a86');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(ix, ey, eh * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.ink;
      ctx.beginPath();
      ctx.arc(ix, ey, eh * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DUSK.moon;
      ctx.beginPath();
      ctx.arc(ix - eh * 0.25, ey - eh * 0.28, eh * 0.12, 0, Math.PI * 2);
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

function Tile({ piece }: { piece: Piece }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let state: any;
    let grain: HTMLCanvasElement | null = null;
    const pointer: Pointer = { x: 0, y: 0, active: false };
    let visible = false;
    let raf = 0;
    let t = 0;

    function paint() {
      if (!ctx || w === 0 || h === 0) return;
      piece.draw(ctx, w, h, t, state, pointer);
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
      state = piece.setup(w, h, rng(seed));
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

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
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
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </button>
  );
}

export default function VisualGallery() {
  return (
    <ul className="vg-grid">
      {PIECES.map((p) => (
        <li key={p.id} className={`vg-cell vg-${p.layout}`}>
          <Tile piece={p} />
        </li>
      ))}
    </ul>
  );
}
