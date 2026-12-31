// Story state: a set of facts such as "trusts(c0,c1)", plus open threads.
export const UNAVAILABLE = ['dead', 'captive', 'away', 'offstage', 'missing', 'gone'];
const PERMANENT = ['dead', 'gone'];

export function parse(pattern) {
  const m = /^([!-])?(\w+)\(([^)]*)\)$/.exec(pattern);
  if (!m) throw new Error(`Bad pattern: ${pattern}`);
  return { neg: Boolean(m[1]), name: m[2], args: m[3].split(',') };
}

export function ground({ name, args }, binding) {
  let text = binding[args[0]] ?? args[0];
  for (let i = 1; i < args.length; i++) text += `,${binding[args[i]] ?? args[i]}`;
  return `${name}(${text})`;
}

export class State {
  constructor() {
    this.facts = new Set();
    this.threads = new Set();
  }
  has(fact) { return this.facts.has(fact); }
  available(id) { return !UNAVAILABLE.some(u => this.facts.has(`${u}(${id})`)); }

  // Returns the threads that lapsed because someone in them left for good.
  apply(effects, binding) {
    const lapsed = [];
    for (const e of effects) {
      const fact = ground(e, binding);
      if (e.neg) { this.facts.delete(fact); continue; }
      if (e.name === 'has') {
        const object = binding[e.args[1]] ?? e.args[1];
        for (const f of this.facts) if (f.startsWith('has(') && f.endsWith(`,${object})`)) this.facts.delete(f);
        this.facts.delete(`unowned(${object})`);
      }
      this.facts.add(fact);
      // A wound may heal, but the scar stays.
      if (e.name === 'hurt') this.facts.add(ground({ name: 'scarred', args: e.args }, binding));
      if (PERMANENT.includes(e.name)) {
        const id = binding[e.args[0]];
        for (const u of UNAVAILABLE) if (!PERMANENT.includes(u)) this.facts.delete(`${u}(${id})`);
        for (const t of this.threads) {
          if (threadArgs(t).includes(id)) { this.threads.delete(t); lapsed.push(t); }
        }
      }
    }
    return lapsed;
  }
}

export const threadArgs = t => t.slice(t.indexOf('(') + 1, -1).split(',');
