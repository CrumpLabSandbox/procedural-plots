# procedural-plots

A procedural plot generator. It samples from banks of genres, characters, places and events under a grammar that decides what can happen next, and gives you a movie script with a cast, scenes, conversations and planted twists.

**Try it:** https://crumplabsandbox.github.io/procedural-plots/

Set what you care about and leave the rest random. You can reroll one character or everything from one scene on, choose a different next event, share a plot by link, print it, and download it as JSON or Markdown.

The banks hold 40 genres, 1,000 subgenres, 218 worlds, 112,000 names, 4,300 jobs, 2,019 objects, 100 main conflicts, 80 story structures, 2,484 events and 1,581 conversation moves, about 1,600 titles written for the conflicts, and about 1,000 entries for each thing a character has, from wants and fears to old wounds and ways of speaking. Each character also has a voice, with one of 500 accents from the place they come from, a pitch, a texture, a pace, and how it changes when they are angry, afraid or hiding something. `voice.description` in the JSON is written for a speech model that makes a voice from a description. You can [browse them all](https://crumplabsandbox.github.io/procedural-plots/banks.html). The generator learned what tends to follow what from 24,775 plots written for it. You can [read and search them](https://crumplabsandbox.github.io/procedural-plots/plots.html), see [what they have in common](https://crumplabsandbox.github.io/procedural-plots/findings.html), and [sort every word by how often it is used](https://crumplabsandbox.github.io/procedural-plots/words.html). [PLAN.md](PLAN.md) covers how it was designed.

A second generator rolls a visual style for a film, and it knows nothing about the plot. It picks who the film is in the style of (film directors, cartoons, artists, movements, film traditions, designers and games), the medium, and the line, shapes, colour, light, camera, cutting and sound. [One page rolls a plot and a style together](https://crumplabsandbox.github.io/procedural-plots/roll.html) and downloads both as a single JSON file. [The Film style page](https://crumplabsandbox.github.io/procedural-plots/style.html) lets you lock what you like and roll the rest. Every choice can also be set to none, and the JSON then lists it under `none`. **Copy JSON** on any of these pages gives the plot and its film style together, and both come along with your changes as you move between pages. This project stops at the JSON. It makes no films.

An earlier version plans a particular plot shot by shot. It is still on [the Film page](https://crumplabsandbox.github.io/procedural-plots/film.html), and [CINEMA.md](CINEMA.md) covers it.

## Run it locally

There is no build step. The site needs a local server because it loads JSON files:

```bash
npm run serve                      # then open http://localhost:8000
npm test                           # checks 300 random plots; SEEDS=1000 checks more, slowly
node tests/print.js myseed 3 long  # print three long plots
```

## Files

- `data/`: the banks. Add an entry to a list and the generator uses it.
- `js/engine/`: the generators. They have no browser code, so they also run in Node. `style.js` rolls a film style, from the banks in `data/style/` and `data/cinema/`. `voice.js` gives each character a voice, from `data/voices.json`. `film.js` decides how a plot is filmed, from the banks in `data/cinema/`, and `brief.js` writes the brief.
- `index.html`, `js/script.js`, `css/script.css`: the main page, which lays each plot out as a film script. `script.html` sends old links there.
- `css/page.css`: the look of every page, with its colours and type.
- `style.html`, `js/style.js`, `css/style.css`: the film style randomizer.
- `roll.html`, `js/roll.js`: rolls a plot and a film style together. `js/engine/both.js` joins them into one JSON file, with `plot` and `style` inside it, and `script`, the rules for writing a script that the dialogue carries.
- `film.html`, `js/film.js`, `css/film.css`: how the plot would be filmed, and its brief.
- `js/carry.js`: keeps a plot and its film style together from page to page.
- `js/shell.js`, `js/studio.js`, `js/parts.js`, `js/map.js`, `css/shell.css`: the menus, settings and plot text.
- `banks.html`, `js/banks.js`, `css/banks.css`: the bank browser.
- `plots.html`, `findings.html`, `words.html`, `js/corpus.js`, `css/corpus.css`: the plots in `corpus/`, and the study of them.
- `corpus/`: the plots and their codes. `words.py` counts the words (on a Mac) and builds the search index, and `themes.js` counts the themes. `fit.js` then works out which themes, events and objects suit each other and each genre, for the generator.
