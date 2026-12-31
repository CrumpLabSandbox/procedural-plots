# Sources

Every bank in `data/` was written for this project, except the ones listed here.

| Bank | Source | Licence | Built by |
|---|---|---|---|
| `names.json` | [Wikidata](https://www.wikidata.org/), through the [QLever](https://qlever.dev/) query service, December 2026 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `sources/names.py` |
| `jobs.json` | [O*NET 30.2 Database](https://www.onetcenter.org/database.html), Alternate Titles | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `sources/jobs.py`, from the titles in `sources/jobs-keep.txt` |

## Notes

**Names.** First and last names are counted among people with an entry in Wikidata, by country of citizenship. Names borne by only one person there are left out. People with entries aren't a fair sample of a country, so the order runs from common to rare only roughly, and small countries have short lists. Countries with too few names are missing.

**Jobs.** This project includes information from the [O*NET 30.2 Database](https://www.onetcenter.org/database.html) by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) licence. O*NET® is a trademark of USDOL/ETA. The information has been modified: a selection of job titles was made, put in lower case and grouped by field. USDOL/ETA has not approved, endorsed or tested these modifications.

**Historical worlds.** `worlds/historical.json` was written for this project from general knowledge and not checked against sources. It is meant for fiction. The jobs listed for societies that left no written records are inferred.

**The designs.** Ascent, Threads and Paper Theatre in `designs/` load [three.js](https://threejs.org/) 0.160.0 from jsDelivr, under the [MIT licence](https://github.com/mrdoob/three.js/blob/r160/LICENSE). These, Title Sequence and the site itself load typefaces from [Google Fonts](https://fonts.google.com/). The pictures are made by the code in `designs/` and `js/ink.js`.

**The film.** The narration in `movie/` is made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open speech model under the [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) licence, run locally. It is a synthetic voice. The drawings and music are made by the code in `movie/`. The line in the test clips in `cinema/tests/` is made with the same voice, their background sound is generated noise, and their pictures are drawn by the code in `cinema/recipes/`.

**Real people in the corpus.** The outlines in `corpus/outlines/biographical-fiction.jsonl` are fiction about real historical people, all of them long dead. They mix remembered facts with invented scenes and minor characters, and nothing in them was checked against sources.
