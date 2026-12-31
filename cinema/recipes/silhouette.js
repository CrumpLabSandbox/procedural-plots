// Shadow puppets: black jointed figures and pierced scenery in front of a sheet lit from behind.
import { css, trace, mix, noise, grain, middle } from './lib.js';
export const palette = 'embers', fps = 12;
export function draw(ctx, { scene: { shapes, light }, paint, w, h }) {
  const g = ctx.createRadialGradient(light.x, light.y, 20, light.x, light.y, light.reach * 1.75);
  g.addColorStop(0, css(paint[4])); g.addColorStop(0.35, css(mix(paint[3], paint[2], 0.35))); g.addColorStop(0.75, css(paint[2])); g.addColorStop(1, css(paint[1]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const black = css(mix(paint[0], [0, 0, 0], 0.6)), lit = css(mix(paint[4], paint[3], 0.5));
  for (const s of shapes) {
    if (s.glow) { ctx.fillStyle = lit; trace(ctx, s.pts); ctx.fill(); continue; }
    if (['wall', 'sky', 'moon path', 'night'].includes(s.name)) continue;
    if (s.kind === 'far') { ctx.fillStyle = css(paint[0], s.paint === 0 ? 0.7 : 0.28); trace(ctx, s.pts); ctx.fill(); continue; }
    if (['eye', 'letter', 'door panel', 'bar', 'handle', 'cup'].includes(s.name)) {
      if (s.name === 'bar') { ctx.fillStyle = black; trace(ctx, s.pts); ctx.fill(); continue; }
      // Cut right through, so the sheet shows.
      ctx.fillStyle = g; trace(ctx, s.pts); ctx.fill();
      if (s.name === 'door panel') { ctx.fillStyle = black; const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]); for (let y = Math.min(...ys) + 14; y < Math.max(...ys); y += 28) for (let x = Math.min(...xs); x < Math.max(...xs); x += 23) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 11.5, y - 14); ctx.lineTo(x + 23, y); ctx.lineTo(x + 11.5, y + 14); ctx.lineWidth = 3; ctx.closePath(); ctx.strokeStyle = black; ctx.stroke(); } }
      if (s.name === 'letter' || s.name === 'cup') { ctx.strokeStyle = black; ctx.lineWidth = 3; trace(ctx, s.pts); ctx.stroke(); }
      continue;
    }
    if (s.name === 'window frame') { ctx.strokeStyle = black; ctx.lineWidth = 14; trace(ctx, s.pts); ctx.stroke(); continue; }
    if (['sleeve', 'arm', 'forearm', 'hat', 'beard'].includes(s.name)) { ctx.strokeStyle = g; ctx.lineWidth = 3; trace(ctx, s.pts); ctx.stroke(); }
    ctx.fillStyle = black; trace(ctx, s.pts); ctx.fill();
    if (s.name === 'coat') { const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), b = Math.max(...ys), z = (r - l) / 130; ctx.save(); ctx.clip(); ctx.fillStyle = g; for (const [up, size] of [[16, 5], [34, 3]]) for (let x = l + 8 * z; x < r; x += 15 * z) { ctx.beginPath(); ctx.arc(x, b - up * z, size * z, 0, 7); ctx.fill(); } ctx.restore(); }
    if (s.name === 'forearm' || s.name === 'sleeve') { const [x, y] = s.pts[4]; ctx.fillStyle = lit; ctx.beginPath(); ctx.arc(x + (middle(s.pts)[0] - x) * 0.4, y + (middle(s.pts)[1] - y) * 0.4, 2.6, 0, 7); ctx.fill(); }
  }
  const cloth = noise(w, h, 2.2, 3, 3), big = noise(w, h, 90, 4);
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(grain(w, h, 'sheet', i => [205 + 50 * (cloth[i] * 0.4 + big[i] * 0.6), 255]), 0, 0); ctx.globalCompositeOperation = 'source-over';
}
