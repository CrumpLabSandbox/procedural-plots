# Corpus report

24,775 invented plots in 991 subgenres and 40 genres: 24,525 from the full round and 250 from the [pilot](pilot/REPORT.md). The outlines are in `corpus/outlines/`, and the rules for coding them are in `corpus/CODEBOOK.md`.

- **Coded in full:** 4,174 plots (four per subgenre, plus the pilot), with 43,573 plot points.
- **Searched for rare events:** every outline in the full round. That gave 13,352 rare events, all but one of them different.

## What usually happens

| Plot point | Share of plots |
|---|---|
| Someone finds out the truth | 49% |
| Someone explains | 40% |
| Deception | 34% |
| A bargain | 32% |
| Persuasion | 31% |
| A refusal | 30% |
| A confession | 29% |

The commonest steps are from evidence to truth, from explanation to truth, and from truth to confession. Plots most often open on everyday life (12%) or on someone taking on a task (11%), and most often close on something being settled (18%).

| Ending | Share | | Twist | Share |
|---|---|---|---|---|
| Win | 35% | | None | 65% |
| Something better than the goal | 23% | | Who someone is | 5% |
| Win at a cost | 21% | | Who did it | 4% |
| Mixed | 12% | | How the world works | 4% |
| Lose | 7% | | Why they did it | 3% |
| Reversal | 2% | | | |
| Open | 1% | | | |

## Was it big enough?

For kinds of event, yes. All 72 codes had turned up within about 200 plots, though the list was fixed in advance, so this only shows that none is very rare. Just 3% of plot points fitted no code.

For what follows what, no. New kinds of step were still appearing at the end:

| Plots coded | Kinds of step seen |
|---|---|
| 250 | 1,459 |
| 500 | 2,215 |
| 1,000 | 3,065 |
| 2,500 | 4,098 |
| 4,174 | 4,535 |

Of those, 737 were seen only once. The weights lean on the common steps, which are well measured.

The rare events are what the large round was for, and they hardly repeat at all.

## How the generator uses it

- `data/weights.json` holds what follows what, and `data/rarity.json` holds how rare each kind of event is. The generator uses the first beside its hand-set weights, and the second for the rare-events control.
- 480 rare events, 12 for each genre, were developed from the corpus into `data/events/odd-1.json` and `odd-2.json`. With the older ones, the bank has 650 odd events.
- At the default setting, about half of plots contain an odd event. With the control at its highest, all of them do, with six on average.

## Limits

- One model wrote the plots and coded them. The figures show its habits, not how published fiction works. The kind endings are one of those habits.
- Nine of the 1,000 subgenres are missing, because a safety filter stopped their writers: magical school, hard science fiction, animal bridegroom, creation story, defector story, bank robbery, later-in-life romance, fantasy of manners and biopunk. The generator still offers them, and uses their genre's figures.
- Most of the rare events are still only in the corpus.
- The categories haven't been compared with Propp, Polti or *Plotto*, and no human-written plots have been coded.
