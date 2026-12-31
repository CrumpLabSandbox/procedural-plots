// Stained glass: every shape broken into pieces held in lead, lit from behind.
import { dots, set, noise, hash, clamp, mix } from './lib.js';
export const palette = 'giallo', fps = 6;
let cells;
// Pieces of glass: the nearest of a loose grid of points, and how far the next nearest is.
function shatter(w, h, size) {
  const id = new Int32Array(w * h), edge = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const gx = Math.floor(x / size), gy = Math.floor(y / size); let a = 1e9, b = 1e9, n = 0;
    for (let q = gy - 1; q <= gy + 1; q++) for (let p = gx - 1; p <= gx + 1; p++) { const d = Math.hypot((p + 0.1 + 0.8 * hash(p, q, 1)) * size - x, (q + 0.1 + 0.8 * hash(p, q, 2)) * size - y); if (d < a) { b = a; a = d; n = (p + 50) * 1000 + q; } else if (d < b) b = d; }
    id[i] = n; edge[i] = (b - a) / 2;
  }
  return { id, edge };
}
export function draw(ctx, { scene: { shapes }, buf, paint, w, h }) {
  cells ??= shatter(w, h, 82);
  const { ids, dist, lit } = buf(), streak = noise(w, h, 16, 5, 6), seed = noise(w, h, 3, 6), glass = [mix(paint[0], [30, 20, 70], 0.6), paint[1], paint[2], paint[3], paint[4]];
  dots(ctx, w, h, (o, i) => {
    const s = shapes[ids[i]], plain = s.small || ['face', 'hand', 'neck', 'beard', 'shoe'].includes(s.name) || s.glow, lead = Math.min(dist[i], plain ? 99 : cells.edge[i]), thick = s.kind === 'person' ? 2.6 : 3.4;
    if (s.small) return set(o, [12, 10, 12]);
    if (lead < thick) return set(o, [24, 22, 26], 0.7 + 0.9 * clamp(1 - Math.abs(lead - thick * 0.5) / thick) * lit[i]);
    const v = plain ? 0.5 : hash(cells.id[i], ids[i]), c = glass[s.paint], k = (s.glow ? 1.25 : 0.3 + 0.95 * lit[i]) * (0.72 + 0.5 * v) * (0.86 + 0.3 * streak[i]) * (0.97 + 0.06 * seed[i]) * (0.72 + 0.28 * clamp(lead / 9));
    const w2 = plain ? 0 : (hash(cells.id[i], 7) - 0.5) * 46; o[0] = c[0] * k + w2 * 0.5 * k + 4; o[1] = c[1] * k + 4; o[2] = c[2] * k - w2 * k + 6;
  });
}
