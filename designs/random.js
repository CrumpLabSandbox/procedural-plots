// Small helpers for the art: seeded random numbers, easing and smooth noise.
export function dice(text) {
  let a = 2166136261;
  for (const c of String(text)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(x - i), smooth(y - j)];
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// What the sky does in a scene, read from its weather sentence.
export const weatherOf = scene => {
  const w = scene?.weather ?? '';
  if (/snow|sleet|blizzard|ice|frost|hail/i.test(w)) return 'snow';
  if (/rain|storm|drizzl|downpour|thunder|shower|wet/i.test(w)) return 'rain';
  if (/fog|mist|haze|smoke|cloud/i.test(w)) return 'fog';
  return scene?.phase === 'climax' ? 'rain' : '';
};
