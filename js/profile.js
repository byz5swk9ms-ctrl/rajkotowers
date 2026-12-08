// Player profile, settings, statistics and local leaderboards (localStorage).
const KEY = 'rajkotowers.v2';
const OLD = 'rajkotowers.v1';

const DEFAULTS = () => ({
  name: '', unlocked: 1, last: 1, stars: {}, best: {}, spells: { joker: 3, blitz: 2, shuffle: 2 },
  settings: { sound: true, music: true, vibrate: true, fx: true, fast: false, autohint: true },
  stats: {
    played: 0, won: 0, lost: 0, cards: 0, bestStreak: 0, bestRound: 0, totalScore: 0, time: 0, misses: 0, threeStars: 0,
    dailyPlayed: 0, dailyBest: 0, dailyStreak: 0, lastDaily: '', mpMatches: 0, mpWins: 0, mpBest: 0, mpRounds: 0, mpPlaces: 0,
  },
  daily: {},                 // 'YYYY-MM-DD' -> best score
  local: { worlds: {}, daily: {}, mp: [] }, // device leaderboards
  current: null, seenHowto: false, mpLobby: null,
});

export let P = load();

function load() {
  const d = DEFAULTS();
  try {
    let o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!o) {
      const v1 = JSON.parse(localStorage.getItem(OLD) || 'null');
      if (v1) { d.unlocked = v1.unlocked || 1; d.last = v1.last || 1; d.stars = v1.stars || {}; d.settings = { ...d.settings, ...v1.settings }; d.seenHowto = !!v1.seenHowto; }
      return d;
    }
    return { ...d, ...o, settings: { ...d.settings, ...o.settings }, stats: { ...d.stats, ...o.stats }, local: { ...d.local, ...o.local } };
  } catch { return d; }
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* full / private mode */ } }
export function reset() { const keep = { settings: P.settings, name: P.name }; P = Object.assign(DEFAULTS(), keep); save(); return P; }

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
