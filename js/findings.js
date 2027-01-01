// The analysis page. Each chart is a table with a bar in the middle cell, so the figures are always readable.
import { el } from './dom.js';
import { load, slug, count, failed } from './corpus.js';

const main = document.querySelector('#findings');
const EVENTS = {
  'find.truth': 'Someone finds out the truth', 'tell.explain': 'Someone explains', deceive: 'Deception', bargain: 'A bargain', persuade: 'Persuasion', refuse: 'A refusal', undertake: 'Taking on a task', gain: 'Gaining something', 'tell.confess': 'A confession', punish: 'Punishment',
  protect: 'Protecting someone', arrive: 'An arrival', settle: 'Life settles', give: 'A gift', 'find.evidence': 'Finding evidence', institution: 'An official ruling', obstacle: 'A new obstacle', death: 'A death', hide: 'Hiding something', 'attempt.win': 'An attempt succeeds',
  leave: 'Leaving', everyday: 'Everyday life', expose: 'Exposing someone', loss: 'A loss', make: 'Making something', illness: 'Illness or injury', 'attempt.fail': 'An attempt fails', bond: 'People grow closer', mistake: 'A mistake', threaten: 'A threat',
  disaster: 'A disaster', capture: 'A capture', destroy: 'Destroying something', escape: 'An escape', quarrel: 'A quarrel', accuse: 'An accusation', ritual: 'A ceremony or custom', omen: 'Something uncanny', sacrifice: 'A sacrifice', recruit: 'Gaining an ally',
  'tell.warn': 'A warning', plan: 'Making a plan', teach: 'Teaching', steal: 'A theft', kill: 'A killing', fight: 'A fight', reconcile: 'Making peace', 'find.thing': 'Finding a thing', 'find.person': 'Finding a person', resolve: 'A private decision',
  search: 'A search', accident: 'An accident', betray: 'A betrayal', recover: 'A recovery', 'death.found': 'A death is discovered', travel: 'A journey', 'love.declare': 'Love is declared', confront: 'A confrontation', disguise: 'A disguise', disbelieve: 'Not being believed',
  uprising: 'An uprising', contact: 'Making contact', grieve: 'Grief', overhear: 'Overhearing', transform: 'A transformation', apologise: 'An apology', vanish: 'Someone vanishes', interrupt: 'An interruption', birth: 'A birth', unrestrained: 'Losing control', 'return.dead': 'Back from the dead', other: 'None of these',
};
const ENDINGS = { win: 'They get what they wanted', better: 'They get something better than they wanted', 'win.cost': 'They win, at a cost', mixed: 'Gain and loss are about equal', lose: 'They lose', reversal: 'A last irony turns it round', open: 'Left open' };
const TWISTS = { none: 'No twist', identity: 'Someone is not who they seemed', culprit: 'Someone else did it', rule: 'The world works differently from how it seemed', motive: 'The reason was something else', other: 'Another kind', fake: 'The prize or proof is false', ally: 'A helper was an enemy', known: 'Someone knew all along', self: 'The main character is the cause', enemy: 'An enemy was a friend, or right', alive: 'The dead person is alive', nothing: 'There was no crime', plan: 'An accident or failure was arranged', turned: 'The deceived were deceiving too' };

const percent = x => (x >= 0.01 || x === 0 ? `${Math.round(x * 100)}%` : 'under 1%');
function bars(caption, rows, { first = Infinity, show = percent } = {}) {
  const top = Math.max(...rows.map(r => r.value));
  const body = el('tbody');
  const draw = list => body.append(...list.map(r => el('tr', {},
    el('th', { scope: 'row' }, r.href ? el('a', { href: r.href }, r.label) : r.label, r.note && el('small', {}, r.note)),
    el('td', { 'aria-hidden': 'true' }, el('span', { class: 'bar', style: `width:${(100 * r.value) / top}%` })),
    el('td', { class: 'n' }, show(r.value)))));
  draw(rows.slice(0, first));
  const more = rows.length > first && el('button', { type: 'button', class: 'more', onclick: e => { draw(rows.slice(first)); e.target.remove(); } }, `Show all ${rows.length}`);
  return el('div', {}, el('table', { class: 'bars' }, el('caption', {}, caption), body), more);
}
const section = (id, title, ...rest) => el('section', { id }, el('h2', {}, title), ...rest);

try {
  const [events, themes, words, subgenres] = await Promise.all([load('frequencies.json'), load('themes.json'), load('words/words.json'), load('subgenres.json')]);
  const name = Object.fromEntries(themes.themes.map(t => [t.id, t.label]));
  const of = id => themes.themes.find(t => t.id === id);
  const objects = words.words.filter(w => w[1] === 'object').sort((a, b) => b[3] - a[3]);
  const real = themes.themes.filter(t => t.id !== 'none');
  const wordLink = (word, genre) => `plots.html#${new URLSearchParams({ search: word, ...(genre && { genre }) })}`;
  const pairs = themes.together.slice(0, 6).map(([a, b, n]) => `${name[a].toLowerCase()} with ${name[b].toLowerCase()} (${n})`);

  // One genre at a time: its themes, and the objects it uses far more than the others do.
  const pick = el('select', { name: 'genre', onchange: () => oneGenre().catch(error => failed(out, error)) }, Object.keys(subgenres).map(g => el('option', { value: g }, g)));
  const out = el('div', { class: 'two', 'aria-live': 'polite' });
  async function oneGenre() {
    const genre = pick.value, g = themes.genres[genre], counts = await load(`words/genres/${slug(genre)}.json`);
    if (pick.value !== genre) return;
    const typical = counts.counts.map(([n, times]) => ({ word: words.words[n], times })).filter(r => r.word[1] === 'object' && r.times >= 15)
      .map(r => ({ label: r.word[0], href: wordLink(r.word[0], genre), note: `${r.times} times`, value: (r.times / counts.tokens) / (r.word[2] / words.tokens) })).sort((a, b) => b.value - a.value).slice(0, 10);
    const top = Object.entries(g.any).filter(([t]) => t !== 'none').sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, n]) => ({ label: name[t], value: n / g.plots }));
    out.replaceChildren(bars(`Themes, in ${g.plots} plots read`, top), bars('Objects, by how much more often than in all the plots', typical, { show: x => `${x.toFixed(1)}×` }));
  }

  main.replaceChildren(
    el('h1', {}, 'What the plots have in common'),
    el('p', {}, `An AI model wrote 24,775 short plots in 991 subgenres, and the plot generator learned from them which events tend to follow which. This is what turned up when they were studied. You can also `, el('a', { href: 'plots.html' }, 'read them all'), ' or ', el('a', { href: 'words.html' }, 'sort every word by how often it is used'), '.'),
    section('themes', 'Truth and family are the great themes',
      el('p', {}, `In ${count(themes.plots)} plots, two from nearly every subgenre, each plot was read and given one main theme and up to two others. Almost a quarter are about truth and lies. Money and guilt come up at least as often as love.`),
      el('div', { class: 'two' },
        bars('Share of plots with each theme', real.map(t => ({ label: t.label, note: t.say[0].toUpperCase() + t.say.slice(1), value: t.any / themes.plots })), { first: 15 }),
        el('div', {}, el('h3', {}, 'Themes that go together'), el('p', {}, `The commonest pairs are ${pairs.join(', ')}.`),
          el('h3', {}, 'Themes that end badly'), el('p', {}, `Only ${percent(events.endings.lose / events.plots)} of plots end with the main character losing. For war it is ${percent(of('war').lose / of('war').any)}, for loyalty and betrayal ${percent(of('loyalty').lose / of('loyalty').any)}, and for money and greed ${percent(of('greed').lose / of('greed').any)}. Of ${of('ingenuity').any} plots about cleverness, ${of('ingenuity').lose} do.`)))),
    section('objects', 'Doors and letters are everywhere',
      el('p', {}, `The object in most plots is a door, then a letter. These counts cover all ${count(words.plots)} plots. Press an object to read the plots it is in.`),
      bars('Share of plots that mention each object', objects.slice(0, 40).map(w => ({ label: w[0], href: wordLink(w[0]), value: w[3] / words.plots })), { first: 20 }),
      el('p', {}, el('a', { href: 'words.html#kind=object&sort=plots' }, 'Sort all the objects, and every other kind of word'), '.')),
    section('genres', 'One genre at a time', el('p', {}, el('label', {}, 'Genre ', pick)), out,
      el('p', { class: 'hint' }, 'With about 50 plots read for each genre, treat its theme figures as rough. Objects used fewer than 15 times in a genre are left out.')),
    section('events', 'What happens, and what it leads to',
      el('p', {}, `Every plot point in ${count(events.plots)} plots was sorted into one of ${Object.keys(events.codes).length - 1} kinds of event. Finding out the truth is the commonest: it happens in about half of them.`),
      el('div', { class: 'two' },
        bars('Share of plots with each event', Object.entries(events.codes).map(([c, n]) => ({ label: EVENTS[c] ?? c, value: n / events.plots })), { first: 20 }),
        bars('The commonest steps, by number of times', Object.entries(events.steps).slice(0, 20).map(([s, n]) => { const [a, b] = s.split(' > '); return { label: `${EVENTS[a]} → ${EVENTS[b][0].toLowerCase()}${EVENTS[b].slice(1)}`, value: n }; }), { show: count }))),
    section('endings', 'Most of them end well',
      el('p', {}, 'Kind endings are a habit of the model that wrote these plots. About two in three have no twist.'),
      el('div', { class: 'two' },
        bars('How plots end', Object.entries(events.endings).map(([e, n]) => ({ label: ENDINGS[e] ?? e, value: n / events.plots }))),
        bars('Twists', Object.entries(events.twists).map(([t, n]) => ({ label: TWISTS[t] ?? t, value: n / events.plots })), { first: 10 }))),
    section('method', 'How far to trust this',
      el('p', {}, 'The same model wrote the plots and read them, so these are its habits, not how published fiction works. No plots by people were studied.'),
      el('p', {}, `Themes are a matter of judgement. Two separate readings of ${themes.agreement.plots} plots chose the same main theme ${percent(themes.agreement.main)} of the time. Both readers were the same model, so people might agree less. With ${count(themes.plots)} plots read, the overall theme figures could be out by about two points.`),
      el('p', {}, 'Words were sorted into nouns, verbs and so on by software, which makes some mistakes. The nouns found in 20 or more plots were then sorted into objects, people, places and so on, each by its commonest meaning, so “watch” counts as an object even where it means keeping watch.'),
      el('p', {}, 'Nine of the 1,000 planned subgenres have no plots, because a safety filter stopped them: magical school, hard science fiction, animal bridegroom, creation story, defector story, bank robbery, later-in-life romance, fantasy of manners and biopunk.'),
      el('p', {}, el('a', { href: 'https://github.com/CrumpLabSandbox/procedural-plots/blob/main/corpus/REPORT.md' }, 'The full report'), ' covers the rest.')));
  await oneGenre();
} catch (error) { failed(main, error); }
