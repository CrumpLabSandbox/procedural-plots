// Prints plots for reading: node tests/print.js <seed> [count] [length]
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';
import { toMarkdown } from '../js/engine/export.js';

const [seed = 'read', count = 1, length] = process.argv.slice(2);
const bank = loadBank();
for (let i = 0; i < Number(count); i++) console.log(toMarkdown(generate(bank, { seed: `${seed}${i}`, length })), '\n');
