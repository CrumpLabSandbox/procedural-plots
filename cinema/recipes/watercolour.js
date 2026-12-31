// Watercolour: thin colour that pools at its edges and bleeds, over a loose pencil line. White is bare paper.
import { dots, noise, clamp, css, trace, rough, mix, step } from './lib.js';
export const palette = 'seaside', fps = 6;
export function draw(ctx, { scene: { shapes }, buf, paint, w, h, drawing }) {
  const { ids, dist, lit } = buf(), nx = noise(w, h, 26, 5), ny = noise(w, h, 26, 6), pool = noise(w, h, 60, 7), fine = noise(w, h, 1.6, 8), bloom = noise(w, h, 18, 9), paper = [252, 249, 240];
  const dye = [mix(paint[0], [24, 44, 84], 0.45), paint[1], paint[2], mix(paint[3], paint[4], 0.22), paint[4]], shift = drawing % 2 * 2;
  dots(ctx, w, h, (o, i, x, y) => {
    const u = clamp(Math.round(x + (nx[i] - 0.5) * 11 + shift), 0, w - 1), v = clamp(Math.round(y + (ny[i] - 0.5) * 11), 0, h - 1), j = v * w + u, s = shapes[ids[j]], d = dist[j];
    let deep = (s.kind === 'far' ? 0.62 : 0.78) * (1.45 - 0.62 * lit[j]) + (pool[i] - 0.5) * 0.5 + (bloom[i] - 0.5) * 0.16 + (fine[i] - 0.5) * 0.14;
    deep += 0.34 * Math.exp(-d / 3.5); deep *= step(0, 1.4, d + 0.5 * bloom[i]) * 0.55 + 0.45;
    if (s.glow || s.bright) deep = 0.05 + 0.1 * Math.exp(-d / 3); else if (s.paint === 3) deep *= 0.6;
    const c = dye[s.paint]; deep = clamp(deep, 0, 1.5);
    // Thin colour multiplies with the paper, so a second coat is darker and stronger.
    for (let k = 0; k < 3; k++) o[k] = paper[k] * (c[k] / 255) ** (deep * 1.15) * (0.985 + fine[i] * 0.03);
  });
  ctx.strokeStyle = css([70, 66, 70], 0.42); ctx.lineWidth = 1.1;
  shapes.forEach((s, n) => { if (s.kind === 'far' && s.name !== 'hill') return; for (const k of [1, 2]) { trace(ctx, s.small ? s.pts : rough(s.pts, 3, n * 7 + k, 40)); ctx.stroke(); } });
}
