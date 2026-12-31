// What the flat recipes share: colours, noise, and the picture as numbers for each dot.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k);
export const css = (c, alpha = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).join()},${alpha})`;
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lum = c => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2];

// The four plain colours of a palette from dark to light, then its accent.
export function paints(colours) {
  const rgb = colours.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  return [...rgb.slice(0, 4).sort((a, b) => lum(a) - lum(b)), rgb[4]];
}

// Smooth noise over the whole picture, from 0 to 1. Kept, because every frame uses the same paper.
const kept = {};
export function noise(w, h, scale, seed = 1, stretch = 1) {
  return kept[[w, h, scale, seed, stretch]] ??= (() => {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const v = y / scale, j = Math.floor(v), b = v - j, q = b * b * (3 - 2 * b);
      for (let x = 0; x < w; x++) {
        const u = x / scale / stretch, i = Math.floor(u), a = u - i, p = a * a * (3 - 2 * a);
        const top = hash(i, j, seed) * (1 - p) + hash(i + 1, j, seed) * p, low = hash(i, j + 1, seed) * (1 - p) + hash(i + 1, j + 1, seed) * p;
        out[y * w + x] = top * (1 - q) + low * q;
      }
    }
    return out;
  })();
}

const TONE = [0.08, 0.34, 0.62, 0.95, 0.52];
export const lightAt = (light, x, y) => light.rest + light.power * Math.max(0, 1 - Math.hypot(x - light.x, y - light.y) / light.reach / 1.5) ** 1.4;

// Which shape covers each dot, how far the dot is from the shape's edge, and how light it is.
export function buffers({ shapes, light }, w, h, scale = 1) {
  const ids = new Uint8Array(w * h);
  shapes.forEach(({ pts }, n) => {
    const p = pts.map(([x, y]) => [x * scale, y * scale]);
    const ys = p.map(q => q[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(h, Math.max(...ys)); y++) {
      const hits = [];
      p.forEach(([x1, y1], i) => { const [x2, y2] = p[(i + 1) % p.length]; if ((y1 <= y + 0.5) !== (y2 <= y + 0.5)) hits.push(x1 + (y + 0.5 - y1) / (y2 - y1) * (x2 - x1)); });
      hits.sort((a, b) => a - b);
      for (let k = 0; k + 1 < hits.length; k += 2) ids.fill(n, y * w + clamp(Math.round(hits[k]), 0, w), y * w + clamp(Math.round(hits[k + 1]), 0, w));
    }
  });
  const dist = new Float32Array(w * h).fill(999);
  for (let i = 0; i < w * h; i++) if ((i % w && ids[i] !== ids[i - 1]) || (i >= w && ids[i] !== ids[i - w]) || (i % w < w - 1 && ids[i] !== ids[i + 1]) || (i < w * (h - 1) && ids[i] !== ids[i + w])) dist[i] = 0.5;
  const near = (i, j, d) => { if (dist[j] + d < dist[i]) dist[i] = dist[j] + d; };
  for (let i = w + 1; i < w * h; i++) { near(i, i - 1, 1); near(i, i - w, 1); near(i, i - w - 1, 1.41); near(i, i - w + 1, 1.41); }
  for (let i = w * (h - 1) - 2; i >= 0; i--) { near(i, i + 1, 1); near(i, i + w, 1); near(i, i + w + 1, 1.41); near(i, i + w - 1, 1.41); }

  const tone = new Float32Array(w * h), lit = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, s = shapes[ids[i]];
      if (s.glow) { lit[i] = 1; tone[i] = 0.55 + 0.45 * s.glow; continue; }
      let l = lightAt(light, x / scale, y / scale) * (s.shade ?? 1) + (s.bright ? 0.25 : 0);
      if (s.kind !== 'far' && x > 1 && y > 1 && x < w - 2 && y < h - 2 && dist[i] < 40 * scale) {
        // The side that faces the light is brighter, and the other side falls into shade.
        const gx = dist[i + 2] - dist[i - 2], gy = dist[i + 2 * w] - dist[i - 2 * w], dx = light.x * scale - x, dy = light.y * scale - y;
        l *= 1 - 0.55 * (gx * dx + gy * dy) / (Math.hypot(gx, gy) + 0.01) / (Math.hypot(dx, dy) + 1) * Math.exp(-dist[i] / 14 / scale);
      }
      lit[i] = l;
      tone[i] = clamp(TONE[s.paint] * l + (s.paint ? 0 : 0.03));
    }
  }
  return { ids, dist, tone, lit };
}

export function blur(src, w, h, r) {
  const pass = (a, step, line, count, gap) => {
    const out = new Float32Array(a.length);
    for (let k = 0; k < count; k++) {
      const at = i => a[k * gap + clamp(i, 0, line - 1) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < line; i++) { out[k * gap + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    return out;
  };
  return pass(pass(src, 1, w, h, w), w, h, w, 1);
}

// Fills the picture from a function that writes red, green and blue into o.
export function dots(ctx, w, h, fn) {
  const image = ctx.createImageData(w, h), d = image.data, o = [0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { fn(o, i, x, y); d[i * 4] = o[0]; d[i * 4 + 1] = o[1]; d[i * 4 + 2] = o[2]; d[i * 4 + 3] = 255; }
  ctx.putImageData(image, 0, 0);
}
export const set = (o, c, k = 1) => { o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
export const blend = (o, a, b, k) => { o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; };
export const step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function layer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }
export function trace(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
export const middle = pts => [0, 1].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length);
// The outline with extra points, each moved a little. The same seed moves them the same way.
export function rough(pts, size, seed, gap = 22) {
  const out = [];
  pts.forEach(([x, y], i) => {
    const [u, v] = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(u - x, v - y) / gap));
    for (let k = 0; k < n; k++) out.push([x + (u - x) * k / n + (hash(i, k, seed) - 0.5) * size, y + (v - y) * k / n + (hash(i, k, seed + 99) - 0.5) * size]);
  });
  return out;
}
// A picture of noise to lay over a drawing: dark or clear specks.
const grains = {};
export function grain(w, h, name, fn) {
  return grains[name] ??= (() => { const c = layer(w, h), image = c.createImageData(w, h); for (let i = 0; i < w * h; i++) { const [v, a] = fn(i); image.data.set([v, v, v, a], i * 4); } c.putImageData(image, 0, 0); return c.canvas; })();
}
export function lines(ctx, pts, angle, gap, draw = () => {}) {
  const [cx, cy] = middle(pts), r = Math.max(...pts.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  ctx.save(); trace(ctx, pts); ctx.clip(); ctx.translate(cx, cy); ctx.rotate(angle);
  for (let y = -Math.ceil(r / gap) * gap; y < r; y += gap) { draw(y); ctx.beginPath(); ctx.moveTo(-r, y); ctx.lineTo(r, y); ctx.stroke(); }
  ctx.restore();
}
