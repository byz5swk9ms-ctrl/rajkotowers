// Usage: node tools/genpool.mjs START COUNT OUTFILE – evaluates seeds for the level/daily/multiplayer pools.
import { solve, easiness, Game } from '../js/engine.js';
import { writeFileSync } from 'fs';
const [start, count, out] = [+process.argv[2], +process.argv[3], process.argv[4]];
function greedy(seed) {
  const g = new Game(seed, { helpers: false });
  for (;;) { const h = g.hint(); if (!h) break; if (h.slot !== undefined) g.play(h.slot); else g.draw(); if (g.isWon()) return g.stock.length; }
  return -1;
}
const res = [];
for (let s = start; res.length < count; s++) {
  const r = solve(s, 400000);
  if (!r.solvable) continue;
  res.push({ seed: s, e: easiness(s, 120), g: greedy(s), best: r.bestStockLeft });
}
writeFileSync(out, JSON.stringify(res));
