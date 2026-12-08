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
export const tx = (p, fn) => fb.runTransaction(R(p), fn);
export const onDisconnectSet = (p, v) => fb.onDisconnect(R(p)).set(v);
export const ts = () => fb.serverTimestamp();

// ---------------------------------------------------------------- leaderboards
// lb/<cat>/<key>/<uid> = { n: name, s: score, t: time }
export async function submitScore(cat, key, name, score, extra = {}) {
  if (!(await init())) return false;
  try {
    await tx(`lb/${cat}/${key}/${uid}`, (cur) => {
      if (cur && cur.s >= score && cur.n === name) return undefined; // keep the better one
      return { n: name, s: Math.max(score, cur ? cur.s : 0), t: Date.now(), ...extra };
    });
    return true;
  } catch (e) { console.warn(e); return false; }
}
export async function topScores(cat, key, limit = 50) {
  if (!(await init())) return null;
  try {
    const snap = await fb.get(fb.query(R(`lb/${cat}/${key}`), fb.orderByChild('s'), fb.limitToLast(limit)));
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
  const res = await tx(`lobbies/${key}`, (cur) => {
    if (cur && cur.status !== 'done' && now - (cur.touched || 0) < 3 * 3600e3 && cur.players && Object.values(cur.players).some((p) => p.on)) return undefined;
    return { title, created: now, touched: now, status: 'lobby', round: 0, players: { [uid]: { n: name, ready: false, joined: now, on: true, total: 0, out: 0 } } };
  });
  if (!res.committed) return { error: 'taken' };
  await onDisconnectSet(`lobbies/${key}/players/${uid}/on`, false);
  return { key };
}

export async function joinLobby(key, name) {
  if (!(await init())) return { error: 'offline' };
  const l = await get(`lobbies/${key}`);
  if (!l) return { error: 'missing' };
  const me = l.players && l.players[uid];
  if (!me) {
    if (l.status !== 'lobby') return { error: 'running' };
    if (Object.keys(l.players || {}).length >= 10) return { error: 'full' };
    await set(`lobbies/${key}/players/${uid}`, { n: name, ready: false, joined: serverNow(), on: true, total: 0, out: 0 });
  } else {
    await update(`lobbies/${key}/players/${uid}`, { on: true, n: name });
  }
  await onDisconnectSet(`lobbies/${key}/players/${uid}/on`, false);
  await update(`lobbies/${key}`, { touched: serverNow() });
  return { key, lobby: await get(`lobbies/${key}`) };
}

export async function leaveLobby(key) {
  if (!uid || !key) return;
  try {
    const l = await get(`lobbies/${key}`);
    if (!l || !l.players) return;
    if (l.status === 'lobby') await remove(`lobbies/${key}/players/${uid}`);
    else await update(`lobbies/${key}/players/${uid}`, { on: false, left: true });
    const others = Object.entries(l.players).filter(([u, p]) => u !== uid && p.on);
    if (!others.length) await remove(`lobbies/${key}`);
  } catch (e) { console.warn(e); }
}

export function sendEmoji(key, e) {
  if (!uid) return;
  fb.push(R(`lobbies/${key}/emo`), { u: uid, e, t: serverNow() });
}
export function watchEmoji(key, cb) {
  const since = serverNow() - 2000;
  return fb.onChildAdded(fb.query(R(`lobbies/${key}/emo`), fb.orderByChild('t'), fb.limitToLast(5)), (s) => { const v = s.val(); if (v && v.t >= since) cb(v); });
}
