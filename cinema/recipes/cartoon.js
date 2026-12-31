// Flat cartoon: two flat tones on each shape and an even outline, thicker for people.
import { css, trace, mix, middle, lightAt, clamp } from './lib.js';
export const palette = 'orchard', fps = 12;
export function draw(ctx, { scene: { shapes, light }, paint }) {
  const ink = mix(paint[0], [0, 0, 0], 0.55); let lamp = false; ctx.lineJoin = 'round';
  shapes.forEach(s => {
    if (s.kind !== 'far' && !lamp) { lamp = true; for (const r of [0.8, 0.5]) { ctx.fillStyle = css(paint[3], 0.13 * light.power); ctx.beginPath(); ctx.arc(light.x, light.y, light.reach * r, 0, 7); ctx.fill(); } }
    const [x, y] = middle(s.pts), k = s.glow ? 1 : clamp(0.55 + 0.45 * lightAt(light, x, y)) * (0.6 + 0.4 * Math.min(1, s.shade ?? 1)), c = paint[s.paint];
    if (s.kind === 'person' && !s.small) { ctx.strokeStyle = css(ink); ctx.lineWidth = 9; trace(ctx, s.pts); ctx.stroke(); }
    ctx.fillStyle = css(c.map(v => v * k * (s.kind === 'far' || s.glow ? 1 : 0.72))); trace(ctx, s.pts); ctx.fill();
    if (s.kind !== 'far' && !s.glow && !s.small) {
      const d = Math.hypot(light.x - x, light.y - y) + 1, m = s.kind === 'person' ? 9 : 6;
      ctx.save(); ctx.clip(); ctx.translate((light.x - x) / d * m, (light.y - y) / d * m); ctx.fillStyle = css(c.map(v => v * k)); trace(ctx, s.pts); ctx.fill(); ctx.restore();
    }
    if (s.kind === 'set' || s.kind === 'thing') { ctx.strokeStyle = css(ink); ctx.lineWidth = s.kind === 'set' ? 2.5 : 3.5; trace(ctx, s.pts); ctx.stroke(); }
  });
}
