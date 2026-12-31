"""Build data/names.json from Wikidata (CC0): python3 sources/names.py

Counts first and last names among people of each present-day country, through
the QLever query service. Names borne by only one person are left out, so no
entry points to an individual.
"""
import collections, csv, io, json, pathlib, re, unicodedata, urllib.parse, urllib.request

URL = 'https://qlever.dev/api/wikidata'
AGENT = 'procedural-plots/0.1 (https://github.com/CrumpLabSandbox/procedural-plots)'
PREFIXES = '''PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
'''
GENDERS = {'Q11879590': 'she', 'Q12308941': 'he', 'Q3409032': 'any'}
MIN_NAMES = 25      # a country needs this many first names and last names
MIN_LIFT = 0.5      # drop a name that is under half as common here as in the world
MAX_LAST = 2500     # last names kept per country, most common first
HISTORICAL = {'Kingdom of Great Britain', 'Kingdom of Romania', 'Polish–Lithuanian Commonwealth', 'Russian Empire'}  # tagged as present states
RENAME = {"People's Republic of China": 'China', 'Kingdom of the Netherlands': 'Netherlands', 'Kingdom of Denmark': 'Denmark', 'Turkey': 'Türkiye'}

def query(text):
    data = urllib.parse.urlencode({'query': PREFIXES + text}).encode()
    request = urllib.request.Request(URL, data, {'User-Agent': AGENT, 'Accept': 'text/csv'})
    with urllib.request.urlopen(request, timeout=300) as r:
        rows = list(csv.DictReader(io.StringIO(r.read().decode())))
    return [{k: v.rsplit('/', 1)[-1] if v.startswith('http://www.wikidata.org/') else v for k, v in row.items()} for row in rows]

def people(prop):
    return query(f'''SELECT ?country ?name ?label (COUNT(?p) AS ?c) WHERE {{
      ?p wdt:P27 ?country . ?p wdt:{prop} ?name . ?name rdfs:label ?label . FILTER(LANG(?label)="en")
    }} GROUP BY ?country ?name ?label HAVING(COUNT(?p)>=2)''')

def usable(name):
    return (2 <= len(name) <= 18 and name.count(' ') <= 1 and name[0].isupper()
            and re.fullmatch(r"[^\W\d_]+(?:[ '’-][^\W\d_]+)*", name)
            and all(unicodedata.name(c, '').startswith('LATIN') for c in name if c.isalpha()))

def by_country(rows, countries):
    """{country: {label: (count, name id)}}, most common first, without names foreign to the country."""
    here = collections.defaultdict(dict)
    for r in rows:
        if r['country'] in countries and usable(r['label']):
            old = here[countries[r['country']]].get(r['label'], (0, None))
            count = int(r['c'])
            here[countries[r['country']]][r['label']] = (old[0] + count, r['name'] if count > old[0] else old[1])
    world = collections.Counter()
    for names in here.values():
        for label, (count, _) in names.items(): world[label] += count
    everyone = sum(world.values())
    for country, names in here.items():
        total = sum(c for c, _ in names.values())
        kept = {l: v for l, v in names.items() if v[0] / total >= MIN_LIFT * world[l] / everyone}
        here[country] = dict(sorted(kept.items(), key=lambda kv: (-kv[1][0], kv[0])))
    return here

# The engine makes feminine forms itself, so keep only the masculine one where both exist.
FEMININE = [('ova', 'ov'), ('eva', 'ev'), ('ina', 'in'), ('ska', 'ski'), ('ska', 'sky'), ('cka', 'cki'), ('skaya', 'sky'), ('ská', 'ský'), ('cká', 'cký'), ('ová', ''), ('á', 'ý'), ('ová', 'a'), ('ina', 'yn')]
SLAVIC = {'Poland', 'Russia', 'Ukraine', 'Belarus', 'Bulgaria', 'North Macedonia', 'Kazakhstan', 'Kyrgyzstan', 'Uzbekistan', 'Czech Republic', 'Slovakia'}

def masculine(names, country):
    if country not in SLAVIC: return names
    known = set(names)
    return [n for n in names if not n.endswith(('ová', 'skaya', 'ská', 'cká')) and
            not any(n.endswith(f) and n[:-len(f)] + m in known for f, m in FEMININE)]

countries = {r['country']: RENAME.get(r['label'], r['label']) for r in query('''SELECT ?country ?label WHERE {
  ?country wdt:P31 wd:Q3624078 . ?country rdfs:label ?label . FILTER(LANG(?label)="en") }''') if r['label'] not in HISTORICAL}
gender = collections.defaultdict(set)
for r in query('SELECT ?name ?type WHERE { VALUES ?type { %s } ?name wdt:P31 ?type }' % ' '.join('wd:' + g for g in GENDERS)):
    gender[r['name']].add(GENDERS[r['type']])

firsts, lasts = by_country(people('P735'), countries), by_country(people('P734'), countries)
bank = []
for country in sorted(set(firsts) & set(lasts)):
    first = {'she': [], 'he': [], 'any': []}
    for label, (_, name) in firsts[country].items():
        g = gender[name]
        if g: first[next(iter(g)) if len(g) == 1 else 'any'].append(label)
    last = masculine(list(lasts[country]), country)[:MAX_LAST]
    if min(len(first['she']) + len(first['any']), len(first['he']) + len(first['any'])) >= 10 and sum(map(len, first.values())) >= MIN_NAMES and len(last) >= MIN_NAMES:
        bank.append({'origin': country, 'first': first, 'last': last})

out = pathlib.Path(__file__).parent.parent / 'data/names.json'
out.write_text('[\n' + ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in bank) + '\n]\n')
f = {n for b in bank for k in b['first'].values() for n in k}
l = {n for b in bank for n in b['last']}
print(len(bank), 'countries,', len(f), 'first names,', len(l), 'last names,', out.stat().st_size, 'bytes')
