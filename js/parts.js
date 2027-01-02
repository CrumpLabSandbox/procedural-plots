// The pieces of a plot that every page shows: a character's sheet, what happens in a scene, and the ways to change it.
import { article } from './engine/text.js';
import { FEELINGS } from './engine/voice.js';
import { el, capital } from './dom.js';
import { reroll, pick } from './studio.js';

export function castCard(c) {
  const row = (term, value) => [el('dt', {}, term), el('dd', {}, value)];
  return el('article', { class: 'card' },
    el('h4', {}, `${c.first} ${c.last}`),
    el('p', { class: 'role' }, `${c.role}, ${c.pronouns.subject}/${c.pronouns.object}`),
    el('p', {}, `${c.age}, ${article(c.job)}. ${c.traits.join(', ').replace(/^./, x => x.toUpperCase())}.`),
    el('dl', {}, row('Wants', c.want), row('Fears', c.fear), row('Looks', c.look), row('Carries', c.possession), row('Known for', c.reputation)),
    el('details', {},
      el('summary', {}, 'More'),
      el('dl', {}, row('Years ago', c.wound), row('Believes', `that ${c.belief}`), row('Will never', c.line), row('Skill', c.skill), row('Habit', c.habit), row('Under stress', c.tell), row('Way of speaking', c.speech))),
    el('details', { class: 'voice' },
      el('summary', {}, 'Voice'),
      el('dl', {}, row('Voice', c.voice.description), row('Now and then', c.voice.sound), Object.entries(FEELINGS).flatMap(([k, label]) => row(label, c.voice.when[k])))),
    el('button', { type: 'button', class: 'small', 'aria-label': `Reroll ${c.first}`, onclick: () => reroll(c.id) }, 'Reroll character'), ' ',
    el('button', { type: 'button', class: 'small', 'aria-label': `Reroll ${c.first}'s voice`, onclick: () => reroll(`v${c.id.slice(1)}`) }, 'Reroll voice'));
}

const percent = share => (share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`);

export const sceneText = (s, subplot) => [
  (s.weather || s.sound) && el('p', { class: 'air' }, s.weather ? `${s.weather}.` : `Somewhere, ${s.sound}.`),
  s.events.map(e => {
    if (e.arc) return el('p', { class: 'events subplot' }, el('strong', {}, `${capital(subplot[e.arc])}: `), e.text);
    if (e.family === 'twist') return el('p', { class: 'events twist' }, el('strong', {}, 'Twist: '), e.text);
    return el('p', { class: 'events' }, e.text);
  }),
  s.clues.map(c => el('p', { class: 'clue' }, el('strong', {}, `Clue for scene ${c.paysOff + 1}: `), c.text)),
  s.talk.length > 0 && el('ul', { class: 'talk' }, s.talk.map(t => el('li', {}, t.text))),
].flat();

export const sceneTools = s => el('div', { class: 'tools' },
  el('button', { type: 'button', class: 'small', 'aria-label': `Reroll from scene ${s.n + 1}`, onclick: () => reroll(`s${s.n}`) }, 'Reroll from here'),
  s.alternatives.length > 0 && el('details', {},
    el('summary', {}, 'What else could happen'),
    el('div', { class: 'options' }, s.alternatives.map(a =>
      el('button', { type: 'button', onclick: () => pick(s.n, a.key) },
        el('span', {}, a.text), el('span', {}, percent(a.share))))),
    el('p', { class: 'role' }, `The percentages are the chances of each. The event above had ${percent(s.share)}.`)));
