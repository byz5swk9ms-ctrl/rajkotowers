// Firebase wrapper: anonymous login, server time, leaderboards and multiplayer lobbies.
import { firebaseConfig } from './firebase-config.js';

let fb = null, db = null, auth = null, uid = null, offset = 0, readyP = null;
const EMU = new URLSearchParams(location.search).has('emu');

export const online = () => !!uid;
export const myUid = () => uid;
export const serverNow = () => Date.now() + offset;

export function init() {
  if (readyP) return readyP;
  readyP = (async () => {
    try {
      fb = await import('./vendor/firebase.js');
      const cfg = EMU ? { apiKey: 'demo-key', projectId: 'demo-rajkotowers', databaseURL: `http://${location.hostname}:9000/?ns=demo-rajkotowers-default-rtdb` } : firebaseConfig;
      const app = fb.initializeApp(cfg);
      auth = fb.getAuth(app);
      db = fb.getDatabase(app);
      if (EMU) { fb.connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true }); fb.connectDatabaseEmulator(db, location.hostname, 9000); }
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
export const onDisconnectSet = (p, v) => fb.onDisconnect(R(p)).set(v);
export const ts = () => fb.serverTimestamp();

// ---------------------------------------------------------------- leaderboards
// lb/<cat><SEASON>/<key>/<uid> = { n: name, s: score, t: time }
// A new season starts all global leaderboards from zero for everybody.
const SEASON = '-s2';
export async function submitScore(cat, key, name, score, extra = {}) {
  if (!(await init())) return false;
  try {
    await tx(`lb/${cat}${SEASON}/${key}/${uid}`, (cur) => {
      if (cur && cur.s >= score && cur.n === name) return undefined; // keep the better one
      return { n: name, s: Math.max(score, cur ? cur.s : 0), t: Date.now(), ...extra };
    });
    return true;
  } catch (e) { console.warn(e); return false; }
}
export async function topScores(cat, key, limit = 50) {
  if (!(await init())) return null;
  try {
    const snap = await fb.get(fb.query(R(`lb/${cat}${SEASON}/${key}`), fb.orderByChild('s'), fb.limitToLast(limit)));
    const out = [];
    snap.forEach((c) => { out.push({ uid: c.key, ...c.val() }); });
    return out.reverse();
  } catch (e) { console.warn(e); return null; }
}
export async function renameEverywhere(name) {
  // keep the shown name in sync for existing global entries (best effort)
  if (!(await init())) return;
  try { await update(`names/${uid}`, { n: name, t: Date.now() }); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- lobbies
export const lobbyKey = (name) => name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);

export async function createLobby(title, name) {
  if (!(await init())) return { error: 'offline' };
  const key = lobbyKey(title);
  if (key.length < 3) return { error: 'short' };
  const now = serverNow();
  let res;
  try { res = await tx(`lobbies/${key}`, (cur) => {
    if (cur && cur.status !== 'done' && now - (cur.touched || 0) < 3 * 3600e3 && cur.players && Object.values(cur.players).some((p) => p.on)) return undefined;
    return { title, created: now, touched: now, status: 'lobby', round: 0, players: { [uid]: { n: name, ready: false, joined: now, on: true, total: 0, out: 0 } } };
  }); } catch (e) { console.warn(e); return { error: 'offline' }; }
  if (!res.committed) return { error: 'taken' };
  return { key };
}

export async function joinLobby(key, name) {
  if (!(await init())) return { error: 'offline' };
  try {
    const l = await get(`lobbies/${key}`);
    if (!l) return { error: 'missing' };
    const me = l.players && l.players[uid];
    if (!me) {
      if (l.status !== 'lobby') return { error: 'running' };
      if (Object.keys(l.players || {}).length >= 10) return { error: 'full' };
      await set(`lobbies/${key}/players/${uid}`, { n: name, ready: false, joined: serverNow(), on: true, total: 0, out: 0 });
    } else await update(`lobbies/${key}/players/${uid}`, { on: true, left: null, n: name });
    await update(`lobbies/${key}`, { touched: serverNow() });
    return { key };
  } catch (e) { console.warn(e); return { error: 'offline' }; }
}

// Keeps players/<uid>/on correct for as long as we are in the lobby, also after connection losses:
// the server forgets onDisconnect handlers once they have fired, so they are set again on every connect.
export function keepPresence(key, onChange) {
  const p = `lobbies/${key}/players/${uid}`;
  return watch('.info/connected', (up) => {
    onChange(!!up);
    if (!up) return;
    onDisconnectSet(`${p}/on`, false).then(() => update(p, { on: true })).catch(() => {});
  });
}
// After the phone was locked or the app was in the background, the old connection is often dead without anyone noticing.
export function reconnect() { if (db) { fb.goOffline(db); fb.goOnline(db); } }
export function offline() { if (db) fb.goOffline(db); } // for tests

export async function leaveLobby(key) {
  if (!uid || !key) return;
  try {
    const p = `lobbies/${key}/players/${uid}`;
    await fb.onDisconnect(R(`${p}/on`)).cancel();
    const l = await get(`lobbies/${key}`);
    if (!l || !l.players) return;
    const others = Object.entries(l.players).filter(([u, x]) => u !== uid && !x.left);
    if (!others.length) await remove(`lobbies/${key}`);
    else if (l.status === 'lobby') await remove(p);
    else await update(p, { on: false, left: true });
  } catch (e) { console.warn(e); }
}

// The latest reaction is stored at its sender: players/<uid>/emo = { e: emoji, t: time, q: id of a phrase (speech bubble only) }
export function sendReaction(key, r) {
  if (uid) update(`lobbies/${key}/players/${uid}`, { emo: { ...r, t: serverNow() } }).catch(() => {});
}
