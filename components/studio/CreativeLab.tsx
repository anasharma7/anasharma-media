'use client';

import { useEffect, useRef, useState } from 'react';
import { DUSK } from './dusk';

// Interactive canvas lab, in the Dusk Atlas palette.
// Visual only: modes are picked with symbols, labels live in aria attributes.

type LabMode = 'attractor' | 'synaptic' | 'petals';

const TABS: { id: LabMode; glyph: string; label: string }[] = [
  { id: 'attractor', glyph: '◎', label: 'Attractor drift' },
  { id: 'synaptic', glyph: '⋰', label: 'Constellation mesh' },
  { id: 'petals', glyph: '❀', label: 'Falling petals' },
];

export default function CreativeLab() {
  const [mode, setMode] = useState<LabMode>('attractor');
  const [chaos, setChaos] = useState(1.4);
  const chaosRef = useRef(chaos);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: -999, y: -999, down: false });

  // Read chaos through a ref so moving the slider never restarts the scene.
  useEffect(() => {
    chaosRef.current = chaos;
  }, [chaos]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    let t = 0;

    function size() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = DUSK.night;
      ctx.fillRect(0, 0, w, h);
    }
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);

    const nodes = Array.from({ length: 40 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.8,
      vy: (Math.random() - 0.5) * 0.8,
      r: Math.random() * 2 + 1.5,
      pulse: 0,
    }));
    const petals = Array.from({ length: 60 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: 0.4 + Math.random() * 1.1,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.05,
      s: 4 + Math.random() * 7,
      c: [DUSK.rose, DUSK.apricot, DUSK.moon, DUSK.sand][Math.floor(Math.random() * 4)],
    }));

    function render() {
      if (!ctx) return;
      t += 0.015;
      const p = pointer.current;

      if (mode === 'attractor') {
        ctx.fillStyle = 'rgba(27,16,40,0.2)';
        ctx.fillRect(0, 0, w, h);
        const k = chaosRef.current;
        let a: number;
        let b: number;
        if (p.down) {
          a = ((p.x / w) * 4 - 2) * k;
          b = (p.y / h) * 4 - 2;
        } else {
          a = (-1.4 + Math.sin(t * 0.4) * 0.25) * k;
          b = 1.6 + Math.cos(t * 0.3) * 0.2;
        }
        let px = 0.1;
        let py = 0.1;
        const scale = Math.min(w, h) * 0.22;
        for (let i = 0; i < 2200; i++) {
          const nx = Math.sin(a * py) + Math.cos(a * px);
          const ny = Math.sin(b * px) + 0.7 * Math.cos(b * py);
          px = nx;
          py = ny;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(242,166,90,0.5)' : 'rgba(217,108,117,0.4)';
          ctx.fillRect(w / 2 + px * scale, h / 2 + py * scale, 1.3, 1.3);
        }
      } else if (mode === 'synaptic') {
        ctx.fillStyle = DUSK.night;
        ctx.fillRect(0, 0, w, h);
        nodes.forEach((n, i) => {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;
          const d = Math.hypot(p.x - n.x, p.y - n.y);
          if (d < 140 && d > 0) {
            n.x += ((p.x - n.x) / d) * 1.2;
            n.y += ((p.y - n.y) / d) * 1.2;
            n.pulse = 1;
          }
          n.pulse = Math.max(0, n.pulse - 0.02);
          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dd = Math.hypot(n.x - m.x, n.y - m.y);
            if (dd < 120) {
              ctx.strokeStyle = `rgba(127,183,190,${(1 - dd / 120) * 0.45})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
              ctx.stroke();
            }
          }
          ctx.fillStyle = n.pulse > 0.2 ? DUSK.apricot : DUSK.moon;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + n.pulse * 2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, DUSK.night);
        g.addColorStop(1, DUSK.violet);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (const pt of petals) {
          pt.y += pt.vy;
          pt.x += Math.sin(t * 2 + pt.rot) * 0.6;
          pt.rot += pt.vr;
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < 90 && d > 0) {
            pt.x += ((pt.x - p.x) / d) * 3;
            pt.vr += 0.01;
          }
          if (pt.y > h + 12) {
            pt.y = -12;
            pt.x = Math.random() * w;
          }
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.c;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.s, pt.s * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      raf = visible ? requestAnimationFrame(render) : 0;
    }

    // Only run while on screen; it sits at the bottom of the page.
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(render);
    });
    io.observe(canvas);

    const move = (e: PointerEvent) => {
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      pointer.current.x = e.clientX - r.left;
      pointer.current.y = e.clientY - r.top;
    };
    const down = () => (pointer.current.down = true);
    const up = () => (pointer.current.down = false);
    const leave = () => {
      pointer.current.x = -999;
      pointer.current.y = -999;
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerleave', leave);
    window.addEventListener('pointerup', up);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerup', up);
    };
  }, [mode]);

  return (
    <div className="dusk-lab">
      <canvas ref={canvasRef} className="dusk-lab-canvas" aria-label="Interactive canvas. Hover, or press and drag, to disturb it." />

      <div className="dusk-lab-tabs" role="tablist" aria-label="Canvas modes">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={mode === tab.id}
            aria-label={tab.label}
            title={tab.label}
            className={`dusk-lab-tab ${mode === tab.id ? 'active' : ''}`}
            onClick={() => setMode(tab.id)}
          >
            {tab.glyph}
          </button>
        ))}
      </div>

      {mode === 'attractor' && (
        <div className="dusk-lab-slider">
          <input
            type="range"
            min="0.8"
            max="2.2"
            step="0.05"
            value={chaos}
            aria-label="Chaos"
            onChange={(e) => setChaos(parseFloat(e.target.value))}
            style={{ ['--fill' as string]: `${((chaos - 0.8) / 1.4) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
