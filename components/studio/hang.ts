// "Hang your own": a visitor's picture, re-coloured into the Dusk Atlas.
// Everything happens in their browser. Nothing is uploaded; the result is
// kept in their localStorage so it's still on their wall next visit.

import { DUSK } from './dusk';
import type { Piece } from './stage';

const KEY = 'dusk_hung_v1';
const MAX_EDGE = 1200;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// Shadows sink to plum night, mids burn rose and apricot, highlights go moon.
const RAMP = [DUSK.ink, DUSK.night, DUSK.violet, DUSK.rose, DUSK.apricot, DUSK.sand, DUSK.moon].map(hex);

function buildLut() {
  const lut = new Uint8ClampedArray(256 * 3);
  const n = RAMP.length - 1;
  for (let v = 0; v < 256; v++) {
    const x = (v / 255) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const f = x - i;
    for (let k = 0; k < 3; k++) lut[v * 3 + k] = RAMP[i][k] + (RAMP[i + 1][k] - RAMP[i][k]) * f;
  }
  return lut;
}

async function decode(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function duskify(file: File): Promise<Piece> {
  const src = await decode(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * scale));
  const h = Math.max(1, Math.round(src.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no canvas');
  g.drawImage(src, 0, 0, w, h);

  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const lut = buildLut();
  // Stretch contrast so dull photos still reach both ends of the ramp.
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < d.length; i += 16) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  const span = Math.max(24, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = Math.max(0, Math.min(255, ((y - lo) / span) * 255 + (Math.random() - 0.5) * 14)) | 0;
    // Mostly palette, a little of the original colour so faces stay faces.
    d[i] = lut[v * 3] * 0.86 + d[i] * 0.14;
    d[i + 1] = lut[v * 3 + 1] * 0.86 + d[i + 1] * 0.14;
    d[i + 2] = lut[v * 3 + 2] * 0.86 + d[i + 2] * 0.14;
  }
  g.putImageData(img, 0, 0);

  // A low sun along the bottom edge, like every horizon in the series.
  const glow = g.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, Math.max(w, h) * 0.75);
  glow.addColorStop(0, 'rgba(242,166,90,0.28)');
  glow.addColorStop(1, 'rgba(242,166,90,0)');
  g.globalCompositeOperation = 'screen';
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';

  const ratio = w / h;
  return {
    id: `yours-${Date.now().toString(36)}`,
    label: 'A picture a visitor hung here, re-coloured at dusk',
    layout: ratio > 1.6 ? 'wide' : 'portrait',
    src: c.toDataURL('image/jpeg', 0.82),
    visitor: true,
  };
}

export function loadHung(): Piece[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => p && typeof p.src === 'string' && p.src.startsWith('data:image/'))
      .map((p) => ({
        id: String(p.id).replace(/[^a-z0-9-]/gi, ''),
        label: 'A picture a visitor hung here, re-coloured at dusk',
        layout: p.layout === 'wide' ? 'wide' : 'portrait',
        src: p.src,
        visitor: true,
      }));
  } catch {
    return [];
  }
}

export function saveHung(list: Piece[]) {
  // Drop the oldest until it fits; if nothing fits they still stay for this visit.
  for (let n = list.length; n >= 0; n--) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(list.length - n)));
      return;
    } catch {}
  }
}
