// Loads the banks from disk, for tests and the movie step.
import { readFileSync } from 'node:fs';
import { prepare, BANK_FILES } from './generate.js';

const read = name => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), 'utf8'));
export const loadBank = () => prepare(Object.fromEntries(BANK_FILES.map(n => [n, read(n)])));
