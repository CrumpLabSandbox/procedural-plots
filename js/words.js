// The word table. Each word is [word, kind, times used, plots it is in].
import { el } from './dom.js';
import { load, slug, count, failed } from './corpus.js';

const PAGE = 100;
const KINDS = [
  ['object', 'Objects'], ['person', 'People and roles'], ['place', 'Places'], ['creature', 'Animals and creatures'], ['food', 'Food and drink'], ['body', 'Parts of the body'], ['nature', 'Nature and materials'], ['time', 'Times'], ['idea', 'Ideas and other nouns'], ['rare', 'Rarer nouns, not sorted'],
  ['action', 'Actions'], ['description', 'Descriptions'], ['manner', 'How, when and where'], ['name', 'Names'], ['small', 'Small words, such as “the”'], ['', 'Every word'],
];
const ONE = { object: 'object', person: 'person', place: 'place', creature: 'animal', food: 'food', body: 'body', nature: 'nature', time: 'time', idea: 'other noun', rare: 'rarer noun', action: 'action', description: 'description', manner: 'how or when', name: 'name', small: 'small word' };
const form = document.querySelector('#controls');
const main = document.querySelector('#words');
const field = name => form.elements.namedItem(name);
const genres = {};
let data, sort = 'plots', down = true, shown = PAGE, turn = 0;

const columns = genre => [
  { id: 'word', label: 'Word' },
  ...(field('kind').value ? [] : [{ id: 'kind', label: 'Kind' }]),
  { id: 'times', label: 'Times used', num: true },
  ...(genre ? [{ id: 'ratio', label: 'Against average', num: true }] : [{ id: 'plots', label: 'Plots', num: true }, { id: 'share', label: 'Share of plots', num: true }]),
];
const percent = x => (x >= 0.1 ? `${Math.round(x * 100)}%` : `${(x * 100).toFixed(x >= 0.001 ? 1 : 2)}%`);

async function render() {
  const mine = ++turn;
  const genre = field('genre').value, kind = field('kind').value, wanted = field('search').value.trim().toLowerCase();
  let rows;
  if (genre) {
    const g = (genres[genre] ??= await load(`words/genres/${slug(genre)}.json`));
    if (mine !== turn) return;
    // How many times more often than in all the plots. Words used fewer than 10 times in the genre are too few to compare.
    rows = g.counts.map(([n, times]) => { const [word, k, all, plots] = data.words[n]; return { word, kind: k, times, plots, ratio: times >= 10 ? (times / g.tokens) / (all / data.tokens) : null }; });
  } else rows = data.words.map(([word, k, times, plots]) => ({ word, kind: k, times, plots }));
  if (sort === 'plots' && genre) sort = 'times';
  if (sort === 'ratio' && !genre) sort = 'plots';
  if (sort === 'kind' && kind) sort = genre ? 'times' : 'plots';
  rows = rows.filter(r => (!kind || r.kind === kind) && (!wanted || r.word.toLowerCase().includes(wanted)));
  const key = sort === 'share' ? 'plots' : sort;
  const sign = down ? -1 : 1;
  rows.sort((a, b) => (typeof a[key] === 'string' ? sign * a[key].localeCompare(b[key]) || b.times - a.times
    : a[key] == null || b[key] == null ? (a[key] == null) - (b[key] == null) || b.times - a.times : sign * (a[key] - b[key]) || a.word.localeCompare(b.word)));
  const cell = (r, c) => {
    if (c.id === 'word') return el('th', { scope: 'row' }, r.kind === 'small' ? r.word : el('a', { href: `plots.html#${new URLSearchParams({ search: r.word, ...(genre && { genre }) })}` }, r.word));
    if (c.id === 'kind') return el('td', { class: 'kind' }, ONE[r.kind]);
    const text = { times: count(r.times), plots: count(r.plots), share: percent(r.plots / data.plots), ratio: r.ratio == null ? 'too few' : `${r.ratio.toFixed(1)}×` }[c.id];
    return el('td', { class: `num ${c.id}` }, text);
  };
  const cols = columns(genre);
  const label = KINDS.find(([k]) => k === kind)[1];
  main.replaceChildren(...[
    el('h1', {}, label),
    el('p', { class: 'meta', role: 'status' }, `${count(rows.length)} words${genre ? ` in ${genre}` : ''}, from ${count(data.tokens)} words of plot. “Times used” counts all forms together, so “letters” is counted under “letter”.`),
    rows.length ? el('table', { class: 'words' },
      el('thead', {}, el('tr', {}, cols.map(c => el('th', { scope: 'col', class: c.num ? `num ${c.id}` : c.id, ...(sort === c.id && { 'aria-sort': down ? 'descending' : 'ascending' }) },
        el('button', { type: 'button', 'data-sort': c.id, onclick: () => { if (sort === c.id) down = !down; else { sort = c.id; down = Boolean(c.num); } shown = PAGE; render().then(() => main.querySelector(`[data-sort=${c.id}]`)?.focus()); } }, c.label, sort === c.id && (down ? ' ↓' : ' ↑')))))),
      el('tbody', {}, rows.slice(0, shown).map(r => el('tr', {}, cols.map(c => cell(r, c)))))) : el('p', {}, 'No words match.'),
    rows.length > shown && el('button', { type: 'button', class: 'more', onclick: () => { shown += PAGE * 4; render(); } }, 'Show more')].filter(Boolean));
  history.replaceState(null, '', `#${new URLSearchParams({ kind, ...(genre && { genre }), ...(wanted && { search: wanted }), sort, ...(!down && { up: 1 }) })}`);
}

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  const has = (s, v) => [...s.options].some(o => o.value === v);
  field('kind').value = has(field('kind'), q.get('kind')) ? q.get('kind') : 'object';
  field('genre').value = has(field('genre'), q.get('genre')) ? q.get('genre') : '';
  field('search').value = q.get('search') ?? '';
  sort = ['word', 'kind', 'times', 'plots', 'share', 'ratio'].includes(q.get('sort')) ? q.get('sort') : 'plots';
  down = !q.has('up');
}
const draw = () => render().catch(error => failed(main, error));
form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('input', () => { shown = PAGE; draw(); });
window.addEventListener('hashchange', () => { readHash(); shown = PAGE; draw(); });

try {
  let subgenres;
  [data, subgenres] = await Promise.all([load('words/words.json'), load('subgenres.json')]);
  field('kind').replaceChildren(...KINDS.map(([value, label]) => el('option', { value }, label)));
  field('genre').append(...Object.keys(subgenres).map(g => el('option', { value: g }, g)));
  readHash();
  await render();
} catch (error) { failed(main, error); }
