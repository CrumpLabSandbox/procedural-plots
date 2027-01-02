// One file for a renderer: the plot says what happens, and the film style says how it looks and sounds.
import { styleJson } from './style.js';

// How to write the script. Without this, films tend to give every event a short scene and leave a narrator to explain it.
const SCRIPT = [
  'Write the whole script before making any pictures. The people in the story carry it by talking to each other.',
  'Find the one question the story turns on, and what the main characters want from each other.',
  'For five minutes, choose about six to eight scenes, most of them 30 to 50 seconds long. Merge or cut events that don\'t serve that question, and say what you cut or invented.',
  'In every scene somebody wants something and somebody resists, and something has changed by the end.',
  'People dodge, interrupt and answer a different question. They don\'t explain the plot or say exactly what they feel.',
  'Build each person\'s lines from their own way of speaking, habit, fear and old wound. The conversations in the plot are intentions to play, not lines to read out.',
  'Give each person one voice, made from `voice.description` in the cast, and keep it for the whole film. For a strong line, direct that same voice with what `voice.when` says about the feeling. Use `voice.sound` now and then, not in every line.',
  'Bring small details back later, when they mean something else.',
  'Don\'t use a narrator by default. If the style asks for narration, for few or no spoken words, or for something in place of voices, ask the person which should win. If nobody can answer, use spoken dialogue and no narrator.',
  'Write the pauses in. Record a read-through first, and time the pictures to it.',
  'Use a 16:9 frame unless the style names another.',
];

export function bothJson(plot, film, link) {
  // On its own, a style begins by saying that it goes with any plot.
  const { instructions: [, ...instructions], ...style } = styleJson(film);
  return {
    format: 'plot-and-film-style', version: 1, title: plot.title, ...(link && { link }),
    instructions: 'Make one film from the two parts. "plot" holds the story: its cast, places, scenes, events and conversations. "style" holds the film style, with its own instructions. The two were rolled separately, so where they pull apart, the plot decides what happens and the style decides how it is shown. "script" says how to turn the plot into scenes and dialogue, and it comes before both.',
    script: SCRIPT,
    plot, style: { ...style, instructions },
  };
}
