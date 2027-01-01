// One file for a renderer: the plot says what happens, and the film style says how it looks and sounds.
import { styleJson } from './style.js';

export function bothJson(plot, film, link) {
  // On its own, a style begins by saying that it goes with any plot.
  const { instructions: [, ...instructions], ...style } = styleJson(film);
  return {
    format: 'plot-and-film-style', version: 1, title: plot.title, ...(link && { link }),
    instructions: 'Make one film from the two parts. "plot" holds the story: its cast, places, scenes, events and conversations. "style" holds the film style, with its own instructions. The two were rolled separately, so where they pull apart, the plot decides what happens and the style decides how it is shown.',
    plot, style: { ...style, instructions },
  };
}
