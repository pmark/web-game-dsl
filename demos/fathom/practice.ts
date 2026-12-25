/** Practices one floor for `practice.mjs`, which runs several at once. */
import { practice } from './bot.js';
import { dive } from './levels.js';

const [seed, depth, dives] = process.argv.slice(2).map(Number);
const { steering, ...result } = practice(dive(seed)[depth - 1], dives);
// Pairs of a cell and how many ticks in a row it is steered for.
const pairs: number[] = [];
for (const cell of steering)
    if (pairs[pairs.length - 2] === cell) pairs[pairs.length - 1]++;
    else pairs.push(cell, 1);
console.log(JSON.stringify({ ...result, steering: pairs }));
