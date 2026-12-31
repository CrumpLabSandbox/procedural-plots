// Printed collage: torn pieces of made-up print. Each person has a paper of their own, and pieces move in jumps.
import { css, trace, rough, layer, mix, hash, lightAt, middle, clamp } from './lib.js';
export const palette = 'tea', fps = 4;
let sheets;
function papers(paint) {
  const make = (ground, fn) => { const c = layer(420, 420); c.fillStyle = css(ground); c.fillRect(0, 0, 420, 420); fn(c); return c.canvas; };
  const ink = css(paint[0], 0.75), pale = mix(paint[3], [255, 250, 235], 0.5);
  const words = 'the tide table for the week shows high water at noon and the ferry will not wait for letters or for people who are late with their goodbyes '.split(' ');
  const text = (c, size, column) => { c.fillStyle = ink; c.font = `${size}px Georgia`; for (let y = size, n = 0; y < 430; y += size * 1.25) for (let x = 6; x < 420; x += column) { let s = ''; while (c.measureText(`${s} ${words[n % words.length]}`).width < column - 14) s += ` ${words[n++ % words.length]}`; c.fillText(s, x, y); } };
  return {
    news: make(mix(pale, paint[2], 0.35), c => text(c, 9, 140)),
    dark: make(paint[0], c => { c.fillStyle = css(paint[2], 0.5); for (let y = 0; y < 420; y += 6) for (let x = y / 6 % 2 * 3; x < 420; x += 6) c.fillRect(x, y, 1.8, 1.8); }),
    timetable: make(mix(paint[2], pale, 0.3), c => { c.strokeStyle = css(paint[0], 0.5); c.fillStyle = ink; c.font = '11px Courier'; for (let y = 0; y < 420; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(420, y); c.stroke(); for (let x = 0; x < 420; x += 60) c.fillText(`${String(5 + Math.floor(hash(x, y) * 18)).padStart(2, '0')}.${String(Math.floor(hash(y, x) * 60)).padStart(2, '0')}`, x + 8, y + 13); } for (let x = 0; x < 420; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 420); c.stroke(); } }),
    ledger: make(mix(paint[4], paint[0], 0.25), c => { c.strokeStyle = css(pale, 0.55); for (let y = 0; y < 420; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(420, y); c.stroke(); } c.strokeStyle = css([200, 70, 50], 0.8); for (const x of [90, 96, 300]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 420); c.stroke(); } c.fillStyle = css(pale, 0.8); c.font = 'italic 12px Georgia'; for (let y = 12; y < 420; y += 14) c.fillText(String(Math.floor(hash(y) * 9000)), 310, y); }),
    map: make([214, 120, 84], c => { c.lineWidth = 1.4; for (let k = 0; k < 26; k++) { c.strokeStyle = css(k % 5 ? pale : paint[0], 0.75); c.beginPath(); for (let a = 0; a <= 6.4; a += 0.2) { const r = 14 + k * 13 + 16 * Math.sin(a * 3 + k * 0.2) + 9 * Math.sin(a * 5); c.lineTo(190 + Math.cos(a) * r, 220 + Math.sin(a) * r * 0.8); } c.stroke(); } c.fillStyle = css(paint[0]); c.font = 'italic 13px Georgia'; for (const [s, x, y] of [['Long Sands', 60, 90], ['The Narrows', 220, 190], ['Old Harbour', 110, 310]]) c.fillText(s, x, y); }),
    photo: make([236, 219, 196], c => { c.fillStyle = css([120, 84, 62], 0.55); for (let y = 0; y < 420; y += 5) for (let x = y / 5 % 2 * 2.5; x < 420; x += 5) { c.beginPath(); c.arc(x, y, 0.8 + 0.7 * hash(x >> 5, y >> 5), 0, 7); c.fill(); } }),
    plain: make(pale, () => {}),
  };
}
export function draw(ctx, { scene: { shapes, light }, paint, drawing }) {
  sheets ??= papers(paint);
  const which = s => (s.glow || s.name === 'letter' ? 'plain' : ['face', 'hand', 'neck'].includes(s.name) ? 'photo' : s.name === 'coat' || s.name === 'sleeve' || s.name === 'hat' ? 'map' : s.who === 'tom' && s.paint === 2 ? 'ledger' : s.paint === 0 ? 'dark' : s.kind === 'far' ? 'news' : 'timetable');
  let lamp = false;
  shapes.forEach((s, n) => {
    if (s.kind !== 'far' && !lamp) { lamp = true; ctx.shadowColor = 'transparent'; ctx.fillStyle = css([255, 214, 130], 0.42 * light.power); trace(ctx, rough(Array.from({ length: 24 }, (_, i) => [light.x + Math.cos(i / 12 * Math.PI) * light.reach * 0.62, light.y + Math.sin(i / 12 * Math.PI) * light.reach * 0.62]), 14, drawing % 2 + 5, 60)); ctx.fill(); }
    const pts = s.small ? s.pts : rough(s.pts, 3.5, n + drawing % 2 * 50, 14), [x, y] = middle(s.pts), tilt = (hash(n, drawing % 2) - 0.5) * 0.1;
    ctx.shadowColor = 'rgba(20,14,8,.5)'; ctx.shadowBlur = 5; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 4;
    if (!s.small && !['neck', 'beard'].includes(s.name)) { ctx.strokeStyle = css([250, 245, 232]); ctx.lineWidth = 4 + 2 * hash(n); trace(ctx, rough(s.pts, 6, n + 9, 9)); ctx.stroke(); ctx.shadowColor = 'transparent'; }
    ctx.save(); trace(ctx, pts); const fill = ctx.createPattern(sheets[which(s)], 'repeat'); fill.setTransform(new DOMMatrix().translate(x, y).rotate(tilt * 60 + n * 37 % 9)); ctx.fillStyle = fill; ctx.fill();
    ctx.shadowColor = 'transparent'; const l = s.glow ? 1 : clamp(0.35 + 0.65 * lightAt(light, x, y) * (s.shade ?? 1)); ctx.fillStyle = css(mix(paint[0], [10, 20, 40], 0.5), (1 - l) * 0.8); ctx.fill(); ctx.restore();
  });
}
