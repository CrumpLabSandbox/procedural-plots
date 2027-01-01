// Shared by the three pages about the plots: loading, and the slugs that name their files.
export const load = async path => {
  const response = await fetch(new URL(`../corpus/${path}`, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return path.endsWith('.jsonl') ? (await response.text()).split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : response.json();
};
export const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const count = n => n.toLocaleString('en-GB');
export const failed = (main, error) => main.replaceChildren(Object.assign(document.createElement('p'), { textContent: `This page could not be loaded (${error.message}). Reload it to try again.` }));
