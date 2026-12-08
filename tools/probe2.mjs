import { solve, easiness, Game, rules } from '../js/engine.js';
let t = Date.now(), ok = 0;
for (let s = 1; s <= 20; s++) { const r = solve(s); if (r.solvable) ok++; if (s <= 5) console.log(s, r); }
console.log('solvable', ok, '/20', (Date.now() - t) / 20, 'ms each');
// scoring calibration: greedy "good" player, 1.6 s per move
function playGood(seed, round, secPerMove = 1.6) {
  const g = new Game(seed, { round, helpers: false });
  for (;;) {
    const h = g.hint();
    if (!h) break;
    if (h.slot !== undefined) g.play(h.slot); else g.draw();
    g.elapsed += secPerMove;
    if (g.elapsed > g.timeLimit) return g.finish(false);
    if (g.isWon()) return g.finish(true);
  }
  return g.finish(false);
}
for (const spm of [1.2, 2.0]) {
  let tot = 0, wins = 0;
  for (let r = 1; r <= 10; r++) { let best = null; for (let s = 100 + r * 13; ; s++) { const res = playGood(s, r, spm); if (res.won) { best = res; break; } } tot += best.total; }
  console.log('perfect-ish 10 rounds, sec/move', spm, (tot / 1e6).toFixed(1), 'M');
}
console.log(rules(1), rules(10));
