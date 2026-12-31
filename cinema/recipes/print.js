// Two-colour print: one ink for places and one for people, both as dots, slightly out of line.
import { dots, noise, clamp, step } from './lib.js';
export const palette = 'mint', fps = 8;
export function draw(ctx, { scene: { shapes }, buf, paint, w, h }) {
  const { ids, dist, tone, lit } = buf(), wear = noise(w, h, 4, 5), fine = noise(w, h, 1.5, 6), cool = paint[1], warm = paint[4], paper = paint[3];
  // A grid of round dots at an angle. The dots grow until they join.
  const dot = (x, y, a, gap, amount) => { const c = Math.cos(a), d = Math.sin(a), u = (x * c + y * d) / gap, v = (-x * d + y * c) / gap, r = Math.hypot(u - Math.round(u), v - Math.round(v)); return 1 - step(-0.07, 0.07, r - Math.sqrt(clamp(amount)) * 0.72); };
  dots(ctx, w, h, (o, i, x, y) => {
    const s = shapes[ids[i]], j = y > 3 && x > 3 ? i - 3 - 2 * w : i, q = shapes[ids[j]], people = q.kind === 'person' || q.paint === 4;
    const place = s.small ? 1 : s.glow ? 0 : s.kind === 'person' ? (s.paint === 0 ? 0.9 : s.paint === 2 ? 0.42 * (1.5 - lit[i]) : 0) + (dist[i] < 2 ? 0.8 : 0) : clamp(1.02 - tone[i] * 1.1) * (s.paint === 4 ? 0.2 : 0.9) + (dist[j] < 1.6 && s.kind !== 'far' ? 0.6 : 0);
    const person = q.glow ? 0 : people ? (q.paint === 3 ? 0.3 : q.paint === 4 ? 1 : 0.35) * (1.45 - 0.55 * lit[j]) : q.kind === 'far' ? 0.13 * (1 - clamp(lit[j])) : 0;
    const b = place >= 0.97 ? 1 : dot(x, y, 0.26, 6.4, place), a = person >= 0.97 ? 1 : dot(x, y, 1.31, 6.4, person), dry = 0.86 + 0.14 * step(0.15, 0.4, wear[i]);
    // Inks are see-through, so they multiply.
    for (let k = 0; k < 3; k++) o[k] = paper[k] * (1 - a * dry * (1 - warm[k] / 255)) * (1 - b * dry * (1 - cool[k] / 255)) * (0.98 + 0.03 * fine[i]);
  });
}
