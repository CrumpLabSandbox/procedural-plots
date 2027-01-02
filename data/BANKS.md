# Writing the banks

The authored banks are plain JSON. The engine drops their entries into sentences, so the form of each entry matters.

## General rules

- Original wording. Nothing quoted from a book, film or game, no brand names, no real living people.
- British spelling, plain words, concrete detail. Prefer a thing you can see to an idea.
- Every entry different in kind, not a reworded neighbour. After each hundred, look back and vary.
- No stereotypes: no trait, job or crime tied to a nationality, religion, gender, disability or skin colour. Looks describe a person without ranking them.
- Mix light and dark, everyday and odd: roughly six ordinary entries to three striking ones to one very strange one.

## `worlds/<file>.json`

An array of worlds, one per line. A world is a time and kind of place that several plots could share.

`{"id":"tang_changan","label":"Tang dynasty China","kind":"historical","settings":[...],"places":[...],"jobs":[...]}`

- `id`: lower case with underscores, unique. `kind`: `present`, `historical`, `fantasy`, `future` or `mythic`.
- `label` completes "a story set in ___".
- `settings`: 6. Each completes "in ___": "a canal town in flood". Specific, with an article, no proper names unless historical.
- `places`: 14. Each completes "They meet at ___" and starts with "the": "the ferry landing". Mix public, private, indoor, outdoor, high, low.
- `jobs`: 16. Lower case, no article, no gendered forms where a plain one exists. High and low status, and jobs people really had (or, in invented worlds, would need).
- Historical worlds are accurate: no job, building or thing that did not exist there and then. Leave out a doubtful one. Cover the whole world, not mostly Europe. Peoples are written as people with ordinary lives, not as scenery or victims.

## `people.json`

- `traits`: pairs of opposites, `["brave","timid"]`, each word or short phrase fitting "a ___ baker" and "she is ___". Both sides about equally specific. No medical or diagnostic words, no insults.
- `wants` completes "wants ___": "to be forgiven". `fears` completes "fears ___": "deep water".
- `wounds` completes "years ago, ___", with {X} as the person: "{X} left a brother behind at a border".
- `beliefs`, the lie a person lives by, completes "believes that ___": "love has to be earned".
- `lines`, the thing they will not do, completes "will never ___": "break a promise to a child".
- `habits` completes "___": "counts stairs" (present tense, no subject, no "his" or "her": use {their}, {them}, {they} where needed).
- `looks` completes "has ___": "a scar through one eyebrow".
- `skills` completes "is good at ___": "reading upside down".
- `speech` completes "___": "speaks in short sentences".
- `tells`, what they do under stress, same form as habits.
- `possessions` completes "always carries ___": "a dead radio".
- `reputations` completes "is known for ___": "a wedding that ended in court".

## `voices.json`

How each character sounds. `speech` in `people.json` is what they tend to say, and this is the voice they say it in. Every line in a plot is spoken in English.

- `accents`: for each origin in `names.json`, one or more accents, each completing "speaks English with ___": "a Glaswegian accent". Name a place or a language, never a quality such as "funny" or "thick". The generator adds "strong" or "slight".
- `pitch`: completes "the voice is ___", with a weight for each pronoun and a `level`, low or high.
- `texture`: completes "the voice is ___": "gravelly". `from` and `to` are ages, `for` is a pronoun, and `not` is a level of pitch it would contradict.
- `pace` completes "speaks ___". `manner` completes "sounds ___". `rhythm` and `sound` complete "___", as habits do. `rhythm` goes into the description, and `sound` is for now and then.
- `when`: for each feeling, completes "when angry, ___". It is about sound, not words or gestures, so that an actor or a speech model can follow it.

## `things.json`

- `objects`: starts with "a" or "an" and reads well after "the" once that is removed: "a ledger with a missing page". Small enough to hand over, steal or hide. `moreObjects` is the same, added later and kept apart so that links made before version 9 still give the same plots. Run `node corpus/fit.js` after changing either list.
- `themes`: completes "a story about ___". Each also needs a line in `themes.json`, giving the one or two corpus themes (`corpus/THEMES.md`) it belongs to, or none. `tones`: one adjective.
- `narrators`: completes "told by ___": "a neighbour who saw half of it".
- `weathers`: completes "___.", a short sentence for a scene: "Fog has come up off the river".
- `sounds`: completes "Somewhere, ___": "a generator coughs and stops".
- `secrets`: completes "the secret ___", starts with "that {X}": "that {X} cannot read".
- `uncanny`: the weathers, sounds and secrets that could not happen in the real world. Only fantasy, mythic, science fiction and horror plots use them.

`eras.json` gives each world a year, and gives a year to any entry that would jar in an ancient or medieval world. A plot leaves out anything newer than its world. Worlds that had no contact with Europe or Asia have the year 50, whatever their date, because the entries are dated by when things appeared there.

## `genres.json`

Each of the 40 genres has weights for worlds, event families, conflicts, structures and endings, and lists its 25 subgenres. An event family left out weighs 1, and 0 bans it. `subgenreWorlds` ties a subgenre to certain worlds or kinds of world, and `subgenreFamilies` changes its family weights.

## `more/`

Everything added in version 10. It is kept apart so that links made earlier still give the same plots, and the engine adds it to the banks above for new ones. Add new entries here, not to the older files, and raise `VERSION` in `js/engine/generate.js` if plots from saved links would change.

- `lists.json`: more of the lists in `people.json` and `things.json`, in the same forms, with years for `eras.json`. `uncanny` also covers character details and objects here.
- `conflicts.json`: 90 main conflicts, each with eight events: an opening, two steps while things get harder, two at the crisis and three endings (win, lose, mixed). `thread` must be a name that no other event opens or closes, or something unrelated could end the story. `third` names the part played by C, and `genres` gives the conflict's weight in each genre where it belongs.
- `structures.json`: 46 story structures, with their weights in each genre.
- `events.json`: 36 events about objects changing hands.
- `moves.json`: 1,250 conversation moves and 15 new kinds of move. A move can name a detail of either speaker, such as `{A.skill}` or `{B.fear}`. Each detail comes up at most once in a plot.

Secrets and character lists can use {their}, {them} and {they}. Follow {they} only with a verb that suits every pronoun, such as "would" or "had".

Each list is unique within itself, ignoring case and a leading article.

## `more/titles.json`

- `conflicts`: about 16 titles for each main conflict, lower case except for names. Each fits every plot with that conflict, whoever is in it and however it ends. No title says how the story ends, or the sex of anybody.
- `object` and `place`: titles for an object that the scenes keep coming back to, and for the place of the climax.
- Slots: {A}, {B}, {C} and {V} are first names, {AL} and {BL} last names, {O} an object without its article, and {P} a place with its article. A title whose slots can't be filled is left out.
- `since`: the earliest year for a title that would be out of place before it.
