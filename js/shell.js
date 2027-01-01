// What the site and its other designs share: the menus, the text of the plot as a row of sections, and moving through it.
// A design supplies art: { build(plot, change), frame(position, seconds, step), resize(width, height, ratio), colours }.
// Colours belong to the characters in the order of the cast.
// Position runs from 0 (the opening) through 1 to n (the scenes) to n + 1 (the ending).
import { leave, toStyleHash } from './carry.js';
import { el, capital } from './dom.js';
import { relationshipMap } from './map.js';
import { castCard, sceneText, sceneTools } from './parts.js';
import { start, newPlot, copyLink, download, endingLabel } from './studio.js';

export const DESIGNS = [['ascent', 'Ascent'], ['threads', 'Threads'], ['theatre', 'Paper Theatre'], ['titles', 'Title Sequence']];
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const narrow = () => innerWidth < 760;
// Where the words go below the picture instead of beside it, as in shell.css.
export const stacked = matchMedia('(max-width: 760px), (max-width: 60rem) and (orientation: portrait)');

const FORM = `
  <label>Genre <select name="genre"></select></label>
  <label>Subgenre <select name="subgenre"></select></label>
  <label>World <select name="world"></select></label>
  <label>Main conflict <select name="conflict"></select></label>
  <label>Structure <select name="structure"></select></label>
  <label>Length <select name="length"></select></label>
  <label>Ending <select name="ending"></select></label>
  <label>Twists <select name="twists"></select></label>
  <input type="hidden" name="subplots">
  <label>Cast size <select name="castSize"></select></label>
  <label>Chaos <input type="range" name="chaos" min="0" max="1" step="0.1" value="0.5">
    <span class="hint">Low follows the likeliest next event. High allows surprises.</span></label>
  <label>Rare events <input type="range" name="rare" min="0" max="1" step="0.1" value="0">
    <span class="hint">Higher brings in kinds of event that few stories use.</span></label>
  <label>Seed <input type="text" name="seed" maxlength="40" spellcheck="false">
    <span class="hint">The same seed and settings always give the same plot.</span></label>
  <button type="submit" class="primary">New plot</button>`;

const CREDITS = `<a href="https://github.com/CrumpLabSandbox/procedural-plots">Code and banks</a>. Names come from Wikidata. Job titles are adapted from the <a href="https://www.onetcenter.org/database.html">O*NET 30.2 Database</a> by USDOL/ETA (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). <a href="https://github.com/CrumpLabSandbox/procedural-plots/blob/main/SOURCES.md">All sources</a>.`;

export const button = (label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, label);

export function drawer(id, title, ...content) {
  const body = el('div', { class: 'body' }, ...content);
  const dialog = el('dialog', { id, 'aria-label': title }, el('header', {}, el('h2', {}, title), button('Close', () => dialog.close())), body);
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog);
  return { body, show: () => dialog.showModal(), close: () => dialog.close() };
}

export const credits = () => { const p = el('p', { class: 'credits' }); p.innerHTML = CREDITS; return p; };

// A link to another view of the same plot. The address holds the plot.
const carried = (label, href, address) => {
  const set = e => { e.currentTarget.href = address(); };
  return el('a', { class: 'link', href, onpointerdown: set, onclick: e => { set(e); leave(); } }, label);
};
export const view = (label, href) => carried(label, href, () => href + location.hash);

const PAGES = [['./', 'Plot'], ['roll.html', 'Plot + style'], ['style.html', 'Film style'], ['banks.html', 'Banks'], ['plots.html', '24,775 plots']];

// Links to the other pages. The plot and its film style go along, and pair() gives the two as they are now.
export const pages = (here, pair = () => location.hash.slice(1)) => PAGES.filter(([href]) => href !== here).map(([href, label]) => {
  if (href === 'style.html') return carried(label, href, () => `${href}#${toStyleHash(pair())}`);
  return ['./', 'roll.html'].includes(href) ? carried(label, href, () => `${href}#${pair()}`) : el('a', { class: 'link', href }, label);
});

// The bar with its menus, and the settings, relationships and share drawers. showing() gives the plot and the scene on screen.
// main is the button that stays in view. files are the buttons for the plot and film style together.
export function menus({ home, tools = [], links, showing, main = ['New plot', newPlot], files = [] }) {
  const toast = el('div', { id: 'toast', role: 'status' });
  const form = el('form', { id: 'controls', autocomplete: 'off' });
  form.innerHTML = FORM;
  const settings = drawer('settings', 'Settings', form);
  const ties = drawer('ties', 'Relationships');
  const share = drawer('share', 'Share',
    el('div', { class: 'stack' }, button('Copy link', copyLink), files, button(files.length ? 'Download only the plot' : 'Download JSON', () => download('json')), button('Download Markdown', () => download('md')), button('Print', () => { share.close(); print(); })),
    credits());
  const showTies = () => {
    const { plot, scene } = showing();
    ties.body.replaceChildren(relationshipMap(plot, Math.min(Math.max(scene, 1), plot.scenes.length)));
    ties.show();
  };
  const menu = el('div', { class: 'menu' },
    button('Settings', settings.show), tools, button('Relationships', showTies), button('Share', share.show), links);
  const toggle = button('Menu', () => { toggle.setAttribute('aria-expanded', bar.classList.toggle('open')); }, { class: 'toggle', 'aria-expanded': 'false' });
  menu.addEventListener('click', () => { bar.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); });
  const bar = el('header', { class: 'bar' },
    el('a', { class: 'home', href: home }, 'Procedural Plots'), menu, toggle, button(...main, { class: 'new' }));
  return { bar, form, toast, share };
}

export async function show({ id, mode, art }) {
  const stepping = mode === 'step';
  document.body.classList.add(mode);
  let plot;
  let sections = [];
  let at = 0;
  let place = 0;
  let playing = false;
  let waited = 0;

  const story = el('main', { id: 'story' }, el('p', { class: 'loading' }, 'Loading…'));
  const cast = drawer('people', 'Cast');
  // Each design opens the same plot, because the address holds it.
  const versions = el('nav', { class: 'versions', 'aria-label': 'Designs' }, DESIGNS.map(([key, label], i) =>
    el('a', { href: `../${key}/`, title: label, 'aria-label': `Design ${i + 1}, ${label}`, ...(key === id && { 'aria-current': 'page' }) }, String(i + 1))));
  versions.addEventListener('click', e => { if (e.target.href) e.target.href = e.target.href.split('#')[0] + location.hash; });

  const { bar, form, toast, share } = menus({
    home: '../', tools: [button('Cast', cast.show)], links: versions, showing: () => ({ plot, scene: Math.round(place) }),
  });

  const count = el('output', { class: 'count' });
  const slider = el('input', { type: 'range', min: 0, max: 1, value: 0, 'aria-label': 'Scene', oninput: () => { stop(); go(Number(slider.value)); } });
  const play = button('Play', () => (playing ? stop() : run()), { class: 'play' });
  const track = el('footer', { class: 'track' },
    button('Back', () => { stop(); go(at - 1); }, { class: 'back' }), slider, count,
    button('Next', () => { stop(); go(at + 1); }, { class: 'next' }), play);
  document.body.append(bar, story, track, toast);
  // On paper the cast list follows the story.
  document.body.append(document.querySelector('#people'));

  const stop = () => { playing = false; play.textContent = 'Play'; };
  const run = () => {
    if (at >= sections.length - 1) go(0);
    playing = true;
    waited = 0;
    play.textContent = 'Pause';
  };

  function mark(n) {
    at = n;
    waited = 0;
    slider.value = n;
    const scenes = plot.scenes.length;
    count.textContent = n === 0 ? 'Opening' : n > scenes ? 'Ending' : `${n} of ${scenes}`;
    slider.setAttribute('aria-valuetext', count.textContent);
    sections.forEach((s, i) => {
      s.classList.toggle('on', i === n);
      if (stepping) s.inert = i !== n;
    });
  }

  function go(n, behavior = still ? 'instant' : 'smooth') {
    n = Math.min(Math.max(n, 0), sections.length - 1);
    if (stepping) {
      mark(n);
      sections[n].scrollTop = 0;
      place = n;
      return;
    }
    // Centre the words if they fit between the two bars, or rest them on the lower one, otherwise start at their top.
    const box = sections[n].querySelector('.text').getBoundingClientRect();
    scrollTo({ top: scrollY + box.top - Math.max(88, stacked.matches ? innerHeight - box.height - 100 : (innerHeight - box.height) / 2), behavior });
  }

  // How far the middle of the window is between the middles of two sections, resting for a while on each.
  function measure() {
    const middle = innerHeight / 2;
    const middles = sections.map(s => { const b = s.getBoundingClientRect(); return b.top + b.height / 2; });
    let i = middles.findIndex(m => m > middle);
    if (i === -1) return sections.length - 1;
    if (i === 0) return 0;
    const part = (middle - middles[i - 1]) / (middles[i] - middles[i - 1]);
    const t = Math.min(Math.max((part - 0.12) / 0.76, 0), 1);
    return i - 1 + t * t * (3 - 2 * t);
  }

  function draw(next, change) {
    plot = next;
    const keep = change === 'new' ? 0 : change === 'cast' ? at : change + 1;
    const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
    const colour = Object.fromEntries(plot.cast.map((c, i) => [c.id, art.colours?.[i % art.colours.length] ?? 'transparent']));
    const subplot = Object.fromEntries(plot.subplots.map(a => [a.id, a.label]));
    document.title = `${plot.title} | Procedural Plots`;
    sections = [
      el('section', { class: 'opening' }, el('div', { class: 'text' },
        el('p', { class: 'kind' }, `${plot.genre.subgenre}. ${capital(plot.world.label)}.`),
        el('h1', {}, plot.title),
        el('p', { class: 'logline' }, plot.logline),
        el('div', { class: 'row' }, button('Begin', () => go(1), { class: 'primary' }), button('Another plot', newPlot)))),
      ...plot.scenes.map((s, i) => el('section', { class: `scene ${s.phase}`, 'data-family': s.events[0].family }, el('div', { class: 'text' },
        s.label !== plot.scenes[i - 1]?.label && el('p', { class: 'part' }, s.label),
        el('h2', {}, capital(s.place)),
        sceneText(s, subplot),
        el('p', { class: 'who' }, s.present.map(c => el('span', { style: `--dot: ${colour[c]}` }, name[c]))),
        el('details', { class: 'change' }, el('summary', {}, 'Change this scene'), sceneTools(s))))),
      el('section', { class: 'ending' }, el('div', { class: 'text' },
        el('h2', {}, 'The end'),
        el('p', { class: 'logline' }, `${endingLabel(plot.ending)}. A story about ${plot.theme}, told by ${plot.narrator}.`),
        el('div', { class: 'row' }, button('Another plot', newPlot, { class: 'primary' }), button('Share this one', share.show), button('Back to the start', () => go(0))),
        credits())),
    ];
    story.replaceChildren(...sections);
    slider.max = sections.length - 1;
    cast.body.replaceChildren(
      el('p', { class: 'meta' }, `${plot.structure.label} structure. Theme: ${plot.theme}. Tone: ${plot.tone}.`),
      el('div', { class: 'cast' }, plot.cast.map(castCard)));
    if (change !== 'new' && change !== 'cast') stop();
    const n = Math.min(keep, sections.length - 1);
    mark(n);
    go(n, 'instant');
    place = n;
    art.build(plot, change);
  }

  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || (stepping && e.key === 'PageDown')) { stop(); go(at + 1); }
    if (e.key === 'ArrowLeft' || (stepping && e.key === 'PageUp')) { stop(); go(at - 1); }
  });
  if (stepping) {
    // A wheel or a swipe turns one page, once the text itself has no further to scroll.
    let quiet = 0;
    const full = d => { const s = sections[at]; return d > 0 ? s.scrollTop + s.clientHeight >= s.scrollHeight - 2 : s.scrollTop <= 1; };
    addEventListener('wheel', e => {
      if (e.target.closest('dialog') || Math.abs(e.deltaY) < 12) return;
      const now = performance.now();
      const ready = now > quiet && full(e.deltaY);
      quiet = Math.max(quiet, now + 140);
      if (!ready) return;
      quiet = now + 700;
      stop();
      go(at + Math.sign(e.deltaY));
    }, { passive: true });
    let from;
    addEventListener('touchstart', e => { from = e.target.closest('dialog, .track, .bar') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    addEventListener('touchend', e => {
      if (!from) return;
      const [dx, dy] = [e.changedTouches[0].clientX - from[0], e.changedTouches[0].clientY - from[1]];
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { stop(); go(at - Math.sign(dx)); }
    }, { passive: true });
  } else {
    for (const type of ['wheel', 'touchstart']) addEventListener(type, e => { if (playing && !e.target.closest('.track')) stop(); }, { passive: true });
  }

  // Slow machines get a coarser picture before they get a slower one.
  let ratio = Math.min(devicePixelRatio, narrow() ? 2 : 1.75);
  let slow = 0;
  const fit = () => art.resize?.(innerWidth, innerHeight, ratio);
  addEventListener('resize', fit);
  let last = performance.now();
  function frame(now) {
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!stepping) {
      const target = measure();
      place += (target - place) * (still ? 1 : 1 - Math.exp(-step * 5));
      const nearest = Math.round(target);
      if (nearest !== at) mark(nearest);
    }
    if (playing) {
      waited += step;
      const words = sections[at].querySelector('.text').textContent.split(' ').length;
      if (waited > 2.5 + words / 3.6) { if (at < sections.length - 1) go(at + 1); else stop(); waited = 0; }
    }
    slow = step > 0.03 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 50 && ratio > 0.7) { ratio *= 0.8; slow = 0; fit(); }
    art.frame(place, now / 1000, step);
    requestAnimationFrame(frame);
  }

  try {
    await start({ form, toast, draw });
    fit();
    document.body.classList.add('ready');
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    story.replaceChildren(el('p', { class: 'loading' }, `The plot could not be built (${error.message}). Reload the page to try again.`));
  }
}

// For a browser without WebGL 2, the text still works on a plain ground.
export const flat = { build() {}, frame() {} };
export const hasWebGL = () => Boolean(document.createElement('canvas').getContext('webgl2'));
