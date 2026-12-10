'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Pattern memory: the grid plays a sequence, you echo it back.
// Each round adds one step and plays a little faster.

const CELLS = 9;
const BEST_KEY = 'echo-grid-best';

type Status = 'idle' | 'showing' | 'input' | 'over';

export default function EchoGrid() {
  const [status, setStatus] = useState<Status>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch {}
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const play = useCallback((seq: number[]) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStatus('showing');
    const speed = Math.max(220, 620 - seq.length * 30);
    seq.forEach((cell, i) => {
      timers.current.push(setTimeout(() => setLit(cell), 500 + i * speed));
      timers.current.push(setTimeout(() => setLit(null), 500 + i * speed + speed * 0.6));
    });
    timers.current.push(
      setTimeout(() => {
        setStep(0);
        setStatus('input');
      }, 500 + seq.length * speed)
    );
  }, []);

  const start = () => {
    const first = [Math.floor(Math.random() * CELLS)];
    setMiss(null);
    setSequence(first);
    play(first);
  };

  const press = (cell: number) => {
    if (status !== 'input') return;
    setLit(cell);
    timers.current.push(setTimeout(() => setLit(null), 160));
    if (sequence[step] !== cell) {
      setMiss(cell);
      setStatus('over');
      const reached = sequence.length - 1;
      if (reached > best) {
        setBest(reached);
        try {
          localStorage.setItem(BEST_KEY, String(reached));
        } catch {}
      }
      return;
    }
    if (step + 1 === sequence.length) {
      const next = [...sequence, Math.floor(Math.random() * CELLS)];
      setSequence(next);
      timers.current.push(setTimeout(() => play(next), 400));
    } else {
      setStep(step + 1);
    }
  };

  const round = Math.max(sequence.length, 1);

  return (
    <div className="game-wrap">
      <div className="game-hud">
        <span>ROUND {round}</span>
        <span>BEST {best}</span>
        <span>{status === 'showing' ? 'WATCH' : status === 'input' ? 'ECHO IT' : '—'}</span>
      </div>
      <div className="mini-stage">
        <div className="echo-grid" aria-label="Echo grid">
          {Array.from({ length: CELLS }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Cell ${i + 1}`}
              className={`echo-cell ${lit === i ? 'lit' : ''} ${miss === i ? 'miss' : ''}`}
              onClick={() => press(i)}
              disabled={status !== 'input'}
            />
          ))}
        </div>
        {(status === 'idle' || status === 'over') && (
          <div className="game-overlay">
            <p className="game-overlay-title">{status === 'idle' ? 'echo grid' : 'signal lost'}</p>
            <p className="game-overlay-body">
              {status === 'idle'
                ? 'The grid lights up in a pattern. Repeat it back. Every round adds one more step and plays a little faster.'
                : `You held ${sequence.length - 1} steps in memory. Best: ${best}.`}
            </p>
            <button onClick={start}>{status === 'idle' ? 'start' : 'again'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
