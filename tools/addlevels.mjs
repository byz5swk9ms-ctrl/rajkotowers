// Adds levels 101 to 200 to js/levels.js. Everything that is already in there stays untouched (progress, daily challenges).
// node tools/addlevels.mjs POOL.json ... (pools from tools/genpool.mjs with seeds that are not used yet)
import { readFileSync, writeFileSync } from 'fs';
import { LEVELS, DAILY, DAILY_START } from '../js/levels.js';
import { MP_POOL } from '../js/mppool.js';
import { shuffledDeck } from '../js/engine.js';
const used = new Set([...LEVELS.map((l) => l[0]), ...MP_POOL.flat(), ...DAILY]);
const pool = process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f))).filter((p) => !used.has(p.seed));
const take = (target) => { let bi = 0; pool.forEach((p, i) => { if (Math.abs(p.e - target) < Math.abs(pool[bi].e - target)) bi = i; }); return pool.splice(bi, 1)[0]; };
const stars = (p) => { const ref = p.g >= 0 ? Math.max(p.g, 2) : Math.max(2, Math.round(p.best * 0.6)); return [Math.max(1, Math.round(ref * 0.5)), ref]; };
const levels = LEVELS.slice(0, 100);
for (let k = 0; k < 100; k++) {
  const w = Math.floor(k / 10), i = k % 10;
  // a little easier than world 10 at first, harder than everything before at the end
  const p = take(0.45 * Math.pow(0.09 / 0.45, (w * 0.75 + i * 0.25 * 0.95) / 9));
  levels.push([p.seed, ...stars(p)]);
}
if (new Set(levels.map((l) => shuffledDeck(l[0]).join())).size !== 200) throw new Error('two levels are the same');
const src = readFileSync(new URL('../js/levels.js', import.meta.url), 'utf8');
writeFileSync(new URL('../js/levels.js', import.meta.url), src.replace(/export const LEVELS = .*;/, `export const LEVELS = ${JSON.stringify(levels)};`));
console.log('levels', levels.length, 'pool left', pool.length, DAILY_START);
