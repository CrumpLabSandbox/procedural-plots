// Rolls a plot and a film style together and writes both out as one JSON file. The address holds the two of them.
import { PARTS, STYLE_FILES, prepareStyle, rollStyle, contrast, nameOf } from './engine/style.js';
import { bothJson } from './engine/both.js';
import { readStyle, writeStyle } from './stylehash.js';
import { el, capital, loadBanks } from './dom.js';
import { menus, button, credits, view } from './shell.js';
import { start, newPlot, newSeed, copyLink, endingLabel, save, say } from './studio.js';

let prepared;
let plot;
let film;
let showing = false;
const story = el('main', { id: 'story' }, el('p', { class: 'loading' }, 'Loading…'));

const params = () => new URLSearchParams(location.hash.slice(1));
const keep = state => history.replaceState(null, '', `#${writeStyle(params(), state, 'style.')}`);
// Choices locked on the Film style page stay locked, as they do there.
const nextStyle = () => keep({ seed: newSeed(), picks: readStyle(params(), 'style.').picks, rolls: {} });
const rollBoth = () => { nextStyle(); newPlot(); scrollTo({ top: 0 }); };
const rollLook = () => { nextStyle(); draw(plot); };

const json = () => JSON.stringify(bothJson(plot, film, location.href), null, 2);
const download = () => save(json(), 'plot-and-style.json', 'application/json');
async function copy() {
  try {
    await navigator.clipboard.writeText(json());
    say('JSON copied');
  } catch {
    say('Copying isn\'t allowed here');
  }
}

// The Film style page has the address to itself, so the plot travels inside it and comes back with any changes.
function styleLink() {
  const q = params();
  const style = writeStyle(new URLSearchParams(), readStyle(q, 'style.'));
  for (const k of [...q.keys()]) if (k.startsWith('style.')) q.delete(k);
  style.set('plot', q);
  return `style.html#${style}`;
}

const facts = rows => el('dl', { class: 'facts' }, rows.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));

function draw(next) {
  plot = next;
  let state = readStyle(params(), 'style.');
  if (!state.seed) state = { ...state, seed: newSeed() };
  film = rollStyle(prepared, state);
  state.picks = Object.fromEntries(Object.entries(state.picks).filter(([k]) => k in film.picks));
  keep(state);

  const { choices, palette } = film;
  const colour = role => palette.find(p => p.role === role).hex;
  const shades = palette.filter(p => p.role !== 'ground' && contrast(p.hex, colour('ground')) >= 3).map(p => p.hex);
  const names = PARTS[0].dice.filter(d => choices[d.id]).map(d => capital(nameOf(d.id, choices[d.id])));
  const locks = Object.keys(state.picks).length;
  document.title = `${plot.title} | Procedural Plots`;
  const focus = document.activeElement?.id;
  const details = el('details', { ...(showing && { open: '' }) }, el('summary', {}, 'Show the JSON'), el('pre', { class: 'json', tabindex: '0' }, json()));
  details.addEventListener('toggle', () => { showing = details.open; });

  story.replaceChildren(
    el('section', { class: 'opening' },
      el('div', { class: 'card', style: `--paper: ${colour('ground')}; --type: ${colour('line')}` },
        el('div', { class: 'words' },
          el('p', {}, `${plot.genre.subgenre}. ${capital(plot.world.label)}.`),
          el('h1', { class: 'title' }, plot.title),
          el('p', {}, plot.logline),
          el('p', {}, 'In the style of ', names.flatMap((n, i) => [i > 0 && (i === names.length - 1 ? ' and ' : ', '), el('strong', { style: `color: ${shades[i % shades.length]}` }, n)]), '.')),
        el('div', { class: 'strip', role: 'img', 'aria-label': `Palette: ${palette.map(p => `${p.role} ${p.hex}`).join(', ')}` }, palette.slice(1).map(p => el('span', { style: `background: ${p.hex}`, title: `${p.role} ${p.hex}` })))),
      el('div', { class: 'row' },
        button('Roll both', rollBoth, { class: 'primary', id: 'both' }), button('Download JSON', download, { id: 'download' }),
        button('Copy JSON', copy, { id: 'copy' }), button('Copy link', copyLink, { id: 'copylink' })),
      el('p', { class: 'hint' }, 'One file holds the plot and the film style. The link brings back the same two.')),
    el('section', { class: 'part' },
      el('div', { class: 'heading' }, el('h2', {}, 'Plot'), button('Roll only the plot', newPlot, { id: 'plot' })),
      facts([['Genre', `${plot.genre.subgenre} (${plot.genre.label})`], ['World', `${capital(plot.world.label)}, in ${plot.world.setting}`], ['Main conflict', plot.conflict.label], ['Structure', plot.structure.label],
        ['Theme', capital(plot.theme)], ['Tone', capital(plot.tone)], ['Told by', capital(plot.narrator)], ['Cast', plot.cast.map(c => `${c.first} ${c.last}`).join(', ')], ['Length', `${plot.scenes.length} scenes`], ['Ending', endingLabel(plot.ending)]]),
      el('div', { class: 'row' }, view('Read or change the plot', './'), view('Read it as a script', 'script.html'))),
    el('section', { class: 'part' },
      el('div', { class: 'heading' }, el('h2', {}, 'Film style'), button('Roll only the style', rollLook, { id: 'look' })),
      facts([...PARTS[0].dice.filter(d => choices[d.id]).map(d => [d.label, choices[d.id].label]),
        ...['medium', 'second', 'scheme', 'lighting', 'ratio', 'camera', 'editing', 'music'].filter(id => choices[id]).map(id => [PARTS.flatMap(p => p.dice).find(d => d.id === id).label, choices[id].label])]),
      locks > 0 && el('p', { class: 'hint' }, `${locks} ${locks === 1 ? 'choice is' : 'choices are'} locked, and will stay when you roll again.`),
      el('div', { class: 'row' }, el('a', { class: 'link', href: styleLink() }, 'See or change the whole style'))),
    el('section', {}, details, credits()));
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

const { bar, form, toast } = menus({
  home: './', showing: () => ({ plot, scene: 1 }), main: ['Roll both', rollBoth], json: download,
  links: [view('Ink', './'), view('Script', 'script.html'), el('a', { class: 'link', href: 'banks.html' }, 'Banks')],
});
document.body.append(bar, story, toast);

try {
  prepared = prepareStyle(await loadBanks(STYLE_FILES));
  await start({ form, toast, draw });
} catch (error) {
  console.error(error);
  story.replaceChildren(el('p', { class: 'loading' }, 'The banks didn\'t load. Check your connection and reload the page.'));
}
