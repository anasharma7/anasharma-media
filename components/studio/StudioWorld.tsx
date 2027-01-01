'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mountPiece, newSeed, onFrame, Piece } from './stage';
import { duskify, loadHung, saveHung } from './hang';

// The Dusk Atlas as a place you can walk into.
// Grid: tiles lean toward the cursor. Click one to step inside it: the piece
// fills the room, your cursor is its weather, and a press scatters sparks.
// Arrows walk to the next piece. Visitors can hang a picture of their own,
// re-coloured into the dusk palette inside their browser; it never uploads.
// Visual only: every control is a glyph with an aria-label.

type Seeds = Record<string, number>;

/* ───────── grid tiles ───────── */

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

function PieceCanvas({ piece, seed, live }: { piece: Piece; seed: number; live?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return mountPiece(ref.current, piece, live ? { seed, fps: 60, maxDpr: 2, eager: true } : { seed });
  }, [piece, seed, live]);
  return <canvas ref={ref} aria-hidden="true" />;
}

function Tile({
  piece,
  seed,
  onEnter,
  onRedream,
  onRemove,
}: {
  piece: Piece;
  seed: number;
  onEnter: (el: HTMLElement) => void;
  onRedream?: () => void;
  onRemove?: () => void;
}) {
  const tilt = useTilt();
  const img = piece.tile || piece.src;
  return (
    <div className="vg-frame">
      <button
        type="button"
        className={`vg-tile ${img ? 'vg-tile-image' : ''}`}
        aria-label={`${piece.label}. Activate to step inside.`}
        onClick={(e) => onEnter(e.currentTarget)}
        {...tilt}
      >
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" loading="lazy" decoding="async" />
        ) : (
          <PieceCanvas piece={piece} seed={seed} />
        )}
        <span className="vg-enter" aria-hidden="true">
          ⤢
        </span>
      </button>
      {onRedream && (
        <button type="button" className="vg-chip" aria-label="Re-dream this piece" title="Re-dream" onClick={onRedream}>
          ↻
        </button>
      )}
      {onRemove && (
        <button type="button" className="vg-chip" aria-label="Take your picture down" title="Take down" onClick={onRemove}>
          ✕
        </button>
      )}
    </div>
  );
}

function HangTile({ onHang, busy }: { onHang: (f: File) => void; busy: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div className="vg-frame">
      <button
        type="button"
        className={`vg-tile vg-hang ${over ? 'is-over' : ''} ${busy ? 'is-busy' : ''}`}
        aria-label="Hang your own picture in the gallery. It is re-coloured at dusk and stays in your browser only."
        title="Hang your own"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && f.type.startsWith('image/')) onHang(f);
        }}
      >
        <span className="vg-hang-glyph" aria-hidden="true">
          {busy ? '◌' : '＋'}
        </span>
        <span className="vg-hang-frame" aria-hidden="true" />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onHang(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/* ───────── sparks: what your hand leaves in the room ───────── */

const SPARK_COLORS = ['242,166,90', '217,108,117', '255,244,220', '127,183,190'];

function Sparks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const size = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener('resize', size);

    type S = { x: number; y: number; vx: number; vy: number; life: number; r: number; c: string };
    const sparks: S[] = [];
    let down = false;
    const emit = (x: number, y: number, n: number, burst: number) => {
      for (let i = 0; i < n && sparks.length < 420; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = Math.random() * burst;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 20,
          life: 1,
          r: 1 + Math.random() * 2.4,
          c: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0],
        });
      }
    };
    const host = canvas.parentElement!;
    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      down = true;
      const [x, y] = pos(e);
      emit(x, y, reduce ? 12 : 46, 160);
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const [x, y] = pos(e);
      emit(x, y, 3, 50);
    };
    const onUp = () => (down = false);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const stop = onFrame((dt) => {
      ctx.clearRect(0, 0, w, h);
      if (!sparks.length) return;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt * 0.55;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 0.97;
        s.vy = s.vy * 0.97 - 14 * dt; // they rise, like heat off the horizon
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const a = s.life * s.life;
        ctx.fillStyle = `rgba(${s.c},${(a * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${s.c},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }, 60);

    return () => {
      stop();
      window.removeEventListener('resize', size);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);
  return <canvas ref={ref} className="walkin-sparks" aria-hidden="true" />;
}

/* ───────── the walk-in room ───────── */

function WalkIn({
  pieces,
  index,
  seeds,
  from,
  onMove,
  onRedream,
  onClose,
}: {
  pieces: Piece[];
  index: number;
  seeds: Seeds;
  from: DOMRect | null;
  onMove: (dir: 1 | -1) => void;
  onRedream: (id: string) => void;
  onClose: () => void;
}) {
  const piece = pieces[index];
  const roomRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // Step through the frame: the room opens out of the tile you clicked.
  useEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    if (from && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const clip = `inset(${from.top}px ${vw - from.right}px ${vh - from.bottom}px ${from.left}px)`;
      room.animate([{ clipPath: clip, opacity: 0.6 }, { clipPath: 'inset(0px 0px 0px 0px)', opacity: 1 }], {
        duration: 560,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      });
    }
    closeRef.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [from]);

  // Keys: arrows walk, R re-dreams, Esc leaves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') {
        setDir(1);
        onMove(1);
      } else if (e.key === 'ArrowLeft') {
        setDir(-1);
        onMove(-1);
      } else if ((e.key === 'r' || e.key === 'R') && !piece.src) onRedream(piece.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onMove, onRedream, piece]);

  // Pictures drift with the hand like a window you lean toward.
  const onPointerMove = (e: React.PointerEvent) => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty('--px', ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
    el.style.setProperty('--py', ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
  };

  const keep = () => {
    const a = document.createElement('a');
    const canvas = stageRef.current?.querySelector('canvas');
    if (canvas && !piece.src) {
      a.href = canvas.toDataURL('image/png');
      a.download = `dusk-atlas-${piece.id}-${seeds[piece.id] ?? 0}.png`;
    } else if (piece.src) {
      a.href = piece.src;
      a.download = `dusk-atlas-${piece.id}.${piece.visitor ? 'jpg' : piece.src.split('.').pop()}`;
    } else return;
    a.click();
  };

  const go = (d: 1 | -1) => {
    setDir(d);
    onMove(d);
  };

  return createPortal(
    <div
      ref={roomRef}
      className="walkin"
      role="dialog"
      aria-modal="true"
      aria-label={piece.label}
      onPointerMove={onPointerMove}
      onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s || e.pointerType !== 'touch') return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 1 : -1);
      }}
    >
      <div ref={stageRef} key={piece.id} className={`walkin-stage ${dir > 0 ? 'from-right' : 'from-left'}`}>
        {piece.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={piece.src} alt="" className="walkin-img" decoding="async" />
        ) : (
          <PieceCanvas piece={piece} seed={seeds[piece.id] ?? 1} live />
        )}
      </div>
      <Sparks />
      <div className="walkin-vignette" aria-hidden="true" />

      <nav className="walkin-bar" aria-label="Walk the gallery">
        <button type="button" aria-label="Previous piece" title="Previous" onClick={() => go(-1)}>
          ←
        </button>
        <span className="walkin-dots" aria-hidden="true">
          {pieces.map((p, i) => (
            <i key={p.id} className={i === index ? 'on' : ''} />
          ))}
        </span>
        <button type="button" aria-label="Next piece" title="Next" onClick={() => go(1)}>
          →
        </button>
        <span className="walkin-sep" aria-hidden="true" />
        {!piece.src && (
          <button type="button" aria-label="Re-dream this piece" title="Re-dream (R)" onClick={() => onRedream(piece.id)}>
            ↻
          </button>
        )}
        <button type="button" aria-label="Keep a print of this piece" title="Keep a print" onClick={keep}>
          ⤓
        </button>
        <button ref={closeRef} type="button" aria-label="Step back out to the gallery" title="Step out (Esc)" onClick={onClose}>
          ✕
        </button>
      </nav>
    </div>,
    document.body
  );
}

/* ───────── the world ───────── */

export default function StudioWorld({ pieces }: { pieces: Piece[] }) {
  const [hung, setHung] = useState<Piece[]>([]);
  const [busy, setBusy] = useState(false);
  const [seeds, setSeeds] = useState<Seeds>({});
  const [open, setOpen] = useState<{ index: number; from: DOMRect | null } | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  const all = [...pieces, ...hung];
  const seedOf = (id: string) => seeds[id] ?? 1;

  // Random seeds after mount, so the static HTML and first paint agree.
  useEffect(() => {
    setSeeds(Object.fromEntries(pieces.map((p) => [p.id, newSeed()])));
    setHung(loadHung());
  }, [pieces]);

  // A link ending in #piece-id opens straight into that piece.
  useEffect(() => {
    if (!Object.keys(seeds).length) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    const i = all.findIndex((p) => p.id === id);
    if (i >= 0 && !open) setOpen({ index: i, from: null });
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Object.keys(seeds).length > 0]);

  const setHash = (id: string | null) => {
    const url = id ? `#${id}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  };

  const enter = (i: number, el: HTMLElement) => {
    returnTo.current = el;
    setOpen({ index: i, from: el.getBoundingClientRect() });
    setHash(all[i].id);
  };
  const close = useCallback(() => {
    setOpen(null);
    setHash(null);
    returnTo.current?.focus({ preventScroll: true });
  }, []);
  const move = useCallback(
    (d: 1 | -1) => {
      setOpen((o) => {
        if (!o) return o;
        const n = all.length;
        const index = (o.index + d + n) % n;
        setHash(all[index].id);
        return { index, from: null };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all.length, hung]
  );
  const redream = useCallback((id: string) => setSeeds((s) => ({ ...s, [id]: newSeed() })), []);

  const hang = async (file: File) => {
    setBusy(true);
    try {
      const piece = await duskify(file);
      const next = [...hung, piece].slice(-4);
      setHung(next);
      saveHung(next);
    } catch {
      // Unreadable file: the + tile simply stays empty.
    } finally {
      setBusy(false);
    }
  };
  const takeDown = (id: string) => {
    const next = hung.filter((p) => p.id !== id);
    setHung(next);
    saveHung(next);
  };

  return (
    <>
      <ul className="vg-grid">
        {pieces.map((p, i) => (
          <li key={p.id} className={`vg-cell vg-${p.layout}`}>
            <Tile
              piece={p}
              seed={seedOf(p.id)}
              onEnter={(el) => enter(i, el)}
              onRedream={!p.src ? () => redream(p.id) : undefined}
            />
          </li>
        ))}
        {/* The visitors' wall: their pictures, then an empty frame for the next one. */}
        <li className={`vg-cell vg-wall ${hung.length ? 'has-hung' : ''}`}>
          {hung.map((p, j) => (
            <Tile
              key={p.id}
              piece={p}
              seed={1}
              onEnter={(el) => enter(pieces.length + j, el)}
              onRemove={() => takeDown(p.id)}
            />
          ))}
          <HangTile onHang={hang} busy={busy} />
        </li>
      </ul>
      {open && all[open.index] && (
        <WalkIn
          pieces={all}
          index={open.index}
          seeds={seeds}
          from={open.from}
          onMove={move}
          onRedream={redream}
          onClose={close}
        />
      )}
    </>
  );
}
