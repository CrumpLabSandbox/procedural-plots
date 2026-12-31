// The relationship map: who trusts, loves, resents, owes or suspects whom after each scene.
import { el, svg } from './dom.js';

const KINDS = {
  trusts: ['trusts', 'no longer trusts'],
  loves: ['loves', 'no longer loves'],
  resents: ['resents', 'no longer resents'],
  owes: ['owes', 'no longer owes'],
  suspects: ['suspects', 'no longer suspects'],
};
const STATUS = { dead: 'dead', gone: 'gone for good', captive: 'captive', missing: 'missing', away: 'away', hurt: 'hurt' };
const [W, H] = [640, 420];

const parts = fact => /^(\w+)\((\w+)(?:,(\w+))?\)$/.exec(fact).slice(1);
const between = relations => relations.map(parts).filter(([kind, a, b]) => KINDS[kind] && a[0] === 'c' && b?.[0] === 'c');

export function relationshipMap(plot, at = plot.scenes.length) {
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  const spot = Object.fromEntries(plot.cast.map((c, i) => {
    const angle = 2 * Math.PI * i / plot.cast.length - Math.PI / 2;
    return [c.id, [W / 2 + 235 * Math.cos(angle), H / 2 + 150 * Math.sin(angle)]];
  }));
  const last = plot.scenes.length;
  const drawing = el('div', { class: 'drawing' });
  const changes = el('p', { class: 'changes', role: 'status' });
  const heading = el('span');
  const slider = el('input', { type: 'range', min: 1, max: last, value: at, oninput: () => draw(Number(slider.value)) });

  const draw = n => {
    const scene = plot.scenes[n - 1];
    const now = between(scene.relations).filter(([, a, b]) => spot[a] && spot[b]);
    const before = n > 1 ? between(plot.scenes[n - 2].relations) : [];
    const has = (list, [k, a, b]) => list.some(x => x[0] === k && x[1] === a && x[2] === b);
    const state = Object.fromEntries(scene.status.map(parts).filter(([s]) => STATUS[s]).map(([s, id]) => [id, STATUS[s]]));

    // A feeling that goes both ways is one line with two arrowheads.
    const lines = now.filter(([k, a, b]) => !(a > b && has(now, [k, b, a])));
    const count = {};
    heading.textContent = `After scene ${n} of ${last}`;
    drawing.replaceChildren(svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Relationships after scene ${n}. ${now.map(([k, a, b]) => `${name[a]} ${k} ${name[b]}`).join('. ')}` },
      svg('defs', {}, Object.keys(KINDS).map(k => svg('marker', { id: `tip-${k}`, class: k, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0L8 4L0 8Z' })))),
      lines.map(([kind, a, b]) => {
        const pair = [a, b].sort().join();
        const bend = [0, 1, -1, 2, -2, 3, -3][count[pair] = (count[pair] ?? -1) + 1] ?? 0;
        const both = has(now, [kind, b, a]);
        const fresh = !has(before, [kind, a, b]) || (both && !has(before, [kind, b, a]));
        return svg('path', { class: `tie ${kind}${fresh ? ' fresh' : ''}`, d: curve(spot[a], spot[b], (a < b ? 1 : -1) * bend * 34), 'marker-end': `url(#tip-${kind})`, ...(both && { 'marker-start': `url(#tip-${kind})` }) });
      }),
      plot.cast.map(({ id }) => {
        const [x, y] = spot[id];
        const out = state[id] && state[id] !== 'hurt';
        return svg('g', { class: `person${out ? ' out' : ''}${scene.present.includes(id) ? ' present' : ''}` },
          svg('circle', { cx: x, cy: y, r: 8 }),
          svg('text', { x, y: y < H / 2 ? y - 18 : y + 27, 'text-anchor': 'middle' }, state[id] ? `${name[id]} (${state[id]})` : name[id]));
      })));

    const say = (list, form) => list.map(([k, a, b]) => `${name[a]} ${KINDS[k][form]} ${name[b]}.`);
    const news = [...say(now.filter(x => !has(before, x)), 0), ...say(before.filter(x => spot[x[1]] && spot[x[2]] && !has(now, x)), 1)];
    changes.textContent = news.length ? `${n > 1 ? 'Changed in this scene' : 'At the start'}: ${news.join(' ')}` : 'Nothing changed between them in this scene.';
  };
  draw(at);

  return el('div', { class: 'card map' },
    el('label', {}, heading, slider),
    drawing,
    el('ul', { class: 'legend' }, Object.keys(KINDS).map(k => el('li', {},
      svg('svg', { viewBox: '0 0 30 10', 'aria-hidden': 'true' }, svg('path', { class: `tie ${k}`, d: 'M1 5H29' })), k))),
    changes);
}

// A line that stops short of both dots, so the arrowheads stay visible.
function curve([x1, y1], [x2, y2], bend) {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / long, (y2 - y1) / long];
  const [mx, my] = [(x1 + x2) / 2 - uy * bend, (y1 + y2) / 2 + ux * bend];
  const inset = (x, y) => { const d = Math.hypot(mx - x, my - y); return [x + (mx - x) / d * 14, y + (my - y) / d * 14]; };
  const [a, b] = [inset(x1, y1), inset(x2, y2)];
  return `M${a.map(Math.round)}Q${Math.round(mx)} ${Math.round(my)} ${b.map(Math.round)}`;
}
