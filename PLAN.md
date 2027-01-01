# Plan: procedural plot generator

Generate new storyboards by sampling from large banks (genres, names, traits, occupations, places, events) under a transition grammar that decides what can happen next. The tool is a static website. Any plot can be exported as a file and handed to Claude to make a movie of about 5 minutes.

**Status:** phases 1 to 6 are built. The corpus study in section 5 is [written up here](corpus/REPORT.md). The movie comes next. Site: https://crumplabsandbox.github.io/procedural-plots/

## 1. The main design decision

Random sampling alone gives lists of unrelated events. To get plots, the generator keeps a **story state** and every event is a rule that reads and changes it.

- **State**: who is alive, where everyone is, who knows what, relationships, goals, possessions, secrets, injuries, open threads, tension level.
- **Event**: roles to fill, preconditions, effects, and the threads it opens or closes.
- **Next step**: find all events whose preconditions hold, weight them, sample one, apply its effects, repeat.

So a betrayal needs existing trust, a revelation needs an existing secret, and an ending must close the threads that were opened.

Example event, as stored in `data/events/core.json`:

```json
{
  "id": "betrayal.sells_out",
  "family": "betrayal",
  "tension": 2.5,
  "phases": ["rising", "crisis"],
  "requires": ["trusts(B,A)", "antagonist(C)", "!protagonist(A)"],
  "effects": ["-trusts(B,A)", "resents(B,A)", "trusts(C,A)"],
  "opens": ["revenge(B,A)"],
  "text": ["{A} sells {B}'s plans to {C}, and {B} learns of it the same night."]
}
```

`!` means the fact must not hold, and `-` removes a fact. What may follow what is set per family in `data/grammar.json`.

## 2. The banks

Sizes are targets. "Sourced" means built by script from open data. "Authored" means written by Claude, then deduplicated and checked.

| Bank | Target | How |
|---|---|---|
| Genres and subgenres | 40+ genres, 800+ subgenres, as a tree | Authored, cross-checked against Library of Congress genre terms |
| First names | 40,000+ | Sourced, tagged by country |
| Last names | 60,000+ | Sourced, tagged by country |
| Personality traits | 2,500+ | Sourced adjectives or authored, tagged by dimension and valence |
| Occupations | 5,000+ | Sourced from O*NET titles, plus 500+ authored historical, fantasy and SF jobs |
| Places | 2,000+ | Authored: region, site and room levels |
| Eras and worlds | 200+ | Authored |
| Objects | 1,500+ | Authored: weapons, heirlooms, documents, evidence |
| Plot events | 1,000+ | Authored with preconditions and effects |
| Conversation moves | 300+ | Authored, with their own transition table |
| Plot structures | 30+ | Authored: three-act, five-act, kishōtenketsu, heist, whodunit, tragedy and others |
| Twists and endings | 200+ | Authored |
| Themes, tones, narrators | 400+ | Authored |

"Exhaustive" is a direction here, since no genre or event list is ever complete. The banks are plain data files, so adding an entry needs no code change.

### Character features

Each character samples a random number of these, with a minimum set for main characters:

- Identity: name, age, pronouns, origin, languages, class, education
- Body: build, face, hair, voice, gait, clothing, distinguishing marks, health
- Personality: traits, temperament, values, virtues, vices, humour, manners
- Inner life: want, need, fear, wound, secret, lie they believe, moral line
- Life: occupation, former job, skills, hobbies, possessions, debts, living situation
- Behaviour: habits, speech style, tells, how they act under stress
- Social: family, friends, rivals, reputation, affiliations
- Story role: protagonist, antagonist, mentor, confidant, trickster, foil, witness and more

Rules for coherence:

- First and last names come from the same country by default, with a setting for mixed names.
- Contradictory traits are blocked by default. One deliberate contradiction can be allowed, because it often makes a character interesting.
- Traits, jobs and roles are never weighted by a character's name or origin, so the tool does not reproduce stereotypes.
- Occupations respect the era.

### Events

Event families: arrival and departure, meeting, discovery, secret, deception, betrayal, pursuit, capture and escape, contest, crime, investigation, accident, illness, death, birth, love, rupture, reconciliation, bargain, temptation, sacrifice, transformation, loss, gift, message, journey, disaster, politics, war, money, work, family, supernatural, technology, chance.

Reference points for coverage: Propp's functions, Polti's 36 situations and Cook's *Plotto* (1928). They serve as checklists for gaps, and the text itself is newly written.

### Twists

A twist is an event that changes what earlier scenes meant, so it needs preparation:

- **Preconditions** stop a twist from contradicting the story so far. A character already known to be an enemy can't be revealed as a mole.
- **Planted clues**: once a twist is chosen, the engine goes back and puts a small clue in an earlier scene with the same people, if there is one: an oddly exact question, for example. The storyboard marks each clue with the scene it pays off in.
- **Consequences**: a twist changes the state and opens threads, and later scenes have to deal with them.
- **Amount**: set by length (1, 2 or 3), or chosen by the user, including none.

Built (53). Among them: the mole, hidden kin, the forged object, the faked injury, the wrong enemy, the protagonist as cause, the villain with a good motive, swapped identity, the dead character alive, and the victim as planner. The [bank browser](https://crumplabsandbox.github.io/procedural-plots/banks.html#bank=twists) lists them all, with their clues.

### Conversations

A scene with dialogue runs a smaller grammar over moves: ask, deflect, confess, accuse, flatter, threaten, bargain, joke, fall silent, change subject, reveal, lie, interrupt, forgive, leave. Each move has likely replies, adjusted by personality and relationship. A conversation can change the state, for example when a secret gets out. There are 331 moves of 26 kinds.

## 3. The grammar

Four levels, each expanded into the next:

1. **Premise**: genre, setting, theme, tone, cast, central conflict
2. **Structure**: a template of phases with a target tension curve
3. **Scenes**: place, participants, purpose, and one to three events
4. **Beats**: conversation moves and physical actions

Weight of a candidate next event:

`base × genre fit × phase fit × transition from last event × tension fit × open-thread bonus × novelty`

- A **chaos** control flattens or sharpens these weights.
- A **rare events** control multiplies the weight of events that are uncommon in the corpus. At its lowest setting plots follow the measured frequencies; higher settings bring in more unusual events. It differs from chaos, which also favours events that fit the moment badly: a rare event still has to meet its preconditions and suit the scene. `node corpus/analyse.js && node corpus/rarity.js` updates it as more of the corpus is coded.
- Later phases favour events that close threads. Generation ends when the main conflict is resolved and required threads are closed.
- The banks must include enough general-purpose events that something valid can always happen. The tests check this.
- New plots have no subplots. The 64 that were written didn't read well, so the main story has more scenes instead. Links made before version 10 still show them.

Length presets: short (about 9 scenes), standard (about 18), long (about 32) and feature (about 50).

## 4. The website

Plain HTML, CSS and JavaScript modules with no framework or build step, served by GitHub Pages. Everything runs in the browser, so there is no server, API key or running cost.

- **Generate**: pick any settings or leave everything random
- **Storyboard view**: scene cards with place, cast, events, tension and dialogue beats
- **Lock and reroll**: keep what you like and resample one character, one scene or everything after a point
- **Step mode**: see the possible next events with their weights, then choose or roll
- **Cast view**: character sheets, and a relationship map that changes by scene
- **Bank browser**: search and browse every list
- **Seeds**: the same seed, settings and data version always give the same plot, with a shareable link
- **Export**: JSON (for the movie), Markdown, and print

Large name files will be split by region and loaded only when needed, to keep the first load small.

## 5. Another way in: study a corpus of generated plots

Writing banks top-down only yields the categories we think of. The second route is bottom-up: Claude writes many plots freely, without the generator, then analyses them to find out what categories they contain.

**Step 1: generate.** Claude writes 25 short outlines (120 to 200 words, one line per plot point) for each subgenre, in batches that see the titles already written, so that they differ.

| Round | Subgenres | Plots | Approximate words | Purpose |
|---|---|---|---|---|
| Pilot | 10 | 250 | 40,000 | Settle the prompt and the codebook |
| Main | 100 | 2,500 | 400,000 | Find the categories |
| Full | 1,000 | 25,000 | 4 million | Fill the banks and measure genre differences |

The full round has run, on 991 of the subgenres. It is there for the **rare events**, which a smaller corpus would miss. Its 1,000 subgenres are listed in `corpus/subgenres.json`. The new-category curve is checked after each round, to show what the extra plots are adding.

**Step 2: open coding.** Read a sample of about 300 plots and label every plot point in plain words, without a fixed list. Do the same for characters, places, objects, stakes, twists and endings.

**Step 3: codebook.** Merge the labels into categories, each with a definition, an example and a near-miss. Code a second sample in independent passes and measure agreement (Cohen's kappa). Rewrite any category below about 0.7.

**Step 4: code everything** with the fixed codebook, and keep a list of anything that doesn't fit.

**Step 5: check that there is enough.** Plot new categories against plots read. When the curve is flat, the corpus is large enough. If it is still rising, generate more.

**Step 6: feed the generator.**

| Finding | Goes to |
|---|---|
| Plot-point categories | New events in `data/events/` |
| What follows what, counted | Weights in `data/weights.json`, used beside the hand-set ones |
| Themes and words, counted | `data/fit.json`, which leans themes and objects towards the genre, and events towards the theme |
| What must already be true | Event preconditions |
| How often each category occurs in each genre | Genre weights |
| How rare each event is over the whole corpus | A `rarity` value on each event, used by the rare-events control |
| Twist types, and how each is prepared | Twist events and their clues |
| Characters, places, objects | The other banks |

**The bias to guard against.** These plots show Claude's habits and are not a sample of the world's stories. The same names, reveals and tidy endings will recur. So:

- Overused patterns are marked as clichés and given *lower* weight. Frequency shows what is typical, not what is good.
- Categories are to be compared with Propp, Polti and *Plotto* (**not done yet**). Anything they have that the corpus lacks is a gap to fill by hand.
- A set of human-written plot summaries, if a suitably licensed one is found, will be coded with the same codebook for comparison.

Outputs live in `corpus/`: the outlines, the codebook, the coded data and a short report. The finished generator can be coded the same way, to compare its variety with the corpus.

## 6. From plot to movie

The JSON export is the contract between the tool and the movie. It holds the seed, cast with visual descriptions, places, scenes, beats, tension and tone.

1. **Script**: Claude turns the storyboard into narration and dialogue. Five minutes is about 700 words, so a movie uses 8 to 12 scenes.
2. **Shot list**: 40 to 60 shots with framing, movement, duration and characters.
3. **Design sheet**: one fixed look per character and place, so they stay recognisable.
4. **Animatic**: rough timing with narration, for your review before full rendering.
5. **Visuals, sound, edit**: render the shots, add voices, music and captions, assemble an MP4.

This Mac already has `ffmpeg`, Blender and the `say` voice tool. With those, the realistic result is a stylised animated short: illustrated or paper-cutout scenes with camera moves, narration and captions. Photorealistic or fully acted footage would need an outside video generation service, which means an account and cost. Better voices are likewise an optional paid upgrade.

A second generator chooses how each film looks, moves, sounds and is cut, and writes that up as instructions for Claude. The main one is now the film style randomizer (`style.html`), which ignores the plot and outputs JSON for a separate renderer. `roll.html` rolls both and puts them in one JSON file. [CINEMA.md](CINEMA.md) covers the earlier version, which plans a particular plot.

## 7. Files

```
index.html            site
css/ js/              interface
js/engine/            random numbers, state, grammar, text; no browser code
data/                 the banks, as JSON
corpus/               generated outlines, codebook and analysis (phase 3)
sources/              scripts that download and clean open data (phase 4)
tests/                run with node
movie/                script, shot list and render tools (phase 7)
SOURCES.md            origin and licence of every bank (phase 4)
```

The engine has no browser code, so the same files run in Node for tests and for the movie step.

## 8. Build order

| Phase | Result | Done when |
|---|---|---|
| 1. Engine with small banks (**built**) | 176 events, 12 genres, 138 subgenres, 13 twists | 1,000 seeds all finish with no broken rules |
| 2. Site (**built**) | Generate, storyboard, reroll, pick the next event, export | Works on phone and desktop |
| 3. Corpus study (**built**) | A codebook, 24,775 outlines and measured transitions | The subgenres are written, and four plots of each are coded |
| 4. Big banks (**built**) | Names, traits, occupations, genres, places, objects at target size | Validation passes and licences are recorded |
| 5. Full grammar (**built**) | 2,484 events, 100 main conflicts, 1,581 conversation moves, 80 structures | Quality checks below pass |
| 6. Exploration tools (**built**) | Bank browser, relationship map, weights shown for each choice | Every bank is browsable |
| 7. First movie (**animatic ready for approval**) | A movie of about 5 minutes from one exported plot | You approve the animatic, then the final cut |

The engine comes before the big banks because it fixes the format that every event must follow. Writing 1,000 events first would risk redoing them.

## 9. Quality checks

- **Automatic**, over 300 random plots by default: no dead characters acting, no one in two places, no unfilled text slots, no unresolved main conflict, same seed gives same plot. `SEEDS=1000 npm test` also checks that every event is reachable and none dominates.
- **By reading**: Claude reads a sample of 50 plots per round, notes what is incoherent or dull, and fixes the rules that caused it.
- **By you**: tell us which plots are good. That judgement is the one thing the tests cannot supply.

## 10. Sources and licences

| Source | Use | Status |
|---|---|---|
| [popular-names-by-country](https://github.com/sigpwned/popular-names-by-country-dataset) | Names | Not used. Wikidata covers more |
| Wikidata name entries | Names | Used. CC0 |
| [O*NET](https://www.onetcenter.org/database.html) | Occupations | Used. Version 30.2, CC BY 4.0 |
| [Condon et al. trait adjectives](https://pie-lab.github.io/tda) (2,818 terms) | Traits | Not used, because licence reports conflict. We wrote our own list |
| [Library of Congress genre terms](https://loc.gov/aba/publications/FreeLCGFT/freelcgft.html) | Genre cross-check | Free to download. Reuse terms not yet confirmed |
| [Plotto conversions](https://github.com/garykac/plotto) | Coverage checklist | No text copied |

Avoid [name-dataset](https://github.com/philipperemy/name-dataset): it is large, but built from leaked Facebook data.

## 11. Risks

- **Plots read as random.** The largest risk. Preconditions, thread closing and the reading rounds address it.
- **Repetitive wording.** Several text variants per event, and novelty weighting.
- **Flat prose.** The site produces outlines, not finished stories. Claude writes the full prose or script at the movie step.
- **Name data is uneven across countries.** Sample country first, then name, so large countries do not dominate.

## 12. Decisions

- **Made:** the repository is public, because GitHub Pages on the free organization plan requires it.
- **Made:** run the full 25,000-plot round, for the rare events, and add a control that makes them more frequent.
- **Made:** carry on through all the phases.
- **Open:** the choices at the end of [CINEMA.md](CINEMA.md).
- **Open:** approval of the movie's animatic and final cut.
