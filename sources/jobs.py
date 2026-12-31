"""Build data/jobs.json, present-day jobs by field, from O*NET (CC BY 4.0): python3 sources/jobs.py

Keeps the O*NET titles listed in sources/jobs-keep.txt, which was made by reading
through a selection of short, plain titles and leaving out those that read badly in
a story.
"""
import collections, csv, io, json, pathlib, urllib.parse, urllib.request

VERSION = '30_2'
URL = f'https://www.onetcenter.org/dl_files/database/db_{VERSION}_text/' + urllib.parse.quote('Alternate Titles.txt')
FIELDS = {
    '11': 'management', '13': 'business', '15': 'computing', '17': 'engineering', '19': 'science', '21': 'community', '23': 'law',
    '25': 'education', '27': 'arts and media', '29': 'medicine', '31': 'care', '33': 'protection', '35': 'food', '37': 'cleaning and grounds',
    '39': 'personal service', '41': 'sales', '43': 'office', '45': 'farming', '47': 'construction', '49': 'repair', '51': 'production',
    '53': 'transport', '55': 'military',
}
here = pathlib.Path(__file__).parent
keep = set((here / 'jobs-keep.txt').read_text().split('\n')) - {''}

with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'procedural-plots/0.1'}), timeout=120) as r:
    rows = csv.DictReader(io.StringIO(r.read().decode()), delimiter='\t')
    fields = {}
    for row in sorted(rows, key=lambda r: r['O*NET-SOC Code']):
        title = row['Alternate Title'].strip().lower()
        if title in keep: fields.setdefault(title, FIELDS[row['O*NET-SOC Code'][:2]])

jobs = collections.defaultdict(list)
for title, field in fields.items(): jobs[field].append(title)

out = here.parent / 'data/jobs.json'
out.write_text('{\n' + ',\n'.join(f'{json.dumps(f)}:{json.dumps(sorted(t), separators=(",", ":"))}' for f, t in jobs.items()) + '\n}\n')
print(len(fields), 'jobs in', len(jobs), 'fields,', out.stat().st_size, 'bytes')
