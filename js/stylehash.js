// A film style in an address: its seed, the locks as die=choice, and the rerolls as r.die=times.
// On its own page it has the address to itself. Beside a plot, every name starts with "style.".
import { DICE } from './engine/style.js';

const known = new Set(DICE.map(d => d.id));

export function readStyle(params, prefix = '') {
  const state = { seed: params.get(`${prefix}seed`), picks: {}, rolls: {} };
  for (const [name, v] of params) {
    if (!name.startsWith(prefix)) continue;
    const k = name.slice(prefix.length);
    if (k.startsWith('r.')) state.rolls[k.slice(2)] = Math.max(0, Math.floor(Number(v)) || 0);
    else if (known.has(k)) state.picks[k] = v;
  }
  return state;
}

export function writeStyle(params, { seed, picks, rolls }, prefix = '') {
  for (const k of [...params.keys()]) if (prefix && k.startsWith(prefix)) params.delete(k);
  params.set(`${prefix}seed`, seed);
  for (const [k, v] of Object.entries(picks)) params.set(prefix + k, v);
  for (const [k, n] of Object.entries(rolls)) if (n) params.set(`${prefix}r.${k}`, n);
  return params;
}
