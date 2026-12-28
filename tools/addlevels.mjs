// Adds the next 100 levels (10 worlds) to js/levels.js. Everything that is already in there stays untouched (progress, daily challenges).
// node tools/addlevels.mjs FROM TO POOL.json ... (easiness of the first and the last new level, pools from tools/genpool.mjs with unused seeds)
// Used so far: 101 to 200 with 0.45 0.09, 201 to 300 with 0.32 0.05
import { readFileSync, writeFileSync } from 'fs';
import { LEVELS, DAILY, DAILY_START } from '../js/levels.js';
import { MP_POOL } from '../js/mppool.js';
import { shuffledDeck } from '../js/engine.js';
const [from, to] = process.argv.slice(2, 4).map(Number);
if (!(from > to && to > 0)) throw new Error('usage: addlevels.mjs FROM TO POOL.json ...');
const used = new Set([...LEVELS.map((l) => l[0]), ...MP_POOL.flat(), ...DAILY]);
const pool = process.argv.slice(4).flatMap((f) => JSON.parse(readFileSync(f))).filter((p) => !used.has(p.seed));
const take = (target) => { let bi = 0; pool.forEach((p, i) => { if (Math.abs(p.e - target) < Math.abs(pool[bi].e - target)) bi = i; }); return pool.splice(bi, 1)[0]; };
const stars = (p) => { const ref = p.g >= 0 ? Math.max(p.g, 2) : Math.max(2, Math.round(p.best * 0.6)); return [Math.max(1, Math.round(ref * 0.5)), ref]; };
const levels = LEVELS.slice();
for (let k = 0; k < 100; k++) {
  const w = Math.floor(k / 10), i = k % 10;
  // every world starts a little easier than the one before has ended, the last one is the hardest
  const p = take(from * Math.pow(to / from, (w * 0.75 + i * 0.25 * 0.95) / 9));
  levels.push([p.seed, ...stars(p)]);
}
if (new Set(levels.map((l) => shuffledDeck(l[0]).join())).size !== levels.length) throw new Error('two levels are the same');
const src = readFileSync(new URL('../js/levels.js', import.meta.url), 'utf8');
writeFileSync(new URL('../js/levels.js', import.meta.url), src.replace(/export const LEVELS = .*;/, `export const LEVELS = ${JSON.stringify(levels)};`));
console.log('levels', levels.length, 'pool left', pool.length, DAILY_START);
