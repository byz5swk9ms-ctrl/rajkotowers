// RajkoTowers – multiplayer match rules as pure functions (no DOM, no network). Tested by tools/match.test.mjs.
import { rules } from './engine.js';

export const ROUNDS = 10;
export const RESULTS_MS = 7000;    // standings, followed by …
export const COUNTDOWN_MS = 3000;  // … the 3-2-1 on the table: the next round starts 10 seconds after the last one ended
export const FIRST_COUNTDOWN_MS = 5000;
export const FINAL_MS = 10000;     // standings after the last round, before the winner is shown
export const GRACE_MS = 4000;      // extra time for the last scores to arrive

export const entries = (l) => Object.entries((l && l.players) || {}).map(([uid, p]) => ({ uid, ...p }));
export const sumRs = (p, upto = 99) => Object.entries((p && p.rs) || {}).reduce((a, [r, v]) => a + (+String(r).replace('r', '') <= upto ? (+v || 0) : 0), 0);
export const rsOf = (p, r) => (p && p.rs ? p.rs['r' + r] : undefined);
export const stillIn = (l) => entries(l).filter((p) => p.inMatch && !p.out);

// eliminations after round r for a match that started with n players (one player left for round 10)
export function elimAfter(n, r) {
  const E = n - 1;
  if (r < 3 || r > 9 || E <= 0) return 0;
  if (E <= 7) return r >= 10 - E ? 1 : 0;
  const extra = E - 7; // 8 or 9 players more -> two out after the last rounds
  return 1 + (r === 9 ? Math.min(1, extra) : 0) + (r === 8 && extra > 1 ? 1 : 0);
}
// same plan, but players who left early count as eliminated
export function elimNow(n0, r, active) {
  if (r >= ROUNDS) return 0;
  let keep = 1;
  for (let k = r + 1; k < ROUNDS; k++) keep += elimAfter(n0, k);
  return Math.max(0, Math.min(active - keep, active - 1));
}
// true if no further round follows (round 10 played, or everybody else left the match)
export function isOver(l) {
  const n = stillIn(l).filter((p) => !p.left).length;
  return l.round >= ROUNDS || n === 0 || (n === 1 && l.round < ROUNDS - 1);
}
// ranking: still in > later elimination > more points
export function ranked(l) {
  return entries(l).filter((p) => p.inMatch).sort((a, b) => ((a.out || 99) === (b.out || 99) ? (b.total || 0) - (a.total || 0) : (b.out || 99) - (a.out || 99)));
}

// Which step is due? isGone(uid): this player has been offline for a while.
export function dueStep(l, now, isGone = () => false) {
  if (!l) return null;
  if (l.status === 'lobby') {
    const on = entries(l).filter((p) => p.on);
    return on.length >= 2 && on.every((p) => p.ready) ? 'start' : null;
  }
  if (l.status === 'round') {
    const allIn = stillIn(l).every((p) => rsOf(p, l.round) !== undefined || p.left || isGone(p.uid));
    return allIn || now > l.start + rules(l.round).time * 1000 + GRACE_MS ? 'settle' : null;
  }
  if (l.status === 'results') {
    const here = stillIn(l).filter((p) => p.on && !p.left);
    return now >= l.next || (here.length > 0 && here.every((p) => p.rd === l.round)) ? 'next' : null;
  }
  return null;
}

// Performs a step on the lobby object. Returns the new lobby or undefined if the step no longer applies
// (another device was faster). `emo` is always dropped: the database refuses to store other players' old emoji entries.
export function advance(cur, step, now, { round, seeds } = {}) {
  const l = { ...cur, emo: null, touched: now };
  if (step === 'start') {
    if (l.status !== 'lobby' || !dueStep(l, now)) return undefined;
    const players = {};
    entries(l).filter((p) => p.on).forEach((p) => { players[p.uid] = { n: p.n, joined: p.joined, on: true, ready: false, inMatch: true, total: 0, out: 0 }; });
    return { ...l, status: 'round', round: 1, seeds, n0: Object.keys(players).length, start: now + FIRST_COUNTDOWN_MS, players, elim: null, next: null, match: now };
  }
  if (l.round !== round) return undefined;
  const ps = l.players;
  const active = () => Object.keys(ps).filter((u) => ps[u].inMatch && !ps[u].out);
  const dropLeavers = () => active().filter((u) => ps[u].left).map((u) => { ps[u].out = round; return u; });
  if (step === 'settle') {
    if (l.status !== 'round') return undefined;
    active().forEach((u) => {
      const p = ps[u];
      p.rs = p.rs || {};
      // no final score arrived (phone locked, connection lost): the last live score counts
      if (p.rs['r' + round] === undefined) p.rs['r' + round] = p.live && p.live.r === round ? p.live.s || 0 : 0;
      p.total = sumRs(p);
    });
    const elim = dropLeavers();
    const order = active().sort((a, b) => (ps[a].total - ps[b].total) || (ps[a].rs['r' + round] - ps[b].rs['r' + round]) || (ps[b].joined - ps[a].joined));
    order.slice(0, elimNow(l.n0, round, order.length)).forEach((u) => { ps[u].out = round; elim.push(u); });
    l.elim = elim.length ? elim : null;
    l.status = 'results';
    l.next = now + (isOver(l) ? FINAL_MS : RESULTS_MS);
    return l;
  }
  if (step === 'next') {
    if (l.status !== 'results') return undefined;
    dropLeavers();
    l.elim = null; l.next = null;
    if (isOver(l)) { l.status = 'done'; return l; }
    l.round = round + 1; l.status = 'round'; l.start = now + COUNTDOWN_MS;
    return l;
  }
  return undefined;
}
