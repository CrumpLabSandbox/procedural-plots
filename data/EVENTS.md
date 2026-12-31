# Writing events

An event is one thing that can happen in a plot. The engine picks events whose conditions hold, puts characters in the slots, and changes the story's state. `data/events/core.json` holds the first 176. Read it for form, and to avoid repeating it.

## Form

One event per line in a JSON array:

`{"id":"sports.thrown_match","family":"betrayal","code":"betray","tension":2,"genres":["sports"],"phases":["rising","crisis"],"requires":["trusts(B,A)"],"effects":["-trusts(B,A)"],"opens":["rift(B,A)"],"text":["...","...","..."]}`

- `id`: `<prefix>.<short_name>`, unique. The prefix is the genre id for a genre event, and the family for a general one.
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
| `offstage(A)` | Has not appeared yet. Only for arrivals: require it and remove it |
| `dead(A)` `gone(A)` | Never comes back |
| `about(S,A)` `knows(A,S)` `public(S)` | Secrets. An event with {S} must require `about(S,X)` for someone in it, or `knows` |
| `has(A,O)` `unowned(O)` | An event with {O} must require one of these, unless it only moves the object |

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

## Check

`node data/check-events.js data/events/<file>.json`
