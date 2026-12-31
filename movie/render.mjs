// Takes frames of the film from headless Chrome.
//   node render.mjs sheet <folder> [shot ids]     three frames of each shot, for checking
//   node render.mjs film <out.mp4> [width] [fps] [audio.wav]
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const here = import.meta.dirname, types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = createServer((q, r) => {
  const file = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html';
  if (!/^[\w-]+\.(html|js|json)$/.test(file)) return r.writeHead(404).end();
  try { const body = readFileSync(join(here, file)); r.writeHead(200, { 'content-type': types[extname(file)] }).end(body); } catch { r.writeHead(404).end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));

async function browser(width) {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'film-'))}`, `http://127.0.0.1:${server.address().port}/`], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => { let log = ''; chrome.stderr.on('data', d => { const m = (log += d).match(/127\.0\.0\.1:(\d+)\/devtools/); if (m) ok(m[1]); }); chrome.on('exit', () => no(Error(log))); });
  let page;
  while (!page) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page' && p.url.startsWith('http://127')); }
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise(ok => socket.onopen = ok);
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  const run = async expression => {
    const m = await new Promise(ok => { waiting.set(++n, ok); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
    const e = m.error ?? m.result.exceptionDetails; if (e) throw Error(e.exception?.description ?? JSON.stringify(e));
    return m.result.result.value;
  };
  // The page may still be loading, and a question asked too early fails.
  for (let tries = 0; ; tries++) {
    if (await run('!!window.film').catch(() => false)) break;
    if (tries > 150) throw Error('the page did not load');
    await new Promise(ok => setTimeout(ok, 100));
  }
  await run(`film.size(${width})`);
  return { shots: await run('film.shots'), frame: async t => Buffer.from((await run(`film.frame(${t})`)).split(',')[1], 'base64'), stop: () => chrome.kill() };
}

const [mode, out, ...rest] = process.argv.slice(2);
if (mode === 'sheet') {
  mkdirSync(out, { recursive: true });
  const b = await browser(640), shots = rest.length ? b.shots.filter(s => rest.includes(s.id)) : b.shots;
  for (const s of shots) for (const [i, u] of [.15, .5, .87].entries()) {
    try { writeFileSync(join(out, `${String(b.shots.indexOf(s)).padStart(2, '0')}-${i}.jpg`), await b.frame(s.start + u * (s.end - s.start))); }
    catch (e) { console.log(s.id, i, e.message.split('\n').slice(0, 3).join(' ')); }
  }
  console.log(shots.map(s => `${b.shots.indexOf(s)} ${s.id}`).join(', '));
  b.stop();
} else {
  // Several browsers each render a stretch of the film, and ffmpeg joins them.
  const width = +(rest[0] ?? 1920), fps = +(rest[1] ?? 24), audio = rest[2], n = Math.max(1, Math.floor(cpus().length / 2)), dir = mkdtempSync(join(tmpdir(), 'film-parts-'));
  const parts = await Promise.all(Array.from({ length: n }, async (_, k) => {
    const b = await browser(width), total = Math.round(b.shots.at(-1).end * fps), from = Math.round(total * k / n), to = Math.round(total * (k + 1) / n), file = join(dir, `${k}.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = from; i < to; i++) if (!ff.stdin.write(await b.frame(i / fps))) await new Promise(ok => ff.stdin.once('drain', ok));
    ff.stdin.end(); await new Promise((ok, no) => ff.on('exit', c => c ? no(Error(`ffmpeg ${c}`)) : ok())); b.stop();
    return `file '${file}'`;
  }));
  writeFileSync(join(dir, 'list.txt'), parts.join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), ...(audio ? ['-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-c:v', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
}
server.close();
process.exit();
