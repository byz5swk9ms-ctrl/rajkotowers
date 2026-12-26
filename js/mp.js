// RajkoTowers – multiplayer: private lobbies, 10 synced rounds, eliminations, emoji, winner.
// The rules of a match live in match.js, this file is network + screens.
import { MP_POOL } from './mppool.js';
import { TIERS, tierOf, gemFor, winsText } from './gems.js';
import { rules, Game, parseLog } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { $, $$, fmt, fmtTime, esc, dialog, bind, toast, closeOverlay, ask } from './ui.js';
import { P, save, today, localMp } from './profile.js';
import * as B from './board.js';
import * as net from './net.js';
import * as M from './match.js';
import qrcode from './vendor/qrcode.js';

const { ROUNDS, sumRs, rsOf } = M;
const EMOJIS = ['😂', '😮', '😎', '😭', '😡', '🖕'];
// speech bubbles: the id travels, own texts are sent as they are (max. SAY_MAX characters)
const PHRASES = {
  danke: 'Danke', noob: 'Noob', loser: 'Loser', gg: 'Gut gespielt', king: 'Ich bin der King', masn: 'Masn',
  robi: 'Robi ist der Krasseste',
};
const SAY_MAX = 60;
const OFFLINE_MS = 12000;    // offline this long: the round no longer waits for this player
const SETTLE_DELAY = 1200;   // lets the last player see the end of the round
const TAP_GUARD = 700;       // a tap meant for the screen before must not press "ready"
const BACKUP_DELAY = 1800;   // if the host's phone sleeps, the next player moves the match on
let H = null;                // hooks from main.js
const fresh = () => ({ key: null, l: null, unsub: [], playing: '', screen: '', view: '', menu: false, stateKey: '', due: '', dueAt: 0, driving: 0, offAt: {}, emoSeen: null, lastEmo: 0, lastRes: null, downAt: 0, watch: null, table: null, shownAt: 0, draft: '', toLobby: false, opened: '' });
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
// name with the emerald for the wins so far
const nameHTML = (p) => `${gemFor(p.uid === uidMe() ? P.stats.mpWins : p.w)}<span>${esc(p.n)}</span>`;
const isSole = () => !!S.l && M.soleUid(S.l) === uidMe();
const names = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`);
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
    S.view = id; S.shownAt = Date.now();
  }
  for (const [k, html] of Object.entries(parts)) {
    const el = $(`[data-p="${k}"]`, o);
    if (el && el._html !== html) { el.innerHTML = html; el._html = html; }
  }
}
const emoButtons = () => EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('');
const sayButtons = () => Object.entries(PHRASES).map(([k, t]) => `<button data-q="${k}">${t}</button>`).join('');
const sayForm = () => `<form class="sayform"><input class="inp" maxlength="${SAY_MAX}" placeholder="Nachricht schreiben" value="${esc(S.draft)}" enterkeyhint="send" autocomplete="off"><button class="btn primary" aria-label="Senden"><svg><use href="#i-send"/></svg></button></form>`;
const reactRow = () => `<div class="react"><div class="emorow">${emoButtons()}</div><div class="sayrow">${sayButtons()}</div>${sayForm()}</div>`;
function bindReactions(root, after = () => {}) {
  $$('[data-e],[data-q]', root).forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); react(b.dataset); after(); }; });
  const f = $('.sayform', root); if (!f) return;
  const inp = $('.inp', f);
  inp.oninput = () => { S.draft = inp.value; }; // survives the change to the next screen
  f.onsubmit = (ev) => { ev.preventDefault(); send(); };
  const send = () => {
    const x = inp.value.replace(/\s+/g, ' ').trim().slice(0, SAY_MAX);
    if (x && !react({ x })) { setTimeout(() => f.isConnected && send(), 400); return; } // right after another reaction
    inp.value = S.draft = ''; inp.blur();
    if (x) after();
  };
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
      const r = await net.createLobby(t, P.name, P.stats.mpWins);
      if (r.error) { toast(errText(r.error), 4000); return home(); }
      enter(r.key);
    },
    join: () => joinScreen(),
    rejoin: () => rejoin(),
    name: async () => { const n = await ask('Spielername', '', { value: P.name, max: 16 }); if (n) { P.name = n.slice(0, 16); save(); } home(); },
    back: () => H.titleScreen(),
  });
}
function joinScreen() {
  dialog(`<h2>Lobby beitreten</h2><div class="quick" id="quick"><div class="spinner"></div></div>
    <p class="or">oder mit Namen beitreten</p><input class="inp" id="lobname" maxlength="24" placeholder="Lobby-Name" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div class="btns"><button class="btn" data-a="ok">Beitreten</button><button class="btn quiet" data-a="back">Zurück</button></div>`, {
    ok: () => { const t = inp.value.trim(); if (t) joinByKey(net.lobbyKey(t)); else inp.focus(); },
    back: () => home(),
  });
  const inp = $('#lobname');
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.trim()) joinByKey(net.lobbyKey(inp.value.trim())); });
  net.latestLobby().then((x) => {
    const el = $('#quick'); if (!el) return;
    if (!x) { el.innerHTML = `<p>${net.online() ? 'Noch keine offene Lobby da. Erstelle die erste oder gib unten einen Namen ein.' : 'Keine Verbindung zum Server.'}</p>`; return; }
    el.innerHTML = `<button class="mode primary" id="quickjoin"><svg><use href="#i-users"/></svg><span><small>Letzte Lobby</small><b>${esc(x.title)}</b><small>${x.names.length ? `${esc(names(x.names.slice(0, 4)))}${x.names.length > 4 ? ' …' : ''} ${x.names.length > 1 ? 'warten' : 'wartet'} schon` : 'Gerade leer, komm einfach rein'}</small></span><svg class="go"><use href="#i-go"/></svg></button>`;
    $('#quickjoin').onclick = () => { audio.unlockAudio(); audio.sfx.click(); joinByKey(x.key, x.title); };
  });
}
function busy(text) { dialog(`<h2>Moment …</h2><p>${text}</p><div class="spinner"></div>`, {}); }

// title: known for lobbies from the list, see net.joinLobby
export async function joinByKey(key, title = null) {
  const name = await H.ensureName('Unter diesem Namen sehen dich die anderen Spieler.');
  if (!name) return H.titleScreen();
  busy('Verbinde mit der Lobby …');
  const r = await net.joinLobby(key, P.name, title, P.stats.mpWins);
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
  if (isSole()) return soleMenu(running);
  const back = () => { S.menu = false; closeOverlay(); if (!running || B.T.ended) render(); };
  S.menu = true; S.view = '';
  dialog(`<h2>Match</h2><p>${running ? 'Die Zeit läuft weiter, auch während dieses Fenster offen ist!' : 'Lobby „' + esc(S.l ? S.l.title : '') + '“'}</p>
    <div class="btns"><button class="btn primary" data-a="go">${running ? 'Weiterspielen' : 'Zurück zum Match'}</button><button class="btn" data-a="leave">Match verlassen</button></div>`, {
    go: back,
    leave: () => dialog(`<h2>Wirklich verlassen?</h2><p>${me() && me().out ? 'Dann kannst du nicht mehr zuschauen.' : 'Du scheidest aus dem Match aus und kannst nicht mehr zurück.'}</p><div class="btns"><button class="btn primary" data-a="no">Nein, bleiben</button><button class="btn" data-a="yes">Ja, verlassen</button></div>`, { no: back, yes: () => leave() }),
  });
}

// ---------------------------------------------------------------- the last player: has won, may go on or stop
function soleMenu(running) {
  S.menu = true; S.view = '';
  dialog(`<h2>Du hast gewonnen</h2><p>Du bist als Letzter übrig. Beendest du jetzt, zählen dein Sieg und dein aktueller Punktestand für die Bestenliste.${running ? ' Die Zeit läuft weiter, solange dieses Fenster offen ist.' : ''}</p>
    <div class="btns"><button class="btn primary" data-a="go">${running ? 'Weiterspielen' : 'Zurück'}</button><button class="btn" data-a="fin">Match beenden</button></div>`, {
    go: () => { S.menu = false; closeOverlay(); if (!mpRunning()) render(); },
    fin: () => finishMatch(),
  });
}
function step(name, more = {}) {
  const round = S.l.round;
  return net.tx(path(), (cur) => (cur ? M.advance(cur, name, net.serverNow(), { round, ...more }) : cur))
    .catch((e) => { console.warn(name, e); toast('Das hat nicht geklappt. Versuch es nochmal.'); });
}
function finishMatch() {
  const score = mpRunning() ? B.T.game.score : null;
  S.menu = false; P.mpGame = null; save();
  step('finish', { uid: uidMe(), score });
}
// Everybody else has left early. The clock stands still until there is an answer.
function askSolo() {
  if (S.view === 'solo') return;
  B.hold(); closeTable(); closeEmoPop();
  S.menu = false; S.screen = 'solo';
  const l = S.l, gone = players().filter((p) => p.inMatch && p.left && (!p.out || p.out === l.round)).map((p) => p.n);
  view('solo', `<div class="soloask"><svg class="hero"><use href="#i-trophy"/></svg><h2>${gone.length ? `${esc(names(gone))} ${gone.length > 1 ? 'haben' : 'hat'} das Match verlassen` : 'Alle anderen haben das Match verlassen'}</h2>
    <p>Damit hast du gewonnen. Möchtest du allein weiterspielen und noch mehr Punkte holen?</p>
    <div class="btns"><button class="btn primary" data-a="go">Allein weiterspielen</button><button class="btn" data-a="fin">Match beenden</button></div>
    <p class="hint">Wenn du beendest, zählen dein Sieg und dein aktueller Punktestand.</p></div>`, {}, {
    go: () => {
      if (Date.now() - S.shownAt < TAP_GUARD) return;
      const r = S.l.round, sv = P.mpGame && P.mpGame.key === S.key && P.mpGame.match === S.l.match && P.mpGame.round === r ? P.mpGame.game : null;
      const g = S.playing === roundKey() ? B.T.game : sv, now = net.serverNow();
      step('solo', { start: g && g.elapsed > 0 ? now - g.elapsed * 1000 : now + M.COUNTDOWN_MS });
    },
    fin: () => { if (Date.now() - S.shownAt > TAP_GUARD) finishMatch(); },
  });
}
// somebody left, but the match goes on: a small card on top, the table stays playable
function noticeLeft(list) {
  const rest = M.stillIn(S.l).filter((p) => !p.left).length;
  const old = $('#notice'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'notice';
  el.innerHTML = `<svg><use href="#i-exit"/></svg><span><b>${esc(names(list.map((p) => p.n)))} ${list.length > 1 ? 'haben' : 'hat'} das Match verlassen</b><small>${rest > 1 ? `Es geht mit ${rest} Spielern weiter. ` : ''}Die Punkte bleiben in der Tabelle.</small></span>`;
  el.onclick = () => el.remove();
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 5000);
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
  if (!me().on || (me().w || 0) !== P.stats.mpWins) mine({ on: true, w: P.stats.mpWins });
  if (prev && prev.status === 'lobby' && Object.keys(l.players).length > Object.keys(prev.players || {}).length) audio.sfx.pop();
  players().forEach((p) => { if (p.on) delete S.offAt[p.uid]; else S.offAt[p.uid] = S.offAt[p.uid] || Date.now(); });
  readEmojis();
  if (prev && prev.match === l.match && ['round', 'results'].includes(l.status)) {
    const left = players().filter((p) => p.uid !== uidMe() && p.inMatch && p.left && !(prev.players[p.uid] || {}).left && !(prev.players[p.uid] || {}).out);
    if (left.length && !isSole()) noticeLeft(left);
  }
  render();
}

function render() {
  const l = S.l; if (!l) return;
  const m = me(), sk = stateKey(l);
  if (sk !== S.stateKey) {
    S.stateKey = sk; S.menu = false; S.shownAt = Date.now();
    P.mpSeen = l.status === 'round' || l.status === 'results' ? Date.now() : 0; save();
  }
  if (l.status !== 'round') { closeTable(); if (mpRunning()) B.stopRound(); }
  if (M.needsAsk(l) && isSole()) return askSolo();
  if (l.status === 'round' && canPlay(l, m)) {
    if (S.playing !== roundKey()) return startMpRound();
    if (S.screen === 'solo') { S.screen = 'game'; S.view = ''; closeOverlay(); B.release(l.start); }
    return updateRank();
  }
  if (S.menu) return;
  // the winner's screen stays until this player goes on himself, also if others are back in the lobby already
  if (l.status === 'lobby' && S.screen === 'final' && !S.toLobby) return finalButtons();
  if (l.status === 'lobby') lobbyScreen();
  else if (l.status === 'round') { if (!watchScreen()) standScreen(); }
  else if (l.status === 'results') standScreen();
  else if (l.status === 'done') finalScreen();
}

// ---------------------------------------------------------------- lobby screen
function lobbyScreen() {
  const l = S.l, m = me(), url = lobbyUrl(S.key), last = l.last;
  if (last && last.ps && last.ps[uidMe()]) recordMatch(last.match, last.ps[uidMe()].s, last.ps[uidMe()].place, last.n);
  const list = players().sort((a, b) => a.joined - b.joined);
  const N = list.filter((p) => p.on).length, ready = list.filter((p) => p.on && p.ready).length, hostId = hostUid();
  if (S.screen !== 'lobby') { H.applyTheme('home'); $('#app').classList.add('title-mode'); }
  S.screen = 'lobby'; S.toLobby = false;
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
    list: list.map((p) => `<div class="prow${p.uid === uidMe() ? ' me' : ''}${p.on ? '' : ' off'}"><span class="pn">${p.uid === hostId ? '👑 ' : ''}${nameHTML(p)}${p.on ? '' : ' <small>(offline)</small>'}</span><span class="pr ${p.ready ? 'ok' : ''}">${p.ready ? 'Bereit ✓' : 'wartet …'}</span></div>`).join(''),
    plan: `${N} Spieler · ${ready}/${N} bereit<br><small>${N >= 2 ? planText(N) : 'Mindestens 2 Spieler nötig.'}</small>`,
    rdy: m.ready ? 'Doch nicht bereit' : 'Ich bin bereit',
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
  const st = S, seeds = pickDeals();
  try {
    await net.tx(path(), (cur) => (cur ? M.advance(cur, step, net.serverNow(), { round: l.round, seeds }) : cur));
  } catch (e) { console.warn('step', step, e); }
  st.driving = 0;
}

// a random deal for every round, none that was already played on this device
function pickDeals() {
  const known = new Set(P.mpDeals);
  return MP_POOL.map((b) => { const free = b.filter((s) => !known.has(s)), a = free.length ? free : b; return a[Math.floor(Math.random() * a.length)]; });
}
const DEALS_KEPT = 1500;

// ---------------------------------------------------------------- playing a round
function mpControls() {
  return `<div class="mprank" id="mprank"></div><button class="cbtn hidden" id="btn-fin"><svg><use href="#i-trophy"/></svg><span>Beenden</span></button><button class="cbtn" id="btn-emo"><svg><use href="#i-smile"/></svg><span>Emoji</span></button>`;
}
function bindMpControls(c) {
  $('#btn-emo', c).onclick = () => toggleEmoPop();
  $('#btn-fin', c).onclick = () => { audio.sfx.click(); menu(); };
}
function toggleEmoPop() {
  if ($('#emopop')) return closeEmoPop();
  const pop = document.createElement('div'); pop.id = 'emopop'; pop.className = 'emopop';
  // phrases and own texts only for spectators: nobody has time for them in the middle of a round
  pop.innerHTML = `<div class="emogrid">${emoButtons()}</div>${S.table ? `<div class="sayrow">${sayButtons()}</div>${sayForm()}` : ''}`;
  $('#stage').appendChild(pop);
  bindReactions(pop, closeEmoPop);
}
function closeEmoPop() { const p = $('#emopop'); if (p) p.remove(); }
function react({ e, q, x }) {
  const t = Date.now();
  if (t - S.lastEmo < 900) return false;
  S.lastEmo = t;
  net.sendReaction(S.key, e ? { e } : { e: '💬', ...(q ? { q } : { x }) }); // versions before 3.1 only know e
  return true;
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
  if (Object.hasOwn(PHRASES, p.emo.q)) return showPhrase(p, PHRASES[p.emo.q]);
  if (typeof p.emo.x === 'string' && p.emo.x.trim()) return showPhrase(p, p.emo.x.slice(0, SAY_MAX));
  const el = document.createElement('div');
  el.className = 'emobubble';
  el.style.left = (12 + Math.random() * 70) + '%';
  el.innerHTML = `<span>${esc(p.emo.e)}</span><small>${esc(p.n)}</small>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

const LANES = [null, null, null];
function showPhrase(p, text) {
  const playing = mpRunning() || !!S.table; // cards on screen: only one small bubble at the bottom, never on top of them
  let k = playing ? 0 : LANES.findIndex((x) => !x || !x.isConnected);
  if (k < 0) k = LANES.reduce((a, x, i) => (x.dataset.t < LANES[a].dataset.t ? i : a), 0);
  if (LANES[k]) LANES[k].remove();
  const el = LANES[k] = document.createElement('div');
  el.className = `say${playing ? ' small' : ''}${p.uid === uidMe() ? ' me' : ''}`;
  const ms = 3400 + Math.max(0, text.length - 20) * 50;
  if (text.length > 24) el.classList.add('long');
  el.dataset.t = Date.now(); el.style.setProperty('--lane', k); el.style.animationDuration = ms + 'ms';
  el.innerHTML = `<small>${esc(p.n)}</small><b>${esc(text)}</b>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

function startMpRound() {
  const l = S.l, r = l.round, uid = uidMe();
  S.playing = roundKey(); S.screen = 'game'; S.view = '';
  closeTable(); closeOverlay(); closeEmoPop();
  if (!me().out) S.watch = null;
  H.applyTheme(r - 1);
  if (!P.mpDeals.includes(l.seeds[r - 1])) P.mpDeals = [...P.mpDeals, l.seeds[r - 1]].slice(-DEALS_KEPT);
  const saved = P.mpGame && P.mpGame.key === S.key && P.mpGame.match === l.match && P.mpGame.round === r ? P.mpGame.game : null;
  // m = move log for spectators. Sent at most every 700 ms, the last move is never left out.
  const live = (g, s, more) => ({ r, s, c: g.cleared, ...(typeof g.log === 'string' ? { m: g.log } : {}), ...more });
  let lastSent = 0, sendT = 0;
  const sendLive = () => {
    if (sendT) return;
    sendT = setTimeout(() => {
      sendT = 0;
      if (!S.l || S.playing !== roundKey() || !mpRunning()) return;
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
  // whoever left stays on the list with the points made so far
  return players().filter((p) => p.inMatch && (!p.out || p.left)).map((p) => {
    const live = p.uid === uid && mpRunning() && S.playing === roundKey() ? B.T.game.score : rsOf(p, r) ?? (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, cur: sumRs(p, r - 1) + live };
  }).sort((a, b) => (a.left ? 1 : 0) - (b.left ? 1 : 0) || b.cur - a.cur);
}
function updateRank() {
  const el = $('#mprank'); if (!el || !S.l) return;
  const r = S.l.round, uid = uidMe(), list = liveRanking();
  const fin = $('#btn-fin'); if (fin) fin.classList.toggle('hidden', !isSole());
  const html = list.slice(0, 5).map((p, i) => `<span class="${p.uid === uid ? 'me' : ''}${p.left ? ' left' : ''}${p.live && p.live.done && p.live.r === r ? ' done' : ''}"><i>${i + 1}</i>${esc(p.n)} <b>${shortNum(p.cur)}</b></span>`).join('');
  if (el._html !== html) { el.innerHTML = html; el._html = html; }
}
setInterval(() => {
  if (!S.key || !S.l) return;
  if (S.screen === 'game') updateRank();
  else if (S.screen === 'watch') { if (!S.menu) render(); }
  else if (!S.menu && S.screen === 'wait' && S.l.status === 'round') standScreen();
  else if (S.screen === 'results') tickNext();
}, 500);

// ---------------------------------------------------------------- spectating: the table of another player
// Only for players who are out: they pick somebody. S.watch = the choice (kept for the next rounds),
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
  if (!me().out) { S.watch = null; closeTable(); return false; }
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
  B.T.cfg.startAt = l.start; // moves if the last player had to answer the question first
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

// ---------------------------------------------------------------- parts of the screens between the rounds
// rounds 1 to 10 as a strip: done, now, and where somebody has to go
function stripHTML(l) {
  const plan = M.elimPlan(l), gone = {};
  players().forEach((p) => { if (p.out) gone[p.out] = (gone[p.out] || 0) + 1; });
  return [...Array(ROUNDS)].map((_, i) => {
    const r = i + 1, n = gone[r] || plan[r];
    return `<i class="${r < l.round || (r === l.round && l.status === 'results') ? 'done' : r === l.round ? 'now' : ''}${gone[r] ? ' out' : plan[r] ? ' plan' : ''}">${r}${n ? `<em>−${n}</em>` : ''}</i>`;
  }).join('');
}
const backCorner = '<button class="corner" data-a="menu" aria-label="Match-Menü"><svg><use href="#i-exit"/></svg></button>';

// ---------------------------------------------------------------- the standings
// One screen from the end of my own round until the next one starts. It stays the same element all the time and only
// its contents change: whoever is typing keeps text, cursor and keyboard while the others finish.
function standScreen() {
  const l = S.l, r = l.round, m = me(), uid = uidMe(), live = l.status === 'round', over = !live && M.isOver(l), sole = isSole();
  if (live && S.hold > Date.now()) return; // the end of my own round is still on screen
  S.screen = live ? 'wait' : 'results';
  closeEmoPop();
  const list = standings(l), act = list.filter((p) => !p.out && !p.left);
  const cut = live ? r : r + 1, outNext = over ? 0 : M.elimNow(l.n0, cut, act.length);
  const danger = outNext ? act.slice(-outNext).map((p) => p.uid) : [];
  const open = live ? act.filter((p) => !p.done) : [], canReady = !live && m.inMatch && !m.out && !(sole && !over);
  const own = S.lastRes && S.lastRes.k === roundKey() ? S.lastRes.res : null;
  const [annCls, ann] = headline(l, live, over, outNext, list);
  view(`stand-${l.match}`, `${backCorner}<div class="mpcols"><div><h2 class="rh"><span data-p="title"></span><em class="phase" id="phase" data-p="phase"></em></h2>
    <div class="strip" data-p="strip"></div><div class="ann" id="ann" data-p="ann"></div><div class="board" id="ranks"></div></div>
    <div><div data-p="pick"></div>${reactRow()}<div data-p="bd"></div></div></div>
    <div class="nextbar"><div class="ring" id="ring"><b id="nextsec"></b></div><div class="nexttxt" id="nexttxt"><b data-p="nt"></b><small data-p="ns"></small></div>
      <button class="btn big" id="btn-next" data-a="ready"><span data-p="rdy"></span><small data-p="rc"></small></button>
      <button class="btn" id="btn-stop" data-a="fin">Match beenden</button></div>`, {}, {
    ready: () => { if (S.l.status === 'results' && Date.now() - S.shownAt > TAP_GUARD) mine({ rd: S.l.round }); },
    fin: () => { if (Date.now() - S.shownAt > TAP_GUARD) finishMatch(); },
    menu: () => menu(),
  });
  keepInput(() => {
    view(`stand-${l.match}`, '', {
      title: `Runde ${r}<small> von ${ROUNDS}</small>`,
      phase: live ? 'läuft noch' : over ? 'Endstand' : 'beendet',
      strip: stripHTML(l),
      ann,
      pick: m.out && !over ? pickHTML(l, live ? 'Bei wem möchtest du zuschauen?' : `Bei wem möchtest du in Runde ${r + 1} zuschauen?`) : '',
      bd: own ? `<details class="mybd"><summary>So kamen deine Punkte zusammen</summary>${bdHTML(own)}</details>` : '',
      nt: live ? (open.length ? `${open.length < 3 ? esc(names(open.map((p) => p.n))) : `${open.length} Spieler`} ${open.length > 1 ? 'spielen' : 'spielt'} noch` : 'Alle sind fertig')
        : over ? 'Gleich kommt die Siegerehrung' : M.needsAsk(l) && act[0] ? `${esc(act[0].n)} entscheidet, ob es weitergeht` : `Runde ${r + 1} startet gleich`,
      ns: live ? 'Der Stand aktualisiert sich live' : readyText(l, act),
      rc: readyText(l, act),
      rdy: sole && !over ? `Runde ${r + 1} spielen` : m.rd === r ? 'Bereit ✓' : over ? 'Weiter' : `Bereit für Runde ${r + 1}`,
    });
    $('#phase').classList.toggle('live', live);
    $('#ann').className = `ann ${annCls}`;
    const next = $('#btn-next'), pressed = m.rd === r, playOn = !live && sole && !over;
    next.classList.toggle('hidden', !(canReady || playOn));
    next.classList.toggle('primary', !pressed); next.disabled = pressed;
    $('#btn-stop').classList.toggle('hidden', !playOn);
    $('#nexttxt').classList.toggle('hidden', canReady || playOn);
    syncRanks($('#ranks'), list, { live, danger, cut, r });
  });
  bindPick();
  tickNext();
  if (!live && S.opened !== roundKey()) { S.opened = roundKey(); if ((l.elim || []).includes(uid)) audio.sfx.lose(); else audio.sfx.open(); }
}
const readyText = (l, act) => (l.status !== 'results' || M.soleUid(l) ? '' : `${act.filter((p) => p.on && p.rd === l.round).length} von ${act.length} bereit`);

// everybody with the points up to this moment: s = this round, cur = altogether, was = place before this round
function standings(l) {
  const r = l.round, live = l.status === 'round';
  const list = M.ranked(l).map((p) => {
    const gone = p.out && p.out < r, done = rsOf(p, r) !== undefined;
    const s = gone ? null : done ? rsOf(p, r) : (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, s, done, cur: sumRs(p, r - 1) + (s || 0), cards: p.live && p.live.r === r ? p.live.c || 0 : 0 };
  });
  const before = list.filter((p) => !p.out || p.out >= r).sort((a, b) => sumRs(b, r - 1) - sumRs(a, r - 1));
  before.forEach((p, i) => { p.was = r > 1 ? i + 1 : 0; });
  return live ? list.sort((a, b) => (b.out || 99) - (a.out || 99) || (a.left ? 1 : 0) - (b.left ? 1 : 0) || b.cur - a.cur) : list;
}

// one line that is always there, so that nothing below it moves
function headline(l, live, over, outNext, list) {
  const r = l.round, elim = live ? [] : (l.elim || []).filter((u) => l.players[u] && !l.players[u].left), sole = M.soleUid(l);
  const nm = esc(names(elim.sort((a, b) => (b === uidMe() ? 1 : 0) - (a === uidMe() ? 1 : 0)).map((u) => (u === uidMe() ? 'Du' : l.players[u].n))));
  if (elim.includes(uidMe())) return ['out', elim.length > 1 ? `${nm} seid ausgeschieden` : 'Du bist ausgeschieden'];
  if (over) return ['', 'Das war die letzte Runde'];
  if (sole) return ['win', sole === uidMe() ? 'Du hast gewonnen' : `${esc(l.players[sole].n)} hat gewonnen`];
  if (elim.length) return ['out', `${nm} ${elim.length > 1 ? 'sind' : 'ist'} ausgeschieden`];
  const who = outNext > 1 ? `scheiden die letzten ${outNext} aus` : 'scheidet der Letzte aus';
  if (outNext) return ['warn', live ? `Nach dieser Runde ${who}` : `Nach Runde ${r + 1} ${who}`];
  const next = Object.keys(M.elimPlan(l))[0];
  return ['', next ? `Ausgeschieden wird erst nach Runde ${next}` : `${list.length} Spieler`];
}

// If something above the text field gets higher or lower while somebody is typing, the field stays where it is.
function keepInput(change) {
  const inp = document.activeElement, box = inp && inp.closest && inp.closest('.sayform') && inp.closest('.dlg');
  const y = box ? inp.getBoundingClientRect().top : 0;
  change();
  if (box) box.scrollTop += inp.getBoundingClientRect().top - y;
}

// The ranking. Every player keeps the same row element: it slides to its new place and the points count up.
function syncRanks(box, list, { live, danger, cut, r }) {
  const old = new Map([...box.children].map((el) => [el.dataset.k, el])), tops = new Map([...old].map(([k, el]) => [k, el.offsetTop]));
  const l = S.l, elim = l.elim || [], keep = new Set();
  let at = 0;
  const put = (k, make) => {
    let el = old.get(k);
    if (!el) { el = document.createElement('div'); el.dataset.k = k; make(el); }
    if (box.children[at] !== el) box.insertBefore(el, box.children[at] || null);
    at++; keep.add(k);
    return el;
  };
  const text = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };
  box.classList.toggle('many', list.length > 5);
  list.forEach((p, i) => {
    if (p.uid === danger[0]) text(put('line', () => {}), `<span>nach Runde ${cut} raus</span>`);
    const el = put(p.uid, (x) => { x.innerHTML = '<span class="lrk"><b></b><em></em></span><span class="lnm"><b></b><small></small></span><span class="lpt"><b></b><small></small></span><i class="lbar"></i>'; });
    const [rk, mv, nm, inf, pts, rd] = $$('.lrk b, .lrk em, .lnm b, .lnm small, .lpt b, .lpt small', el), up = p.was && !p.out && !p.left ? p.was - (i + 1) : 0;
    const playing = live && !p.out && !p.left && !p.done;
    el.className = `lrow r${i + 1}${p.uid === uidMe() ? ' me' : ''}${p.left ? ' gone' : elim.includes(p.uid) ? ' elim' : p.out ? ' gone' : danger.includes(p.uid) ? ' danger' : ''}${playing ? ' playing' : ''}`;
    text(rk, String(i + 1)); text(mv, up ? `${up > 0 ? '▲' : '▼'}${Math.abs(up)}` : ''); mv.className = up > 0 ? 'up' : 'down';
    text(nm, nameHTML(p));
    text(inf, p.left ? 'hat verlassen' : elim.includes(p.uid) ? 'ausgeschieden' : p.out ? `raus nach Runde ${p.out}` : !p.on ? 'offline'
      : playing ? `spielt, noch ${28 - p.cards} Karten` : live ? '<i class="okc">fertig ✓</i>' : p.rd === r ? '<i class="okc">bereit ✓</i>' : danger.includes(p.uid) ? 'in Gefahr' : '');
    countTo(pts, p.cur);
    text(rd, p.s === null ? '' : `Runde ${r}: +${fmt(p.s)}`);
    el.lastElementChild.style.width = playing ? `${Math.round((p.cards / 28) * 100)}%` : '0';
  });
  old.forEach((el, k) => { if (!keep.has(k)) el.remove(); });
  if (!P.settings.fast) [...box.children].forEach((el) => {
    const d = tops.has(el.dataset.k) ? tops.get(el.dataset.k) - el.offsetTop : 0;
    if (d) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}
function countTo(el, v) {
  if (el._to === v) return;
  const from = el._to === undefined ? v : el._now, t0 = performance.now(), run = el._run = (el._run || 0) + 1;
  el._to = v; el.dataset.v = v;
  const tick = (t) => {
    if (el._run !== run) return;
    const k = Math.min(1, Math.max(0, (t - t0) / 600));
    el._now = from + (v - from) * (1 - (1 - k) ** 3);
    el.textContent = fmt(el._now);
    if (k < 1) requestAnimationFrame(tick);
  };
  if (from === v) { el._now = v; el.textContent = fmt(v); } else tick(t0);
}
function bdHTML(res) {
  const s = S.lastRes;
  return `<div class="breakdown"><div><span>Karten & Kombos</span><b>${fmt(res.base)}</b></div>
    ${res.won ? `<div><span>Runde geschafft</span><b>+${fmt(res.clearBonus)}</b></div><div><span>Restkarten (${res.stockLeft})</span><b>+${fmt(res.stockBonus)}</b></div><div><span>Restzeit (${res.timeLeft} s)</span><b>+${fmt(res.timeBonus)}</b></div>` : ''}
    ${s.penalties ? `<div class="neg"><span>Fehlklicks (${s.misses})</span><b>−${fmt(s.penalties)}</b></div>` : ''}<div><span>Beste Kombo</span><b>×${s.bestStreak}</b></div></div>`;
}
// the ring: seconds until the next round, or what the others have left at most
function tickNext() {
  const el = $('#nextsec'), l = S.l; if (!el || !l) return;
  const wait = l.status === 'round', total = wait ? rules(l.round).time * 1000 : M.isOver(l) ? M.FINAL_MS : M.RESULTS_MS;
  const ms = Math.max(0, (wait ? l.start + total : l.next) - net.serverNow()), sec = Math.ceil(ms / 1000);
  el.textContent = wait ? fmtTime(Math.min(sec, total / 1000)) : Math.min(10, sec);
  $('#ring').classList.toggle('long', wait);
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
  if (own) recordMatch(l.match, own.total || 0, place, list.length);
  const rows = list.map((p, i) => `<div class="srow${p.uid === uid ? ' me' : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="nm"><span data-gem="${esc(p.uid)}">${nameHTML(p)}</span>${p.out ? ` <small>${p.left ? 'hat verlassen' : `raus nach Runde ${p.out}`}</small>` : ''}</span><b>${fmt(p.total || 0)}</b></div>`).join('');
  overlay().className = 'solid';
  overlay().innerHTML = `<div class="winner">
    <div class="wleft"><div class="wtower">${towerSVG()}</div>
    <div class="wname"><small>Sieger</small>${esc(win ? win.n : '')}<span>${fmt(win ? win.total || 0 : 0)} Punkte</span></div></div>
    <div class="dlg wide fin"><h2>${place === 1 ? 'Du hast gewonnen!' : place ? `Du bist ${place}. geworden` : 'Das Match ist vorbei'}</h2>
    ${place === 1 ? medalHTML() : ''}<div class="standings">${rows}</div>
    <div class="btns"><button class="btn primary" id="btn-again" data-a="again">Zurück in die Lobby</button><p class="hint" id="again-hint"></p>
    <button class="btn" data-a="leave">Zurück zum Hauptmenü</button></div></div></div>`;
  bind({
    again: () => { S.toLobby = true; if (S.l.status === 'done') step('again'); else render(); },
    leave: () => leave(),
  });
  finalButtons();
  audio.sfx.fanfare();
  if (P.settings.fx) { fx.fireworks(10); setTimeout(() => fx.fireworks(8), 2500); }
}
// the winner's medal
function medalHTML() {
  const w = P.stats.mpWins, t = tierOf(w); if (t < 0) return '';
  const next = TIERS[t + 1], isNew = w === TIERS[t].from;
  return `<div class="award">${gemFor(w)}<div><small>${isNew ? 'Neuer Meisterorden' : 'Dein Meisterorden'}</small><b>${TIERS[t].name}</b><span>${winsText(w)}${next ? `, noch ${next.from - w} bis zum nächsten` : ', mehr geht nicht'}</span></div></div>`;
}
// once per match, also when the result is only seen later in the lobby
function recordMatch(match, total, place, n) {
  const doneKey = `${S.key}:${match}`;
  if (P.mpDoneKey === doneKey) return;
  P.mpDoneKey = doneKey;
  const st = P.stats;
  st.mpMatches++; st.mpPlaces += place; if (place === 1) st.mpWins++;
  st.mpBest = Math.max(st.mpBest, total);
  localMp({ n: P.name, s: total, place, players: n, d: today() });
  save();
  if (place === 1 && me()) mine({ w: st.mpWins });
  net.submitScore('mp', 'best', P.name, total, { w: st.mpWins });
}
function finalButtons() {
  players().forEach((p) => { const g = $(`[data-gem="${p.uid}"]`), h = nameHTML(p); if (g && g._html !== h) { g.innerHTML = h; g._html = h; } }); // the winner's new emerald
  const n = S.l.status === 'lobby' ? players().filter((p) => p.on && p.uid !== uidMe()).map((p) => p.n) : [];
  const el = $('#again-hint'); if (el) el.textContent = n.length ? `${names(n.slice(0, 3))}${n.length > 3 ? ' …' : ''} ${n.length > 1 ? 'sind' : 'ist'} schon in der Lobby.` : 'Dort könnt ihr gleich die nächste Runde starten.';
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
