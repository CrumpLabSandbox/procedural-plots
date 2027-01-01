// Keeps a plot and its film style together from page to page. Most pages hold both in the address as a pair: the plot's settings, then
// the style's with "style." in front. The Film style page has the address to itself, so there the plot travels inside it.
import { readStyle, writeStyle } from './stylehash.js';

const KEY = 'plot-and-style';
const params = text => new URLSearchParams(text);
const here = () => location.hash.slice(1);

// Until somebody chooses a style, a plot has the one its own seed rolls. So every page gives the same pair.
export function styleOf(pair) {
  const q = params(pair);
  const state = readStyle(q, 'style.');
  return { ...state, seed: state.seed || q.get('seed') };
}

export function toStyleHash(pair) {
  const q = params(pair);
  const state = styleOf(pair);
  for (const k of [...q.keys()]) if (k.startsWith('style.')) q.delete(k);
  const style = params('');
  if (state.seed) writeStyle(style, state);
  if (q.get('seed')) style.set('plot', q);
  return style.toString();
}
export const toPair = (plot, style) => writeStyle(params(plot ?? ''), style, 'style.').toString();
export const pairLink = pair => new URL(`roll.html#${toPair(pair, styleOf(pair))}`, location.href).href;

// The latest pair in this tab. "left" is the address a page had when one of the site's links was followed from it.
function stored() {
  try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
function store(change) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ ...stored(), ...change })); } catch { /* private browsing */ }
}
export const remember = pair => store({ now: pair });
export const leave = () => store({ left: here() });

// A page opened without a plot, or gone back to, shows the latest pair and not the one it had before.
export function resume(shape = pair => pair) {
  const latest = back => {
    const { now, left } = stored();
    return now && (!here() || (back && left === here())) && shape(now);
  };
  const first = latest(performance.getEntriesByType('navigation')[0]?.type === 'back_forward');
  if (first) history.replaceState(null, '', `#${first}`);
  addEventListener('pageshow', e => {
    const next = e.persisted && latest(true);
    if (!next || next === here()) return;
    history.replaceState(null, '', `#${next}`);
    dispatchEvent(new HashChangeEvent('hashchange'));
  });
}
