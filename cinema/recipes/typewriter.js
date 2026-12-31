// Typed characters: a page of 160 by 60 letters, denser where the picture is dark. Words from the plot come up inside it.
import { css, hash, clamp, noise, grain, mix } from './lib.js';
export const palette = 'ledger', fps = 6;
const RAMP = ' .\'-:;=+ico7xzXHNWM@';
const WORDS = ['ada had already packed', 'she let him finish', 'the letter anyway', 'the last boat', 'come back', 'he never asked'];
export function draw(ctx, { scene: { shapes }, buf, paint, w, h, drawing, t, cut }) {
  const { ids, dist, tone } = buf(), W = 160, H = 60, cw = w / W, ch = h / H, dark = new Float32Array(W * H), red = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let d = 0, r = 0;
    for (let q = 1; q < ch; q += 2) for (let p = 1; p < cw; p += 2) { const i = (y * ch + q | 0) * w + (x * cw + p | 0), s = shapes[ids[i]]; d += s.small ? 1 : s.kind === 'person' ? 1 - tone[i] + (dist[i] < 4 ? 0.7 : 0.08) : 0.56 * (1 - tone[i] * 1.2) + (s.kind !== 'far' && dist[i] < 3 ? 0.3 : 0); r += s.paint === 4; }
    dark[y * W + x] = clamp(d / 24 + 0.02); red[y * W + x] = r / 24;
  }
  ctx.fillStyle = css(paint[3]); ctx.fillRect(0, 0, w, h);
  const text = Array.from(dark, (d, i) => RAMP[clamp(Math.floor(d ** 1.25 * RAMP.length + (hash(i, 3) - 0.5) * 0.8), 0, RAMP.length - 1)]);
  WORDS.forEach((word, k) => { const y = 5 + (k * 23 + (t < cut ? 0 : 7)) % 52, x = 6 + (k % 2 ? 0 : W / 2) + Math.floor(hash(k, t < cut ? 1 : 2) * (W / 2 - word.length - 12)); for (let i = 0; i < word.length; i++) text[y * W + x + i] = word[i] === ' ' ? ' ' : word[i]; });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${ch * 1.08}px Courier, monospace`;
  const ink = mix(paint[0], [10, 12, 16], 0.5);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (text[i] === ' ') continue;
    ctx.fillStyle = css(red[i] > 0.5 ? paint[4] : ink, 0.74 + 0.26 * hash(i, 9)); const px = (x + 0.5) * cw + (hash(i, 5) - 0.5) * 0.7, py = (y + 0.55) * ch + (hash(i, 6, drawing % 2) - 0.5) * 0.9;
    ctx.fillText(text[i], px, py); if (dark[i] > 0.86) ctx.fillText(RAMP[13 + Math.floor(hash(i, 7) * 6)], px, py);
  }
  const fine = noise(w, h, 2, 5); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(grain(w, h, 'page', i => [238 + 17 * fine[i], 255]), 0, 0); ctx.globalCompositeOperation = 'source-over';
}
