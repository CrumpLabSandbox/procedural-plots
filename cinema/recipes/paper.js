// Paper cut-out: every shape is one sheet with one colour, a slightly uneven edge and a shadow on the sheet behind.
import { css, mix, trace, rough, noise, grain, lightAt, middle, clamp } from './lib.js';
export const palette = 'harbour', fps = 12;
export function draw(ctx, { scene: { shapes, light }, paint, w, h }) {
  let lamp = false;
  const glow = () => {
    lamp = true;
    // The light is paper too: discs of paler sheets.
    for (const [r, k] of [[0.95, 0.1], [0.66, 0.13], [0.4, 0.16]]) { ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 8; ctx.fillStyle = css(mix(paint[4], paint[3], 0.4), k * light.power); trace(ctx, rough(Array.from({ length: 40 }, (_, i) => [light.x + Math.cos(i / 20 * Math.PI) * light.reach * r, light.y + Math.sin(i / 20 * Math.PI) * light.reach * r]), 7, 5, 60)); ctx.fill(); }
  };
  shapes.forEach((s, n) => {
    if (s.kind !== 'far' && !lamp) glow();
    const [x, y] = middle(s.pts), k = s.glow ? 1 : clamp(0.5 + 0.55 * lightAt(light, x, y) * (s.shade ?? 1), 0.45, 1.12);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = s.small ? 2 : 10; ctx.shadowOffsetX = s.small ? 1 : clamp((x - light.x) / 60, -6, 6); ctx.shadowOffsetY = s.small ? 1 : 6;
    ctx.fillStyle = css(paint[s.paint].map(v => v * k)); trace(ctx, s.small ? s.pts : rough(s.pts, 2.6, n)); ctx.fill();
  });
  ctx.shadowColor = 'transparent';
  const fine = noise(w, h, 1.4, 3), long = noise(w, h, 3, 4, 5);
  ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(grain(w, h, 'paper', i => [255 * (0.5 + (fine[i] - 0.5) * 0.5 + (long[i] - 0.5) * 0.35), 150]), 0, 0); ctx.globalCompositeOperation = 'source-over';
}
