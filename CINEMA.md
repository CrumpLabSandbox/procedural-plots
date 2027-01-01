# Plan: procedural cinematographer

A second generator that decides how a plot is filmed. The plot generator says what happens. This one says how it looks, moves, sounds and is cut, and writes that up as instructions Claude can follow to make a film of about five minutes.

**Changed since this plan was written:** the main generator is now the [film style randomizer](https://crumplabsandbox.github.io/procedural-plots/style.html), which ignores the plot and outputs only JSON (`js/engine/style.js`, `data/style/`). The renderer will be a separate project. The rest of this file describes the earlier version, which plans a particular plot.

Status: the small generator is built (phase C), with 18 media, 30 traditions and a few entries in most other banks. It is on [the Film page](https://crumplabsandbox.github.io/procedural-plots/film.html). The test scene is rendered in all 18 media (phase B), and the clips are on that page to pick favourites from. The film corpus and the research cards haven't been started.

## 1. What comes out

You generate a plot, then a film approach for it, and hand Claude one file. It holds:

1. **The plot**, in the JSON format the site already exports.
2. **The film approach**, as data: every choice, with its seed.
3. **The brief**, in plain language, addressed to Claude: how to draw, light, frame, move, cut and score this film, scene by scene, what to avoid, and when to stop and ask.

A shortened brief might read:

> **Look.** Charcoal on grey paper, in the tradition of 1940s crime films. Two tones, plus one colour: the yellow of the ferry lamp. Use the recipe `charcoal`.
>
> **Light.** One hard source per scene, low and to the side. Faces are half dark until scene 9, when Ines learns who sent the letter. After that she is fully lit and everyone else is not.
>
> **Camera.** Still for the first half. It starts to drift after the twist in scene 6 and doesn't settle again until the last shot.
>
> **Scene 4, the customs shed, interior, night.** Tension 7 of 10. Five shots, average 4 seconds. Begin on the hands and hold back the face. The clue about the ticket is on screen for at least 2 seconds, never at the centre.
>
> **Stop and ask** after three still frames, and again after the animatic.

Every brief ends with the same working steps: check the plot for the 8 to 12 scenes to keep, write the script, draw style frames, **your approval**, animatic, **your approval**, final render.

## 2. What a film approach is made of

Each bank entry holds a name, a description, the values it sets, what it goes with, what it clashes with, and its pitfalls. Sizes are targets for the first full version.

### For the whole film

| Bank | Examples | Size |
|---|---|---|
| **Medium** | Paper cut-out, ink wash, flat cartoon, silhouette, woodcut, charcoal, watercolour, collage, pixel art, chalk, embroidery, blueprint, low-poly 3D, clay-like 3D, realistic 3D | 40 |
| **Film tradition** | Film noir, German Expressionism, Soviet montage, neorealism, New Wave, Technicolor melodrama, western, samurai film, wuxia, giallo, monster film, space opera, cyberpunk, slapstick, documentary, found footage, slow cinema | 120 |
| **Realism** | From abstract, through cartoon and storybook, to realistic | a scale |
| **Colour plan** | One accent on grey, two opposed colours, a palette that drains as hope goes, a colour for each character | 80 |
| **Light** | One hard side light, flat daylight, candles, neon, overcast, backlight and haze | 60 |
| **Lens and depth** | Wide and close, long and flattened, everything sharp, thin focus | 25 |
| **Camera behaviour** | Locked off, slow push, hand-held, gliding, overhead, always at a child's height | 50 |
| **Framing** | Centred, crowded to one edge, frames within frames, large empty space, low horizon | 50 |
| **Editing** | Long takes, quick cuts, montage, matching shapes, jump cuts, parallel action | 40 |
| **Transitions** | Cut, dissolve, iris, wipe, page turn, ink flooding the frame | 30 |
| **Surface** | Grain, paper fibre, misprinted colours, scratches, clean | 30 |
| **Picture shape** | 4:3, 1.66, 16:9, 2.39, a frame that changes shape once | 10 |
| **Performance** | Still figures, puppet movement, few held poses, exaggerated squash and stretch | 25 |
| **Character design** | How simple the face is, body proportions, what tells people apart | 30 |
| **Narration** | None, a warm storyteller, a dry report, a character looking back, title cards | 25 |
| **Dialogue** | None, narrated, spoken, captions, mime | 10 |
| **Music** | Solo instrument, drone, small ensemble, brass band, music box, none | 60 |
| **Sound** | Realistic, sparse, one repeated sound, silence before a turn | 30 |
| **Titles** | Hand-lettered, typed, carved, words that belong to the scene | 25 |

A medium and a tradition are separate choices, and that is where most of the variety comes from. "Film noir in embroidery" and "a western in ink wash" are both valid results.

### For each scene

Interior or exterior, time of day, number of shots, average shot length, shot sizes, angle, movement, light, the colour in charge, transition out, music and sound level, and one **key image** that the scene is built around.

### Devices and rare choices

About 100 devices that a film uses once or twice: a split screen, a scene played in one shot, a mirror, a sudden switch to black and white, the same shot repeated with a different meaning, a scene in shadows only. Rare ones get their own frequency control, as rare events do for plots.

## 3. The grammar

Choices are made in layers. Each layer narrows the next, as in the plot generator.

1. **The plot sets the odds.** Genre, world, era, tone, theme and narrator raise or lower the weight of each tradition, medium and colour plan. They rarely forbid anything, because an unexpected pairing is often the interesting one.
2. **Medium and tradition** are drawn first. They then weight light, lens, camera, editing, music and the rest.
3. **Clashes are removed.** Thin focus means nothing in flat paper cut-out. A long hand-held take doesn't suit pixel art.
4. **One rule is broken on purpose.** Each film gets a single stated departure from its tradition, such as a noir in full daylight. A control sets how far it goes.
5. **Scenes follow the story.** The plot already records tension, phase, twists, clues, weather and relationships for each scene, so rules can use them:

| In the plot | In the film |
|---|---|
| Tension rises | Shots get shorter, closer or tilted, whichever the approach allows |
| A clue is planted | It is visible for long enough to be fair, but not pointed at |
| A twist lands | One element changes for good: colour, light, frame shape or sound |
| Trust turns to suspicion | Two people stop sharing a frame |
| A subplot returns | Its own colour or sound returns |
| The ending | The opening image comes back, changed |

6. **The film has a shape of its own.** Colour, camera and music each follow a line from the first scene to the last, instead of being drawn again for every scene.
7. **Checks.** The shots add up to about five minutes, nothing chosen is impossible in the medium, clues are visible, and at most three devices are used.

As with plots, a seed always gives the same result. You can lock any choice, reroll one part, or pick from the alternatives with their chances.

The generator also tags every place in the banks as interior or exterior and gives each scene a time of day. That completes the headings in the script view.

## 4. Research

Two routes, compared at the end.

### Route A: what is known about film

| Topic | Where to look | What we take |
|---|---|---|
| Traditions, movements and genres | [Library of Congress genre terms](https://loc.gov/aba/publications/FreeLCGFT/freelcgft.html) and [Moving Image Genre-Form Guide](https://webarchive.library.unt.edu/web/20090109100722/http://lcweb.loc.gov/rr/mopic/migintro.html), Wikidata, film history texts | A checklist that reaches well beyond Hollywood, whose bias the Library's own guide admits |
| Shot length over time | [Cinemetrics](https://cinemetrics.uchicago.edu/), including [Barry Salt's database](https://cinemetrics.uchicago.edu/barry-salt-database) | Realistic ranges for each tradition |
| How films vary from start to finish | [Cutting and colleagues' studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC5849648) of 295 films from 1915 to 2015 | How shot length, movement and sound follow a story |
| Shot size, angle and movement | [CineScale](https://pmc.ncbi.nlm.nih.gov/articles/PMC8090997), [MovieNet](https://arxiv.org/pdf/2007.10937) | Categories, and roughly how common each is |
| Craft | Books and articles on lighting, colour, editing, animation, sound and silent-film storytelling | Techniques, described in our own words |

The licences for the last three data sources are not confirmed. We check each before using it, take facts and counts only, copy no text or film frames, and record everything in `SOURCES.md`.

Each tradition gets a one-page research card: period and place, what it looks like, how it is lit, framed, cut and scored, why it does so, which stories it suits, its clichés, and two or more sources. The "why" matters most, because it lets Claude make decisions the brief didn't cover.

### Route B: a corpus of film treatments

This repeats the method that worked for plots. Claude writes short treatments for generated plots, and separate agents code them with a fixed codebook.

- **Pilot:** 40 plots with 5 treatments each, 200 in all. It settles the codebook.
- **Full round:** 200 plots with 10 treatments each, 2,000 in all.
- **What it gives:** which choices go together, how the story drives them, and rare ideas worth keeping.
- **Its known weakness:** Claude has habits. Treatments will lean towards the same few looks. Counting them shows which, and the weights then push against them.

### Comparing the two

Traditions and techniques found by A and missing from B are gaps. Pairings common in B and absent from film history are either clichés to reduce or good new ideas. A person has to say which.

## 5. Rendering tests

This is the most important part, and the one that keeps the generator honest. An instruction is only useful if Claude can carry it out here.

Three ways of drawing are available on this Mac at no cost:

| Route | Good for | Limits |
|---|---|---|
| **2D in the browser** (used for the first film) | Paper, ink, silhouettes, woodcut, pixel art, cartoons | Every character is drawn by code, so acting is simple |
| **Blender** | Depth, real light and shadow, camera moves, clay-like and low-poly looks | Slower to render. Realistic people are out of reach |
| **The two together** | 3D sets with drawn characters and textures | More work for each film |

The tests:

1. Write one fixed test scene of 15 seconds: two characters, one interior, one exterior, one line of narration, one emotional turn.
2. Render it in every medium, one frame first. Drop or fix the weak ones, then render the full 15 seconds for the rest.
3. Save each working method as a **recipe** in `cinema/recipes/`: code, settings, render time, what it does badly.
4. Test light, lens, camera and transitions on three very different media.
5. Mark every bank entry as *tested*, *possible* or *needs outside tools*. The generator uses tested entries unless you ask for more.

You see the results as a gallery of clips and mark the ones you like. That becomes your weighting.

**Done so far:** steps 1 to 3 for the 18 media in the bank. They use the browser only: 16 draw in 2D, and low-poly and clay use three.js. Blender hasn't been used. Each 15-second clip took between 3 and 22 seconds to render at 960 pixels wide. To render them again:

```
node cinema/tests/render.mjs frames <folder> [media]
node cinema/tests/render.mjs clips <folder> <sound.wav> [media]
```

What the clips do badly: walking is only hinted at, faces barely move, and thin lines in the typewriter, print and blueprint looks get lost on a small screen. Step 4 (light, lens, camera and transitions) is still to do.

A convincing live-action look needs an outside video service, which means an account and a cost for each film. The brief is written so that a version for such a service can be added later.

## 6. On the site

- A **Film** page next to Ink, Script and Banks. The approach is laid out like the script: the brief at the top, then each scene with its shots.
- A palette strip, picture shape and sample frame, so you can judge a look without reading everything. The gallery clips supply the samples.
- Lock, reroll and alternatives for each choice.
- Controls for realism, how far to stray from convention, and rare choices.
- **Copy film brief** and **Download**, giving the single file to hand to Claude.
- The link holds the plot and the film approach together.

## 7. Files

```
cinema/
  codebook.md         how treatments are coded
  cards/              research cards, one per tradition
  treatments/         the corpus
  recipes/            tested ways of rendering each look
  tests/              the test scene and its clips
data/cinema/          the banks
js/engine/film.js     the generator, no browser code
js/engine/brief.js    writes the brief
film.html             the page
```

## 8. Build order

| Phase | Result | Done when |
|---|---|---|
| A. Format | One complete brief written by hand for one plot, and the data format behind it | You read it and say it is what you want to hand over |
| B. First rendering tests | The test scene in 12 media | You have seen the clips and picked favourites |
| C. Small generator | About 15 media, 25 traditions and a few entries in each other bank, with a Film page | 1,000 seeds pass the checks, and a brief copies out in one click |
| D. Trial film | One new film made only from a generated brief | You approve it, and we list what the brief failed to say |
| E. Research | Cards for all traditions, and the pilot treatments | Every card has sources and the codebook is stable |
| F. Full banks | Banks at target size, weights from the corpus, rare choices | Every entry is reachable and marked for how it was tested |
| G. Reading round | 50 briefs read, and 3 more films | The films are clearly different from each other |

The trial film comes before the big research because it shows which instructions matter. Researching 120 traditions first would risk recording the wrong things.

### Risks

- **Films that all look alike underneath.** Different surfaces over the same shots. Camera, editing and performance are therefore banks of equal standing, and phase G checks for it.
- **A look that fights the story.** Allowed once per film, on purpose, and stated in the brief.
- **Instructions too vague to follow.** Every entry carries values such as seconds, sizes and colours, as well as words.
- **Copying living artists.** Banks describe techniques and traditions. They name no living director or studio as something to imitate.
- **Characters that change between shots.** Every brief includes a fixed design sheet for each character.

## 9. Working assumptions

These hold until you change them.

1. **Tools.** Free local tools only.
2. **Variety.** Films as different from each other as possible, not one house look.
3. **Dialogue.** The generator decides, and leans towards a narrator.
4. **Approvals.** Two for each film: style frames with a rough moving version, then the final cut.
