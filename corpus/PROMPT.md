# Outline-writing brief (full round)

Write 25 plot outlines for each subgenre you are given. They will be analysed to find out what kinds of things happen in stories, so write the stories you would naturally write. Don't try to fill a list of categories.

Don't open anything else in this repository, including `data/` and other outline files. Those would shape what you write.

## Format

One file per subgenre: `corpus/outlines/<slug>.jsonl`, with one JSON object per line and exactly these keys:

- `id`: `<slug>-01` to `<slug>-25`
- `title`
- `setting`: place and time, one phrase
- `cast`: 3 to 6 strings, each `Name, who they are`
- `points`: 7 to 11 strings and never 12, in story order. Each is one plot point: one sentence in which something happens or changes. Include the ending.

`points` total 120 to 200 words per outline. Aim for about 150.

## Rules

- Say concretely what happens and who does it. Write "Ines burns the will", not "tensions rise". State twists and endings outright.
- Don't label points ("Twist:", "Climax:").
- Before each outline, look at the ones already in your file. Use a different premise, setting, main conflict and set of names, and a different kind of ending from the last few. Don't reuse a first name within a file. Relatives in one outline may share a surname. Unnamed or collective characters, such as "the Sleepers", are fine.
- Choose names that fit the place, period and family. The pilot leaned on these, so leave them out: Marsh, Voss, Finch, Vane, Quill, Pruitt, Pike, Achterberg, Philippa, Moira, Kenji.
- Vary the endings: some good, some bad, some mixed, and some without a twist.
- Stay recognisably inside the subgenre.
- Use no real living people and no characters or plots from existing works. Traditional motifs are fine in folklore and myth, but don't retell a known tale.
- Don't retell a real event from living memory (about 1930 on), such as a particular disaster, crime, trial or scandal, even with the names changed. Survivors and families are real people. A general situation is fine if its particulars are invented.
- Write the outlines yourself. Don't use a script to combine parts.

In `cast`, write names in the order their owner would, without a rank or title. The checker reads the first word as the given name, so it may report a repeated family name where that comes first. Ignore the report if the given names differ, and say so when you finish.

Check your files with `node corpus/check.js corpus/outlines/<slug>.jsonl` and fix anything it reports.
