"""Reads script.json aloud with Kokoro (Apache 2.0) and writes one WAV per line, plus the timing of every line.

usage: python voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <output folder> [voice]
"""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

models, out = sys.argv[1:3]
voice = sys.argv[3] if len(sys.argv) > 3 else 'bm_george'
here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(f'{here}/script.json'))
kokoro = Kokoro(f'{models}/kokoro-v1.0.onnx', f'{models}/voices-v1.0.bin')
os.makedirs(out, exist_ok=True)
lengths = {}
for scene in script['scenes']:
    for i, line in enumerate(scene['lines']):
        samples, rate = kokoro.create(line, voice=voice, speed=0.92, lang='en-gb' if voice[0] == 'b' else 'en-us')
        loud = np.flatnonzero(np.abs(samples) > 0.01)
        samples = samples[max(0, loud[0] - 1200):loud[-1] + 3600]
        sf.write(f'{out}/{scene["id"]}-{i}.wav', samples, rate)
        lengths[f'{scene["id"]}-{i}'] = round(len(samples) / rate, 3)
json.dump(lengths, open(f'{out}/lengths.json', 'w'), indent=1)
print(voice, len(lengths), 'lines', round(sum(lengths.values()), 1), 'seconds')
