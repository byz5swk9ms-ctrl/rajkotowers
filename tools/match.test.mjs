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
    if (step === 'next' && next.status === 'round') assert.equal(next.start - (l.next - 10000), 13000, 'ten seconds of standings, then 3-2-1');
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
{ // everybody else leaves: the match waits for an answer, then goes on alone or stops with the win
  const start = () => { const l = M.advance(lobby(3), 'start', 0, { seeds }); l.round = 4; l.players.u0.rs = { r1: 50, r2: 0, r3: 0 }; l.players.u1.rs = { r1: 900 }; l.players.u2.rs = { r1: 10 }; return l; };
  let l = start();
  l.players.u1.left = true; assert.equal(M.soleUid(l), null); assert.equal(M.needsAsk(l), false);
  l.players.u2.left = true; assert.equal(M.soleUid(l), 'u0'); assert.equal(M.needsAsk(l), true);
  assert.equal(M.dueStep(l, 1e9), null, 'stands still'); assert.equal(M.dueStep(l, 1e9, (u) => u === 'u0'), 'settle', 'but not for a phone that is gone');
  const go = M.advance(structuredClone(l), 'solo', 5000, { round: 4, start: 1234 });
  assert.equal(go.start, 1234); assert.equal(M.needsAsk(go), false); assert.equal(M.dueStep(go, 5000), null);
  go.players.u0.rs.r4 = 7; const st = M.advance(go, 'settle', 6000, { round: 4 });
  assert.equal(st.status, 'results'); assert.equal(st.players.u0.out, 0); assert.equal(st.players.u1.total, 900); assert.equal(M.ranked(st).length, 3, 'leavers stay in the standings'); assert.equal(M.ranked(st)[0].uid, 'u0');
  assert.equal(M.needsAsk(st), false); assert.equal(M.isOver(st), false);
  assert.equal(M.advance(structuredClone(l), 'finish', 1, { round: 4, uid: 'u1', score: 3 }), undefined, 'only the last player');
  const fin = M.advance(structuredClone(l), 'finish', 1, { round: 4, uid: 'u0', score: 33 });
  assert.equal(fin.status, 'done'); assert.equal(fin.players.u0.total, 83, 'the current score counts'); assert.equal(M.ranked(fin)[0].uid, 'u0');
  const lob = M.advance(structuredClone(fin), 'again', 9, { round: 4 });
  assert.deepEqual(Object.keys(lob.players), ['u0']); assert.deepEqual(lob.last.ps.u0, { s: 83, place: 1 }); assert.equal(lob.last.ps.u1.place > 1, true);
}
{ // the finalist stops after round 9 or in round 10
  let f; match(4, (x) => { if (x.status === 'results' && x.round === 9) f = structuredClone(x); });
  assert.equal(M.soleUid(f), 'u3'); assert.equal(M.needsAsk(f), false); const t = f.players.u3.total;
  assert.equal(M.advance(structuredClone(f), 'finish', 1, { round: 9, uid: 'u3' }).players.u3.total, t);
  const r10 = M.advance(structuredClone(f), 'next', 1, { round: 9 }); assert.equal(r10.round, 10); assert.equal(M.needsAsk(r10), false);
  assert.equal(M.advance(r10, 'finish', 1, { round: 10, uid: 'u3', score: 5 }).players.u3.total, t + 5);
}
{ // lobbies can be entered again when everybody is gone
  const run = M.advance(lobby(3), 'start', 0, { seeds }), M1 = 60e3;
  assert.equal(M.enterable(run, 'x', M1).error, 'running'); assert.equal(M.enterable(run, 'u0', M1).error, null);
  Object.values(run.players).forEach((p) => { p.on = false; });
  assert.equal(M.enterable(run, 'x', M1).error, 'running'); assert.equal(M.enterable(run, 'x', 4 * M1).l.status, 'lobby');
  assert.equal(M.enterable(run, 'u0', 4 * M1).l.status, 'round', 'coming back into the own match'); assert.equal(M.enterable(run, 'u0', 11 * M1).l.status, 'lobby');
  const w = lobby(10); assert.equal(M.enterable(w, 'x', 1).error, 'full');
  Object.values(w.players).forEach((p) => { p.on = false; p.offAt = 0; }); w.players.u3.on = true;
  assert.deepEqual(Object.keys(M.enterable(w, 'x', 6 * M1).l.players), ['u3']);
  assert.equal(M.enterable({ title: 't', status: 'lobby' }, 'x', 1).error, null, 'an empty lobby');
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
  l.players.u1.rd = 1; l.players.u2.on = false;
  assert.equal(M.dueStep(l, 11), null, 'offline for a moment is not "ready"'); assert.equal(M.dueStep(l, 11, (u) => u === 'u2'), 'next');
  l = M.advance(l, 'next', 11, { round: 1 });
  assert.equal(l.round, 2); assert.equal(l.start, 11 + M.COUNTDOWN_MS);
}
{ // undo is limited and gives other helpers back
  const g = new Game(20158, { spells: { joker: 3, undo: 3 } });
  for (let i = 0; i < 6; i++) { g.useJoker(); g.undo(); }
  assert.equal(g.spells.undo, 0); assert.equal(g.undo(), false); assert.equal(g.spells.joker, 0);
}
{ // after a lost round the last move can be taken back for free
  const g = new Game(20158, { spells: { joker: 1, undo: 2 } });
  while (g.stock.length > 1) g.draw();
  const s = g.score; g.draw(); g.finish(false);
  assert.equal(g.undo(true), true); assert.equal(g.result, null); assert.equal(g.stock.length, 1); assert.equal(g.score, s); assert.deepEqual([g.spells.undo, g.spells.joker], [2, 1]);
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
{ // the wins for the emerald survive the start of a match and the way back to the lobby
  const l = lobby(2); l.players.u0.w = 12;
  const s = M.advance(l, 'start', 0, { seeds }); assert.equal(s.players.u0.w, 12); assert.ok(!('w' in s.players.u1), 'nothing undefined for the database');
  s.status = 'done'; assert.equal(M.toLobby(s, 1).players.u0.w, 12);
}
{ // multiplayer deals: enough for every round, none twice
  const { MP_POOL } = await import('../js/mppool.js'), all = MP_POOL.flat();
  assert.equal(MP_POOL.length, 10); assert.ok(MP_POOL.every((b) => b.length >= 1000)); assert.equal(new Set(all).size, all.length);
}
{ const { tierOf } = await import('../js/gems.js'); assert.deepEqual([0, 1, 9, 10, 24, 25, 49, 50, 99, 100, 500, undefined].map(tierOf), [-1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, -1]); }
console.log('ok 4.1');
