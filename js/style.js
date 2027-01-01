// The film style page: rolls a visual style, lets you lock or change any part of it, and writes it out as JSON.
import { PARTS, DICE, STYLE_FILES, prepareStyle, rollStyle, styleJson, countStyles, contrast, nameOf } from './engine/style.js';
import { el, capital, loadBanks } from './dom.js';
import { button, credits } from './shell.js';
import { newSeed } from './studio.js';
import { readStyle, writeStyle } from './stylehash.js';

let prepared;
let film;
let state;
let counts;
let showing = false;
const story = el('main', { id: 'story' }, el('p', { class: 'loading' }, 'Loading…'));
const toast = el('div', { id: 'toast', role: 'status' });
let timer;
function say(message) {
  toast.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.textContent = ''; }, 2500);
}

const link = (label, href) => el('a', { class: 'link', href }, label);
const toggle = button('Menu', () => { toggle.setAttribute('aria-expanded', bar.classList.toggle('open')); }, { class: 'toggle', 'aria-expanded': 'false' });
const bar = el('header', { class: 'bar' }, el('a', { class: 'home', href: './' }, 'Procedural Plots'),
  el('div', { class: 'menu' }, link('Ink', './'), link('Script', 'script.html'), link('Banks', 'banks.html#bank=film-director')), toggle, button('Roll again', () => another(), { class: 'new' }));
document.body.append(bar, story, toast);

// A style that came with a plot keeps the plot's address beside its own, and hands both back.
let plot;
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  state = readStyle(q);
  state.seed ||= newSeed();
  plot = q.get('plot');
}

function update() {
  film = rollStyle(prepared, state);
  const dropped = Object.keys(state.picks).filter(k => !(k in film.picks));
  state.picks = Object.fromEntries(Object.entries(state.picks).filter(([k]) => k in film.picks));
  const q = writeStyle(new URLSearchParams(), state);
  if (plot) q.set('plot', plot);
  history.replaceState(null, '', `#${q}`);
  render();
  const names = dropped.map(k => DICE.find(d => d.id === k)?.label.toLowerCase()).filter(Boolean);
  if (names.length) say(`Unlocked ${names.join(', ')}, which can't go with that`);
}

// The newest lock goes first, so that it wins over older ones it can't go with.
const lock = (id, value) => { const { [id]: old, ...others } = state.picks; state.picks = { [id]: value, ...others }; update(); };
const unlock = id => { delete state.picks[id]; update(); };
const bump = ids => { for (const id of ids) { delete state.picks[id]; state.rolls[id] = (state.rolls[id] ?? 0) + 1; } update(); };
function reroll(d) {
  const before = film.choices[d.id];
  const locked = d.id in state.picks;
  bump([d.id]);
  if (!locked && !isNumber(d) && film.choices[d.id] === before) say('Only this one goes with the other choices');
}
const another = () => { state.seed = newSeed(); state.rolls = {}; update(); scrollTo({ top: 0 }); };

const withPlot = () => `roll.html#${writeStyle(new URLSearchParams(plot ?? ''), state, 'style.')}`;

const json = () => JSON.stringify(styleJson(film, location.href), null, 2);
async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    say(done);
  } catch {
    say('Copying isn\'t allowed here');
  }
}
function download() {
  const href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
  el('a', { href, download: `film-style-${film.seed.replace(/[^\w-]/g, '')}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

const isNumber = d => 'min' in d;
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function big(n) {
  const s = String(n);
  return s.length < 10 ? n.toLocaleString('en-GB') : `${s[0]}.${s[1]} × 10${[...String(s.length - 1)].map(c => SUPER[c]).join('')}`;
}

function opening() {
  const { choices, palette } = film;
  const colour = role => palette.find(p => p.role === role).hex;
  const names = PARTS[0].dice.filter(d => choices[d.id]);
  const made = [choices.medium.label, choices.second && `${choices.second.label.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}`].filter(Boolean).join(' with ');
  const shades = palette.filter(p => p.role !== 'ground' && contrast(p.hex, colour('ground')) >= 3).map(p => p.hex);
  return el('section', { class: 'opening' },
    el('div', { class: 'card', style: `--paper: ${colour('ground')}; --type: ${colour('line')}` },
      el('div', { class: 'words' },
        el('h1', {}, 'In the style of'),
        el('ul', {}, names.map((d, i) => el('li', { style: `color: ${shades[i % shades.length]}` }, capital(nameOf(d.id, choices[d.id]))))),
        el('p', {}, `${made}. ${choices.scheme.label}. ${choices.lighting.label}.`)),
      el('div', { class: 'strip', role: 'img', 'aria-label': `Palette: ${palette.map(p => `${p.role} ${p.hex}`).join(', ')}` }, palette.slice(1).map(p => el('span', { style: `background: ${p.hex}`, title: `${p.role} ${p.hex}` })))),
    el('div', { class: 'row' },
      button('Roll again', another, { class: 'primary', id: 'again' }), button('Download JSON', download, { id: 'download' }),
      button('Copy JSON', () => copy(json(), 'JSON copied'), { id: 'copy' }), button('Copy link', () => copy(location.href, 'Link copied'), { id: 'copylink' })),
    el('p', { class: 'hint' }, 'No plot is involved. Lock what you like and roll the rest, then ', el('a', { href: withPlot() }, plot ? 'go back to your plot with this style' : 'add a plot to this style'), ' to get both in one file.'),
    el('p', { class: 'counts' }, el('strong', {}, `${big(counts.visual)} visual styles`), ` are possible, or ${big(counts.all)} with sound. Many would look alike. Changing only the director, the cartoon and the medium gives ${big(counts.base)}.`));
}

function options(d, chosen) {
  const list = prepared.bank[d.id].filter(e => d.id !== 'second' || e.id !== film.choices.medium.id);
  const option = e => el('option', { value: e.id, ...(e.id === chosen && { selected: '' }) }, e.label);
  const sorted = [...list].sort((a, b) => a.label.localeCompare(b.label));
  const families = [...new Set(list.map(e => e.family).filter(Boolean))];
  return [d.chance && el('option', { value: 'none', ...(!chosen && { selected: '' }) }, 'None'),
    ...(families.length ? families.map(f => el('optgroup', { label: f }, sorted.filter(e => e.family === f).map(option))) : sorted.map(option))];
}

function card(d) {
  const e = film.choices[d.id];
  if (e == null && !d.chance) return null;
  const locked = d.id in state.picks;
  const name = d.label.toLowerCase();
  const lead = film.leads[d.id];
  const about = isNumber(d)
    ? [el('h3', {}, d.unit ? `${e} ${d.unit}` : `${e} of ${d.max}`),
      el('input', { type: 'range', id: `${d.id}-range`, min: d.min, max: d.max, step: d.step ?? 1, value: e, 'aria-label': d.label, onchange: x => lock(d.id, Number(x.target.value)) }),
      d.ends && el('p', { class: 'meta' }, `From ${d.ends[0]} to ${d.ends[1]}.`)]
    : [el('h3', { class: e ? '' : 'none' }, e?.label ?? 'None'),
      e?.from && el('p', { class: 'meta' }, e.from),
      e?.say && el('p', {}, e.say),
      e && d.part === 'influences' && el('p', { class: 'meta' }, [lead && `Leads the ${lead}.`, film.overall === d.id && 'Decides anything left open.'].filter(Boolean).join(' ')),
      el('select', { id: `${d.id}-select`, 'aria-label': `Choose ${name}`, onchange: x => lock(d.id, x.target.value) }, options(d, e?.id))];
  return el('article', { class: locked ? 'choice locked' : 'choice' },
    el('p', { class: 'role' }, d.label), about,
    el('div', { class: 'row' },
      button(locked ? 'Unlock' : 'Lock', () => (locked ? unlock(d.id) : lock(d.id, isNumber(d) ? e : e?.id ?? 'none')), { class: 'small', id: `${d.id}-lock`, 'aria-label': `${locked ? 'Unlock' : 'Lock'} ${name}` }),
      button('Reroll', () => reroll(d), { class: 'small', id: `${d.id}-reroll`, 'aria-label': `Reroll ${name}` })));
}

const part = p => el('section', { class: 'part', id: p.id },
  el('div', { class: 'heading' }, el('h2', {}, p.label), p.dice.length > 1 && button('Reroll unlocked', () => bump(p.dice.map(d => d.id).filter(id => !(id in state.picks))), { id: `${p.id}-all`, 'aria-label': `Reroll unlocked choices in ${p.label.toLowerCase()}` })),
  el('div', { class: 'choices' }, p.dice.map(d => card({ ...d, part: p.id }))));

function file() {
  const details = el('details', { ...(showing && { open: '' }) }, el('summary', {}, 'Show the JSON'), el('pre', { class: 'json', tabindex: '0' }, json()));
  details.addEventListener('toggle', () => { showing = details.open; });
  return el('section', {}, details, el('p', { class: 'hint' }, 'The ', el('a', { href: 'film.html' }, 'earlier film page'), ' chooses a style to suit a particular plot and plans its shots.'), credits());
}

function render() {
  const focus = document.activeElement?.id;
  story.replaceChildren(opening(), ...PARTS.map(part), file());
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

try {
  prepared = prepareStyle(await loadBanks(STYLE_FILES));
  const { director, cartoon, medium } = prepared.bank;
  counts = { visual: countStyles(prepared), all: countStyles(prepared, { heard: true }), base: director.length * cartoon.length * medium.length };
  window.addEventListener('hashchange', () => { readHash(); update(); });
  readHash();
  update();
} catch (e) {
  console.error(e);
  story.replaceChildren(el('p', { class: 'loading' }, 'The banks didn\'t load. Check your connection and reload the page.'));
}
