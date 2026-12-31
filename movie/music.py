"""Makes the film's sound: music, and the narration laid over it.

    python music.py <folder of narration> <shots.json> <out.wav>

shots.json is what `node shots.mjs` prints. Everything is synthesised here; there are no samples.
"""
import json, sys
import numpy as np
import soundfile as sf

RATE, BEAT = 48000, 0.75
voices, shots_file, out = sys.argv[1:]
shots = json.load(open(shots_file))
total = shots[-1]['end']
N = int((total + 1) * RATE)
music, rng = np.zeros((N, 2)), np.random.default_rng(7)
at = {s['id']: s for s in shots}
start = lambda i: at[i]['start']
line = lambda i: at[i]['start'] + at[i].get('voice', 0)

hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(sound, t, gain=1.0, pan=0.0):
    i = int(t * RATE)
    if i < 0: sound, i = sound[-i:], 0
    sound = sound[:max(0, N - i)]
    music[i:i + len(sound), 0] += sound * gain * np.cos((pan + 1) * np.pi / 4)
    music[i:i + len(sound), 1] += sound * gain * np.sin((pan + 1) * np.pi / 4)

def pluck(m, length=2.2, bright=.5):
    """A plucked string: a burst of noise going round a short loop that dulls it."""
    f, n = hz(m), int(length * RATE)
    p = max(2, int(RATE / f))
    row = rng.uniform(-1, 1, p)
    for _ in range(int(4 * (1 - bright)) + 1): row = (row + np.roll(row, 1)) / 2
    row -= row.mean()
    rows = []
    for _ in range(n // p + 1):
        rows.append(row)
        row = .997 * (.5 * row + .5 * np.roll(row, 1))
    y = np.concatenate(rows)[:n]
    y /= max(1e-6, np.abs(y).max())
    y[-2000:] *= np.linspace(1, 0, 2000)
    return y

def envelope(n, a, r):
    e = np.ones(n); a, r = int(a * RATE), int(r * RATE)
    a, r = min(a, n // 2), min(r, n // 2)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[n - r:] = np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e

def hum(m, length, voices=5, a=.18, r=.5):
    """People humming: a few slightly different voices, soft and closed-mouthed."""
    n = int(length * RATE); t = np.arange(n) / RATE; y = np.zeros(n)
    for _ in range(voices):
        f = hz(m) * 2 ** (rng.normal(0, 7) / 1200)
        wob = 1 + .004 * np.sin(2 * np.pi * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6)) * np.clip(t / .5, 0, 1)
        phase = 2 * np.pi * np.cumsum(f * wob) / RATE + rng.uniform(0, 6)
        late = int(rng.uniform(0, .05) * RATE)
        v = sum(g * np.sin(k * phase) for k, g in ((1, 1), (2, .42), (3, .16), (4, .05)))
        y += np.concatenate([np.zeros(late), v])[:n]
    return y / voices * envelope(n, a, r)

def pad(m, length, a=1.4, r=1.8):
    n = int(length * RATE); t = np.arange(n) / RATE; y = np.zeros(n)
    for c in (-6, 0, 7):
        f = hz(m) * 2 ** (c / 1200)
        y += sum(np.sin(2 * np.pi * f * k * t + c + k) / k ** 2.2 for k in (1, 2, 3, 4))
    return y / 3 * envelope(n, a, r)

def thump(length=.5, f=62):
    t = np.arange(int(length * RATE)) / RATE
    return np.sin(2 * np.pi * (f * t + 34 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 9)

def knock():
    """Brick on brick."""
    t = np.arange(int(.12 * RATE)) / RATE
    return (np.sin(2 * np.pi * 760 * t) + .6 * np.sin(2 * np.pi * 1230 * t) + .4 * rng.normal(0, 1, len(t))) * np.exp(-t * 55)

def noise(length, low, high, a=.4, r=.8):
    n = int(length * RATE); spec = np.fft.rfft(rng.normal(0, 1, n)); f = np.fft.rfftfreq(n, 1 / RATE)
    spec *= np.exp(-(f / high) ** 2) * (1 - np.exp(-(f / low) ** 2))
    y = np.fft.irfft(spec, n)
    return y / np.abs(y).max() * envelope(n, a, r)

# The song. It is in D dorian, two bars of four, as [beat, length, note].
SONG = [(0, 1, 62), (1, 1, 65), (2, 1.5, 67), (3.5, .5, 65), (4, 1, 69), (5, 1, 67), (6, 2, 62)]
ANSWER = [(0, 1, 69), (1, 1, 72), (2, 1.5, 71), (3.5, .5, 67), (4, 1, 69), (5, 1, 65), (6, 2, 62)]
CHORDS = [[50, 57, 62, 65], [48, 55, 60, 64], [43, 55, 59, 62], [50, 57, 62, 69]]
MINOR = [[50, 57, 60, 65], [46, 53, 58, 62], [45, 52, 57, 60], [50, 57, 62, 65]]

def pads(a, b, chords, gain, each=6.0):
    t, i = a, 0
    while t < b - 1:
        length = min(each, b - t)
        for k, m in enumerate(chords[i % len(chords)]): put(pad(m, length + 1.6), t, gain, (k - 1.5) * .35)
        t += each; i += 1

def picking(a, b, chords, gain, step=BEAT / 2, up=12, every=16, hits=(1, 0, 1, 1, 0, 1, 1, 0)):
    i, t = 0, a
    while t < b - .4:
        c = chords[i // every % len(chords)]
        if hits[i % len(hits)]: put(pluck(c[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + up, 1.8, .35), t, gain * rng.uniform(.75, 1), .5 * np.sin(i))
        if i % every == 0: put(pluck(c[0], 3, .2), t, gain * 1.2)
        i += 1; t += step

def song(t, parts, play, gain, beat=BEAT):
    for part in parts:
        for b, length, m in part: play(m, t + b * beat, length * beat, gain)
        t += 8 * beat

string = lambda up=0: lambda m, t, d, g: put(pluck(m + up, max(1.4, d + .8), .45), t, g, .2)
def choir(voices, low=True):
    def play(m, t, d, g):
        put(hum(m - 12, d + .25, voices), t, g, -.35)
        put(hum(m, d + .25, voices), t, g * .55, .35)
        if low: put(hum(m - 24 if m > 66 else m - 19, d + .25, voices), t, g * .5, 0)
    return play

fall = lambda t, notes, g: [put(pluck(m, 2, .6), t + i * .14, g) for i, m in enumerate(notes)]

# Prologue: the song on strings, coming apart as the word does.
put(noise(12, 80, 500, 3, 3), 0, .02)
pads(0, start('title'), CHORDS, .02)
song(.5, [SONG], string(12), .16)
fall(line('broke-0') + 2.2, [74, 73, 68, 63, 61, 54], .14)
picking(start('broke-1'), start('title') - 1, MINOR, .06)
put(pluck(86, 1.2, .8), line('broke-1') + 2.9, .1)  # the fish
t = start('title')
pads(t, t + 6.5, [[50, 57, 62, 69, 74]], .035, 7)
song(t + .3, [[(0, 1, 62), (1, 1, 65), (2, 1.5, 67), (3.5, .5, 65), (4, 3, 69)]], string(12), .2, .55)

# Marcos, the vat and the cook: light picking, with a low note for each crack.
picking(start('crack-0') + .3, start('crack-1'), CHORDS, .085)
pads(start('crack-1'), start('crack-3'), MINOR, .024)
for i in ('crack-1', 'crack-2'): put(pluck(38, 4, .15), line(i) + 1.6, .22); put(noise(.7, 900, 5000, .01, .6), line(i) + 1.6, .03)
picking(start('crack-3') + .2, start('key-1'), CHORDS, .085)
pads(start('key-1'), start('key-2'), MINOR, .024)
picking(start('key-2') + .2, start('troll-0') - .8, MINOR, .07, hits=(1, 0, 0, 1, 0, 0, 1, 0))

# The troll: low plucks, then the song as Marcos remembers it, with the bricks passing.
picking(start('troll-0') + .2, start('troll-2') - .3, [[38, 45, 50, 53], [36, 43, 48, 52]], .11, BEAT, 0)
t = line('troll-2') + 2.4
song(t, [SONG], lambda m, a, d, g: put(hum(m - 12, d + .1, 1, .08, .2), a, g), .13)
for i in range(12): put(knock(), t + i * BEAT, .035, (-1) ** i * .5)
t = start('troll-3') + .2
song(t, [SONG[:3]], string(0), .12)

# Moths, spring and beast: high, thin and slow.
pads(start('moths-0'), start('note-0'), [[62, 69, 74, 76], [60, 67, 72, 76], [57, 64, 69, 72]], .013)
for i in ('moths-0', 'moths-1', 'moths-2', 'sign-0'):
    put(noise(4, 1800, 7000, 1.2, 1.5), start(i) + .4, .014)
    for k in range(9): put(pluck(74 + [0, 3, 5, 7, 10, 12][rng.integers(6)], 1.6, .7), start(i) + .3 + k * .42 + rng.uniform(0, .12), .035, rng.uniform(-.8, .8))
put(noise(start('note-0') - start('beast-0'), 300, 1400, 1.5, 1.5), start('beast-0'), .02)  # the water
picking(start('beast-0') + .4, start('note-0') - .8, [[62, 65, 69, 74], [60, 64, 67, 72]], .05, hits=(1, 0, 0, 1, 0, 0, 1, 0))

# Notes in the dark.
pads(start('note-0'), start('dawn-0'), MINOR, .024, 7)
picking(start('note-1'), start('eye-0'), MINOR, .05, BEAT)
picking(line('eye-1') + 2.5, start('dawn-0') - .6, CHORDS, .055, BEAT)

# Dawn. The wall goes, and there is nothing but a drum until somebody hums.
t = line('dawn-0') + .8
put(noise(4.5, 60, 700, .1, 3), t, .12)
for k in range(7): put(noise(.25, 700, 4000, .005, .2), t + rng.uniform(0, 2.6), .06, rng.uniform(-.6, .6))
b = start('dawn-1')
while b < start('dawn-4') - .5: put(thump(), b, .2); b += BEAT * (2 if b < start('dawn-3') else 1)
for k in range(26): put(hum(rng.uniform(52, 72), rng.uniform(.2, .5), 1, .04, .1), line('dawn-3') + rng.uniform(.2, 5.6), .035, rng.uniform(-.9, .9))  # everyone talking at once

# One voice, then all of them. The bars start on the frames where everybody pulls.
t0 = line('dawn-4') + 1.2
hum0 = start('hum-0') + BEAT * .5 - BEAT / 2
song(t0 - .2, [SONG[:5]], choir(1, False), .15, min(BEAT, (hum0 - t0) / 5.2))
end = start('hum-1') + 3.4 + at['hum-1']['voice']
t, bar = hum0, 0
while t < start('fly-0') - 1:
    song(t, [SONG if bar % 2 == 0 else ANSWER], choir(5 + 2 * bar), min(.24, .15 + .03 * bar))
    for k in range(8):
        put(thump(.6, 55), t + k * BEAT, .30 if k % 2 == 0 else .12)
        if bar and k % 2: put(knock(), t + k * BEAT, .05)
    if bar: picking(t, t + 8 * BEAT, [CHORDS[0], CHORDS[1]], .07, every=8)
    t += 8 * BEAT; bar += 1
put(noise(5.5, 50, 900, .5, 3.5), start('hum-1'), .16)  # the pitch

# The beast flies.
t = start('fly-0'); picking(t + .2, start('fly-1'), CHORDS, .09)
for k in range(12): put(noise(.42, 90, 600, .12, .25), line('fly-0') + 5.4 + k * .7, .08)
pads(start('fly-1'), start('anne-0'), CHORDS, .035, 4)
song(start('fly-1') + .2, [ANSWER, SONG], string(12), .17, .6)

# Anne, the last sentence, and the page.
pads(start('anne-0'), start('sign-0'), CHORDS, .022, 7)
picking(start('anne-0') + .5, start('sign-0') - .8, CHORDS, .06, BEAT / 2, hits=(1, 0, 0, 1, 0, 0, 1, 0))
pads(start('sign-0'), start('words-0'), [[62, 69, 74, 77], [58, 65, 70, 74], [60, 67, 72, 76]], .016)
song(start('sign-1') + .6, [SONG], string(12), .1)
song(start('sign-2') + .4, [SONG[:3]], choir(2, False), .07)
picking(start('words-0') + .3, start('words-2'), CHORDS, .075)
t = start('words-2')
song(t + .2, [SONG], choir(3), .09)
pads(t, start('words-3'), CHORDS, .02)
t = start('words-3')
song(t + .1, [SONG, ANSWER, SONG[:0]], choir(9), .19)
for k in range(8): put(thump(.6, 55), t + .1 + k * BEAT, .16 if k % 2 == 0 else .06)
pads(t, total + .5, CHORDS, .026)
picking(t, total - 2.5, CHORDS, .08)
put(pluck(62, 4, .4), total - 2.4, .2); put(pluck(50, 4, .3), total - 2.4, .2)

# A room for it all to be in.
n = int(2.4 * RATE); tail = np.arange(n) / RATE
size = 2 ** int(np.ceil(np.log2(N + n)))
for c in range(2):
    ring = rng.normal(0, 1, n) * np.exp(-tail * 2.9); ring[:int(.012 * RATE)] = 0; ring = np.convolve(ring, np.ones(6) / 6, 'same'); ring /= np.sqrt((ring ** 2).sum())
    music[:, c] += .32 * np.fft.irfft(np.fft.rfft(music[:, c], size) * np.fft.rfft(ring, size), size)[:N]
# Bring the quiet passages up a little towards the loud ones.
level = np.sqrt(np.convolve((music ** 2).mean(1)[::480], np.hanning(500) / np.hanning(500).sum(), 'same') + 1e-7)
music *= np.interp(np.arange(N), np.arange(len(level)) * 480, (.05 / np.maximum(level, .004)) ** .45)[:, None]
music = np.tanh(music * 1.5) / 1.5

# The narration, with the music dropping under it.
speech = np.zeros(N)
for s in shots:
    if 'voice' not in s: continue
    y, rate = sf.read(f"{voices}/{s['id']}.wav")
    y = np.interp(np.arange(0, len(y), rate / RATE), np.arange(len(y)), y)
    i = int((s['start'] + s['voice']) * RATE); speech[i:i + len(y)] += y
speech *= .8 / np.abs(speech).max()
window = int(.35 * RATE)
talking = np.convolve((np.abs(speech) > .01).astype(float), np.ones(window) / window, 'same')
duck = 1 - .5 * np.clip(talking * 3, 0, 1)
mix = music * duck[:, None] * 1.6 + speech[:, None]
mix[-int(1.5 * RATE):] *= np.linspace(1, 0, int(1.5 * RATE))[:, None]
mix *= .92 / np.abs(mix).max()
sf.write(out, mix[:int(total * RATE)], RATE, subtype='PCM_16')

db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
print(f'{total:.1f} s; speech {db(speech[np.abs(speech) > .01]):.1f} dB')
for s in shots:
    a, b = int(s['start'] * RATE), int(s['end'] * RATE)
    print(f"{s['id']:9} music {db(music[a:b] * duck[a:b, None] * 1.6):6.1f} dB, peak {np.abs(music[a:b]).max():.2f}")
