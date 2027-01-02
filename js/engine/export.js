import { article, capital } from './text.js';
import { FEELINGS } from './voice.js';

export function toMarkdown(plot) {
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  const subplot = Object.fromEntries(plot.subplots.map(a => [a.id, a.label.replace(/^./, x => x.toUpperCase())]));
  const lines = [`# ${plot.title}`, '', `*${plot.genre.subgenre} (${plot.genre.label}), ${plot.world.label}. ${plot.structure.label}. Theme: ${plot.theme}. Tone: ${plot.tone}. Told by ${plot.narrator}.*`, '', plot.logline, '', '## Cast', ''];
  for (const c of plot.cast) {
    lines.push(`- **${c.first} ${c.last}** (${c.role}), ${c.age}, ${article(c.job)}. ${c.traits.join(', ')}. Wants ${c.want}. Fears ${c.fear}. Has ${c.look}. Always carries ${c.possession}. Known for ${c.reputation}. Years ago, ${c.wound}. Believes that ${c.belief}. Will never ${c.line}.`,
      `  - **Voice:** ${c.voice.description} ${capital(c.voice.sound)}. ${Object.entries(FEELINGS).map(([k, label]) => `${label}, ${c.voice.when[k]}.`).join(' ')}`);
  }
  let label = null;
  for (const s of plot.scenes) {
    if (s.label !== label) { label = s.label; lines.push('', `## ${label}`); }
    lines.push('', `**${s.n + 1}. ${s.place[0].toUpperCase()}${s.place.slice(1)}** (${s.present.map(id => name[id]).join(', ')})`, '');
    if (s.weather) lines.push(`*${s.weather}.*`, '');
    if (s.sound) lines.push(`*Somewhere, ${s.sound}.*`, '');
    lines.push(s.events.map(e => (e.arc ? `**${subplot[e.arc]}:** ${e.text}` : e.family === 'twist' ? `**Twist:** ${e.text}` : e.text)).join(' '));
    for (const c of s.clues) lines.push('', `*Clue: ${c.text}*`);
    if (s.talk.length) lines.push('', ...s.talk.map(t => `- ${t.text}`));
  }
  return lines.join('\n');
}
