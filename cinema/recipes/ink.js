// Ink wash: pale, middle and dark washes that bleed a little, mostly bare paper, and a brush line that swells and breaks.
import { dots, blend, noise, clamp, step } from './lib.js';
export const palette = 'bone', fps = 8;
const WASH = [0.86, 0.2, 0.3, 0.03, 0.56];
export function draw(ctx, { scene: { shapes, light }, buf, paint, w, h, drawing }) {
  const { ids, dist, lit } = buf(), nx = noise(w, h, 34, 5), ny = noise(w, h, 34, 6), pool = noise(w, h, 80, 7), fibre = noise(w, h, 1.8, 8), dry = noise(w, h, 5, 9, 5), press = noise(w, h, 60, 10), shift = drawing % 3 * 1.2;
  dots(ctx, w, h, (o, i, x, y) => {
    const u = clamp(Math.round(x + (nx[i] - 0.5) * 9 + shift), 0, w - 1), v = clamp(Math.round(y + (ny[i] - 0.5) * 9), 0, h - 1), j = v * w + u, s = shapes[ids[j]], far = s.kind === 'far', away = Math.hypot(x - light.x, y - light.y) / light.reach;
    let dark = s.glow ? 0 : WASH[s.paint];
    // Behind the people there is only paper, with a grey wash where the light runs out.
    if (far && s.paint) dark = 0.34 * step(0.75, 1.9, away + (pool[i] - 0.5) * 0.7); else if (far) dark = 0.5 * step(-0.5, 1.5, away);
    else if (!s.glow) dark *= 1.25 - 0.45 * clamp(lit[j]);
    // Wet ink gathers at the edge of a wash and leaves pale places inside it.
    if (dark > 0.05) dark *= (0.76 + 0.5 * pool[i]) * (1 + (far && s.paint ? 0 : 0.5 * Math.exp(-dist[j] / 3)));
    dark += (fibre[i] - 0.5) * 0.05;
    const own = shapes[ids[i]], thick = own.kind === 'person' ? 1.2 + 3.2 * press[i] : own.kind === 'far' ? 0 : 0.6 + 2 * press[i];
    if (dist[i] < thick && dry[i] > 0.2 || own.small) dark = Math.max(dark, 0.93);
    blend(o, paint[3], paint[0], clamp(dark));
  });
}
