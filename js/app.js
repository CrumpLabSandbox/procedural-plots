import { el, capital } from './dom.js';
import { relationshipMap } from './map.js';
import { castCard, sceneText, sceneTools } from './parts.js';
import { start, copyLink, download } from './studio.js';

const form = document.querySelector('#controls');
const main = document.querySelector('#plot');
const phone = matchMedia('(max-width: 48rem)').matches;

function draw(plot) {
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  const subplot = Object.fromEntries(plot.subplots.map(a => [a.id, a.label]));
  const parts = [
    el('h2', {}, plot.title),
    el('p', { class: 'logline' }, plot.logline),
    el('p', { class: 'meta' }, `${plot.genre.subgenre} (${plot.genre.label}). World: ${plot.world.label}. ${plot.structure.label} structure. Theme: ${plot.theme}. Tone: ${plot.tone}. Told by ${plot.narrator}.`),
    el('div', { class: 'actions' },
      el('button', { type: 'button', onclick: copyLink }, 'Copy link'),
      el('button', { type: 'button', onclick: () => download('json') }, 'Download JSON'),
      el('button', { type: 'button', onclick: () => download('md') }, 'Download Markdown'),
      el('button', { type: 'button', onclick: () => print() }, 'Print')),
    el('h3', {}, 'Cast'),
    el('div', { class: 'cast' }, plot.cast.map(castCard)),
    el('h3', {}, 'Relationships'),
    relationshipMap(plot),
  ];
  let label = null;
  let group;
  for (const s of plot.scenes) {
    if (s.label !== label) {
      label = s.label;
      group = el('div', { class: 'scenes' });
      parts.push(el('h3', {}, label), group);
    }
    group.append(sceneCard(s, name, subplot));
  }
  main.replaceChildren(...parts);
}

const sceneCard = (s, name, subplot) => el('article', { class: 'card scene' },
  el('header', {},
    el('h4', {}, `${s.n + 1}. ${capital(s.place)}`),
    el('span', { class: 'role' }, s.present.map(id => name[id]).join(', '))),
  sceneText(s, subplot),
  sceneTools(s));

try {
  if (phone) document.querySelector('#settings').open = false;
  await start({ form, toast: document.querySelector('#toast'), draw });
  form.addEventListener('submit', () => { if (phone) main.scrollIntoView(); });
} catch (error) {
  main.replaceChildren(el('p', {}, `The plot could not be built (${error.message}). Reload the page, or press New plot if the settings are showing.`));
}
