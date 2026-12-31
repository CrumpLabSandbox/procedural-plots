// Writes a film and its plot as one file, addressed to Claude. No browser code.
import { CHOICES, STEPS } from './film.js';

const capital = s => s[0].toUpperCase() + s.slice(1);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SIZE = { wide: 'Wide shot', full: 'Full shot', medium: 'Medium shot', close: 'Close-up', detail: 'Detail' };
const MOVE = {
  still: 'camera still', push: 'camera pushes in', pull: 'camera pulls back', drift: 'camera drifts', pan: 'camera pans', track: 'camera tracks sideways', rise: 'camera rises',
  orbit: 'camera moves around the subject', zoom: 'zoom', tilt: 'camera tilts',
};
const PURPOSE = {
  establish: () => 'Establish the place.', reaction: () => 'Show how they take it.', insert: s => (s.size === 'wide' ? 'The place around them.' : 'A detail of the place or of somebody\'s hands.'), talk: s => `They speak: "${s.about}"`,
  event: s => (s.more ? 'More of the same moment, from another side.' : s.about), clue: s => `Clue: ${s.about} Show it plainly at the ${s.place} and don't draw attention to it.`,
};

// "2.39:1" and the like, as even pixel sizes that fit in 1920 by 1080.
export function pixels(ratio) {
  const even = x => Math.round(x / 2) * 2;
  return ratio >= 16 / 9 ? [1920, even(1920 / ratio)] : [even(1080 * ratio), 1080];
}

export const describeShot = s => {
  const lean = s.lean ? `, leaning ${Math.abs(s.lean)}° to the ${s.lean < 0 ? 'left' : 'right'}` : '';
  const clues = s.clues ? ` Also in the picture, away from the middle: ${s.clues.join(' ')}` : '';
  return `${SIZE[s.size]}, ${s.angle}${lean}, ${MOVE[s.move]}. ${PURPOSE[s.purpose](s)}${clues}`;
};

// The page's address opens the same film again.
export function writeBrief(film, plot, address) {
  const name = id => { const c = plot.cast.find(x => x.id === id); return c ? c.first : id; };
  const [width, height] = pixels(film.shape.ratio);
  const out = [];
  const add = (...lines) => out.push(...lines, '');
  const arc = steps => STEPS.map((s, i) => `${s === 'turn' ? 'from the turn' : s}: ${steps[i].replace(/\.$/, '').replace(/^[A-Z](?=[a-z ])/, x => x.toLowerCase())}`).join('; ');
  const mono = film.medium.tags.includes('mono');

  add(`# ${plot.title}`, '', `A film brief for Claude, five minutes long.`);
  add(`**${plot.genre.subgenre ?? plot.genre.label}.** ${plot.logline}`);
  if (address) add(`This film on the page it came from: ${address}`);
  add('## What to do', '',
    'Make this film as a five-minute video with free, local tools. Everything you need is in this file: the decisions first, then the scenes with their shots, then the full film and plot as data.', '',
    '1. Read the whole file. Write the script and shot list, and check that somebody who has never seen the plot could follow it.',
    '2. Make three finished frames, from the opening, the turn and the ending. Make a rough moving version of the whole film with its sound. **Show these to the user and wait for approval.**',
    '3. Render the film. Watch it through frame by frame and fix what is wrong.',
    '4. **Show the user the final cut and wait for approval** before publishing it anywhere.', '',
    'The decisions below are fixed. The shot lists are a starting point: merge, move or reword shots when the story reads better, and keep the total at 5:00. Clues have to stay visible.');
  if (film.warnings.length) add(...film.warnings.map(w => `- ${w}`));

  add('## The look', '',
    `- **Medium: ${film.medium.label}.** ${film.medium.say} How to make it: ${film.medium.how}${film.medium.tested ? ` A working method is in the project at cinema/recipes/${film.medium.id}.js, tried on the test scene in cinema/tests/. Start from it.` : ' This medium hasn\'t been tried in this project yet, so make one test frame before planning around it.'}`,
    `- **In the tradition of: ${film.tradition.label}** (${film.tradition.from}). ${film.tradition.say} ${film.tradition.why}`,
    `- **Picture: ${film.shape.label}**, ${width} × ${height} pixels at 24 frames a second.${film.shape.say ? ` ${film.shape.say}` : ''}`,
    `- **Palette: ${film.palette.label}.** ${film.palette.colours.join(' ')}. The first is the ground and the last is the accent.${mono ? ' This medium works in one colour: use the ground for the paper, the darkest colour for the marks, and the accent once or twice at most.' : ''}`,
    `- **Colour: ${film.colour.label}.** ${film.colour.say} By part, ${arc(film.colour.arc)}.`,
    ...['light', 'surface', 'design', 'performance', 'titles'].map(k => `- **${CHOICES.find(c => c[0] === k)[1]}: ${film[k].label}.** ${film[k].say}`));
  add('## Camera and cutting', '',
    `- **Lens: ${film.lens.label}.** ${film.lens.say}`,
    `- **Camera: ${film.camera.label}.** ${film.camera.say} By part, ${arc(film.camera.arc)}.`,
    ...['framing', 'editing'].map(k => `- **${CHOICES.find(c => c[0] === k)[1]}: ${film[k].label}.** ${film[k].say}`),
    `- **Shot length:** ${film.seconds.shot} seconds on average.`,
    `- **Between scenes: ${film.transition.label}.** ${film.transition.say}`,
    `- **As tension rises: ${film.response.label}.** ${film.response.say}`,
    `- **At the turn (scene ${film.turnScene + 1}): ${film.turn.label}.** ${film.turn.say}`);
  if (film.departure) {
    const { choice, expected } = film.departure;
    add(`**The odd choice.** ${film[choice].label} is there on purpose, where "${expected}" would be expected. Lean into it.`);
  }
  add('## Sound', '',
    `- **Narration: ${film.narration.label}.** ${film.narration.say}${film.words ? ` About ${film.words} words in all, at a${film.narration.pace === 'even' ? 'n even' : ` ${film.narration.pace}`} pace.` : ''}`,
    `- **Dialogue: ${film.dialogue.label}.** ${film.dialogue.say}`,
    `- **Music: ${film.music.label}.** ${film.music.say} By part, ${arc(film.music.arc)}.`,
    `- **Sound: ${film.sound.label}.** ${film.sound.say}`,
    ...film.motifs.map(m => `- **A sound for "${m.label}":** ${m.sound}, in scenes ${m.scenes.map(n => n + 1).join(', ')}.`),
    '- Voices: use a free local speech model, such as Kokoro. Give each speaker one voice and keep it.');
  if (film.devices.length) add('## Special devices', '', 'Once each, and nowhere else.', '', ...film.devices.map(d => `- **${d.label}**, in scene ${d.scene + 1}. ${d.say}`));

  add('## People', '', 'Draw each person from the same sheet in every shot. They should be recognisable from the outline alone.', '',
    ...film.people.map(p => `- **${p.name}** (${p.role}), ${p.age}, ${p.job}. Outline: ${p.silhouette}. Colour: ${p.colour}. ${capital(p.look)}. Carries ${p.possession}. Habit: ${p.habit}. When lying: ${p.tell}.`));

  add('## Scenes', '', `Titles take ${film.seconds.titles} seconds at the start and credits ${film.seconds.credits} at the end.${film.seconds.transition ? ` Each change of scene takes ${film.seconds.transition} seconds.` : ''}`);
  let at = film.seconds.titles;
  for (const s of film.scenes) {
    const scene = plot.scenes[s.n];
    const last = s === film.scenes.at(-1);
    add(`### ${s.n + 1}. ${scene.label}`, '', `**${s.where} ${s.place.replace(/^(the|an?) /, '').toUpperCase()} - ${s.time}** · ${clock(at)} to ${clock(at + s.seconds)}${s.words ? ` · about ${s.words} words of narration` : ''}`);
    if (s.skipped) add('Carry over from the scenes left out, in narration or a picture, only as far as this scene needs it:', '', ...s.skipped.flatMap(n => plot.scenes[n].events.map(e => `- ${e.text}`)));
    const notes = [`**Key picture:** ${s.key}`, `**In the scene:** ${scene.present.map(name).join(', ')}.${scene.weather ? ` ${scene.weather}` : ''}`];
    if (s.turn) notes.push(`**The film turns here.** ${film.turn.say}`);
    if (s.device) notes.push(`**Device:** ${film.devices.find(d => d.scene === s.n).label}.`);
    if (s.dark) notes.push(`**Darkness:** ${s.dark}% darker than the calmest scene.`);
    for (const [a, b] of s.apart ?? []) notes.push(`${name(a)} and ${name(b)} trusted each other before. From here they don't share a picture unless the scene can't do without it.`);
    if (last) notes.push(`**Last picture:** return to the first key picture of the film ("${film.scenes[0].key}"), changed. ${film.ending}`);
    add(...notes.map(n => `- ${n}`));
    add(...s.shots.map((q, i) => `${i + 1}. ${q.seconds.toFixed(1)} s. ${describeShot(q)}`));
    at += s.seconds + film.seconds.transition;
  }

  add('## Avoid', '', ...[film.medium.avoid, film.tradition.cliche].filter(Boolean).map(x => `- ${x}`),
    '- Words on screen that repeat the narration.', '- The likeness, name or voice of a real person, and the characters or logos of a real studio.');
  const { shares, warnings, ...data } = film;
  const story = { ...plot, scenes: plot.scenes.map(({ alternatives, ...s }) => s) };
  add('## The film as data', '', '```json', JSON.stringify(data), '```');
  add('## The plot as data', '', '```json', JSON.stringify(story), '```');
  return `${out.join('\n').trim()}\n`;
}
