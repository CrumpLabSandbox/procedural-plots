// Draws one frame of the test scene in one medium. Open tests/?paper to see it play.
import { scene, W, H, LENGTH, CUT } from './scene.js';
import { buffers, paints } from '../recipes/lib.js';

const canvas = document.querySelector('canvas');
canvas.width = W; canvas.height = H;
const look = await (await fetch('../../data/cinema/look.json')).json();
let ctx, recipe, paint;

async function open(name) {
  recipe = await import(`../recipes/${name}.js`);
  paint = paints(look.palette.find(p => p.id === recipe.palette).colours);
}
// Each medium has its own number of drawings a second, so a frame shows the latest drawing.
async function frame(at, quality = 0.92) {
  const drawing = Math.floor(at * recipe.fps + 1e-6), t = Math.min(LENGTH - 0.001, drawing / recipe.fps), now = scene(t);
  let kept;
  ctx ??= canvas.getContext('2d', { willReadFrequently: true });
  ctx.save(); ctx.clearRect(0, 0, W, H);
  await recipe.draw(ctx, { scene: now, earlier: d => scene(t >= CUT ? Math.max(CUT, t - d) : Math.max(0, t - d)), buf: () => (kept ??= buffers(now, W, H)), paint, w: W, h: H, t, cut: CUT, drawing });
  ctx.restore();
  return canvas.toDataURL('image/jpeg', quality);
}
window.film = { open, frame, fps: () => recipe.fps, length: LENGTH };

if (location.search) {
  await open(location.search.slice(1));
  const start = performance.now();
  for (;;) { await frame((performance.now() - start) / 1000 % LENGTH); await new Promise(requestAnimationFrame); }
}
