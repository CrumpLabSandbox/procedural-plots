// Prints the list of shots with their times, for music.py.
import { readFileSync } from 'node:fs';
import { timeline } from './timeline.js';
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
console.log(JSON.stringify(timeline(read('script.json'), read('lengths.json'))));
