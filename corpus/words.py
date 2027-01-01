# Word study of the plots. Writes corpus/words/: words.json, one file of counts per genre, and a search index.
# Run: python3 corpus/words.py   (on a Mac: corpus/tag.swift uses Apple's language tools for parts of speech and base forms)
import collections as C, concurrent.futures, glob, json, math, os, re, shutil, subprocess, tempfile, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'words')
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', re.sub("['’]", '', s)).encode('ascii', 'ignore').decode().lower()).strip('-')
genres = json.load(open(f'{HERE}/subgenres.json'))

# 1. Every plot, in the order of the genre list. A plot's place in this order is its number in the search index.
plots, catalogue = [], []
for genre, subs in genres.items():
    for sub in subs:
        for pilot in ('', 'pilot/'):
            path = f'{HERE}/{pilot}outlines/{slug(sub)}.jsonl'
            if not os.path.exists(path): continue
            rows = [json.loads(l) for l in open(path) if l.strip()]
            catalogue.append({'genre': genre, 'name': sub, 'file': f'{pilot}outlines/{slug(sub)}.jsonl', 'titles': [o['title'] for o in rows]})
            plots += [(genre, o) for o in rows]
assert len(catalogue) == len(glob.glob(f'{HERE}/outlines/*')) + len(glob.glob(f'{HERE}/pilot/outlines/*')), 'a file of plots has no subgenre'
print(len(plots), 'plots,', len(catalogue), 'files')

# 2. Tag them, eight processes at a time. The title, setting and each person's description count as sentences; names in the cast list don't.
def line(i, o):
    who = [c.partition(',')[2].strip() for c in o['cast']]
    text = '. '.join([o['title'], o['setting']] + [w[0].upper() + w[1:] for w in who if w]) + '. ' + ' '.join(o['points'])
    return f'{i}\t' + re.sub(r'[\s|]+', ' ', text).replace('’', "'")
tmp = tempfile.mkdtemp()
subprocess.run(['swiftc', '-O', f'{HERE}/tag.swift', '-o', f'{tmp}/tag'], check=True)
def tag(k):
    open(f'{tmp}/in{k}', 'w').write('\n'.join(line(i, plots[i][1]) for i in range(k, len(plots), 8)) + '\n')
    subprocess.run([f'{tmp}/tag', f'{tmp}/in{k}', f'{tmp}/out{k}'], check=True)
    return [l.rstrip('\n').split('\t') for l in open(f'{tmp}/out{k}')]
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    tagged = {int(i): [x.rsplit('|', 2) for x in t.split(' ') if x.count('|') == 2] for rows in pool.map(tag, range(8)) for i, t in rows}
shutil.rmtree(tmp)
assert len(tagged) == len(plots)

# 3. Count each word once per base form and part of speech.
KIND = {'Noun': 'noun', 'Verb': 'action', 'Adjective': 'description', 'Adverb': 'manner'}
SMALL = {'Determiner', 'Preposition', 'Conjunction', 'Pronoun', 'Particle'}
verbs, lower, upper = C.Counter(), C.Counter(), C.Counter()
for words in tagged.values():
    for w, lemma, pos in words:
        (upper if w[0].isupper() else lower)[(lemma or w).lower()] += 1
        if pos == 'Verb': verbs[w.lower()] += 1
sorts = {w: k for k, ws in json.load(open(f'{HERE}/kinds.json')).items() if k != 'about' for w in ws.split()}
people = [{w for c in o['cast'] for w in re.findall(r"[\w'-]+", c.partition(',')[0]) if w[0].isupper()} for _, o in plots]

total, found, by_genre, index = C.Counter(), C.Counter(), {g: C.Counter() for g in genres}, C.defaultdict(set)
tokens = 0
for i, (genre, o) in enumerate(plots):
    here, before = C.Counter(), ''
    for w, lemma, pos in tagged[i]:
        w = w.strip("'")
        low, base, kind = w.lower(), (lemma or w), KIND.get(pos, 'small')
        # "Josiah orders Hannah to stop": after a name, a word ending in s that is often a verb is a verb.
        if kind == 'noun' and before in people[i] and w.islower() and low.endswith('s') and verbs[low] > 3: kind = 'action'
        before = w
        if pos == 'Number' or not re.search(r'[^\W\d_]', w) or (len(w) == 1 and low not in 'ai') or w in ('s', 't', 'd', 'll', 're', 've'): continue
        tokens += 1
        if w in people[i] and pos not in SMALL: kind, base = 'name', w
        elif kind == 'noun' and lower[base.lower()] < .3 * (lower[base.lower()] + upper[base.lower()]): kind, base = 'name', w
        else: base = base.lower()
        here[(base, kind)] += 1
        if kind != 'small': index[base.lower()].add(i); index[low].add(i)
    for w in people[i]: index[w.lower()].add(i)
    for key, n in here.items(): total[key] += n; found[key] += 1; by_genre[genre][key] += n

# 4. Nouns seen in 20 or more plots have been sorted by hand into kinds (kinds.json).
def kind_of(key):
    word, kind = key
    return kind if kind != 'noun' else sorts.get(word, 'idea') if found[key] >= 20 else 'rare'
keep = sorted((k for k in total if found[k] >= 2), key=lambda k: (-total[k], k))
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(f'{OUT}/genres'); os.makedirs(f'{OUT}/index')
def write(name, data): json.dump(data, open(f'{OUT}/{name}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
write('words', {'plots': len(plots), 'tokens': tokens, 'different': len(total), 'words': [[k[0], kind_of(k), total[k], found[k]] for k in keep]})
for g, counts in by_genre.items():
    write(f'genres/{slug(g)}', {'tokens': sum(counts.values()), 'counts': [[n, counts[k]] for n, k in enumerate(keep) if counts[k]]})
write('catalogue', catalogue)

# 5. Search index: for each word, the numbers of its plots, as steps from one to the next in base 36. Files are named for the word's first two letters.
def b36(n):
    s = ''
    while True:
        n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if not n: return s
plain = lambda w: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', w.lower()).encode('ascii', 'ignore').decode())
merged = C.defaultdict(set)
for w, ids in index.items():
    if plain(w): merged[plain(w)] |= ids
shards = C.defaultdict(dict)
for w, ids in merged.items():
    last, steps = 0, []
    for i in sorted(ids): steps.append(b36(i - last)); last = i
    shards[w[:2]][w] = ' '.join(steps)
for s, words in shards.items(): write(f'index/{s}', words)
size = lambda p: sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/{p}', recursive=True) if os.path.isfile(f)) / 1e6
print(f'{tokens:,} words, {len(total):,} different, {len(keep):,} kept; words {size("words.json"):.1f} MB, genres {size("genres/*"):.1f} MB, catalogue {size("catalogue.json"):.1f} MB, index {size("index/*"):.1f} MB in {len(shards)} files')
