'use client';

import { useEffect, useRef, useState } from 'react';

// Reaction test: wait for the screen to flip from red to cyan, then hit it.
// Five rounds, average reaction time. Jumping early costs a round.

const ROUNDS = 5;
const BEST_KEY = 'glitch-reflex-best';

type Phase = 'idle' | 'wait' | 'go' | 'early' | 'result' | 'done';

export default function GlitchReflex() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [times, setTimes] = useState<number[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const goAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    try {
      const b = Number(localStorage.getItem(BEST_KEY));
      if (b) setBest(b);
    } catch {}
    return () => clearTimeout(timer.current);
  }, []);

  const arm = () => {
    setPhase('wait');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      goAt.current = performance.now();
      setPhase('go');
    }, 1200 + Math.random() * 2600);
  };

  const finish = (all: number[]) => {
    const avg = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
    setPhase('done');
    if (best === null || avg < best) {
      setBest(avg);
      try {
        localStorage.setItem(BEST_KEY, String(avg));
      } catch {}
    }
  };

  const tap = () => {
    if (phase === 'idle' || phase === 'done') {
      setTimes([]);
      setLast(null);
      arm();
    } else if (phase === 'wait') {
      clearTimeout(timer.current);
      setPhase('early');
      const next = [...times, 999];
      setTimes(next);
      setLast(999);
      timer.current = setTimeout(() => (next.length >= ROUNDS ? finish(next) : arm()), 900);
    } else if (phase === 'go') {
      const ms = Math.round(performance.now() - goAt.current);
      const next = [...times, ms];
      setTimes(next);
      setLast(ms);
      setPhase('result');
      timer.current = setTimeout(() => (next.length >= ROUNDS ? finish(next) : arm()), 900);
    }
  };

  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  return (
    <div className="game-wrap">
      <div className="game-hud">
        <span>ROUND {Math.min(times.length + (phase === 'wait' || phase === 'go' ? 1 : 0), ROUNDS)}/{ROUNDS}</span>
        <span>LAST {last === null ? '—' : last === 999 ? 'EARLY' : `${last}ms`}</span>
        <span>AVG {avg === null ? '—' : `${avg}ms`}</span>
        <span>BEST {best === null ? '—' : `${best}ms`}</span>
      </div>
      <button
        type="button"
        className={`reflex-pad reflex-${phase}`}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            tap();
          }
        }}
      >
        <span className="reflex-label mono">
          {phase === 'idle' && 'tap to begin · wait for cyan · then tap as fast as you can'}
          {phase === 'wait' && 'wait for it…'}
          {phase === 'go' && 'NOW'}
          {phase === 'early' && 'too early, +999ms'}
          {phase === 'result' && `${last}ms`}
          {phase === 'done' && `average ${avg}ms · tap to run it back`}
        </span>
      </button>
    </div>
  );
}
