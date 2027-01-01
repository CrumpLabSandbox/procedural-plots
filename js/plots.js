// The plot browser. Plots are numbered in the order of catalogue.json, and the search index holds those numbers.
import { el } from './dom.js';
import { load, count, failed } from './corpus.js';

const PAGE = 10;
const form = document.querySelector('#controls');
const main = document.querySelector('#plots');
const field = name => form.elements.namedItem(name);
const files = {}, shards = {};
let catalogue, starts, total, one = null, shown = PAGE, turn = 0;

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const terms = text => plain(text).split(/[\s,.;:!?"“”()/–—-]+/).map(t => t.replace(/['’]s$/, '').replace(/[^a-z0-9]/g, '')).filter(Boolean);
const bookOf = n => { let low = 0, high = starts.length - 1; while (low < high) { const mid = (low + high + 1) >> 1; if (starts[mid] <= n) low = mid; else high = mid - 1; } return low; };
const file = book => (files[book] ??= load(catalogue[book].file).catch(error => { delete files[book]; throw error; }));

async function plotsWith(term) {
  const name = term.slice(0, 2);
  const shard = await (shards[name] ??= load(`words/index/${name}.json`).catch(error => { delete shards[name]; if (/404/.test(error.message)) return {}; throw error; }));
  const steps = Object.hasOwn(shard, term) ? shard[term] : null;
  let at = 0;
  return steps ? steps.split(' ').map(s => (at += parseInt(s, 36))) : null;
}

const marker = words => {
  if (!words.length) return text => text;
  return text => text.split(/([\p{L}\p{M}\p{N}'’]+)/u).map((part, i) => {
    if (i % 2 === 0) return part;
    const w = plain(part).replace(/['’]s$/, '').replace(/[^a-z0-9]/g, '');
    return words.some(t => w === t || w === `${t}s` || w === `${t}es` || (t.length > 3 && w.startsWith(t.replace(/[ey]$/, '')) && w.length - t.length < 4)) ? el('mark', {}, part) : part;
  });
};

function card(n, plot, mark) {
  const book = catalogue[bookOf(n)];
  return el('article', {},
    el('h3', {}, el('a', { href: `#plot=${plot.id}` }, mark(plot.title))),
    el('p', { class: 'role' }, `${book.name}, ${book.genre}. `, mark(plot.setting)),
    el('ul', {}, plot.cast.map(c => el('li', {}, mark(c)))),
    el('ol', {}, plot.points.map(p => el('li', {}, mark(p)))));
}

async function render() {
  const mine = ++turn;
  const genre = field('genre').value, sub = field('sub').value, search = field('search').value.trim();
  let found, ignored = [], words = [];
  if (one) found = [one.n];
  else {
    found = catalogue.flatMap((b, i) => ((!genre || b.genre === genre) && (!sub || b.name === sub) ? b.titles.map((_, k) => starts[i] + k) : []));
    words = [...new Set(terms(search))];
    const small = new Set(['the', 'and', 'of', 'to', 'in', 'that', 'for', 'with', 'on', 'at', 'from', 'by', 'who', 'his', 'her', 'their', 'he', 'she', 'they', 'it', 'an', 'as', 'a', 'i', 'is', 'him', 'them', 'its']);
    ignored = words.filter(w => small.has(w));
    words = words.filter(w => !small.has(w));
    const lists = await Promise.all(words.map(plotsWith));
    if (mine !== turn) return;
    for (const list of lists) { const has = new Set(list); found = found.filter(n => has.has(n)); }
  }
  const here = found.slice(0, shown);
  const books = [...new Set(here.map(bookOf))];
  const loaded = Object.fromEntries(await Promise.all(books.map(async b => [b, await file(b)])));
  if (mine !== turn) return;
  const mark = marker(one ? [] : words);
  const where = sub || genre;
  main.replaceChildren(...[
    el('h1', {}, one ? 'One plot' : where || 'All the plots'),
    el('p', { class: 'meta', role: 'status' }, one ? el('a', { href: one.back }, 'Back to the list') : `${count(found.length)} ${found.length === 1 ? 'plot' : 'plots'}${search ? ` with “${search}”` : ''}${ignored.length ? `. Left out of the search as too common: ${ignored.join(', ')}` : ''}`),
    ...here.map(n => card(n, loaded[bookOf(n)][n - starts[bookOf(n)]], mark)),
    !found.length && el('p', {}, 'No plot has all of those words. Try fewer, or the simplest form of each, such as “letter” or “run”.'),
    found.length > shown && el('button', { type: 'button', onclick: () => { shown += PAGE * 2; draw(); } }, 'Show more')].filter(Boolean));
}

function subgenres() {
  const genre = field('genre').value;
  const names = genre ? [...new Set(catalogue.filter(b => b.genre === genre).map(b => b.name))] : [];
  field('sub').replaceChildren(el('option', { value: '' }, 'All'), ...names.map(n => el('option', { value: n }, n)));
  field('sub').closest('label').hidden = !genre;
}
const state = () => new URLSearchParams({ ...(field('genre').value && { genre: field('genre').value }), ...(field('sub').value && { sub: field('sub').value }), ...(field('search').value.trim() && { search: field('search').value.trim() }) });

async function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  const id = q.get('plot');
  if (id) {
    const [, name, number] = id.match(/^(.+)-(\d+)$/) ?? [];
    for (const pilot of ['outlines/', 'pilot/outlines/']) {
      const book = catalogue.findIndex(b => b.file === `${pilot}${name}.jsonl`);
      if (book >= 0 && catalogue[book].titles[number - 1] !== undefined) { one = { n: starts[book] + Number(number) - 1, back: `#${state()}` }; return; }
    }
  }
  one = null;
  const pick = (s, v) => { s.value = [...s.options].some(o => o.value === v) ? v : ''; };
  pick(field('genre'), q.get('genre')); subgenres(); pick(field('sub'), q.get('sub'));
  field('search').value = q.get('search') ?? '';
}
const draw = () => render().catch(error => failed(main, error));
let wait;
form.addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); });
form.addEventListener('input', e => {
  if (e.target.name === 'genre') subgenres();
  one = null; shown = PAGE;
  history.replaceState(null, '', `#${state()}`);
  clearTimeout(wait); wait = setTimeout(draw, e.target.name === 'search' ? 250 : 0);
});
document.querySelector('#random').addEventListener('click', () => {
  const pool = catalogue.filter(b => (!field('genre').value || b.genre === field('genre').value) && (!field('sub').value || b.name === field('sub').value));
  const book = pool[Math.floor(Math.random() * pool.length)];
  const k = Math.floor(Math.random() * book.titles.length);
  location.hash = `plot=${book.file.split('/').pop().slice(0, -6)}-${String(k + 1).padStart(2, '0')}`;
});
window.addEventListener('hashchange', async () => { shown = PAGE; await readHash(); await draw(); window.scrollTo(0, 0); });

try {
  catalogue = await load('words/catalogue.json');
  starts = []; total = 0;
  for (const b of catalogue) { starts.push(total); total += b.titles.length; }
  field('genre').append(...[...new Set(catalogue.map(b => b.genre))].map(g => el('option', { value: g }, g)));
  await readHash();
  await render();
} catch (error) { failed(main, error); }
