// Renders the test scene in headless Chrome.
//   node render.mjs frames <folder> [media]           one frame inside and one outside
//   node render.mjs clips <folder> <sound.wav> [media]   the whole scene
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = join(import.meta.dirname, '../..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = createServer((q, r) => {
  const file = new URL(q.url, 'http://x').pathname;
  if (!/^(\/[\w-]+)+\.(html|js|json)$/.test(file)) return r.writeHead(404).end();
  try { const body = readFileSync(join(root, file)); r.writeHead(200, { 'content-type': types[extname(file)] }).end(body); } catch { r.writeHead(404).end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));

async function browser() {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'film-'))}`, `http://127.0.0.1:${server.address().port}/cinema/tests/index.html`], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => { let log = ''; chrome.stderr.on('data', d => { const m = (log += d).match(/127\.0\.0\.1:(\d+)\/devtools/); if (m) ok(m[1]); }); chrome.on('exit', () => no(Error(log))); });
  let page;
  while (!page) page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page' && p.url.startsWith('http://127'));
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise(ok => socket.onopen = ok);
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  const run = async expression => {
    const m = await new Promise(ok => { waiting.set(++n, ok); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
    const e = m.error ?? m.result.exceptionDetails; if (e) throw Error(e.exception?.description ?? JSON.stringify(e));
    return m.result.result.value;
  };
  for (let tries = 0; !(await run('!!window.film').catch(() => false)); tries++) {
    if (tries > 150) throw Error('the page did not load');
    await new Promise(ok => setTimeout(ok, 100));
  }
  return { run, frame: async t => Buffer.from((await run(`film.frame(${t})`)).split(',')[1], 'base64'), stop: () => chrome.kill() };
}

const [mode, out, ...rest] = process.argv.slice(2);
const sound = mode === 'clips' ? rest.shift() : null;
const media = rest.length ? rest : readdirSync(join(root, 'cinema/recipes')).map(f => f.replace('.js', '')).filter(f => f !== 'lib' && f !== 'solid');
mkdirSync(out, { recursive: true });
const queue = [...media];
await Promise.all(Array.from({ length: Math.min(4, media.length) }, async () => {
  const b = await browser();
  for (let name; (name = queue.shift());) {
    try {
      const start = Date.now();
      await b.run(`film.open('${name}')`);
      if (mode === 'frames') {
        for (const [i, t] of [3, 13.8].entries()) writeFileSync(join(out, `${name}-${i + 1}.jpg`), await b.frame(t));
      } else {
        const fps = await b.run('film.fps()'), length = await b.run('film.length');
        const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-i', sound, '-vf', 'scale=960:-2', '-r', '24', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1200k', '-bufsize', '2400k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-t', length, '-movflags', '+faststart', join(out, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
        for (let i = 0; i < length * fps; i++) if (!ff.stdin.write(await b.frame(i / fps))) await new Promise(ok => ff.stdin.once('drain', ok));
        ff.stdin.end(); await new Promise((ok, no) => ff.on('exit', c => (c ? no(Error(`ffmpeg ${c}`)) : ok())));
      }
      console.log(name, `${((Date.now() - start) / 1000).toFixed(1)} s`);
    } catch (e) { console.log(name, e.message.split('\n').slice(0, 3).join(' ')); process.exitCode = 1; }
  }
  b.stop();
}));
server.close();
