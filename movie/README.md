# The film

*A Stranger at the Dream-Word Spring*, about five minutes, made from one generated plot (seed `movie7`).

`plot.json` is the plot as the generator gave it. The weights have changed since, so the same seed now gives a different plot. Don't export it again.

| File | What it does |
|---|---|
| `script.json` | Scenes and narration |
| `voice.py` | Speaks the lines with Kokoro |
| `lengths.json` | How long each spoken line lasts |
| `timeline.js` | Works out when each shot starts and ends |
| `art.js`, `film.js` | The paper cut-outs, and one drawing for each shot |
| `music.py` | Makes the music and mixes in the narration |
| `index.html` | Plays the pictures in a browser, without sound |
| `render.mjs` | Makes check sheets and the video |

With the narration in a folder called `voices`:

```bash
node shots.mjs > shots.json
python music.py voices shots.json sound.wav
node render.mjs film film.mp4 1920 24 sound.wav
```

Rendering needs Chrome and ffmpeg. The music needs numpy and soundfile.
