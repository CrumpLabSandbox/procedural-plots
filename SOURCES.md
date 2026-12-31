# Sources

Every bank in `data/` was written for this project, except the ones listed here.

| Bank | Source | Licence | Built by |
|---|---|---|---|
| `names.json` | [Wikidata](https://www.wikidata.org/), through the [QLever](https://qlever.dev/) query service, December 2026 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `sources/names.py` |

## Notes

**Names.** First and last names are counted among people with an entry in Wikidata, by country of citizenship. Names borne by only one person there are left out. People with entries aren't a fair sample of a country, so the order runs from common to rare only roughly, and small countries have short lists. Countries with too few names are missing.

**Historical worlds.** `worlds/historical.json` was written for this project from general knowledge and not checked against sources. It is meant for fiction. The jobs listed for societies that left no written records are inferred.
