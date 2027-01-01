// The plot as a movie script: a title page, the story's facts, the characters, then the scenes.
import { headings as slugs } from './engine/film.js';
import { el, capital, loadBanks } from './dom.js';
import { castCard, sceneTools } from './parts.js';
import { STYLE_FILES, prepareStyle, rollStyle, summary } from './engine/style.js';
import { bothJson } from './engine/both.js';
import { leave, pairLink, styleOf, toStyleHash } from './carry.js';
import { button, menus, credits, pages, still } from './shell.js';
import { copyText, save, start, endingLabel } from './studio.js';

let plot;
let exterior;
const story = el('main', { id: 'story' }, el('p', { class: 'loading' }, 'Loading…'));
const list = el('nav', { class: 'list', 'aria-label': 'Scenes' });
const headings = () => [...story.querySelectorAll('.scene')];
// The scene at the top of the window, counted from 1.
const onScreen = () => headings().filter(s => s.getBoundingClientRect().top < innerHeight / 2).length;

// The JSON always holds the plot and its film style, as they are now.
let prepared;
const address = () => location.hash.slice(1);
const film = () => rollStyle(prepared, styleOf(address()));
const json = () => JSON.stringify(bothJson(plot, film(), pairLink(address())), null, 2);
const copy = () => copyText(json(), 'Plot and film style copied');
const files = () => [button('Copy JSON', copy), button('Download JSON', () => save(json(), 'plot-and-style.json', 'application/json'))];

const { bar, form, toast } = menus({
  home: './', showing: () => ({ plot, scene: onScreen() }),
  links: pages('./'), files: files(),
});
document.body.append(bar, list, story, toast);

// A script puts a name in capitals the first time that person appears in the action.
function introducer(cast) {
  const waiting = new Set(cast.map(c => c.first));
  return text => {
    for (const name of waiting) {
      const found = new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'u');
      if (!found.test(text)) continue;
      text = text.replace(found, name.toUpperCase());
      waiting.delete(name);
    }
    return text;
  };
}

// The plot says how each line is spoken, so it goes in brackets under the speaker's name, where a script puts the delivery.
// Anything that isn't one sentence about the speaker stays in the action.
function speech(t, name) {
  const start = `${name[t.speaker]} `;
  if (!t.text.startsWith(start) || /[.!?]["”’]? \S/.test(t.text)) return el('p', { class: 'action' }, t.text);
  return el('div', { class: 'speech' }, el('p', { class: 'cue' }, name[t.speaker]), el('p', { class: 'delivery' }, `(${t.text.slice(start.length).replace(/\.$/, '')})`));
}

function scene(s, heading, before, name, subplot, introduce) {
  const note = (label, text, kind) => el('p', { class: `action ${kind}` }, el('strong', {}, label), ' ', introduce(text));
  return [
    s.label !== before?.label && el('h2', { class: 'part' }, s.label),
    el('article', { class: 'scene', id: `scene-${s.n + 1}` },
      el('h3', { class: 'slug' }, el('span', { class: 'number' }, String(s.n + 1)), `${heading.where} ${s.place.replace(/^(the|an?) /, '')} - ${heading.time}`, el('span', { class: 'number right', 'aria-hidden': 'true' }, String(s.n + 1))),
      (s.weather || s.sound) && el('p', { class: 'action' }, s.weather ? `${s.weather}.` : `SOUND: ${s.sound}.`),
      s.events.map(e => {
        if (e.arc) return note(`Subplot, ${subplot[e.arc]}:`, e.text, 'subplot');
        if (e.family === 'twist') return note('Twist:', e.text, 'twist');
        return el('p', { class: 'action' }, introduce(e.text));
      }),
      s.clues.map(c => note(`Clue for scene ${c.paysOff + 1}:`, c.text, 'clue')),
      s.talk.map(t => speech(t, name)),
      el('details', { class: 'change' }, el('summary', {}, 'Change this scene'), sceneTools(s))),
  ];
}

function facts() {
  const row = (term, value) => value && [el('dt', {}, term), el('dd', {}, value)];
  const lines = items => items.length > 0 && items.map(x => el('div', {}, x));
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  return el('dl', { class: 'facts' }, [
    row('Genre', `${plot.genre.subgenre} (${plot.genre.label.toLowerCase()})`),
    row('World', capital(plot.world.label)),
    row('Setting', capital(plot.world.setting)),
    row('Conflict', plot.conflict.label),
    row('Structure', plot.structure.label),
    row('Ending', endingLabel(plot.ending)),
    row('Theme', capital(plot.theme)),
    row('Tone', capital(plot.tone)),
    row('Told by', capital(plot.narrator)),
    row('Subplots', lines(plot.subplots.map(a => `${capital(a.label)} (${a.characters.map(c => name[c]).join(', ')})`))),
    row('Secrets', lines(plot.secrets.map(s => capital(s.text.replace(/^that /, ''))))),
    row('Objects', lines(plot.objects.map(o => capital(o.text)))),
  ].flat());
}

function draw(next, change) {
  plot = next;
  document.title = `${plot.title} | Procedural Plots`;
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  const subplot = Object.fromEntries(plot.subplots.map(a => [a.id, a.label]));
  const introduce = introducer(plot.cast);
  const where = slugs(plot, exterior);
  const cards = plot.cast.map(castCard);
  for (const d of cards.flatMap(c => [...c.querySelectorAll('details')])) d.open = true;
  story.replaceChildren(
    el('section', { class: 'sheet title' }, el('h1', {}, plot.title), el('p', {}, plot.logline),
      el('div', { class: 'row' }, files()),
      el('p', { class: 'hint' }, 'The JSON holds the plot and its film style: ', summary(film()).replace(/\.$/, ''), '. ', el('a', { href: `style.html#${toStyleHash(address())}`, onclick: leave }, 'Change the film style'), '.')),
    el('section', { class: 'sheet' }, el('h2', { class: 'part' }, 'The story'), facts()),
    el('section', { class: 'sheet' }, el('h2', { class: 'part' }, 'Characters'), el('div', { class: 'cast' }, cards)),
    el('section', { class: 'sheet' }, el('p', { class: 'action' }, 'FADE IN:'),
      ...plot.scenes.flatMap((s, i) => scene(s, where[i], plot.scenes[i - 1], name, subplot, introduce)).filter(Boolean),
      el('p', { class: 'fade' }, 'FADE OUT.'), el('p', { class: 'end' }, 'The end'), el('div', { class: 'row' }, files())),
    credits());
  list.replaceChildren(el('ol', {}, plot.scenes.map(s => el('li', {},
    el('button', { type: 'button', onclick: () => headings()[s.n].scrollIntoView({ behavior: still ? 'instant' : 'smooth' }) }, capital(s.place))))));
  if (change === 'new') scrollTo(0, 0);
  if (typeof change === 'number') headings()[Math.min(change, plot.scenes.length - 1)].scrollIntoView();
}

try {
  const raw = await loadBanks(['cinema/scenes', ...STYLE_FILES]);
  exterior = raw['cinema/scenes'].exterior;
  prepared = prepareStyle(raw);
  await start({ form, toast, draw });
} catch (error) {
  console.error(error);
  story.replaceChildren(el('p', { class: 'loading' }, `The plot could not be built (${error.message}). Reload the page to try again.`));
}
