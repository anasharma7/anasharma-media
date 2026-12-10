'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Whack-an-intrusion: red intrusions open on random ports, block them
// before they breach. Cyan packets are legit traffic, leave them alone.

const PORTS = 16;
const DURATION = 30;
const BEST_KEY = 'firewall-best';

type Kind = 'threat' | 'packet';
type Slot = { kind: Kind; born: number; ttl: number } | null;

export default function Firewall() {
  const [status, setStatus] = useState<'idle' | 'playing' | 'over'>('idle');
  const [slots, setSlots] = useState<Slot[]>(() => Array(PORTS).fill(null));
  const [score, setScore] = useState(0);
  const [breaches, setBreaches] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [best, setBest] = useState(0);
  const [flash, setFlash] = useState<{ i: number; good: boolean } | null>(null);
  const startRef = useRef(0);
  const scoreRef = useRef(0);
  const slotsRef = useRef<Slot[]>(Array(PORTS).fill(null));
  const updateSlots = (next: Slot[]) => {
    slotsRef.current = next;
    setSlots(next);
  };

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch {}
  }, []);

  const end = useCallback(() => {
    setStatus('over');
    updateSlots(Array(PORTS).fill(null));
    const final = scoreRef.current;
    setBest((b) => {
      if (final > b) {
        try {
          localStorage.setItem(BEST_KEY, String(final));
        } catch {}
        return final;
      }
      return b;
    });
  }, []);

  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => {
      const now = performance.now();
      const elapsed = (now - startRef.current) / 1000;
      const remaining = Math.max(0, DURATION - Math.floor(elapsed));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(id);
        end();
        return;
      }
      const pressure = Math.min(1, elapsed / DURATION);
      let breached = 0;
      const next = slotsRef.current.map((sl) => {
        if (sl && now - sl.born > sl.ttl) {
          if (sl.kind === 'threat') breached++;
          return null;
        }
        return sl;
      });
      if (breached) {
        setBreaches((x) => x + breached);
        scoreRef.current = Math.max(0, scoreRef.current - breached * 5);
        setScore(scoreRef.current);
      }
      if (Math.random() < 0.35 + pressure * 0.45) {
        const free = next.map((sl, i) => (sl ? -1 : i)).filter((i) => i >= 0);
        if (free.length) {
          const i = free[Math.floor(Math.random() * free.length)];
          const kind: Kind = Math.random() < 0.72 ? 'threat' : 'packet';
          next[i] = { kind, born: now, ttl: (kind === 'threat' ? 1400 : 1800) - pressure * 600 };
        }
      }
      updateSlots(next);
    }, 120);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, end]);

  const start = () => {
    startRef.current = performance.now();
    scoreRef.current = 0;
    setScore(0);
    setBreaches(0);
    setTimeLeft(DURATION);
    updateSlots(Array(PORTS).fill(null));
    setStatus('playing');
  };

  const hit = (i: number) => {
    if (status !== 'playing') return;
    const s = slots[i];
    if (!s) return;
    const good = s.kind === 'threat';
    scoreRef.current = Math.max(0, scoreRef.current + (good ? 10 : -15));
    setScore(scoreRef.current);
    setFlash({ i, good });
    setTimeout(() => setFlash(null), 180);
    updateSlots(slotsRef.current.map((x, j) => (j === i ? null : x)));
  };

  return (
    <div className="game-wrap">
      <div className="game-hud">
        <span>SCORE {score}</span>
        <span>BREACHES {breaches}</span>
        <span>BEST {best}</span>
        <span>TIME {timeLeft}s</span>
      </div>
      <div className="mini-stage">
        <div className="fw-grid">
          {slots.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-label={s ? (s.kind === 'threat' ? `Port ${i + 1}: intrusion` : `Port ${i + 1}: legit packet`) : `Port ${i + 1}: idle`}
              className={`fw-port ${s ? `fw-${s.kind}` : ''} ${flash?.i === i ? (flash.good ? 'fw-blocked' : 'fw-oops') : ''}`}
              onClick={() => hit(i)}
            >
              <span className="fw-led" />
            </button>
          ))}
        </div>
        {status !== 'playing' && (
          <div className="game-overlay">
            <p className="game-overlay-title">{status === 'idle' ? 'firewall' : 'shift over'}</p>
            <p className="game-overlay-body">
              {status === 'idle'
                ? 'Red intrusions open on random ports. Click to block them before they breach. Cyan is legit traffic, blocking it costs you. Thirty seconds, and it gets faster.'
                : `Score ${score} with ${breaches} breaches. Best: ${best}.`}
            </p>
            <button onClick={start}>{status === 'idle' ? 'start shift' : 'again'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
