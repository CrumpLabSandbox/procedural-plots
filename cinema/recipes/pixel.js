// Pixel art: drawn 256 dots wide with 16 colours and a dot pattern for half tones, then enlarged five times.
import { buffers, layer, mix, dots, set, clamp } from './lib.js';
export const palette = 'neon', fps = 12;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
let small;
export function draw(ctx, { scene, paint, w, h }) {
  const W = 256, H = 144, { ids, dist, lit } = buffers(scene, W, H, W / w); small ??= layer(W, H);
  // Three steps for each of the five paints, and one near-black for outlines.
  const ramp = paint.map((c, i) => [mix(c, paint[0], 0.62), mix(c, paint[0], 0.28), i === 3 ? c : mix(c, paint[3], 0.12)]), line = mix(paint[0], [0, 0, 0], 0.5);
  dots(small, W, H, (o, i, x, y) => {
    const s = scene.shapes[ids[i]], v = s.glow ? 2 : clamp(Math.round((lit[i] - 0.3) * 2.3 + BAYER[y % 4 * 4 + x % 4] * 0.8), 0, 2);
    const edge = s.kind === 'person' && !s.small && dist[i] < 1 && (ids[i + 1] < ids[i] || ids[i - 1] < ids[i] || ids[i + W] < ids[i]) && scene.shapes[Math.min(ids[i - 1] ?? 0, ids[i + 1] ?? 0, ids[i + W] ?? 0)].who !== s.who;
    set(o, s.small || edge ? line : ramp[s.paint][v]);
  });
  ctx.imageSmoothingEnabled = false; ctx.drawImage(small.canvas, 0, 0, w, h);
}
