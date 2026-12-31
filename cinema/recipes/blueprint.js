// Blueprint: white technical lines on blue, with measurements, notes and a dashed line for what is planned.
import { css, trace, lines, middle, noise, grain, mix } from './lib.js';
export const palette = 'cyanotype', fps = 12;
export function draw(ctx, { scene: { shapes, light }, t, cut, paint, w, h }) {
  const ground = paint[1], white = paint[3]; ctx.fillStyle = css(ground); ctx.fillRect(0, 0, w, h);
  for (const [gap, a] of [[20, 0.07], [100, 0.16]]) { ctx.strokeStyle = css(white, a); ctx.lineWidth = 1; for (let x = 0; x < w; x += gap) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke(); } for (let y = 0; y < h; y += gap) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke(); } }
  for (const s of shapes) {
    if (['wall', 'sky', 'moon path', 'cloud'].includes(s.name)) continue;
    if (!(s.name === 'sea' || s.name === 'floor')) { ctx.fillStyle = css(ground, 0.96); trace(ctx, s.pts); ctx.fill(); }
    ctx.lineWidth = 1; ctx.strokeStyle = css(white, 0.34);
    // One angle of hatching for each material.
    if (s.paint === 0 && s.kind !== 'far' && !s.small) lines(ctx, s.pts, 0.79, 6); else if (s.paint === 4) lines(ctx, s.pts, -0.79, 9); else if (s.name === 'hill') lines(ctx, s.pts, 0.79, 14);
    ctx.lineWidth = s.kind === 'person' ? 2.4 : s.kind === 'far' ? 1 : 1.5; ctx.strokeStyle = css(s.glow ? paint[4] : white, s.kind === 'far' ? 0.5 : 0.95); trace(ctx, s.pts); ctx.stroke();
  }
  ctx.font = '15px Menlo, monospace'; ctx.lineWidth = 1.2;
  const find = name => shapes.find(s => s.name === name), at = name => middle(find(name).pts);
  const label = (text, [x, y], [u, v], colour = white) => { ctx.strokeStyle = ctx.fillStyle = css(colour, 0.95); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u, v); ctx.lineTo(u + (u < x ? -14 : 14), v); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); ctx.textAlign = u < x ? 'right' : 'left'; ctx.fillText(text, u + (u < x ? -20 : 20), v + 5); };
  const measure = (a, b, y, text) => { ctx.strokeStyle = ctx.fillStyle = css(white, 0.9); ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); for (const [x, d] of [[a, 1], [b, -1]]) { ctx.moveTo(x + 9 * d, y - 4); ctx.lineTo(x, y); ctx.lineTo(x + 9 * d, y + 4); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9); } ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(text, (a + b) / 2, y - 8); };
  const heads = shapes.filter(s => s.name === 'face').map(s => [s.who, middle(s.pts)]), [, ada] = heads.find(([who]) => who === 'ada'), [, tom] = heads.find(([who]) => who === 'tom');
  ctx.setLineDash([9, 7]); ctx.strokeStyle = css(paint[4], 0.85); ctx.beginPath(); ctx.arc(light.x, light.y, light.reach * 0.45, 0, 7); ctx.stroke();
  if (t < cut) {
    ctx.beginPath(); ctx.moveTo(350, 676); ctx.quadraticCurveTo(230, 690, 166, 580); ctx.stroke(); ctx.setLineDash([]);
    label('ADA', [ada[0], ada[1] - 40], [ada[0] - 40, 150]); label('TOM', [tom[0] + 10, tom[1] - 40], [tom[0] + 30, 190]); label('LETTER, 2 PP.', at('letter'), [700, 292]);
    label('CASE, PACKED', at('case'), [212, 640], paint[4]); measure(ada[0], tom[0], 696, '1.9 M');
  } else {
    ctx.beginPath(); ctx.moveTo(at('hull')[0] - 130, at('hull')[1]); ctx.lineTo(20, 455); ctx.stroke(); ctx.setLineDash([]);
    label('ADA', [ada[0], ada[1] - 36], [ada[0] + 90, 236]); label('TOM', [tom[0] + 24, tom[1]], [tom[0] + 90, 150]); label('LANTERN', [light.x, light.y - 20], [light.x - 70, 90], paint[4]);
    measure(at('hull')[0], 780, 640, `${(4 + (t - cut) * 1.7).toFixed(1)} M`);
  }
  const wash = noise(w, h, 90, 3), fine = noise(w, h, 1.6, 4);
  ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(grain(w, h, 'blue', i => [255 * (0.5 + (wash[i] - 0.5) * 0.35 + (fine[i] - 0.5) * 0.2), 160]), 0, 0); ctx.globalCompositeOperation = 'source-over';
}
