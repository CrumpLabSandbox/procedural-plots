// Builds an element: el('p', { class: 'x' }, 'text', child)
const build = make => (tag, props = {}, ...children) => {
  const node = make(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.flat().filter(c => c != null && c !== false));
  return node;
};
export const el = build(tag => document.createElement(tag));
export const svg = build(tag => document.createElementNS('http://www.w3.org/2000/svg', tag));

export const capital = s => s[0].toUpperCase() + s.slice(1);

export async function loadBanks(names) {
  const files = await Promise.all(names.map(async n => {
    const response = await fetch(new URL(`../data/${n}.json`, import.meta.url));
    if (!response.ok) throw new Error(`${n}: ${response.status}`);
    return response.json();
  }));
  return Object.fromEntries(names.map((n, i) => [n, files[i]]));
}
