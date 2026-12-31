// Woodcut: only ink and paper. White cuts follow each shape and widen where there is light. One colour is printed over it.
import { dots, set, noise, mix } from './lib.js';
export const palette = 'bone', fps = 8;
export function draw(ctx, { scene: { shapes }, buf, paint, w, h, drawing }) {
  const { ids, dist, tone } = buf(), wave = noise(w, h, 46, 5), chip = noise(w, h, 5, 6), wood = noise(w, h, 2.5, 7, 14);
  const turn = shapes.map(s => [Math.cos(s.dir), Math.sin(s.dir)]), ink = mix(paint[0], [0, 0, 0], 0.3), shift = drawing % 3 * 1.3;
  dots(ctx, w, h, (o, i, x, y) => {
    const s = shapes[ids[i]], [c, d] = turn[ids[i]], gap = s.kind === 'far' ? 11 : s.name === 'face' || s.name === 'hand' ? 6 : 8;
    const across = -x * d + y * c + wave[i] * 26 + Math.min(dist[i], 30) * 0.35 + shift, f = across / gap - Math.floor(across / gap);
    const light = tone[i] * 1.25 + (chip[i] - 0.5) * 0.22; let white = Math.abs(f - 0.5) * 2 < light;
    if (light < 0.13) white = false; if (light > 0.93) white = true;
    // An edge that parts black from black is cut white, and any other edge is left black.
    if (dist[i] < (s.kind === 'person' ? 3 : 2) && s.kind !== 'far') white = tone[i] < 0.22 && !s.small;
    if (s.small) white = tone[i] > 0.4;
    const paper = s.paint === 4 && !s.glow ? paint[4] : paint[3];
    set(o, white ? paper : ink, white ? 0.97 + wood[i] * 0.05 : 1);
    if (!white && wood[i] > 0.86) set(o, mix(ink, paper, 0.35));
  });
}
