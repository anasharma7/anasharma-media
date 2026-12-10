// "Dusk Atlas": the Mixmedia Studio palette.
// The hour between day and night: plum night, violet haze, rose clay,
// apricot sun, warm sand, a cool sky-blue for contrast and moon cream.
export const DUSK = {
  ink: '#120b19',
  night: '#1b1028',
  violet: '#3d2a5c',
  rose: '#d96c75',
  clay: '#b5654f',
  apricot: '#f2a65a',
  sand: '#e9d8b4',
  sky: '#7fb7be',
  moon: '#fff4dc',
} as const;

export type Rand = () => number;

// Small seeded PRNG (mulberry32) so a "re-dream" is reproducible per seed.
export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
