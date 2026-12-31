// Chalk on a blackboard: broken dusty lines and hatching. The board keeps a smear of everything wiped off it.
import { css, trace, rough, layer, noise, grain, lines, mix, lightAt, middle, clamp } from './lib.js';
export const palette = 'jade', fps = 6;
let top;
export function draw(ctx, { scene: { shapes, light }, paint, w, h, drawing }) {
  const board = mix(paint[0], [38, 48, 46], 0.55), wipe = noise(w, h, 40, 3, 7), cloud = noise(w, h, 150, 4), dust = noise(w, h, 2.1, 5), skip = noise(w, h, 7, 6);
  ctx.fillStyle = css(board); ctx.fillRect(0, 0, w, h); ctx.drawImage(grain(w, h, 'smear', i => [225, 58 * clamp(wipe[i] * 0.6 + cloud[i] * 0.7 - 0.38)]), 0, 0);
  top ??= layer(w, h); top.globalCompositeOperation = 'source-over'; top.clearRect(0, 0, w, h); top.lineCap = 'round'; top.lineJoin = 'round';
  const chalk = [mix(paint[1], [255, 255, 255], 0.55), [236, 238, 232], mix(paint[2], [255, 255, 255], 0.45), [250, 248, 238], mix(paint[4], [255, 255, 255], 0.38)];
  shapes.forEach((s, n) => {
    if (['wall', 'sky', 'sea'].includes(s.name) && s.pts[0][0] < 0) { if (s.name === 'sea') { top.strokeStyle = css(chalk[2], 0.8); top.lineWidth = 3; top.beginPath(); top.moveTo(0, 372); top.lineTo(w, 372); top.stroke(); } return; }
    // A shape in front wipes out what is behind it.
    top.globalCompositeOperation = 'destination-out'; trace(top, s.pts); top.fill(); top.globalCompositeOperation = 'source-over';
    const [x, y] = middle(s.pts), l = lightAt(light, x, y) * (s.shade ?? 1), c = chalk[s.paint];
    if (s.small) { top.fillStyle = css(chalk[3]); trace(top, s.pts); top.fill(); return; }
    if (s.glow || s.kind === 'person' && s.paint !== 3 || s.paint === 4 || s.name === 'hill') { top.strokeStyle = css(c, s.glow ? 0.95 : clamp(0.3 + 0.5 * l)); top.lineWidth = s.glow ? 7 : 3.4; lines(top, s.pts, s.glow ? 0.6 : s.dir + 0.5, s.glow ? 6 : 8); }
    for (const k of [1, 2]) { top.strokeStyle = css(c, s.kind === 'far' || s.kind === 'set' ? 0.5 : 0.85); top.lineWidth = s.kind === 'person' ? 3.6 : 2.6; trace(top, rough(s.pts, 2.6, n * 9 + k + drawing % 3 * 100, 30)); top.stroke(); }
  });
  // Rays from the light.
  top.strokeStyle = css(chalk[3], 0.4 * light.power); top.lineWidth = 3;
  for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2 + 0.17, r = 46 + k % 2 * 14; top.beginPath(); top.moveTo(light.x + Math.cos(a) * r, light.y + Math.sin(a) * r); top.lineTo(light.x + Math.cos(a) * (r + 44), light.y + Math.sin(a) * (r + 44)); top.stroke(); }
  top.globalCompositeOperation = 'destination-out'; top.drawImage(grain(w, h, 'dust', i => [0, 255 * clamp((dust[i] - 0.5) * 3 + (skip[i] - 0.45) * 0.9)]), 0, 0);
  ctx.drawImage(top.canvas, 0, 0);
}
