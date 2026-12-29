// Firebase wrapper: anonymous login, server time, leaderboards and multiplayer lobbies.
import { firebaseConfig } from './firebase-config.js';
import * as M from './match.js';

let fb = null, db = null, auth = null, uid = null, offset = 0, readyP = null;
const EMU = new URLSearchParams(location.search).has('emu');

const CFG = EMU ? { apiKey: 'demo-key', projectId: 'demo-rajkotowers', databaseURL: `http://${location.hostname}:9000/?ns=demo-rajkotowers-default-rtdb` } : firebaseConfig;
const emulate = (a, d) => { fb.connectAuthEmulator(a, `http://${location.hostname}:9099`, { disableWarnings: true }); fb.connectDatabaseEmulator(d, location.hostname, 9000); };

export const online = () => !!uid;
export const myUid = () => uid;
export const serverNow = () => Date.now() + offset;

export function init() {
  if (readyP) return readyP;
  readyP = (async () => {
    try {
      fb = await import('./vendor/firebase.js');
      const app = fb.initializeApp(CFG);
      auth = fb.getAuth(app);
      db = fb.getDatabase(app);
      if (EMU) emulate(auth, db);
      const cred = await Promise.race([fb.signInAnonymously(auth), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))]);
      uid = cred.user.uid;
      fb.onValue(fb.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
      return uid;
    } catch (e) {
      console.warn('offline', e);
      readyP = null;
      return null;
    }
  })();
  return readyP;
}

const R = (p) => fb.ref(db, p);
export const ref = R;
export const get = async (p) => (await fb.get(R(p))).val();
export const set = (p, v) => fb.set(R(p), v);
export const update = (p, v) => fb.update(R(p), v);
export const remove = (p) => fb.remove(R(p));
export const watch = (p, cb) => fb.onValue(R(p), (s) => cb(s.val())); // returns unsubscribe
// not applied locally first: a refused transaction must never flash on screen
export const tx = (p, fn) => fb.runTransaction(R(p), fn, { applyLocally: false });
export const ts = () => fb.serverTimestamp();
// Reads and writes never return while the internet is gone. This gives up after a while (the promise is rejected).
export const within = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => { setTimeout(no, ms, new Error('timeout')); })]);

// ---------------------------------------------------------------- leaderboards
// lb/<cat><SEASON>/<key>/<uid> = { n: name, s: score, t: time, p: player id }
// The uid belongs to a device. Whoever restores his progress on a new phone gets a new uid but keeps his player id.
// A new season starts all global leaderboards from zero for everybody.
const SEASON = '-s2';
export async function submitScore(cat, key, name, score, extra = {}) {
  if (!(await init())) return false;
  try {
    await tx(`lb/${cat}${SEASON}/${key}/${uid}`, (cur) => {
      if (cur && cur.s >= score && cur.n === name && cur.p === extra.p && (cur.w || 0) >= (extra.w || 0)) return undefined; // keep the better one
      return { n: name, s: Math.max(score, cur ? cur.s : 0), t: Date.now(), ...extra };
    });
    return true;
  } catch (e) { console.warn(e); return false; }
}
// Puts the current name and player id on an own entry that is already there. Score and time stay.
export async function renameScore(cat, key, name, p) {
  if (!(await init())) return false;
  try {
    await tx(`lb/${cat}${SEASON}/${key}/${uid}`, (cur) => (cur && cur.n === name && cur.p === p ? undefined : cur && { ...cur, n: name, p }));
    return true;
  } catch (e) { console.warn(e); return false; }
}
export async function topScores(cat, key, limit = 50) {
  if (!(await init())) return null;
  try {
    const snap = await fb.get(fb.query(R(`lb/${cat}${SEASON}/${key}`), fb.orderByChild('s'), fb.limitToLast(limit)));
    const out = [];
    snap.forEach((c) => { out.push({ uid: c.key, ...c.val() }); });
    return onePerPlayer(out.reverse());
  } catch (e) { console.warn(e); return null; }
}
// old and new phone of the same player: the better score stays, with the newest name and the most wins
export const playerOf = (e) => e.p || e.uid;
function onePerPlayer(list) {
  const by = new Map();
  list.forEach((e) => {
    const a = by.get(playerOf(e));
    if (!a) { by.set(playerOf(e), e); return; }
    if (e.t > a.t) { a.t = e.t; a.n = e.n; }
    if (e.w > (a.w || 0)) a.w = e.w;
  });
  return [...by.values()];
}
// All worlds added up per player. Built from the lists of the single worlds, so everybody's earlier points count.
export async function totalScores(worlds) {
  const lists = await Promise.all([...Array(worlds)].map((_, i) => topScores('world', `w${i + 1}`, 200)));
  if (lists.every((l) => l === null)) return null;
  const by = {};
  lists.forEach((l) => (l || []).forEach((e) => {
    const p = by[playerOf(e)] = by[playerOf(e)] || { uid: e.uid, p: e.p, n: e.n, t: 0, s: 0, worlds: 0 };
    p.s += e.s; p.worlds++;
    if (e.t > p.t) { p.t = e.t; p.n = e.n; }
  }));
  return Object.values(by).sort((a, b) => b.s - a.s);
}
// Winner of a week of daily challenges: the points of all its days added up per player. Reads the lists of the single days.
// Returns { names, s } (more than one name only with equal points), { names: [] } if nobody played, null without a connection.
export async function weekWinner(days) {
  const lists = await Promise.all(days.map((d) => topScores('daily', d, 200)));
  if (lists.includes(null)) return null; // a missing day could make the wrong player win
  // days played before version 5.2.0 have no player id yet, the uid tells whose they are
  const ids = {}, by = {};
  lists.flat().forEach((e) => { if (e.p) ids[e.uid] = e.p; });
  lists.forEach((l) => l.forEach((e) => {
    const id = e.p || ids[e.uid] || e.uid, p = by[id] = by[id] || { n: e.n, t: 0, s: 0 };
    p.s += e.s;
    if (e.t > p.t) { p.t = e.t; p.n = e.n; }
  }));
  const s = Math.max(0, ...Object.values(by).map((p) => p.s));
  return { s, names: s ? Object.values(by).filter((p) => p.s === s).map((p) => p.n).sort() : [] };
}
export async function renameEverywhere(name) {
  // keep the shown name in sync for existing global entries (best effort)
  if (!(await init())) return;
  try { await update(`names/${uid}`, { n: name, t: Date.now() }); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- lobbies
export const lobbyKey = (name) => name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);

export async function createLobby(title, name, wins = 0) {
  if (!(await init())) return { error: 'offline' };
  const key = lobbyKey(title);
  if (key.length < 3) return { error: 'short' };
  const now = serverNow();
  let res;
  try { res = await tx(`lobbies/${key}`, (cur) => {
    if (cur && cur.status !== 'done' && now - (cur.touched || 0) < 3 * 3600e3 && cur.players && Object.values(cur.players).some((p) => p.on)) return undefined;
    return { title, created: now, touched: now, status: 'lobby', round: 0, players: { [uid]: { n: name, w: wins, ready: false, joined: now, on: true, total: 0, out: 0 } } };
  }); } catch (e) { console.warn(e); return { error: 'offline' }; }
  if (!res.committed) return { error: 'taken' };
  register(key, title, now);
  return { key };
}

// title: only known from the list of lobbies, then a lobby that was deleted meanwhile is simply opened again
export async function joinLobby(key, name, title = null, wins = 0) {
  if (!(await init())) return { error: 'offline' };
  try {
    if (!(await get(`lobbies/${key}`))) return title ? createLobby(title, name, wins) : { error: 'missing' };
    let error = null, found = null;
    const now = serverNow();
    await tx(`lobbies/${key}`, (cur) => {
      if (!cur) return cur;
      const r = M.enterable(cur, uid, now), l = r.l;
      error = r.error; found = l;
      if (error) return undefined;
      const old = l.players && l.players[uid];
      l.players = { ...l.players, [uid]: old ? { ...old, on: true, left: null, offAt: null, n: name, w: wins } : { n: name, w: wins, ready: false, joined: now, on: true, total: 0, out: 0 } };
      l.touched = l.status === 'lobby' ? now : l.touched || now;
      return l;
    });
    if (error) return { error };
    if (!found) return { error: 'missing' };
    register(key, found.title, found.created || now);
    return { key };
  } catch (e) { console.warn(e); return { error: 'offline' }; }
}

// The newest lobbies, for joining with one tap: lobbies/_index = { list: { key: { title, t: created } } }.
// No lobby name can collide with it, lobbyKey() never contains "_". title and status are required by the database rules.
const INDEX = 'lobbies/_index', INDEX_MAX = 8;
function register(key, title, t) {
  tx(INDEX, (cur) => {
    const list = { ...(cur && cur.list) };
    if (list[key] && list[key].t >= t) return undefined;
    list[key] = { title, t };
    return { title: 'index', status: 'index', list: Object.fromEntries(Object.entries(list).sort((a, b) => b[1].t - a[1].t).slice(0, INDEX_MAX)) };
  }).catch((e) => console.warn(e));
}
// The lobby created last. If a match is running there, the next one that can really be entered.
export async function latestLobby() {
  if (!(await init())) return null;
  try {
    const list = Object.entries((await get(`${INDEX}/list`)) || {}).sort((a, b) => b[1].t - a[1].t);
    for (const [key, { title }] of list) {
      const cur = await get(`lobbies/${key}`);
      const { l, error } = cur ? M.enterable(cur, uid, serverNow()) : { l: null, error: null };
      if (!error) return { key, title, names: M.entries(l).filter((p) => p.on && !p.left && p.uid !== uid).map((p) => p.n) };
    }
  } catch (e) { console.warn(e); }
  return null;
}

// Keeps players/<uid>/on correct for as long as we are in the lobby, also after connection losses:
// the server forgets onDisconnect handlers once they have fired, so they are set again on every connect.
export function keepPresence(key, onChange) {
  const p = `lobbies/${key}/players/${uid}`;
  return watch('.info/connected', (up) => {
    onChange(!!up);
    if (!up) return;
    fb.onDisconnect(R(p)).update({ on: false, offAt: ts() }).then(() => update(p, { on: true, offAt: null })).catch(() => {});
  });
}
// After the phone was locked or the app was in the background, the old connection is often dead without anyone noticing.
export function reconnect() { if (db) { fb.goOffline(db); fb.goOnline(db); } }
export function offline() { if (db) fb.goOffline(db); } // for tests

export async function leaveLobby(key) {
  if (!uid || !key) return;
  try {
    const p = `lobbies/${key}/players/${uid}`;
    await fb.onDisconnect(R(p)).cancel();
    const l = await get(`lobbies/${key}`);
    if (!l || !l.players) return;
    const others = Object.entries(l.players).filter(([u, x]) => u !== uid && !x.left);
    // the lobby itself stays, also when it is empty
    if (l.status === 'lobby') await remove(p);
    else if (!others.length) await tx(`lobbies/${key}`, (cur) => (cur ? { ...M.toLobby(cur, serverNow()), players: null } : cur));
    else await update(p, { on: false, left: true });
  } catch (e) { console.warn(e); }
}

// The latest reaction is stored at its sender: players/<uid>/emo = { e: emoji, t: time, q: id of a phrase, x: own text (speech bubbles only) }
export function sendReaction(key, r) {
  if (uid) update(`lobbies/${key}/players/${uid}`, { emo: { ...r, t: serverNow() } }).catch(() => {});
}

// ---------------------------------------------------------------- admin
// A second login next to the anonymous one, so that the admin's own phone keeps its uid. It ends when the app is closed.
// The rights come from the database rules alone; this address only turns the user name into what Firebase asks for.
const ADMIN = { user: 'admin.rajko', mail: 'admin.rajko@rajkotowers.firebaseapp.com' };
let adm = null;
export const isAdmin = () => !!adm;
export async function adminLogin(user, password) {
  if (user.trim().toLowerCase() !== ADMIN.user) return 'wrong';
  if (!(await init())) return 'offline';
  try {
    if (!adminLogin.app) {
      const app = fb.initializeApp(CFG, 'admin'), a = fb.initializeAuth(app, { persistence: fb.inMemoryPersistence }), d = fb.getDatabase(app);
      if (EMU) emulate(a, d);
      adminLogin.app = { a, d };
    }
    await within(fb.signInWithEmailAndPassword(adminLogin.app.a, ADMIN.mail, password), 15000);
    adm = adminLogin.app;
    return null;
  } catch (e) {
    const c = e.code || '';
    return /credential|password|user-not-found/.test(c) ? 'wrong' : /too-many/.test(c) ? 'many' : /not-allowed|configuration/.test(c) ? 'setup' : 'offline';
  }
}
export function adminLogout() { if (adm) fb.signOut(adm.a).catch(() => {}); adm = null; }
export const adminGet = async (p) => (await within(fb.get(fb.ref(adm.d, p)))).val();
export const adminUpdate = (v) => within(fb.update(fb.ref(adm.d), v));
