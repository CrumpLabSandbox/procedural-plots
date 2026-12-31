// The film page: how the plot on screen would be filmed, and the brief to hand to Claude.
import { generateFilm, prepareFilm, CHOICES, FILM_DEFAULTS, FILM_FILES } from './engine/film.js';
import { writeBrief, describeShot, pixels } from './engine/brief.js';
import { el, capital, loadBanks } from './dom.js';
import { menus, credits, view, button } from './shell.js';
import { start, newSeed, save, say } from './studio.js';

let bank;
let plot;
let film;
let options;
const story = el('main', { id: 'story' }, el('p', { class: 'loading' }, 'Loading…'));

const { bar, form, toast } = menus({
  home: './', showing: () => ({ plot, scene: 1 }),
  links: [view('Ink', './'), view('Script', 'script.html'), el('a', { class: 'link', href: 'banks.html#bank=film-medium' }, 'Banks')],
});
document.body.append(bar, story, toast);

// The film's settings sit in the address beside the plot's, each with "film." in front.
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  const number = (name, fallback) => {
    const n = parseFloat(q.get(`film.${name}`));
    return n >= 0 && n <= 1 ? n : fallback;
  };
  const pairs = name => q.getAll(`film.${name}`).map(s => s.split('.'));
  options = {
    seed: q.get('film.seed') ?? '1', stray: number('stray', FILM_DEFAULTS.stray), rare: number('rare', FILM_DEFAULTS.rare), real: number('real', null),
    picks: Object.fromEntries(pairs('pick')), rerolls: Object.fromEntries(pairs('reroll').map(([k, n]) => [k, Number(n) || 0])),
  };
}

function writeHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  for (const k of [...q.keys()]) if (k.startsWith('film.')) q.delete(k);
  for (const k of ['seed', 'stray', 'rare', 'real']) if (options[k] != null) q.set(`film.${k}`, options[k]);
  for (const [k, id] of Object.entries(options.picks)) q.append('film.pick', `${k}.${id}`);
  for (const [k, n] of Object.entries(options.rerolls)) q.append('film.reroll', `${k}.${n}`);
  history.replaceState(null, '', `#${q}`);
}

function change(edit) {
  edit(options);
  writeHash();
  render();
}

const lock = (name, id) => change(o => { o.picks[name] = id; });
const unlock = name => change(o => { delete o.picks[name]; });
const reroll = name => change(o => { delete o.picks[name]; o.rerolls[name] = (o.rerolls[name] ?? 0) + 1; });
const another = () => change(o => { o.seed = newSeed(); o.rerolls = {}; });

const brief = () => writeBrief(film, plot, location.href);
async function copyBrief() {
  try {
    await navigator.clipboard.writeText(brief());
    say('Film brief copied');
  } catch {
    say('Copying isn\'t allowed here. Download it instead.');
  }
}

const light = hex => [1, 3, 5].reduce((sum, i, k) => sum + [0.21, 0.72, 0.07][k] * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2, 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const readable = ground => [...film.palette.colours, '#111111', '#ffffff'].find(c => contrast(c, ground) >= 4.5);
const percent = share => (share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// The film's frame at its real shape, in its palette.
function opening() {
  const [ground] = film.palette.colours;
  const [width, height] = pixels(film.shape.ratio);
  return el('section', { class: 'opening' },
    el('div', { class: 'frame', style: `aspect-ratio: ${width} / ${height}; --w: ${width / height}; background: ${ground}; color: ${readable(ground)}` },
      el('h1', {}, plot.title),
      el('div', { class: 'strip', role: 'img', 'aria-label': `The palette, ${film.palette.label}: ${film.palette.colours.join(', ')}` }, film.palette.colours.slice(1).map(c => el('span', { style: `background: ${c}` })))),
    el('div', { class: 'pitch' },
      el('p', { class: 'say' }, `${film.medium.label}, in the tradition of ${film.tradition.label.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}.`),
      el('p', {}, plot.logline),
      el('p', { class: 'meta' }, `5:00. ${film.shape.label}. ${film.scenes.length} scenes, ${film.scenes.flatMap(s => s.shots).length} shots.`),
      film.departure && el('p', { class: 'meta' }, `The odd choice: ${film[film.departure.choice].label}, where ${film.departure.expected} would be expected.`),
      el('div', { class: 'row' }, button('Copy film brief', copyBrief, { class: 'primary' }), button('Download brief', () => save(brief(), 'film.md', 'text/markdown')), button('Another film of this plot', another)),
      el('p', { class: 'hint' }, 'The brief is one file with every decision, shot and event. Give it to Claude to make the film.')));
}

function controls() {
  const slide = (label, name, hint) => el('label', {}, `${label} `, el('input', { type: 'range', min: 0, max: 1, step: 0.1, value: options[name], onchange: e => change(o => { o[name] = Number(e.target.value); }) }), el('span', { class: 'hint' }, hint));
  const looks = [['', 'Any'], ['0', 'Flat and graphic'], ['0.35', 'Drawn or painted'], ['0.7', 'Close to life']];
  const real = el('select', { onchange: e => change(o => { o.real = e.target.value === '' ? null : Number(e.target.value); }) }, looks.map(([v, label]) => el('option', { value: v }, label)));
  real.value = options.real == null ? '' : looks.slice(1).reduce((a, b) => (Math.abs(b[0] - options.real) < Math.abs(a[0] - options.real) ? b : a))[0];
  return el('form', { class: 'controls', onsubmit: e => e.preventDefault() },
    slide('Surprise', 'stray', 'Low picks what suits the story. High strays from it.'),
    slide('Rare choices', 'rare', 'Higher brings in media and devices that few films use.'),
    el('label', {}, 'Realism ', real, el('span', { class: 'hint' }, 'How far the picture is from a drawing.')));
}

function choice([name, label]) {
  const e = film[name];
  const locked = options.picks[name] === e.id;
  const others = film.shares[name].filter(s => s.id !== e.id).slice(0, 6);
  return el('article', { class: locked ? 'choice locked' : 'choice', id: `choice-${name}` },
    el('p', { class: 'role' }, label),
    el('h3', {}, e.label),
    name === 'palette' && el('div', { class: 'strip', 'aria-hidden': 'true' }, e.colours.map(c => el('span', { style: `background: ${c}` }))),
    e.say && el('p', {}, e.say),
    e.why && el('p', { class: 'meta' }, e.why),
    name === 'medium' && (e.tested ? el('a', { class: 'sample', href: '#', onclick: x => { x.preventDefault(); document.querySelector('#media').scrollIntoView(); } }, el('img', { src: `cinema/tests/${e.id}.jpg`, alt: '', width: 960, height: 540 }), 'Compare the media') : el('p', { class: 'meta' }, 'Not yet tried in this project.')),
    el('div', { class: 'row' },
      button(locked ? 'Unlock' : 'Lock', () => (locked ? unlock(name) : lock(name, e.id)), { class: 'small', 'aria-label': `${locked ? 'Unlock' : 'Lock'} ${label.toLowerCase()}` }),
      button('Reroll', () => reroll(name), { class: 'small', 'aria-label': `Reroll ${label.toLowerCase()}` })),
    others.length > 0 && el('details', {}, el('summary', {}, 'Other choices'),
      el('div', { class: 'options' }, others.map(s => button([el('span', {}, s.label), el('span', {}, percent(s.share))], () => lock(name, s.id))))));
}

// The test scene in every medium that has been tried. One clip plays at a time.
function media() {
  const quiet = e => { for (const v of document.querySelectorAll('.media video')) if (v !== e.target) v.pause(); };
  return el('section', { id: 'media' }, el('h2', {}, 'One scene in every medium'),
    el('p', { class: 'meta' }, 'The same 15 seconds each time: a room, a jetty, one line of narration. Play a few, and lock the one you want for this film.'),
    el('div', { class: 'media' }, bank.medium.filter(e => e.tested).map(e => el('article', { class: film.medium.id === e.id ? 'chosen' : '' },
      el('video', { src: `cinema/tests/${e.id}.mp4`, poster: `cinema/tests/${e.id}.jpg`, preload: 'none', controls: '', playsinline: '', width: 960, height: 540, 'aria-label': `The test scene in ${e.label.toLowerCase()}`, onplay: quiet }),
      el('div', { class: 'row' }, el('h3', {}, e.label),
        options.picks.medium === e.id ? button('Unlock', () => unlock('medium'), { class: 'small', 'aria-label': `Unlock ${e.label}` }) : button('Use this', () => lock('medium', e.id), { class: 'small', 'aria-label': `Use ${e.label}` }))))));
}

// Every shot as a block as wide as it is long, so that the rhythm shows.
const rhythm = () => el('div', { class: 'rhythm', 'aria-hidden': 'true' }, film.scenes.map(s =>
  el('a', { href: '#', style: `flex-grow: ${s.seconds}`, class: s.turn ? 'turn' : '', title: capital(s.place), onclick: e => { e.preventDefault(); document.querySelector(`#film-scene-${s.n}`).scrollIntoView(); } },
    s.shots.map(q => el('span', { class: q.size, style: `flex-grow: ${q.seconds}` })))));

function scenes() {
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  let at = film.seconds.titles;
  return film.scenes.map((s, i) => {
    const from = at;
    at += s.seconds + film.seconds.transition;
    const device = film.devices.find(d => d.scene === s.n);
    const note = (label, text) => el('p', { class: 'note' }, el('strong', {}, `${label}: `), text);
    return el('article', { class: 'filmed', id: `film-scene-${s.n}` },
      el('header', {}, el('h3', {}, `${s.where} ${s.place.replace(/^(the|an?) /, '')} - ${s.time}`), el('p', { class: 'meta' }, `Scene ${s.n + 1}. ${clock(from)} to ${clock(from + s.seconds)}. ${plot.scenes[s.n].present.map(c => name[c]).join(', ')}.`)),
      el('div', { class: 'notes' },
        note('Key picture', `${capital(s.key).replace(/\.$/, '')}.`),
        s.turn && note('The film turns here', film.turn.say),
        device && note(device.label, device.say),
        (s.apart ?? []).map(([a, b]) => note('No longer in one picture', `${name[a]} and ${name[b]}`)),
        i === film.scenes.length - 1 && note('Last picture', `The film's first key picture again, changed. ${film.ending}`)),
      el('ol', { class: 'shots' }, s.shots.map(q => el('li', {}, el('span', { class: 'time' }, `${q.seconds.toFixed(1)} s`), el('span', {}, describeShot(q))))));
  });
}

function render() {
  film = generateFilm(bank, plot, options);
  const open = [...story.querySelectorAll('.choice details[open]')].map(d => d.closest('.choice').id);
  story.replaceChildren(
    opening(),
    ...film.warnings.map(w => el('p', { class: 'warning', role: 'status' }, w)),
    el('section', {}, el('h2', {}, 'How it is filmed'), controls(), el('div', { class: 'choices' }, CHOICES.map(choice))),
    media(),
    el('section', {}, el('h2', {}, 'People on screen'), el('div', { class: 'sheets' }, film.people.map(p => el('article', { style: `--dot: ${p.colour}` },
      el('h3', {}, p.name), el('p', { class: 'meta' }, `${capital(p.role)}, ${p.age}, ${p.job}`), el('p', {}, `Outline: ${p.silhouette}. ${capital(p.look)}. Carries ${p.possession}.`))))),
    el('section', {}, el('div', { class: 'heading' }, el('h2', {}, 'Shots'), button('Reroll scenes and shots', () => reroll('scenes'))), rhythm(), scenes()),
    credits());
  for (const id of open) document.querySelector(`#${id} details`).open = true;
}

function draw(next, change) {
  plot = next;
  document.title = `${plot.title}, the film | Procedural Plots`;
  readHash();
  writeHash();
  render();
  if (change === 'new') scrollTo(0, 0);
}

try {
  bank = prepareFilm(await loadBanks(FILM_FILES));
  await start({ form, toast, draw });
} catch (error) {
  console.error(error);
  story.replaceChildren(el('p', { class: 'loading' }, `The film could not be built (${error.message}). Reload the page to try again.`));
}
