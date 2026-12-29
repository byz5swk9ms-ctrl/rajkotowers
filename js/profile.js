// Player profile, settings, statistics and local leaderboards (localStorage).
// A new key resets all progress for everybody. Only name and settings are taken over from the version before.
const KEY = 'rajkotowers.v3';
const OLD = 'rajkotowers.v2';
export const HELPERS = ['joker', 'blitz', 'shuffle', 'undo'];
export let wasReset = false;

const DEFAULTS = () => ({
  name: '', unlocked: 1, last: 1, stars: {}, best: {}, spells: { joker: 3, blitz: 3, shuffle: 3, undo: 3 },
  lastGift: '',              // kind of the last helper won with a level
  settings: { sound: true, music: true, vibrate: true, fx: true, fast: false, autohint: true },
  stats: {
    played: 0, won: 0, lost: 0, cards: 0, bestStreak: 0, bestRound: 0, totalScore: 0, time: 0, misses: 0, threeStars: 0,
    dailyPlayed: 0, dailyBest: 0, dailyStreak: 0, lastDaily: '', mpMatches: 0, mpWins: 0, mpBest: 0, mpRounds: 0, mpPlaces: 0,
  },
  daily: {},                 // 'YYYY-MM-DD' -> best score
  local: { worlds: {}, daily: {}, mp: [] }, // device leaderboards
  synced: {},                // world -> total and name that the leaderboard already has
  refill501: true,           // the helpers were filled up to 5 once with version 5.0.1, new players start with 3
  mpDeals: [],               // multiplayer deals already played on this device, they are not picked again
  pid: '',                   // player id in the leaderboards, stays the same on a new phone
  bak: null,                 // backup of the progress: { code, dev, t, h }, see backup.js
  got: {},                   // presents of the admin that were already added
  current: null, seenHowto: false, mpLobby: null, mpSeen: 0,
});

let wasRefilled = false;
export let P = load();
if (!P.pid) { P.pid = Array.from(crypto.getRandomValues(new Uint32Array(2)), (v) => v.toString(36)).join(''); save(); }
if (wasRefilled) save(); // at once, so that it happens only one time

function load() {
  const d = DEFAULTS();
  try {
    let o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!o) {
      const old = JSON.parse(localStorage.getItem(OLD) || 'null');
      if (old) { d.name = old.name || ''; d.settings = { ...d.settings, ...old.settings }; wasReset = (old.unlocked || 1) > 1; }
      return d;
    }
    if (!o.refill501) { // also in a level that is still open, its helpers are taken over when it goes on
      const fill = (s) => Object.fromEntries(HELPERS.map((k) => [k, Math.max(5, (s && s[k]) || 0)]));
      o.spells = fill(o.spells);
      const g = o.current && o.current.game;
      if (g) {
        g.spells = fill(g.spells);
        // the saved moves hold the helpers too, taking one back must not bring the old numbers back
        g.history = (g.history || []).map((h) => { const s = JSON.parse(h); return JSON.stringify({ ...s, spells: fill(s.spells) }); });
      }
      o.refill501 = wasRefilled = true;
    }
    return { ...d, ...o, settings: { ...d.settings, ...o.settings }, stats: { ...d.stats, ...o.stats }, local: { ...d.local, ...o.local } };
  } catch { return d; }
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* full / private mode */ } }
export function reset() { const keep = { settings: P.settings, name: P.name, pid: P.pid, got: P.got }; // the backup stays as it is, a new one starts
  P = Object.assign(DEFAULTS(), keep); save(); return P; }

// takes over a restored progress, the page is loaded again afterwards
export function replace(o) { P = Object.assign(DEFAULTS(), o); save(); }

// The helper for a level that was won or improved: a random one, but never the same kind twice in a row.
export function nextGift() {
  const kinds = HELPERS.filter((k) => k !== P.lastGift);
  return (P.lastGift = kinds[Math.floor(Math.random() * kinds.length)]);
}

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// sum of best level scores inside world w (0-based)
export function worldTotal(w) {
  let s = 0;
  for (let n = w * 10 + 1; n <= w * 10 + 10; n++) s += P.best[n] || 0;
  return s;
}
export function worldStars(w) {
  let s = 0;
  for (let n = w * 10 + 1; n <= w * 10 + 10; n++) s += P.stars[n] || 0;
  return s;
}

function upsert(list, entry, key = 'n', max = 15) {
  const i = list.findIndex((e) => e[key] === entry[key]);
  if (i >= 0) { if (entry.s > list[i].s) list[i] = entry; } else list.push(entry);
  list.sort((a, b) => b.s - a.s);
  list.length = Math.min(list.length, max);
}
export function localWorld(w, total) {
  const name = P.name || 'Ich';
  P.local.worlds[w] = P.local.worlds[w] || [];
  upsert(P.local.worlds[w], { n: name, s: total, d: today() });
}
export function localDaily(day, score) {
  const name = P.name || 'Ich';
  P.local.daily[day] = P.local.daily[day] || [];
  upsert(P.local.daily[day], { n: name, s: score, d: day });
  const days = Object.keys(P.local.daily).sort();
  while (days.length > 30) delete P.local.daily[days.shift()];
}
export function localMp(entry) {
  P.local.mp.push(entry);
  P.local.mp.sort((a, b) => b.s - a.s);
  P.local.mp.length = Math.min(P.local.mp.length, 30);
}
