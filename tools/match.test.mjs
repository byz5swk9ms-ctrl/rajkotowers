// Match rules without network: node tools/match.test.mjs
import assert from 'node:assert/strict';
import * as M from '../js/match.js';
import { Game } from '../js/engine.js';

const seeds = Array(10).fill(1);
function lobby(n) {
  const players = {};
  for (let i = 0; i < n; i++) players['u' + i] = { n: 'P' + i, joined: i, on: true, ready: true, total: 0, out: 0 };
  return { title: 't', status: 'lobby', round: 0, players };
}
// plays a whole match; hook(l) can change the lobby before every step
function match(n, hook = () => {}) {
  let l = lobby(n), now = 1000; const log = [];
  for (let guard = 0; l.status !== 'done' && guard < 60; guard++) {
    if (l.status === 'round') M.stillIn(l).forEach((p) => { l.players[p.uid].rs = { ...p.rs, ['r' + l.round]: 1000 * (p.joined + 1) }; });
    hook(l);
    if (l.status === 'results') { assert.equal(M.dueStep(l, l.next - 1), null); now = l.next; }
    const step = M.dueStep(l, now);
    assert.ok(step, `stuck in ${l.status} ${l.round}`);
    const next = M.advance(structuredClone(l), step, now, { round: l.round, seeds });
    if (step === 'next' && next.status === 'round') assert.equal(next.start - (l.next - M.RESULTS_MS), 10000, '10 s between two rounds');
    l = next; assert.equal(l.emo, null);
    if (l.status === 'round') log.push(M.stillIn(l).length);
  }
  assert.equal(l.status, 'done');
  return { l, log };
}
for (let n = 2; n <= 10; n++) {
  const { l, log } = match(n);
  assert.equal(log.length, 10); assert.equal(log[0], n); assert.equal(log[2], n); assert.equal(log[9], 1);
  for (let r = 1; r < 10; r++) assert.equal(log[r - 1] - log[r], M.elimAfter(n, r), `n=${n} r=${r}`);
  assert.equal(M.ranked(l)[0].uid, 'u' + (n - 1));
}
{ // everybody else leaves: the match ends right after the round
  const { l, log } = match(2, (x) => { if (x.round === 2) x.players.u1.left = true; });
  assert.equal(log.length, 2); assert.equal(M.ranked(l)[0].uid, 'u0');
}
{ // one of five leaves: still exactly one player in round 10
  const { log } = match(5, (x) => { if (x.round === 4) x.players.u4.left = true; });
  assert.equal(log[9], 1); assert.equal(log.length, 10);
}
{ // ready: starts at once, only the present players count; missing scores fall back to the live score
  let l = M.advance(lobby(3), 'start', 0, { seeds });
  l.players.u0.rs = { r1: 5 }; l.players.u1.rs = { r1: 7 }; l.players.u2.live = { r: 1, s: 42 };
  assert.equal(M.dueStep(l, 10), null);
  assert.equal(M.dueStep(l, 10, (u) => u === 'u2'), 'settle');
  l = M.advance(l, 'settle', 10, { round: 1 });
  assert.equal(l.players.u2.total, 42);
  assert.equal(M.advance(structuredClone(l), 'settle', 10, { round: 1 }), undefined);
  l.players.u0.rd = 1; assert.equal(M.dueStep(l, 11), null);
  l.players.u1.rd = 1; l.players.u2.on = false; assert.equal(M.dueStep(l, 11), 'next');
  l = M.advance(l, 'next', 11, { round: 1 });
  assert.equal(l.round, 2); assert.equal(l.start, 11 + M.COUNTDOWN_MS);
}
{ // undo is limited and gives other helpers back
  const g = new Game(20158, { spells: { joker: 3, undo: 3 } });
  for (let i = 0; i < 6; i++) { g.useJoker(); g.undo(); }
  assert.equal(g.spells.undo, 0); assert.equal(g.undo(), false); assert.equal(g.spells.joker, 0);
}
{ // helper rewards: 2 or 3 per ten levels, all different
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const Pr = await import('../js/profile.js');
  const seen = {};
  for (let k = 0; k < 400; k++) {
    Pr.reset(); const got = [];
    for (let n = 1; n <= 10; n++) { const g = Pr.giftFor(n); if (g) got.push(g); }
    assert.ok(got.length === 2 || got.length === 3); assert.equal(new Set(got).size, got.length);
    got.forEach((g) => { seen[g] = (seen[g] || 0) + 1; });
  }
  assert.equal(Object.keys(seen).length, 4);
}
console.log('ok');
