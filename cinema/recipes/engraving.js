// Engraving: one set of lines that swells for shadow, crossed by a second set in the darkest places.
import { dots, blend, noise, step, clamp, mix } from './lib.js';
export const palette = 'ledger', fps = 8;
export function draw(ctx, { scene: { shapes }, buf, paint, w, h }) {
  const { ids, dist, tone } = buf(), wave = noise(w, h, 110, 5), fine = noise(w, h, 1.6, 6), turn = shapes.map(s => (s.kind === 'far' ? [1, 0.0] : [Math.cos(s.dir * 0.5 + 0.25), Math.sin(s.dir * 0.5 + 0.25)])), ink = mix(paint[0], [10, 14, 20], 0.5);
  const line = (at, gap, thick) => { const f = Math.abs(at / gap - Math.round(at / gap)) * gap; return 1 - step(thick - 0.6, thick + 0.6, f); };
  dots(ctx, w, h, (o, i, x, y) => {
    const s = shapes[ids[i]], [c, d] = turn[ids[i]], dark = clamp(1.06 - tone[i] * 1.12), gap = s.kind === 'far' ? 6 : 4.6, bulge = s.kind === 'far' ? 0 : Math.min(dist[i], 34) * 0.55;
    // The lines bend across a form, which makes it look round.
    let k = dark < 0.08 ? 0 : line(-x * d + y * c + wave[i] * 22 - bulge, gap, dark * gap * 0.46);
    if (dark > 0.6) k = Math.max(k, line(x * 0.64 + y * 0.77 + bulge, gap * 1.15, (dark - 0.6) * gap * 0.75));
    if (dist[i] < (s.kind === 'person' ? 1.7 : 1.1) && s.kind !== 'far' || s.small && tone[i] < 0.5) k = 1;
    blend(o, paint[3], s.paint === 4 && !s.glow ? mix(ink, paint[4], 0.75) : ink, clamp(k) * (0.93 + fine[i] * 0.07));
  });
}
