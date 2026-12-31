# Coding brief

Read `corpus/CODEBOOK.md`, then code each outline file you are given: one line of codes per outline, in the format at the end of the codebook. Write `corpus/coded/<slug>.jsonl`.

- Code every point by your own reading, following the codebook literally. Don't use keyword scripts.
- Use `other: a few words` when no code really fits. Those notes are how new kinds of event get found, so don't force a fit.
- Open nothing else in the repository, including other coded files.
- Check with `node corpus/agree.js corpus/coded/<slug>.jsonl` and fix any problems.

## Full round

Full coding is done for outlines 05, 10, 15 and 20 of each subgenre. For the other 21, read the outline and record only its least expected event.

- `corpus/coded/<slug>.jsonl`: the four fully coded outlines, with the `rare` field left out.
- `corpus/rare/<slug>.jsonl`: all 25 outlines, one line each, `{"id": "...", "rare": "..."}`. `rare` follows the codebook's description. Leave it as `""` when nothing in the plot is unusual. Expect that to be common: being well told, or having an unusual setting, isn't enough. Ask whether you would be surprised to meet this event in ten other stories of any kind.
- In speculative genres, record an event, not the premise. "A town where it never rains" is a premise; "a town sues the clouds" is an event.
- `twist` counts a reveal at any point in the plot. If the main character is unclear, use the first cast member.
