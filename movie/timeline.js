// Turns the script and the length of each spoken line into a list of shots with start and end times.
const GAP = 0.65, SCENE = 1.3;
// Extra silence after a line, where the picture needs time.
const REST = { 'broke-1': .7, 'broke-2': .6, 'crack-2': .8, 'crack-3': .8, 'key-2': .6, 'troll-1': .4, 'troll-2': .8, 'troll-3': .9, 'moths-1': .6, 'beast-1': .5, 'note-1': .5, 'dawn-0': .5, 'dawn-4': 1.6, 'hum-0': 2.6, 'hum-1': 1.2, 'fly-1': 1.6, 'anne-1': .8, 'sign-2': 1.4, 'words-1': 1.2, 'words-2': .8, 'words-3': 3 };
const LEAD = 1.6, TITLE = 5.2, CREDITS = 8.5;
export const BEAT = 0.75;

export function timeline(script, lengths) {
  const shots = [];
  let now = 0;
  const add = (id, length, extra = {}) => { shots.push({ id, start: now, end: now += length, ...extra }); };
  for (const { id, lines } of script.scenes) {
    lines.forEach((text, i) => {
      const key = `${id}-${i}`, before = i ? GAP / 2 : now ? SCENE / 2 : LEAD, after = (i < lines.length - 1 ? GAP : SCENE) / 2 + (REST[key] ?? 0);
      add(key, before + lengths[key] + after, { voice: before, spoken: lengths[key], text });
    });
    if (id === 'broke') add('title', TITLE);
  }
  add('credits', CREDITS);
  return shots;
}
