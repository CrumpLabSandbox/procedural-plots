// The bank browser: every list the generator samples from.
import { FEELINGS } from './engine/voice.js';
import { BANK_FILES, grow } from './engine/generate.js';
import { FILM_FILES, prepareFilm } from './engine/film.js';
import { DICE, STYLE_FILES, prepareStyle } from './engine/style.js';
import { parse } from './engine/state.js';
import { el, capital, loadBanks } from './dom.js';

const PAGE = 100;
const form = document.querySelector('#controls');
const main = document.querySelector('#bank');
const field = name => form.elements.namedItem(name);

// Slots such as {A} and {X} are shown as plain letters.
const plain = text => text.replace(/\{([A-Z])(?:\.\w+)?\}/g, '$1').replace(/\{(their|them|they)\}/g, '$1');
const words = id => id.replace(/_/g, ' ');

// "trusts(A,B)" becomes "A trusts B", and "dead(A)" becomes "A is dead".
function say(pattern) {
  const { name, args: [a, b] } = parse(pattern);
  const text = name === 'about' ? `${a} is about ${b}` : b ? `${a} ${words(name)} ${b}` : `${a} is ${words(name)}`;
  return pattern[0] === '!' ? `not: ${text}` : pattern[0] === '-' ? `no longer: ${text}` : text;
}
const thread = pattern => { const { name, args } = parse(pattern); return `${words(name)} (${args.join(', ')})`; };
const rule = (label, list, how) => (list?.length ? [`${label} ${list.map(how).join('; ')}`] : []);
const rules = e => [...rule('Needs:', e.requires, say), ...rule('Then:', e.effects, say), ...rule('Opens:', e.opens, thread), ...rule('Closes:', e.closes, thread)];

const list = (texts, group) => texts.map(t => ({ text: plain(t), group }));

function buildBanks(raw) {
  const people = Object.entries({
    traits: 'Traits', wants: 'Wants', fears: 'Fears', wounds: 'Old wounds', beliefs: 'False beliefs', lines: 'Lines they will not cross', habits: 'Habits', looks: 'Looks',
    skills: 'Skills', speech: 'Ways of speaking', tells: 'Signs of stress', possessions: 'Possessions', reputations: 'Reputations',
  }).map(([k, label]) => ({ id: k, label, items: () => (k === 'traits' ? list(raw.people.traits.map(t => t.join(' / '))) : list(raw.people[k])) }));
  const things = Object.entries({
    objects: 'Objects', themes: 'Themes', tones: 'Tones', narrators: 'Narrators', weathers: 'Weather', sounds: 'Sounds', secrets: 'Secrets',
  }).map(([k, label]) => ({ id: k, label, items: () => list([...raw.things[k], ...(k === 'objects' ? raw.things.moreObjects : [])]) }));

  const { accents, when, ...sounds } = raw.voices;
  const PARTS = { pitch: 'Pitch', texture: 'Texture', pace: 'Pace', rhythm: 'Rhythm', manner: 'Manner', sound: 'Sounds they make' };
  const voices = [
    { id: 'accents', label: 'Accents', by: 'Country', items: () => Object.entries(accents).flatMap(([country, texts]) => list(texts, country)) },
    { id: 'voices', label: 'Voices', by: 'Part', items: () => Object.entries(sounds).flatMap(([k, entries]) => list(entries.map(e => e.text ?? e), PARTS[k])) },
    { id: 'feelings', label: 'Voices with feeling', by: 'Feeling', items: () => Object.entries(when).flatMap(([k, texts]) => list(texts, FEELINGS[k])) },
  ];

  const genreName = Object.fromEntries(raw.genres.genres.map(g => [g.id, g.label]));
  const events = BANK_FILES.filter(f => f.startsWith('events/')).flatMap(f => raw[f]);
  const event = e => ({
    text: plain(e.text[0]), more: e.text.slice(1).map(plain), group: capital(words(e.family)),
    tags: [...(e.genres ?? []).map(g => genreName[g]), ...(e.odd ? ['odd'] : [])], rules: rules(e),
  });
  const worlds = [...Object.entries(raw.worlds.worlds).map(([id, w]) => ({ id, ...w })), ...raw['worlds/present'], ...raw['worlds/historical'], ...raw['worlds/invented']];
  const names = kind => () => raw.names.flatMap(n => (kind === 'last' ? n.last : [...n.first.she, ...n.first.he, ...n.first.any]).map(text => ({ text, group: n.origin })));

  const film = prepareFilm(raw);
  const lists = [...Object.entries(prepareStyle(raw).bank).filter(([id]) => id !== 'second').map(([id, entries]) => [id, DICE.find(d => d.id === id).label, entries]),
    ['palette', 'Palettes', film.palette], ['device', 'Special devices', film.device]];
  const cinema = lists.map(([id, label, entries]) => ({
    id: `film-${id}`, label, by: id === 'medium' ? 'Family' : 'From', items: () => entries.map(e => ({
      text: e.label, group: e.family ?? e.from, more: [e.say, e.how, e.why].filter(Boolean), tags: e.tags,
      rules: [...rule('By part:', e.arc, x => x.replace(/\.$/, '')), ...rule('Colours:', e.colours, x => x), ...rule('Avoid:', [e.avoid ?? e.cliche].filter(Boolean), x => x)],
    })),
  }));

  return [
    ['Story', [
      { id: 'events', label: 'Events', by: 'Family', items: () => events.filter(e => e.family !== 'twist').map(event) },
      { id: 'twists', label: 'Twists', items: () => events.filter(e => e.family === 'twist').map(e => ({ ...event(e), group: undefined, rules: [...rules(e), ...rule('Clues:', e.plant, plain)] })) },
      { id: 'moves', label: 'Conversation moves', by: 'Kind', items: () => raw.moves.moves.map(m => ({ text: plain(m.text), group: capital(words(m.act)), rules: rules(m) })) },
      { id: 'conflicts', label: 'Main conflicts', items: () => raw.grammar.conflicts.map(c => ({ text: c.label, more: [plain(c.premise)], rules: rule('Common in:', raw.genres.genres.filter(g => g.conflicts[c.id] >= 2).map(g => g.label.toLowerCase()), x => x) })) },
      { id: 'structures', label: 'Structures', items: () => raw.grammar.structures.map(s => ({ text: s.label, more: [s.phases.map(([, label]) => label).join(', ')] })) },
    ]],
    ['Setting', [
      { id: 'subgenres', label: 'Subgenres', by: 'Genre', items: () => raw.genres.genres.flatMap(g => list(g.subgenres, g.label)) },
      { id: 'worlds', label: 'Worlds', by: 'Kind', items: () => worlds.map(w => ({
        text: capital(w.label), group: capital(w.kind), rules: [`Settings: ${w.settings.join('; ')}`, `Places: ${w.places.join('; ')}`, `Jobs: ${w.jobs.join('; ')}`],
      })) },
      ...things,
    ]],
    ['People', [
      { id: 'first', label: 'First names', by: 'Country', items: names('first') },
      { id: 'last', label: 'Last names', by: 'Country', items: names('last') },
      { id: 'jobs', label: 'Jobs', by: 'Field', items: () => Object.entries(raw.jobs).flatMap(([group, jobs]) => list(jobs, capital(group))) },
      ...people,
      ...voices,
    ]],
    ['Film', [...cinema, { id: 'film-key', label: 'Key pictures', items: () => list(film.key.map(k => k.text.replace(/\{(\w+)\}/g, '$1'))) }]],
  ];
}

let banks;
let items = [];
let shown = PAGE;

const open = () => banks.flatMap(([, group]) => group).find(b => b.id === field('bank').value);

function choose() {
  const bank = open();
  items = bank.items();
  const groups = [...new Set(items.map(i => i.group).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const select = field('group');
  select.replaceChildren(el('option', { value: '' }, 'All'), ...groups.map(g => el('option', { value: g }, g)));
  select.closest('label').hidden = !groups.length;
  select.previousSibling.textContent = `${bank.by ?? 'Group'} `;
}

const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const everything = i => (i.search ??= simple([i.text, i.group, ...(i.more ?? []), ...(i.tags ?? []), ...(i.rules ?? [])].filter(Boolean).join(' ')));

function render() {
  const bank = open();
  const wanted = simple(field('search').value.trim());
  const group = field('group').value;
  const found = items.filter(i => (!group || i.group === group) && (!wanted || everything(i).includes(wanted)));
  const long = found.some(i => i.more?.length || i.rules?.length);
  const count = found.length.toLocaleString('en-GB');
  main.replaceChildren(
    el('h2', {}, bank.label),
    el('p', { class: 'meta', role: 'status' }, found.length === items.length ? `${count} entries` : `${count} of ${items.length.toLocaleString('en-GB')} entries`),
    el('ul', { class: long ? 'entries long' : 'entries' }, found.slice(0, shown).map(entry)),
    ...(found.length > shown ? [el('button', { type: 'button', onclick: () => { shown += PAGE * 5; render(); } }, 'Show more')] : []),
  );
  history.replaceState(null, '', `#${new URLSearchParams({ bank: bank.id, ...(group && { group }), ...(wanted && { search: field('search').value.trim() }) })}`);
}

const entry = i => el('li', {},
  el('p', {}, i.text),
  i.more?.map(t => el('p', { class: 'also' }, t)),
  i.rules?.map(t => el('p', { class: 'rule' }, t)),
  !field('group').value && (i.group || i.tags?.length) && el('p', { class: 'role' }, [i.group, ...(i.tags ?? [])].filter(Boolean).join(', ')));

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  const pick = (name, value) => { const s = field(name); s.value = [...s.options].some(o => o.value === value) ? value : s.options[0].value; };
  pick('bank', q.get('bank') ?? 'events');
  choose();
  pick('group', q.get('group') ?? '');
  field('search').value = q.get('search') ?? '';
}

form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('input', e => {
  shown = PAGE;
  if (e.target.name === 'bank') { field('search').value = ''; choose(); }
  render();
});
window.addEventListener('hashchange', () => { shown = PAGE; readHash(); render(); });

try {
  banks = buildBanks(grow(await loadBanks([...new Set([...BANK_FILES, ...FILM_FILES, ...STYLE_FILES])])));
  field('bank').replaceChildren(...banks.map(([label, group]) => el('optgroup', { label }, group.map(b => el('option', { value: b.id }, b.label)))));
  readHash();
  render();
} catch (error) {
  main.replaceChildren(el('p', {}, `The banks could not be loaded (${error.message}). Reload the page to try again.`));
}
