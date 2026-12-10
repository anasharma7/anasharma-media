'use client';

import { useEffect, useRef, useState } from 'react';

// Visual-only generative gallery for the Mixmedia Studio.
// Every tile is a live canvas piece. No on-screen text: labels live in
// aria-label only. Click a tile to reseed it, hover to disturb it.

const PALETTE = {
  void: '#0a0b0d',
  cyan: '#4fd1c5',
  red: '#ff4433',
  indigo: '#818cf8',
  amber: '#e8b84f',
  bone: '#edebe4',
};

type Pointer = { x: number; y: number; active: boolean };
type Piece = {
  id: string;
  label: string;
  span?: 'wide' | 'tall';
  setup: (w: number, h: number, seed: number) => unknown;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, state: any, p: Pointer) => void;
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const PIECES: Piece[] = [
  {
    id: 'flow',
    label: 'Flow field: thousands of particles following a shifting vector field',
    span: 'wide',
    setup: (w, h, seed) => {
      const r = rng(seed);
      return {
        k: 0.002 + r() * 0.004,
        hueSet: [PALETTE.cyan, PALETTE.indigo, PALETTE.red],
        parts: Array.from({ length: 700 }, () => ({ x: r() * w, y: r() * h, c: Math.floor(r() * 3) })),
      };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = 'rgba(10,11,13,0.06)';
      ctx.fillRect(0, 0, w, h);
      for (const q of s.parts) {
        let a = Math.sin(q.x * s.k + t * 0.3) * Math.PI + Math.cos(q.y * s.k - t * 0.2) * Math.PI;
        if (p.active) {
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 120) a += (1 - d / 120) * 2.5;
        }
        const nx = q.x + Math.cos(a) * 1.4;
        const ny = q.y + Math.sin(a) * 1.4;
        ctx.strokeStyle = s.hueSet[q.c] + '66';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        q.x = nx;
        q.y = ny;
        if (q.x < 0 || q.x > w || q.y < 0 || q.y > h) {
          q.x = Math.random() * w;
          q.y = Math.random() * h;
        }
      }
    },
  },
  {
    id: 'orbit',
    label: 'Orbital rings: concentric arcs rotating at different speeds',
    setup: (_w, _h, seed) => {
      const r = rng(seed);
      return {
        rings: Array.from({ length: 14 }, (_, i) => ({
          speed: (r() - 0.5) * 0.04,
          len: 0.3 + r() * 1.5,
          off: r() * Math.PI * 2,
          col: [PALETTE.cyan, PALETTE.amber, PALETTE.red, PALETTE.indigo][i % 4],
          w: 1 + r() * 3,
        })),
      };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      const cx = p.active ? w / 2 + (p.x - w / 2) * 0.15 : w / 2;
      const cy = p.active ? h / 2 + (p.y - h / 2) * 0.15 : h / 2;
      const maxR = Math.min(w, h) * 0.45;
      s.rings.forEach((ring: any, i: number) => {
        const rad = maxR * ((i + 1) / s.rings.length);
        const a0 = ring.off + t * 60 * ring.speed;
        ctx.strokeStyle = ring.col;
        ctx.globalAlpha = 0.35 + 0.6 * (i / s.rings.length);
        ctx.lineWidth = ring.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rad, a0, a0 + ring.len);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.bone;
      ctx.beginPath();
      ctx.arc(cx, cy, 3 + Math.sin(t * 2) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'interference',
    label: 'Interference: a dot matrix sized by two colliding waves',
    setup: (w, h, seed) => {
      const r = rng(seed);
      return { a: { x: r() * w, y: r() * h }, b: { x: r() * w, y: r() * h }, f: 0.03 + r() * 0.04 };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      const src2 = p.active ? p : s.b;
      const step = 14;
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const d1 = Math.hypot(x - s.a.x, y - s.a.y);
          const d2 = Math.hypot(x - src2.x, y - src2.y);
          const v = (Math.sin(d1 * s.f - t * 3) + Math.sin(d2 * s.f - t * 3)) / 2;
          const r = Math.max(0, v) * 5.5;
          if (r < 0.4) continue;
          ctx.fillStyle = v > 0.7 ? PALETTE.red : PALETTE.cyan;
          ctx.globalAlpha = 0.3 + v * 0.7;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    id: 'kaleido',
    label: 'Kaleidoscope: a drifting shard mirrored eight ways',
    span: 'tall',
    setup: (_w, _h, seed) => {
      const r = rng(seed);
      return {
        shards: Array.from({ length: 9 }, () => ({
          r: 20 + r() * 140,
          a: r() * Math.PI * 0.25,
          size: 4 + r() * 18,
          sp: (r() - 0.5) * 0.6,
          col: [PALETTE.cyan, PALETTE.amber, PALETTE.indigo, PALETTE.red][Math.floor(r() * 4)],
        })),
      };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = 'rgba(10,11,13,0.18)';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const folds = 8;
      const push = p.active ? Math.hypot(p.x - cx, p.y - cy) / 200 : 0;
      ctx.save();
      ctx.translate(cx, cy);
      for (let f = 0; f < folds; f++) {
        ctx.save();
        ctx.rotate((f * Math.PI * 2) / folds);
        if (f % 2) ctx.scale(1, -1);
        for (const sh of s.shards) {
          const a = sh.a + Math.sin(t * sh.sp) * 0.4;
          const rr = sh.r * (1 + push * 0.5) + Math.sin(t + sh.r) * 10;
          ctx.fillStyle = sh.col + '99';
          ctx.beginPath();
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          ctx.moveTo(x, y - sh.size);
          ctx.lineTo(x + sh.size * 0.6, y);
          ctx.lineTo(x, y + sh.size);
          ctx.lineTo(x - sh.size * 0.6, y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    },
  },
  {
    id: 'moire',
    label: 'Moiré: two line grids slipping across each other',
    setup: (_w, _h, seed) => {
      const r = rng(seed);
      return { gap: 6 + Math.floor(r() * 6), drift: 0.1 + r() * 0.3 };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      const ang = p.active ? ((p.x / w) - 0.5) * 0.6 : Math.sin(t * s.drift) * 0.25;
      const drawGrid = (rot: number, col: string) => {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(rot);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        const R = Math.hypot(w, h);
        ctx.beginPath();
        for (let x = -R; x < R; x += s.gap) {
          ctx.moveTo(x, -R);
          ctx.lineTo(x, R);
        }
        ctx.stroke();
        ctx.restore();
      };
      drawGrid(0, PALETTE.indigo + 'aa');
      drawGrid(ang, PALETTE.red + '88');
    },
  },
  {
    id: 'bloom',
    label: 'Chromatic bloom: overlapping light circles blending additively',
    span: 'wide',
    setup: (w, h, seed) => {
      const r = rng(seed);
      return {
        orbs: Array.from({ length: 18 }, () => ({
          x: r() * w,
          y: r() * h,
          vx: (r() - 0.5) * 0.8,
          vy: (r() - 0.5) * 0.8,
          rad: 30 + r() * 90,
          col: [PALETTE.cyan, PALETTE.red, PALETTE.indigo, PALETTE.amber][Math.floor(r() * 4)],
        })),
      };
    },
    draw: (ctx, w, h, _t, s, p) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const o of s.orbs) {
        if (p.active) {
          o.vx += (p.x - o.x) * 0.00004;
          o.vy += (p.y - o.y) * 0.00004;
        }
        o.x += o.vx;
        o.y += o.vy;
        if (o.x < -o.rad || o.x > w + o.rad) o.vx *= -1;
        if (o.y < -o.rad || o.y > h + o.rad) o.vy *= -1;
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.rad);
        g.addColorStop(0, o.col + '55');
        g.addColorStop(1, o.col + '00');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  },
  {
    id: 'strata',
    label: 'Strata: layered noise terrain scrolling like a seismograph',
    setup: (_w, _h, seed) => {
      const r = rng(seed);
      return { layers: 22, ph: Array.from({ length: 22 }, () => r() * 10), amp: 8 + r() * 16 };
    },
    draw: (ctx, w, h, t, s, p) => {
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < s.layers; i++) {
        const baseY = (h / (s.layers + 1)) * (i + 1);
        ctx.strokeStyle = i % 5 === 0 ? PALETTE.amber : PALETTE.bone + '55';
        ctx.lineWidth = i % 5 === 0 ? 1.4 : 0.8;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          let y =
            baseY +
            Math.sin(x * 0.02 + t + s.ph[i]) * s.amp * 0.5 +
            Math.sin(x * 0.053 - t * 1.3 + s.ph[i] * 2) * s.amp * 0.3;
          if (p.active) {
            const d = Math.hypot(x - p.x, baseY - p.y);
            if (d < 90) y -= (1 - d / 90) * 30;
          }
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
  },
];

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
    let state: unknown;
    const pointer: Pointer = { x: 0, y: 0, active: false };
    let visible = false;
    let raf = 0;
    let t = 0;

    function size() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, w, h);
      state = piece.setup(w, h, seed);
    }
    size();

    function frame() {
      if (!ctx) return;
      t += 0.016;
      piece.draw(ctx, w, h, t, state, pointer);
      if (visible && !reduceMotion) raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);

    // Reduced motion: render a handful of frames as a still.
    if (reduceMotion) for (let i = 0; i < 60; i++) frame();

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const ro = new ResizeObserver(() => size());
    ro.observe(canvas);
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
      className={`vg-tile ${piece.span ? `vg-${piece.span}` : ''}`}
      aria-label={`${piece.label}. Activate to regenerate.`}
      onClick={() => setSeed(Math.floor(Math.random() * 1e9))}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </button>
  );
}

export default function VisualGallery() {
  return (
    <div className="vg-grid" role="list">
      {PIECES.map((p) => (
        <div role="listitem" key={p.id} className={`vg-cell ${p.span ? `vg-${p.span}` : ''}`}>
          <Tile piece={p} />
        </div>
      ))}
    </div>
  );
}
