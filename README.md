# procedural-plots

A procedural plot generator. It samples from banks of genres, characters, places and events under a grammar that decides what can happen next, and gives you a storyboard with a cast, scenes, conversations and planted twists.

**Try it:** https://crumplabsandbox.github.io/procedural-plots/

Set what you care about and leave the rest random. You can reroll one character or everything from one scene on, choose a different next event, share a plot by link, read it as [a film script](https://crumplabsandbox.github.io/procedural-plots/script.html), and download it as JSON or Markdown.

The banks hold 40 genres, 1,000 subgenres, 218 worlds, 112,000 names, 4,300 jobs, 1,000 objects, 1,248 events, 64 subplots and 331 conversation moves. You can [browse them all](https://crumplabsandbox.github.io/procedural-plots/banks.html). [PLAN.md](PLAN.md) covers what comes next, including turning a plot into a short movie. [CINEMA.md](CINEMA.md) plans a second generator that decides how that movie is filmed.

## Run it locally

There is no build step. The site needs a local server because it loads JSON files:

```bash
npm run serve                      # then open http://localhost:8000
npm test                           # checks 300 random plots; SEEDS=1000 checks more, slowly
node tests/print.js myseed 3 long  # print three long plots
```

## Files

- `data/`: the banks. Add an entry to a list and the generator uses it.
- `js/engine/`: the generator. It has no browser code, so it also runs in Node.
- `index.html`, `js/ink.js`, `css/ink.css`: the site, which tells each plot as ink in water.
- `script.html`, `js/script.js`, `css/script.css`: the same plot laid out as a film script.
- `js/shell.js`, `js/studio.js`, `js/parts.js`, `js/map.js`, `css/shell.css`: the menus, settings and plot text.
- `banks.html`, `js/banks.js`, `css/banks.css`: the bank browser.
- `designs/`: four other designs for the site, with a page to compare them.
