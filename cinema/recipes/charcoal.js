// Charcoal: the side of the stick over rough paper, smudged, with a trace of the last pose left behind.
import { dots, blend, noise, blur, clamp, buffers, step, mix } from './lib.js';
export const palette = 'snow', fps = 8;
export function draw(ctx, { scene, earlier, buf, paint, w, h, drawing }) {
  const { ids, dist, tone } = buf(), soft = blur(tone, w, h, 3), smear = blur(tone, w, h, 14), old = blur(buffers(earlier(0.45), w, h).tone, w, h, 4);
  const tooth = noise(w, h, 1.7, 5), rub = noise(w, h, 9, 6, 6), cloud = noise(w, h, 120, 7), paper = mix(paint[3], paint[2], 0.35), black = mix(paint[0], [18, 18, 20], 0.8), off = drawing % 3 * 331;
  dots(ctx, w, h, (o, i) => {
    const s = scene.shapes[ids[i]], j = (i + off) % (w * h);
    let dark = 1 - (soft[i] * 0.72 + smear[i] * 0.2 + old[i] * 0.16) * 1.12 + (rub[j] - 0.5) * 0.22 + (cloud[i] - 0.5) * 0.14;
    if (s.kind !== 'far' && dist[i] < 3.2) dark += 0.28 * (1 - dist[i] / 3.2) * (0.4 + rub[j]);
    if (s.glow) dark = 0.02;
    dark = clamp(dark);
    // The stick only touches the high points of the paper until it is pressed hard.
    const mark = dark * 0.5 + 0.5 * dark * step(1 - dark - 0.25, 1 - dark + 0.25, tooth[j]);
    blend(o, s.glow || tone[i] > 0.85 ? paint[3] : paper, black, clamp(mark * 1.08));
  });
}
