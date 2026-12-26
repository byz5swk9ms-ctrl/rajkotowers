// RajkoTowers – multiplayer match rules as pure functions (no DOM, no network). Tested by tools/match.test.mjs.
import { rules } from './engine.js';

export const ROUNDS = 10;
export const RESULTS_MS = 10000;   // standings: the full ten seconds, unless everybody is ready earlier
export const COUNTDOWN_MS = 3000;  // 3-2-1 on the table before every further round
export const FIRST_COUNTDOWN_MS = 5000;
export const FINAL_MS = 10000;     // standings after the last round, before the winner is shown
export const GRACE_MS = 4000;      // extra time for the last scores to arrive

export const entries = (l) => Object.entries((l && l.players) || {}).map(([uid, p]) => ({ uid, ...p }));
export const sumRs = (p, upto = 99) => Object.entries((p && p.rs) || {}).reduce((a, [r, v]) => a + (+String(r).replace('r', '') <= upto ? (+v || 0) : 0), 0);
export const rsOf = (p, r) => (p && p.rs ? p.rs['r' + r] : undefined);
const wins = (p) => (p.w ? { w: p.w } : {}); // multiplayer wins so far, for the emerald beside the name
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
const present = (l) => stillIn(l).filter((p) => !p.left);
// true if no further round follows (round 10 played, or nobody is left)
export const isOver = (l) => l.round >= ROUNDS || present(l).length === 0;
// the only player left in the match: has won already and may stop whenever he likes
export function soleUid(l) {
  const a = l && (l.status === 'round' || l.status === 'results') ? present(l) : [];
  return a.length === 1 ? a[0].uid : null;
}
// Everybody else has left early: the match stands still until the last player has decided to go on alone or to stop.
// (After round 9 one player is left by the rules, that is the final and needs no question.)
export const needsAsk = (l) => !!soleUid(l) && !l.solo && (l.status === 'round' ? l.round < ROUNDS : l.round < ROUNDS - 1);
// eliminations still to come: { round: players }
export function elimPlan(l) {
  const out = {};
  let a = present(l).length;
  for (let r = l.status === 'results' ? l.round + 1 : l.round; r < ROUNDS; r++) { const e = elimNow(l.n0, r, a); if (e) { out[r] = e; a -= e; } }
  return out;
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
  if (needsAsk(l) && !isGone(soleUid(l))) return null;
  if (l.status === 'round') {
    const allIn = stillIn(l).every((p) => rsOf(p, l.round) !== undefined || p.left || isGone(p.uid));
    return allIn || now > l.start + rules(l.round).time * 1000 + GRACE_MS ? 'settle' : null;
  }
  if (l.status === 'results') {
    // a phone that is offline for a moment still counts as "not ready", otherwise the round would start too early
    const here = present(l).filter((p) => !isGone(p.uid));
    return now >= l.next || (here.length > 0 && here.every((p) => p.rd === l.round)) ? 'next' : null;
  }
  return null;
}

// Performs a step on the lobby object. Returns the new lobby or undefined if the step no longer applies
// (another device was faster). `emo` is always dropped: the database refuses to store other players' old emoji entries.
export function advance(cur, step, now, { round, seeds, uid, score, start } = {}) {
  const l = { ...cur, emo: null, touched: now };
  if (step === 'start') {
    if (l.status !== 'lobby' || !dueStep(l, now)) return undefined;
    const players = {};
    entries(l).filter((p) => p.on).forEach((p) => { players[p.uid] = { n: p.n, joined: p.joined, on: true, ready: false, inMatch: true, total: 0, out: 0, ...wins(p) }; });
    return { ...l, status: 'round', round: 1, seeds, n0: Object.keys(players).length, start: now + FIRST_COUNTDOWN_MS, players, elim: null, next: null, solo: null, last: null, match: now };
  }
  if (step === 'again') return l.status === 'done' ? toLobby(l, now) : undefined;
  if (l.round !== round) return undefined;
  const ps = l.players;
  const active = () => Object.keys(ps).filter((u) => ps[u].inMatch && !ps[u].out);
  const dropLeavers = () => active().filter((u) => ps[u].left).map((u) => { ps[u].out = round; return u; });
  const settleScores = () => active().forEach((u) => {
    const p = ps[u];
    p.rs = p.rs || {};
    // no final score arrived (phone locked, connection lost, left): the last live score counts
    if (p.rs['r' + round] === undefined) p.rs['r' + round] = p.live && p.live.r === round ? p.live.s || 0 : 0;
    p.total = sumRs(p);
  });
  if (step === 'solo') { // the last player goes on alone; start: when his round (would have) started, without the pause
    if (!needsAsk(l)) return undefined;
    l.solo = true;
    if (l.status === 'round') l.start = start; else l.next = now + RESULTS_MS;
    return l;
  }
  if (step === 'finish') { // the last player stops: the win and the current score count
    if (!uid || soleUid(l) !== uid) return undefined;
    if (l.status === 'round') {
      if (score !== null && score !== undefined && rsOf(ps[uid], round) === undefined) ps[uid].live = { r: round, s: score };
      settleScores();
    }
    dropLeavers();
    l.elim = null; l.next = null; l.status = 'done';
    return l;
  }
  if (step === 'settle') {
    if (l.status !== 'round') return undefined;
    settleScores();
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

// ---------------------------------------------------------------- lobbies stay: they can be entered again when everybody is gone
const OFFLINE_KEEP_MS = 5 * 60e3; // offline this long: removed from a waiting lobby
const STALE_MS = 3 * 60e3;        // no sign of life from a running match with nobody in it
const STALE_OWN_MS = 10 * 60e3;   // the same for somebody who was playing in it (reload, phone locked)

// The lobby for the next match. `last` = result of the finished one, for players who have not seen the final screen.
export function toLobby(l, now) {
  const players = {}, ps = {}, list = l.status === 'done' ? ranked(l) : [];
  list.forEach((p, i) => { ps[p.uid] = { s: p.total || 0, place: i + 1 }; });
  entries(l).filter((p) => p.on && !p.left).forEach((p) => { players[p.uid] = { n: p.n, joined: p.joined, on: true, ready: false, total: 0, out: 0, ...wins(p) }; });
  return { title: l.title, created: l.created || now, touched: now, status: 'lobby', round: 0, players, last: list.length ? { match: l.match, n: list.length, ps } : l.last || null };
}
// Somebody opens the lobby: clears up what is left of old matches and says if he can come in.
export function enterable(cur, uid, now) {
  let l = { ...cur, emo: null };
  const others = entries(l).filter((p) => p.uid !== uid && p.on && !p.left), own = l.players && l.players[uid];
  const mineRuns = own && own.inMatch && !own.left;
  if (l.status !== 'lobby' && !others.length && (l.status === 'done' || now - (l.touched || 0) > (mineRuns ? STALE_OWN_MS : STALE_MS))) l = toLobby(l, now);
  if (l.status === 'lobby') l.players = Object.fromEntries(Object.entries(l.players || {}).filter(([u, p]) => u === uid || p.on || now - (p.offAt || p.joined || 0) < OFFLINE_KEEP_MS));
  const known = !!(l.players && l.players[uid]);
  const error = known ? null : l.status === 'round' || l.status === 'results' ? 'running' : Object.keys(l.players || {}).length >= 10 ? 'full' : null;
  return { l, error };
}
