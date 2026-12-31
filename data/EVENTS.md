# Writing events

An event is one thing that can happen in a plot. The engine picks events whose conditions hold, puts characters in the slots, and changes the story's state. `data/events/core.json` holds the first 176. Read it for form, and to avoid repeating it.

## Form

One event per line in a JSON array:

`{"id":"sports.thrown_match","family":"betrayal","code":"betray","tension":2,"genres":["sports"],"phases":["rising","crisis"],"requires":["trusts(B,A)"],"effects":["-trusts(B,A)"],"opens":["rift(B,A)"],"text":["...","...","..."]}`

- `id`: `<prefix>.<short_name>`, unique. The prefix is the genre id for a genre event (the first one, if it has several), and the family for a general one.
- `family`: arrival, discovery, secret, reflection, deception, rupture, repair, betrayal, conflict, capture, alliance, crime, loss, inquiry, accident, love, bargain, sacrifice, gift, message, journey, work, uncanny. (`twist`, `climax` and `epilogue` have their own rules, below.) An impossible event is always `uncanny`.
- `code`: the closest key of `data/rarity.json`.
- `tension`: 0 (calm) to 3 (life or death), in halves. Spread them: a third at 1 or less, a third around 1.5, a third at 2 or more.
- `phases`: from `setup`, `rising`, `crisis`, `resolution`. Left out, it means setup, rising and crisis. `resolution` comes after the main conflict is settled, so only closing events belong there.
- `genres`: genre ids the event is limited to. Leave out for a general event.
- `kinds`: world kinds it is limited to (`present`, `historical`, `fantasy`, `future`, `mythic`). Seldom needed.
- `from`: the year before which it could not happen, for anything with a telephone, photograph, train, printed newspaper and so on. Prefer wording that needs no year.
- `odd`: `true` for a rare event, one that would surprise a reader who knows the genre well.
- `text`: 3 variants, each a different way for the same event to happen, not a rewording.

## Slots

`{A}` `{B}` `{C}` are characters, `{S}` a secret, `{O}` an object, `{P}` the place. The engine writes a first name for a character, a phrase starting with "that" for a secret ("that Ana cannot read"), "the ..." for an object ({O.bare} leaves out "the"), and "the ..." for the place ("at {P}").

- Every character in `text` is used in every variant, and any character in the conditions is in the text. Use at most three. One-character events are welcome.
- Pronouns are unknown. Never write he, she, him, her or his. Repeat the slot, or word it so that no pronoun is needed. "They" only for two or more people.
- Ages, jobs and relationships are unknown too. Nobody is a mother, a child, a boss or a captain unless the condition says so. Unnamed extras are fine: "a clerk", "the crowd".
- A secret may be anything, such as "that Ana cannot read", so don't show its subject writing a confession, and don't say what kind of secret it is.
- The place is any place in any world, from a temple to a space station. Write "at {P}", and nothing that needs walls, weather, a road or a town. A genre event may assume what its genre always has: a match in sports, a court in legal drama.
- General events must work in any world and century. No money in a named currency, no police, no telephones; "the authorities" is fine.
- An object is unknown: small enough to hold, and nothing else is certain.
- One or two sentences, 10 to 35 words, present tense, British spelling, plain and concrete. Show what happens. No summing up ("nothing will be the same"), no "not X but Y". Original wording.
- No event may tie behaviour to a nationality, religion, gender, disability or skin colour. No sexual content, and no gore.

## Conditions

`requires` lists facts that must hold (`!` for must not). `effects` adds facts (`-` removes one). Use only these:

| Fact | Meaning |
|---|---|
| `trusts(A,B)` `loves(A,B)` `resents(A,B)` `suspects(A,B)` `owes(A,B)` | A's feeling towards B, one way only |
| `kin(A,B)` | They are related. Set it both ways |
| `elder(A,B)` | A is at least 17 years older. Condition only |
| `protagonist(A)` `antagonist(A)` | Condition only |
| `hurt(A)` `captive(A)` `away(A)` | Injured, held, lost or absent. Someone captive or away can't act until freed or found |
| `scarred(A)` | Was hurt at some point. Set by `hurt`, and stays after the wound heals |
| `offstage(A)` | Has not appeared yet. Only for arrivals: require it and remove it |
| `dead(A)` `gone(A)` | Never comes back |
| `about(S,A)` `knows(A,S)` `public(S)` | Secrets. An event with {S} must require `about(S,X)` for someone in it, or `knows` |
| `has(A,O)` `unowned(O)` | An event with {O} must require one of these, unless it only moves the object |
| `mainObject(O)` | Condition only. An event that breaks, loses or gives away an object requires `!mainObject(O)`, because the main conflict may turn on it |

- Trust and resentment are what make a plot hang together. If the text implies a change of feeling, put it in `effects`; if it relies on a feeling, put it in `requires`. An event that needs a friend must require `trusts`; a cruelty between friends must require `resents` or remove `trusts`.
- About half of the events should require something. Too many conditions make an event impossible: two is usual, three the limit.
- The protagonist and antagonist are enemies. Warm events between any two people should require `!resents(A,B)`, or trust. A pair in a romance needs `!kin(A,B)`, `!elder(A,B)` and `!elder(B,A)`.

## Threads

A thread is a question the reader waits on. `opens` starts one and `closes` ends one. Every thread is closed before the plot ends.

Threads that already have closing events, so you can open them freely: `debt(A,B)` A owes B, `burden(A,S)` A knows a secret, `suspicion(A,B)` A suspects B, `marks(A)` a hidden sign A has found, `disguise(A,B)` A half sees through B, `revenge(A,B)` A wants to repay B, `rift(A,B)`, `wound(A)`, `captivity(A)` with `captive(A)`, `absence(A)` with `away(A)`, `testimony(A)`, `romance(A,B)`, `temptation(A)`, `warning(A)`, `promise(A,B)`, `haunting(A)` something impossible.

You may add threads, and good ones make a genre feel like itself: `injury_doubt(A)` in sports, `verdict(A)` in legal drama. Name each `<word>(A)` or `<word>(A,B)`, starting with your prefix: `sports_place(A)`. Each new thread needs:

- at least one event that opens it;
- at least two events that close it in different ways, both with `crisis` and `resolution` in `phases`, and at least one of them with no `requires`. A closer opens nothing.

New closers for the existing threads are welcome too.

## Twists

`family` `twist`, `code` starting `twist:`. A twist changes what an earlier scene meant. It has `plant`: 2 clues, each a full sentence with only characters (and {O}) in the twist, innocent when first read. Phases can be left out.

## Climaxes and epilogues

Copy the form of the existing ones. A climax has `phases` `["climax"]`, `conflict`-thread in `closes`, and `outcome`: `win`, `lose` or `mixed` for the protagonist. An epilogue has `phases` `["epilogue"]`, reads well as the last lines of a story, and is about {A}.

## Subplots: `data/arcs.json`

A subplot is a small story of its own that runs beside the main one, with the same two or three people throughout.

`{"id":"borrowed_boat","label":"The borrowed boat","family":"repair","requires":["trusts(X,Y)"],"guard":["resents(X,Y)"],"beats":[{"tension":0.5,"text":["...","..."]}],"endings":[{"tension":1,"requires":["..."],"effects":["..."],"text":["...","..."]}]}`

- `label`: names the subplot for a reader, 3 to 6 words, starting with "The". `family` as above: it decides which genres use the subplot. `genres`, `kinds` and `from` as above, seldom needed.
- `{X}`, `{Y}` and at most `{Z}` are the characters; {X} carries the subplot. No {S}, {O} or {P}: a subplot brings its own things, and names them ("a blue kite", "the wager about the bridge").
- `requires`: how they must stand at the start of the plot. Almost everyone starts as strangers with no feelings, so use `!resents(X,Y)`, `!kin(X,Y)`, `!elder(X,Y)`, or `elder(X,Y)` for an older person and a younger one, and hardly anything else. `effects` on a beat can add facts as it goes.
- `beats`: 3 to 5, in order. Each moves the subplot on: a small want, a complication, a turn. A reader who sees them four scenes apart must follow, so each one names the thing at stake again.
- `endings`: 2 or 3 that differ in outcome, such as one warm, one sad, one odd. At least one has no `requires`. Each makes sense after the last beat, whatever has happened in the main story.
- Each beat and ending has 2 texts that tell the same facts in a different way. Any text must fit with any text of the other beats.
- `guard`: facts the main story may not add while the subplot runs, because they would spoil it: `resents(X,Y)`, or `-trusts(X,Y)` for one it may not remove, or a thread such as `romance(X,Y)`.
- Stakes are smaller and more particular than the main plot, and often funny or tender. Nobody dies, is captured or goes away. The rules on pronouns, unknown jobs and any world and century hold here too.

## Conversation moves: `data/moves.json`

A move is one turn in a conversation, from speaker {A} to listener {B}. `acts` lists the kinds of turn and what may follow each. A move carries out one act:

`{"id":"press.debt","act":"press","thread":"debt(B,A)","effects":["resents(B,A)"],"text":"{A} names the sum, to the last coin."}`

- `text`: one sentence, 4 to 20 words, present tense. It says what the speaker does or says in reported speech, and suits any world. It uses {A}, and {B} if needed; {C} is someone who is not there, {S} a secret, {O} an object, {P} the place.
- `requires` and `effects` as for events, `thread` an open thread the move is about. It stays open. A move with `requires` or `thread` is favoured when it fits, because it belongs to this story.
- The move must make sense after any act that leads to it, and before any that follows. "{A} denies it" follows an accusation of any kind.
- An effect is something that talk can do: `knows(B,S)`, `trusts(B,A)`, `suspects(B,A)`, `resents(B,A)`, `-suspects(B,A)`, `owes(A,B)`, or handing over an object.

## Check

`node data/check-events.js data/events/<file>.json`
