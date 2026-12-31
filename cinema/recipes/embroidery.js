// Embroidery: satin stitch that follows each shape, on woven cloth. Every stitch is rounded and catches the light.
import { dots, noise, hash, clamp, mix } from './lib.js';
export const palette = 'parlour', fps = 6;
export function draw(ctx, { scene: { shapes }, buf, paint, w, h, drawing }) {
  const { ids, dist, lit } = buf(), wave = noise(w, h, 60, 5), turn = shapes.map(s => [Math.cos(s.dir + 0.35), Math.sin(s.dir + 0.35)]), cloth = mix(paint[1], paint[0], 0.35);
  dots(ctx, w, h, (o, i, x, y) => {
    const s = shapes[ids[i]], light = 0.42 + 0.68 * clamp(lit[i], 0, 1.3);
    if (s.name === 'wall' || s.name === 'floor' || (s.name === 'sky')) {
      // Bare cloth, over and under.
      const over = (x >> 2) + (y >> 2) & 1, a = (x & 3) / 3 - 0.5, b = (y & 3) / 3 - 0.5, k = (over ? 1 - b * b * 1.6 : 0.8 - a * a * 1.3) * (0.92 + 0.14 * hash(over ? y >> 2 : x >> 2, over)) * light;
      const c = s.name === 'floor' ? paint[0] : cloth; for (let q = 0; q < 3; q++) o[q] = c[q] * k * 1.15; return;
    }
    const [c, d] = turn[ids[i]], width = s.kind === 'far' ? 6 : s.small || s.name === 'face' ? 3.4 : 4.6, long = s.kind === 'far' ? 64 : 30;
    const along = x * c + y * d, across = -x * d + y * c + wave[i] * 12, row = Math.floor(across / width), f = across / width - row, shift = hash(row, ids[i], drawing % 2) * long, piece = Math.floor((along + shift) / long), g = (along + shift) / long - piece;
    const round = 1 - (f * 2 - 1) ** 2, end = Math.min(1, Math.min(g, 1 - g) * long / 3);
    let k = (0.45 + 0.6 * round) * (0.7 + 0.3 * end) * (0.86 + 0.28 * hash(row, piece, ids[i])) * (s.glow ? 1.2 : light);
    if (dist[i] < 1.6) k *= 0.45;
    const p = paint[s.paint]; for (let q = 0; q < 3; q++) o[q] = p[q] * k * 1.12 + 14 * round * end;
  });
}
