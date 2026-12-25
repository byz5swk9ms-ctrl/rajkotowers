// RajkoTowers – multiplayer: private lobbies, 10 synced rounds, eliminations, emoji, winner.
// The rules of a match live in match.js, this file is network + screens.
import { MP_POOL } from './levels.js';
import { rules, Game, parseLog } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { $, $$, fmt, esc, dialog, bind, toast, closeOverlay, ask } from './ui.js';
import { P, save, today, localMp } from './profile.js';
import * as B from './board.js';
import * as net from './net.js';
import * as M from './match.js';
import qrcode from './vendor/qrcode.js';

const { ROUNDS, sumRs, rsOf } = M;
const EMOJIS = ['👍', '😂', '😮', '😎', '🔥', '😭', '😡', '🎉', '🖕'];
// speech bubbles: only the id travels, so nobody can send other texts
const PHRASES = {
  danke: 'Danke!', noob: 'Noob!', loser: 'Loser!', gg: 'Gut gespielt!', king: 'Ich bin der King!', luck: 'Nur Glück gehabt!',
  robi: 'Robi ist der Krasseste!', next: 'Dich krieg ich!',
};
const OFFLINE_MS = 12000;    // offline this long: the round no longer waits for this player
const SETTLE_DELAY = 1200;   // lets the last player see the end of the round
const BACKUP_DELAY = 1800;   // if the host's phone sleeps, the next player moves the match on
let H = null;                // hooks from main.js
const fresh = () => ({ key: null, l: null, unsub: [], playing: '', screen: '', view: '', menu: false, stateKey: '', due: '', dueAt: 0, driving: 0, offAt: {}, emoSeen: null, lastEmo: 0, lastRes: null, downAt: 0, watch: null, table: null, noLive: {} });
let S = fresh();

export function setup(hooks) { H = hooks; }
export function debugState() { return S.l ? `${S.screen}-${S.l.round}` : ''; }
export const active = () => !!S.key;

// ---------------------------------------------------------------- helpers
const uidMe = () => net.myUid();
const me = () => (S.l && S.l.players ? S.l.players[uidMe()] : null);
const players = () => M.entries(S.l);
const path = () => `lobbies/${S.key}`;
const mine = (v) => net.update(`${path()}/players/${uidMe()}`, v).catch((e) => console.warn(e));
const byAge = () => players().filter((p) => p.on && !p.left).sort((a, b) => a.joined - b.joined);
const hostUid = () => (byAge()[0] || {}).uid;
const isHost = () => hostUid() === uidMe();
const stateKey = (l) => `${l.match || 0}|${l.status}|${l.round}`;
const roundKey = (l = S.l) => `${l.match}:${l.round}`;
const mpRunning = () => B.T.cfg && B.T.cfg.mode === 'mp' && !B.T.ended;
const canPlay = (l, p) => p.inMatch && !p.out && rsOf(p, l.round) === undefined;
export function shortNum(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace('.', ',') + ' Mio' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); }

function lobbyUrl(key) { return `${location.origin}${location.pathname}?lobby=${encodeURIComponent(key)}${new URLSearchParams(location.search).has('emu') ? '&emu' : ''}`; }
function errText(e) {
  return { offline: 'Keine Verbindung zum Server. Multiplayer braucht Internet.', taken: 'Diesen Lobby-Namen benutzt gerade schon jemand. Nimm einen anderen.', short: 'Der Lobby-Name braucht mindestens 3 Buchstaben oder Zahlen.', missing: 'Diese Lobby gibt es nicht (mehr).', running: 'In dieser Lobby läuft gerade schon ein Match.', full: 'Die Lobby ist voll (10 Spieler).' }[e] || 'Das hat nicht geklappt.';
}

// Shows a screen once and afterwards only replaces the parts that changed. Rebuilding everything on each
// update would restart the animations and swallow taps. parts: { name: html } -> elements with data-p="name".
function view(id, shell, parts, actions = {}) {
  const o = $('#overlay');
  if (S.view !== id || !$(`[data-view="${id}"]`, o)) {
    dialog(`<div data-view="${id}">${shell}</div>`, actions, { wide: true });
    bindReactions(o);
    S.view = id;
  }
  for (const [k, html] of Object.entries(parts)) {
    const el = $(`[data-p="${k}"]`, o);
    if (el && el._html !== html) { el.innerHTML = html; el._html = html; }
  }
}
const emoButtons = () => EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('');
const sayButtons = () => Object.entries(PHRASES).map(([k, t]) => `<button data-q="${k}">${t}</button>`).join('');
const reactRow = () => `<div class="emorow">${emoButtons()}</div><div class="sayrow">${sayButtons()}</div>`;
function bindReactions(root, after = () => {}) {
  $$('[data-e],[data-q]', root).forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); react(b.dataset); after(); }; });
}

// ---------------------------------------------------------------- entry points
export function rejoinHTML() {
  return P.mpLobby ? `<button class="btn rejoin" data-a="rejoin"><svg><use href="#i-users"/></svg>Zurück in Lobby „${esc(P.mpLobby)}“</button>` : '';
}
export function rejoin() { joinByKey(P.mpLobby); }
// The app was closed or reloaded in the middle of a match: go straight back in.
export const shouldRejoin = () => !!P.mpLobby && !!P.name && Date.now() - (P.mpSeen || 0) < 10 * 60e3;

export async function home() {
  const name = await H.ensureName('Unter diesem Namen sehen dich die anderen Spieler.');
  if (!name) return H.titleScreen();
  dialog(`<h2>Multiplayer</h2><p>Spiele mit 2 bis 10 Freunden in einer privaten Lobby. Alle haben die gleichen Karten, über 10 Runden, und die Zeit wird immer knapper. Wer zu wenig Punkte hat, scheidet nach und nach aus.</p>
    <div class="reward">Du spielst als <b>${esc(name)}</b></div>
    <div class="btns"><button class="btn primary" data-a="create">Lobby erstellen</button><button class="btn" data-a="join">Lobby beitreten</button>
    ${P.mpLobby ? `<button class="btn" data-a="rejoin">Zurück in „${esc(P.mpLobby)}“</button>` : ''}
    <div class="row"><button class="btn" data-a="name">Name ändern</button><button class="btn" data-a="back">Zurück</button></div></div>`, {
    create: async () => {
      const t = await ask('Lobby erstellen', 'Gib deiner Lobby einen Namen. Deine Freunde treten mit diesem Namen oder per QR-Code bei.', { placeholder: 'z.B. Familie Rajko', max: 24, ok: 'Erstellen' });
      if (!t) return home();
      busy('Lobby wird erstellt …');
      const r = await net.createLobby(t, P.name);
      if (r.error) { toast(errText(r.error), 4000); return home(); }
      enter(r.key);
    },
    join: async () => {
      const t = await ask('Lobby beitreten', 'Wie heißt die Lobby? Oder scanne einfach den QR-Code beim Gastgeber.', { placeholder: 'Lobby-Name', max: 24, ok: 'Beitreten' });
      if (!t) return home();
      joinByKey(net.lobbyKey(t));
    },
    rejoin: () => rejoin(),
    name: async () => { const n = await ask('Spielername', '', { value: P.name, max: 16 }); if (n) { P.name = n.slice(0, 16); save(); } home(); },
    back: () => H.titleScreen(),
  });
}
function busy(text) { dialog(`<h2>Moment …</h2><p>${text}</p><div class="spinner"></div>`, {}); }

export async function joinByKey(key) {
  const name = await H.ensureName('Unter diesem Namen sehen dich die anderen Spieler.');
  if (!name) return H.titleScreen();
  busy('Verbinde mit der Lobby …');
  const r = await net.joinLobby(key, P.name);
  if (r.error) {
    if (r.error === 'missing' || r.error === 'running') { P.mpLobby = null; save(); }
    toast(errText(r.error), 4000);
    return H.titleScreen();
  }
  enter(key);
}

function enter(key) {
  unwatchLobby();
  S = fresh();
  S.key = key;
  P.mpLobby = key; save();
  S.unsub = [net.watch(path(), onLobby), net.keepPresence(key, onConnection)];
  S.timer = setInterval(drive, 500);
}
function unwatchLobby() { S.unsub.forEach((f) => f()); S.unsub = []; clearInterval(S.timer); }
function close() {
  unwatchLobby();
  closeTable();
  if (B.T.cfg && B.T.cfg.mode === 'mp') B.stopRound();
  closeEmoPop();
  S = fresh();
  P.mpLobby = null; P.mpGame = null; P.mpSeen = 0; save();
}
function leave() {
  const key = S.key;
  close();
  net.leaveLobby(key);
  H.titleScreen();
}
function onConnection(up) {
  S.downAt = up ? 0 : S.downAt || Date.now();
  if (up && S.warned) { S.warned = false; toast('Wieder verbunden', 1500); }
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S.key && hiddenAt && Date.now() - hiddenAt > 3000) net.reconnect();
});

// pause button during a match
export function menu() {
  const running = mpRunning();
  const back = () => { S.menu = false; closeOverlay(); if (!running || B.T.ended) render(); };
  S.menu = true; S.view = '';
  dialog(`<h2>Match</h2><p>${running ? 'Die Zeit läuft weiter, auch während dieses Fenster offen ist!' : 'Lobby „' + esc(S.l ? S.l.title : '') + '“'}</p>
    <div class="btns"><button class="btn primary" data-a="go">${running ? 'Weiterspielen' : 'Zurück zum Match'}</button><button class="btn" data-a="leave">Match verlassen</button></div>`, {
    go: back,
    leave: () => dialog(`<h2>Wirklich verlassen?</h2><p>${me() && me().out ? 'Dann kannst du nicht mehr zuschauen.' : 'Du scheidest aus dem Match aus und kannst nicht mehr zurück.'}</p><div class="btns"><button class="btn primary" data-a="no">Nein, bleiben</button><button class="btn" data-a="yes">Ja, verlassen</button></div>`, { no: back, yes: () => leave() }),
  });
}

// ---------------------------------------------------------------- lobby state
function onLobby(l) {
  if (!S.key) return;
  if (!l || !l.players || !l.players[uidMe()]) {
    toast(l ? 'Du bist nicht mehr in der Lobby.' : 'Die Lobby wurde geschlossen.', 3500);
    close();
    return H.titleScreen();
  }
  const prev = S.l;
  S.l = l;
  if (!me().on) mine({ on: true });
  if (prev && prev.status === 'lobby' && Object.keys(l.players).length > Object.keys(prev.players || {}).length) audio.sfx.pop();
  players().forEach((p) => { if (p.on) delete S.offAt[p.uid]; else S.offAt[p.uid] = S.offAt[p.uid] || Date.now(); });
  readEmojis();
  render();
}

function render() {
  const l = S.l; if (!l) return;
  const m = me(), sk = stateKey(l);
  if (sk !== S.stateKey) {
    S.stateKey = sk; S.menu = false;
    P.mpSeen = l.status === 'round' || l.status === 'results' ? Date.now() : 0; save();
  }
  if (l.status !== 'round') { closeTable(); if (mpRunning()) B.stopRound(); }
  if (l.status === 'round' && canPlay(l, m)) {
    if (S.playing !== roundKey()) startMpRound(); else updateRank();
    return;
  }
  if (S.menu) return;
  if (l.status === 'lobby') lobbyScreen();
  else if (l.status === 'round') { if (!watchScreen()) waitScreen(); }
  else if (l.status === 'results') resultsScreen();
  else if (l.status === 'done') finalScreen();
}

// ---------------------------------------------------------------- lobby screen
function lobbyScreen() {
  const l = S.l, m = me(), url = lobbyUrl(S.key);
  const list = players().sort((a, b) => a.joined - b.joined);
  const N = list.filter((p) => p.on).length, ready = list.filter((p) => p.on && p.ready).length, hostId = hostUid();
  if (S.screen !== 'lobby') { H.applyTheme('home'); $('#app').classList.add('title-mode'); }
  S.screen = 'lobby';
  let qr = '';
  if (S.view !== 'lobby') try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { /* ignore */ }
  view('lobby', `<div class="lobby"><h2>Lobby „${esc(l.title)}“</h2>
    <div class="lobby-cols"><div class="qrbox">${qr}<small>QR-Code scannen zum Beitreten</small>
      <div class="row"><button class="btn sm" data-a="share">Link teilen</button><button class="btn sm" data-a="copy">Kopieren</button></div></div>
    <div class="lobby-side"><div class="plist" data-p="list"></div>
      <p class="plan" data-p="plan"></p>
      <div class="btns"><button class="btn big" id="btn-ready" data-a="ready"><span data-p="rdy"></span></button>
      <button class="btn quiet" data-a="leave">Lobby verlassen</button></div>
      <p class="hint">Das Match startet automatisch, sobald alle bereit sind.</p></div></div></div>`, {
    list: list.map((p) => `<div class="prow${p.uid === uidMe() ? ' me' : ''}${p.on ? '' : ' off'}"><span class="pn">${p.uid === hostId ? '👑 ' : ''}${esc(p.n)}${p.on ? '' : ' <small>(offline)</small>'}</span><span class="pr ${p.ready ? 'ok' : ''}">${p.ready ? 'Bereit ✓' : 'wartet …'}</span></div>`).join(''),
    plan: `${N} Spieler · ${ready}/${N} bereit<br><small>${N >= 2 ? planText(N) : 'Mindestens 2 Spieler nötig.'}</small>`,
    rdy: m.ready ? 'Doch nicht bereit' : 'Ich bin bereit!',
  }, {
    ready: () => mine({ ready: !me().ready }),
    leave: () => leave(),
    share: async () => { try { if (navigator.share) await navigator.share({ title: 'RajkoTowers', text: `Komm in meine RajkoTowers-Lobby „${l.title}“!`, url }); else { await navigator.clipboard.writeText(url); toast('Link kopiert'); } } catch { /* cancelled */ } },
    copy: async () => { try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch { toast(url, 6000); } },
  });
  $('#btn-ready').classList.toggle('primary', !m.ready);
}
function planText(n) {
  const outs = [];
  for (let r = 3; r <= 9; r++) { const e = M.elimAfter(n, r); if (e) outs.push(`${r}${e > 1 ? ` (${e} Spieler)` : ''}`); }
  return `10 Runden. Ausgeschieden wird nach Runde ${outs.join(', ')}. Runde 10 spielt der letzte Übrige allein.`;
}

// ---------------------------------------------------------------- moving the match on
// Normally the host does this. If its phone sleeps, the others take over one after the other. The steps are
// transactions that check the current state, so it does no harm if two devices try at the same time.
async function drive() {
  const l = S.l;
  if (!l || !S.key) return;
  if (S.downAt && Date.now() - S.downAt > 2500 && !S.warned) { S.warned = true; toast('Verbindung unterbrochen, verbinde neu …', 60000); }
  const isGone = (u) => S.offAt[u] && Date.now() - S.offAt[u] > OFFLINE_MS;
  const step = M.dueStep(l, net.serverNow(), isGone);
  const due = step ? `${step}|${stateKey(l)}` : '';
  if (due !== S.due) { S.due = due; S.dueAt = Date.now(); }
  if (!step) return;
  const rank = Math.max(0, byAge().findIndex((p) => p.uid === uidMe()));
  if (Date.now() - S.dueAt < (step === 'settle' ? SETTLE_DELAY : 0) + rank * BACKUP_DELAY) return;
  if (Date.now() - S.driving < 6000) return;
  S.driving = Date.now();
  const st = S, seeds = MP_POOL.map((b) => b[Math.floor(Math.random() * b.length)]);
  try {
    await net.tx(path(), (cur) => (cur ? M.advance(cur, step, net.serverNow(), { round: l.round, seeds }) : cur));
  } catch (e) { console.warn('step', step, e); }
  st.driving = 0;
}

// ---------------------------------------------------------------- playing a round
function mpControls() {
  return `<div class="mprank" id="mprank"></div><button class="cbtn" id="btn-emo"><svg><use href="#i-smile"/></svg><span>Emoji</span></button>`;
}
function bindMpControls(c) {
  $('#btn-emo', c).onclick = () => toggleEmoPop();
}
function toggleEmoPop() {
  if ($('#emopop')) return closeEmoPop();
  const pop = document.createElement('div'); pop.id = 'emopop'; pop.className = 'emopop';
  // phrases only for spectators: nobody has time to read a menu in the middle of a round
  pop.innerHTML = `<div class="emogrid">${emoButtons()}</div>${S.table ? `<div class="sayrow">${sayButtons()}</div>` : ''}`;
  $('#stage').appendChild(pop);
  bindReactions(pop, closeEmoPop);
}
function closeEmoPop() { const p = $('#emopop'); if (p) p.remove(); }
function react({ e, q }) {
  const t = Date.now();
  if (t - S.lastEmo < 900) return;
  S.lastEmo = t;
  net.sendReaction(S.key, q ? { e: '💬', q } : { e }); // versions before 3.1 only know e
}
function readEmojis() {
  const first = !S.emoSeen;
  S.emoSeen = S.emoSeen || {};
  players().forEach((p) => {
    if (!p.emo || p.emo.t === S.emoSeen[p.uid]) return;
    S.emoSeen[p.uid] = p.emo.t;
    if (!first && Math.abs(net.serverNow() - p.emo.t) < 8000) showEmoji(p);
  });
}
function showEmoji(p) {
  if (Object.keys(PHRASES).includes(p.emo.q)) return showPhrase(p);
  const el = document.createElement('div');
  el.className = 'emobubble';
  el.style.left = (12 + Math.random() * 70) + '%';
  el.innerHTML = `<span>${esc(p.emo.e)}</span><small>${esc(p.n)}</small>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

const LANES = [null, null, null];
function showPhrase(p) {
  const playing = mpRunning() || !!S.table; // cards on screen: only one small bubble at the bottom, never on top of them
  let k = playing ? 0 : LANES.findIndex((x) => !x || !x.isConnected);
  if (k < 0) k = LANES.reduce((a, x, i) => (x.dataset.t < LANES[a].dataset.t ? i : a), 0);
  if (LANES[k]) LANES[k].remove();
  const el = LANES[k] = document.createElement('div');
  el.className = `say${playing ? ' small' : ''}${p.uid === uidMe() ? ' me' : ''}`;
  el.dataset.t = Date.now(); el.style.setProperty('--lane', k);
  el.innerHTML = `<small>${esc(p.n)}</small><b>${PHRASES[p.emo.q]}</b>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function startMpRound() {
  const l = S.l, r = l.round, uid = uidMe();
  S.playing = roundKey(); S.screen = 'game'; S.view = '';
  closeTable(); closeOverlay(); closeEmoPop();
  if (!me().out) S.watch = null;
  H.applyTheme(r - 1);
  const saved = P.mpGame && P.mpGame.key === S.key && P.mpGame.match === l.match && P.mpGame.round === r ? P.mpGame.game : null;
  // m = move log for spectators. Sent at most every 700 ms, the last move is never left out.
  const live = (g, s, more) => ({ r, s, c: g.cleared, ...(typeof g.log === 'string' ? { m: g.log } : {}), ...more });
  let lastSent = 0, sendT = 0;
  const sendLive = () => {
    if (sendT) return;
    sendT = setTimeout(() => {
      sendT = 0;
      if (S.playing !== roundKey() || !mpRunning()) return;
      lastSent = Date.now();
      mine({ live: live(B.T.game, B.T.game.score) });
    }, Math.max(0, 700 - (Date.now() - lastSent)));
  };
  B.startRound({
    mode: 'mp', label: `Runde ${r}<small>/${ROUNDS}</small>`, level: r, seed: l.seeds[r - 1], round: r, helpers: false, timed: true, world: Math.min(9, r - 1),
    startAt: l.start, now: net.serverNow,
    controlsHTML: mpControls(), bindControls: bindMpControls,
    onAction: () => {
      sendLive();
      P.mpGame = { key: S.key, match: l.match, round: r, game: B.T.game.toJSON() };
      save();
    },
    onEnd: (reason, res) => {
      const m = me();
      const prevTotal = sumRs(m, r - 1);
      mine({ [`rs/r${r}`]: res.total, total: prevTotal + res.total, live: live(B.T.game, res.total, { done: true }) });
      P.mpGame = null;
      P.stats.mpRounds++;
      H.recordStats(B.T.game, res.won, res.total);
      save();
      res.won ? audio.sfx.win() : audio.sfx.lose();
      if (res.won && P.settings.fx) fx.burst(innerWidth / 2, innerHeight / 2, 40, 1.2);
      S.lastRes = { k: S.playing, res, misses: B.T.game.misses, penalties: B.T.game.penalties, bestStreak: B.T.game.bestStreak };
      S.menu = false; S.view = '';
      const k = S.playing;
      S.hold = Date.now() + (res.won ? 900 : 400);
      setTimeout(() => { if (S.l && S.playing === k) render(); }, res.won ? 920 : 420);
    },
  }, saved);
  updateRank();
}
function liveRanking() {
  const r = S.l.round, uid = uidMe();
  return M.stillIn(S.l).map((p) => {
    const live = p.uid === uid && mpRunning() && S.playing === roundKey() ? B.T.game.score : rsOf(p, r) ?? (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, cur: sumRs(p, r - 1) + live };
  }).sort((a, b) => b.cur - a.cur);
}
function updateRank() {
  const el = $('#mprank'); if (!el || !S.l) return;
  const r = S.l.round, uid = uidMe(), list = liveRanking();
  const html = list.slice(0, 5).map((p, i) => `<span class="${p.uid === uid ? 'me' : ''}${p.live && p.live.done && p.live.r === r ? ' done' : ''}"><i>${i + 1}</i>${esc(p.n)} <b>${shortNum(p.cur)}</b></span>`).join('');
  if (el._html !== html) { el.innerHTML = html; el._html = html; }
}
setInterval(() => {
  if (!S.key || !S.l) return;
  if (S.screen === 'game') updateRank();
  else if (S.screen === 'watch') { if (!S.menu) render(); }
  else if (!S.menu && S.screen === 'wait' && S.l.status === 'round') waitScreen();
  else if (S.screen === 'results') tickResults();
}, 500);

// ---------------------------------------------------------------- spectating: the table of another player
// Whoever is out or has finished the round picks a player. S.watch = the choice (kept for the next rounds),
// S.table = the table that is on screen. The moves come from the log in players/<uid>/live/m.
const WATCH_STEP = 260;
const logOf = (l, p) => (p.live && p.live.r === l.round && typeof p.live.m === 'string' ? p.live.m : '');
// who can be watched: in a round everybody still playing, in the standings everybody who plays the next round
const watchable = (l) => M.stillIn(l).filter((p) => p.uid !== uidMe() && !p.left && (l.status !== 'round' || canPlay(l, p)));

function pickHTML(l, title) {
  const list = watchable(l);
  if (!list.length || (l.status === 'results' && M.isOver(l))) return '';
  return `<div class="pick"><b>${title}</b><div class="pickrow">${list.map((p) => `<button data-watch="${esc(p.uid)}" class="${S.watch === p.uid ? 'on' : ''}"><svg><use href="#i-eye"/></svg>${esc(p.n)}</button>`).join('')}</div></div>`;
}
// one listener on the container: its buttons are replaced when the list changes
function bindPick() {
  const el = $('[data-p="pick"]'); if (!el || el.onclick) return;
  el.onclick = (e) => {
    const b = e.target.closest('[data-watch]'); if (!b) return;
    audio.unlockAudio(); audio.sfx.click();
    S.watch = S.l.status !== 'round' && S.watch === b.dataset.watch ? null : b.dataset.watch;
    render();
  };
}

function closeTable() {
  if (!S.table) return;
  clearInterval(S.table.timer);
  S.table = null;
  if (B.T.cfg && B.T.cfg.mode === 'watch') B.stopRound();
  closeEmoPop();
}
function stopWatching() { S.watch = null; closeTable(); render(); }

// returns false if there is nothing to watch, then the live standings are shown
function watchScreen() {
  const l = S.l, r = l.round, p = S.watch && players().find((x) => x.uid === S.watch);
  if (S.hold > Date.now()) return false;
  if (!p || p.left) { S.watch = null; closeTable(); return false; }
  const key = `${roundKey()}:${p.uid}`, open = S.table && S.table.key === key;
  if (!p.inMatch || p.out) { S.watch = null; closeTable(); return false; }
  if (!open && !canPlay(l, p)) { closeTable(); return false; }
  if (p.live && p.live.r === r && p.live.c > 0 && typeof p.live.m !== 'string') {
    toast(`Bei ${p.n} geht Zuschauen erst nach dem App-Update.`, 3500);
    S.watch = null; closeTable(); return false;
  }
  if (!open) openTable(l, p, key);
  const T = S.table, tokens = parseLog(logOf(l, p));
  if (tokens.length < T.done || tokens.slice(0, T.done).join('') !== T.tokens.slice(0, T.done).join('')) { closeTable(); openTable(l, p, key); }
  S.table.tokens = tokens;
  updateWatchBar();
  // finished: leave the last picture for a moment, then show the standings with the other players
  if (!canPlay(l, p) && S.table.done >= tokens.length) {
    if (!S.table.endAt) { S.table.endAt = Date.now() + 2200; toast(`${p.n} ist fertig: ${fmt(rsOf(p, r) || 0)} Punkte`, 2200); }
    else if (Date.now() > S.table.endAt) { closeTable(); return false; }
  }
  return true;
}
function openTable(l, p, key) {
  closeTable();
  const r = l.round, seed = l.seeds[r - 1], log = logOf(l, p), tokens = parseLog(log);
  S.screen = 'watch'; S.view = '';
  closeOverlay(); closeEmoPop();
  $('#toast').classList.add('hidden');
  H.applyTheme(r - 1);
  const running = tokens.length || net.serverNow() > l.start;
  S.table = { key, uid: p.uid, tokens, done: tokens.length, last: 0 };
  B.startRound({
    mode: 'watch', label: `<svg class="eye"><use href="#i-eye"/></svg><em>${esc(p.n)}</em>`, level: r, seed, round: r, helpers: false, timed: true, world: Math.min(9, r - 1),
    startAt: l.start, now: net.serverNow,
    controlsHTML: `<button class="cbtn" id="btn-overview"><svg><use href="#i-stats"/></svg><span>Übersicht</span></button><div class="mprank pickbar" id="watchbar"></div><button class="cbtn" id="btn-emo"><svg><use href="#i-smile"/></svg><span>Reagieren</span></button>`,
    bindControls: (c) => {
      $('#btn-overview', c).onclick = () => { audio.sfx.click(); stopWatching(); };
      $('#btn-emo', c).onclick = () => toggleEmoPop();
      $('#watchbar', c).onclick = (e) => { const b = e.target.closest('[data-watch]'); if (b && b.dataset.watch !== S.watch) { audio.sfx.click(); S.watch = b.dataset.watch; render(); } };
    },
  }, running ? Game.replay(seed, { round: r }, log).toJSON() : null);
  S.table.timer = setInterval(() => {
    const T = S.table;
    if (!T || T.done >= T.tokens.length || B.T.busy || B.T.paused) return;
    if (Date.now() - T.last < (T.tokens.length - T.done > 4 ? WATCH_STEP / 2 : WATCH_STEP)) return;
    T.last = Date.now();
    B.watchStep(T.tokens[T.done++]);
  }, 60);
}
function updateWatchBar() {
  const el = $('#watchbar'); if (!el) return;
  const ok = new Set(watchable(S.l).map((p) => p.uid));
  const html = liveRanking().map((p, i) => `<button class="${p.uid === S.watch ? 'me' : ''}${ok.has(p.uid) ? '' : ' done'}" ${ok.has(p.uid) ? `data-watch="${esc(p.uid)}"` : 'disabled'}><i>${i + 1}</i>${esc(p.n)} <b>${shortNum(p.cur)}</b></button>`).join('');
  if (el._html !== html) { el.innerHTML = html; el._html = html; }
}

// ---------------------------------------------------------------- waiting during a round
function waitScreen() {
  const l = S.l, r = l.round, m = me(), uid = uidMe();
  if (S.hold > Date.now()) return; // the end of my own round is still on screen
  S.screen = 'wait';
  closeEmoPop();
  const list = M.stillIn(l).map((p) => {
    const done = rsOf(p, r) !== undefined;
    const s = done ? rsOf(p, r) : (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, s, done, cur: sumRs(p, r - 1) + s };
  }).sort((a, b) => b.cur - a.cur);
  const left = Math.max(0, Math.ceil((l.start + rules(r).time * 1000 - net.serverNow()) / 1000));
  const own = S.lastRes && S.lastRes.k === roundKey() ? S.lastRes.res : null;
  view(`wait-${roundKey()}`, `<div class="mpcols"><div><h2>${m.out || !own ? `Runde ${r} läuft` : own.won ? 'Geschafft!' : 'Runde vorbei'}</h2><div data-p="own"></div>
    <p class="sub" data-p="left"></p><div data-p="pick"></div><div class="standings" data-p="list"></div></div><div>${reactRow()}
    <div class="btns"><button class="btn quiet" data-a="menu">Match verlassen</button></div></div></div>`, {
    pick: pickHTML(l, 'Bei wem möchtest du zuschauen?'),
    own: m.out ? `<div class="reward neg">Du bist nach Runde ${m.out} ausgeschieden.</div>`
      : own ? `<div class="reward">Deine Runde: <b>${fmt(own.total)}</b> Punkte</div>` : '',
    left: `Live-Stand · die anderen haben noch höchstens ${left} s`,
    list: list.map((p, i) => `<div class="srow${p.uid === uid ? ' me' : ''}"><span class="rk">${i + 1}</span><span class="nm">${esc(p.n)}${p.on ? '' : ' <small>offline</small>'}</span><span class="rs">${p.done ? '✓ ' : 'spielt … '}${fmt(p.s)}</span><b>${fmt(p.cur)}</b></div>`).join(''),
  }, { menu: () => menu() });
  bindPick();
}

// ---------------------------------------------------------------- standings after each round
function announcements(l) {
  const r = l.round, elim = l.elim || [], act = M.stillIn(l), over = M.isOver(l);
  let h = elim.length ? `<div class="announce out">Ausgeschieden: <b>${elim.map((u) => esc(l.players[u].n)).join(', ')}</b></div>` : '';
  if (over) return h + (r < ROUNDS ? '<div class="announce">Alle anderen haben das Match verlassen.</div>' : '');
  const nextE = M.elimNow(l.n0, r + 1, act.length);
  if (nextE) return h + `<div class="announce warn">Achtung: Nach Runde ${r + 1} ${nextE > 1 ? `scheiden die letzten ${nextE} aus` : 'scheidet der Letzte aus'}!</div>`;
  if (r + 1 === ROUNDS) return h + `<div class="announce">Finale: <b>${esc(act[0] ? act[0].n : '')}</b> spielt Runde 10 allein!</div>`;
  let k = r + 2;
  while (k < ROUNDS && !M.elimNow(l.n0, k, act.length)) k++;
  return k < ROUNDS ? h + `<div class="announce">Ausgeschieden wird erst nach Runde ${k}.</div>` : h;
}
function resultsScreen() {
  const l = S.l, r = l.round, uid = uidMe(), m = me(), over = M.isOver(l), id = `results-${roundKey()}`;
  const firstShow = S.screen !== 'results' || S.view !== id;
  S.screen = 'results';
  closeEmoPop();
  const elim = l.elim || [], list = M.ranked(l), act = list.filter((p) => !p.out);
  const nextE = over ? 0 : M.elimNow(l.n0, r + 1, act.length);
  const danger = nextE ? act.slice(-nextE).map((p) => p.uid) : [];
  const own = S.lastRes && S.lastRes.k === roundKey() ? S.lastRes.res : null;
  const canReady = m.inMatch && !m.out;
  view(id, `<div class="mpcols"><div><h2>${r >= ROUNDS ? 'Endstand' : `Stand nach Runde ${r}`}</h2><div data-p="ann"></div><div data-p="pick"></div>
    <div class="standings" data-p="list"></div>
    ${own ? `<details class="mybd"><summary>Deine Runde: ${fmt(own.total)} Punkte</summary>${bdHTML(own)}</details>` : ''}</div>
    <div><div class="nextbox"><div class="ring" id="ring"><b id="nextsec"></b></div><div class="nexttxt"><b data-p="nt"></b><small data-p="rc"></small></div></div>
    ${canReady ? '<div class="btns"><button class="btn big" id="btn-next" data-a="ready"><span data-p="rdy"></span></button></div>' : ''}
    ${reactRow()}<div class="btns"><button class="btn quiet" data-a="menu">Match verlassen</button></div></div></div>`, {
    ann: announcements(l),
    pick: m.out ? pickHTML(l, `Bei wem möchtest du in Runde ${r + 1} zuschauen?`) : '',
    list: list.map((p, i) => {
      const cls = [p.uid === uid ? 'me' : '', p.out && p.out < r ? 'gone' : '', elim.includes(p.uid) ? 'elim' : '', danger.includes(p.uid) ? 'danger' : ''].join(' ');
      const info = p.out ? `raus nach Runde ${p.out}` : p.left ? 'hat verlassen' : !p.on ? 'offline' : p.rd === r ? '<i class="okc">Bereit ✓</i>' : '';
      return `<div class="srow ${cls}"><span class="rk">${i + 1}</span><span class="nm">${esc(p.n)}${info ? `<small>${info}</small>` : ''}</span><span class="rs">${p.out && p.out < r ? '' : `+${fmt(rsOf(p, r) || 0)}`}</span><b>${fmt(p.total || 0)}</b></div>`;
    }).join(''),
    nt: over ? 'Gleich kommt die Siegerehrung' : `Runde ${r + 1} startet gleich`,
    rc: `${act.filter((p) => p.on && !p.left && p.rd === r).length} von ${act.filter((p) => p.on && !p.left).length} bereit${over ? '' : '. Sind alle bereit, geht es sofort los.'}`,
    rdy: m.rd === r ? 'Bereit ✓ Warte auf die anderen' : over ? 'Weiter' : `Bereit für Runde ${r + 1}`,
  }, { ready: () => mine({ rd: r }), menu: () => menu() });
  bindPick();
  const b = $('#btn-next');
  if (b) { b.classList.toggle('primary', m.rd !== r); b.disabled = m.rd === r; }
  if (firstShow) { if (elim.includes(uid)) audio.sfx.lose(); else audio.sfx.open(); }
  tickResults();
}
function bdHTML(res) {
  const s = S.lastRes;
  return `<div class="breakdown"><div><span>Karten & Kombos</span><b>${fmt(res.base)}</b></div>
    ${res.won ? `<div><span>Runde geschafft</span><b>+${fmt(res.clearBonus)}</b></div><div><span>Restkarten (${res.stockLeft})</span><b>+${fmt(res.stockBonus)}</b></div><div><span>Restzeit (${res.timeLeft} s)</span><b>+${fmt(res.timeBonus)}</b></div>` : ''}
    ${s.penalties ? `<div class="neg"><span>Fehlklicks (${s.misses})</span><b>−${fmt(s.penalties)}</b></div>` : ''}<div><span>Beste Kombo</span><b>×${s.bestStreak}</b></div></div>`;
}
function tickResults() {
  const el = $('#nextsec'); if (!el || !S.l || S.l.status !== 'results') return;
  // the 3-2-1 on the table is part of the ten seconds
  const over = M.isOver(S.l), total = over ? M.FINAL_MS : M.RESULTS_MS + M.COUNTDOWN_MS;
  const ms = Math.max(0, S.l.next + (over ? 0 : M.COUNTDOWN_MS) - net.serverNow());
  el.textContent = Math.min(10, Math.ceil(ms / 1000));
  $('#ring').style.setProperty('--p', Math.min(1, ms / total).toFixed(3));
}

// ---------------------------------------------------------------- final + winner
function finalScreen() {
  const l = S.l, uid = uidMe();
  if (S.screen === 'final' && $('.winner')) return finalButtons();
  S.screen = 'final'; S.view = '';
  H.applyTheme('home');
  closeEmoPop();
  $('#app').classList.add('title-mode');
  const list = M.ranked(l);
  const win = list[0];
  const place = list.findIndex((p) => p.uid === uid) + 1;
  const own = list.find((p) => p.uid === uid);
  const doneKey = `${S.key}:${l.match}`;
  if (own && P.mpDoneKey !== doneKey) {
    P.mpDoneKey = doneKey;
    const st = P.stats;
    st.mpMatches++; st.mpPlaces += place; if (place === 1) st.mpWins++;
    st.mpBest = Math.max(st.mpBest, own.total || 0);
    localMp({ n: P.name, s: own.total || 0, place, players: list.length, d: today() });
    save();
    net.submitScore('mp', 'best', P.name, own.total || 0, { w: st.mpWins });
  }
  const rows = list.map((p, i) => `<div class="srow${p.uid === uid ? ' me' : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="nm">${esc(p.n)}${p.out ? ` <small>raus nach Runde ${p.out}</small>` : ''}</span><b>${fmt(p.total || 0)}</b></div>`).join('');
  overlay().className = 'solid';
  overlay().innerHTML = `<div class="winner">
    <div class="wleft"><div class="wtower">${towerSVG()}</div>
    <div class="wname"><small>Sieger</small>${esc(win ? win.n : '')}<span>${fmt(win ? win.total || 0 : 0)} Punkte</span></div></div>
    <div class="dlg wide fin"><h2>${place === 1 ? 'Du hast gewonnen!' : place ? `Du bist ${place}. geworden` : 'Das Match ist vorbei'}</h2>
    <div class="standings">${rows}</div>
    <div class="btns"><button class="btn primary" id="btn-again" data-a="again">Revanche in dieser Lobby</button><p class="hint" id="again-hint">Der Gastgeber kann eine Revanche starten.</p>
    <button class="btn" data-a="leave">Zurück zum Hauptmenü</button></div></div></div>`;
  bind({
    again: () => net.tx(path(), (cur) => {
      if (!cur) return cur;
      if (cur.status !== 'done') return undefined;
      const ps = {};
      Object.entries(cur.players).filter(([, p]) => p.on && !p.left).forEach(([u, p]) => { ps[u] = { n: p.n, joined: p.joined, on: true, ready: false, total: 0, out: 0 }; });
      return { title: cur.title, created: cur.created, touched: net.serverNow(), status: 'lobby', round: 0, players: ps };
    }).catch((e) => console.warn(e)),
    leave: () => leave(),
  });
  finalButtons();
  audio.sfx.fanfare();
  if (P.settings.fx) { fx.fireworks(10); setTimeout(() => fx.fireworks(8), 2500); }
}
function finalButtons() {
  const h = isHost();
  $('#btn-again').classList.toggle('hidden', !h); $('#again-hint').classList.toggle('hidden', h);
}
const overlay = () => $('#overlay');
function towerSVG() {
  const blocks = [];
  for (let i = 0; i < 7; i++) blocks.push(`<rect class="blk" style="animation-delay:${0.15 + i * 0.18}s" x="${46 + i}" y="${238 - i * 26}" width="${68 - 2 * i}" height="24" rx="2"/>`);
  return `<svg viewBox="0 0 160 300"><defs><linearGradient id="wt" x1="0" x2="1"><stop offset="0" stop-color="#4b3a52"/><stop offset=".5" stop-color="#8a7593"/><stop offset="1" stop-color="#3a2b40"/></linearGradient>
    <linearGradient id="wr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf5a"/><stop offset="1" stop-color="#b8541a"/></linearGradient></defs>
    <g fill="url(#wt)" stroke="#1d1322" stroke-width="2">${blocks.join('')}</g>
    <g class="wroof"><path d="M40 82 L80 22 L120 82Z" fill="url(#wr)" stroke="#3a1a08" stroke-width="2"/><path d="M80 22 L80 2" stroke="#3a1a08" stroke-width="2.5"/><path class="wflag" d="M80 3 Q92 0 104 6 Q92 10 80 12Z" fill="#e8243c"/></g>
    <g class="wwin" fill="#ffd36a"><rect x="74" y="120" width="12" height="18" rx="6"/><rect x="74" y="176" width="12" height="18" rx="6"/></g></svg>`;
}
