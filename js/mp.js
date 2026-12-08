// RajkoTowers – multiplayer: private lobbies, 10 synced rounds, eliminations, emoji, winner.
import { MP_POOL } from './levels.js';
import { rules } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { WORLDS } from './themes.js';
import { $, $$, fmt, esc, dialog, bind, toast, closeOverlay, ask } from './ui.js';
import { P, save, today, localMp } from './profile.js';
import * as B from './board.js';
import * as net from './net.js';
import qrcode from './vendor/qrcode.js';

const ROUNDS = 10, COUNTDOWN = 5000, RESULTS_MS = 13000, GRACE = 4000;
const EMOJIS = ['👍', '😂', '😮', '😎', '🔥', '😭', '😡', '🎉'];
let H = null;                // hooks from main.js
const S = { key: null, l: null, unsub: null, emoUnsub: null, playing: 0, screen: '', doneShown: false, hostT: 0, liveT: 0, lastEmo: 0 };

export function setup(hooks) { H = hooks; }
export function debugState() { return S.l ? `${S.screen}-${S.l.round}` : ''; }

// ---------------------------------------------------------------- helpers
const me = () => (S.l && S.l.players ? S.l.players[net.myUid()] : null);
const players = (l = S.l) => Object.entries((l && l.players) || {}).map(([uid, p]) => ({ uid, ...p }));
const sumRs = (p, upto = 99) => Object.entries((p && p.rs) || {}).reduce((a, [r, v]) => a + (+String(r).replace('r', '') <= upto ? (+v || 0) : 0), 0);
const rsOf = (p, r) => (p && p.rs ? p.rs['r' + r] : undefined);
function hostUid(l = S.l) {
  const on = players(l).filter((p) => p.on).sort((a, b) => a.joined - b.joined);
  return on.length ? on[0].uid : null;
}
const isHost = () => hostUid() === net.myUid();
export function shortNum(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace('.', ',') + ' Mio' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); }

// eliminations after round r for a match that started with n players (one player left for round 10)
export function elimAfter(n, r) {
  const E = n - 1;
  if (r < 3 || r > 9 || E <= 0) return 0;
  if (E <= 7) return r >= 10 - E ? 1 : 0;
  const extra = E - 7; // 8 or 9 players more -> two out after the last rounds
  return 1 + (r === 9 ? Math.min(1, extra) : 0) + (r === 8 && extra > 1 ? 1 : 0);
}
// ranking: still in > later elimination > more points
function ranked(l = S.l) {
  return players(l).filter((p) => p.inMatch).sort((a, b) => ((a.out || 99) === (b.out || 99) ? (b.total || 0) - (a.total || 0) : (b.out || 99) - (a.out || 99)));
}
function lobbyUrl(key) { return `${location.origin}${location.pathname}?lobby=${encodeURIComponent(key)}${new URLSearchParams(location.search).has('emu') ? '&emu' : ''}`; }
function errText(e) {
  return { offline: 'Keine Verbindung zum Server. Multiplayer braucht Internet.', taken: 'Diesen Lobby-Namen benutzt gerade schon jemand. Nimm einen anderen.', short: 'Der Lobby-Name braucht mindestens 3 Buchstaben oder Zahlen.', missing: 'Diese Lobby gibt es nicht (mehr).', running: 'In dieser Lobby läuft gerade schon ein Match.', full: 'Die Lobby ist voll (10 Spieler).' }[e] || 'Das hat nicht geklappt.';
}

// ---------------------------------------------------------------- entry points
export function rejoinHTML() {
  return P.mpLobby ? `<button class="btn rejoin" data-a="rejoin"><svg><use href="#i-users"/></svg>Zurück in Lobby „${esc(P.mpLobby)}“</button>` : '';
}
export function rejoin() { joinByKey(P.mpLobby, true); }

export async function home() {
  const name = await H.ensureName('Unter diesem Namen sehen dich die anderen Spieler.');
  if (!name) return H.titleScreen();
  H.applyTheme(7);
  dialog(`<h2>Multiplayer</h2><p>Spiele mit 2 bis 10 Freunden in einer privaten Lobby. Alle bekommen die gleichen Karten, 10 Runden, die Zeit wird jede Runde knapper. Die Schwächsten scheiden nach und nach aus.</p>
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

export async function joinByKey(key, isRejoin = false) {
  const name = await H.ensureName('Unter diesem Namen sehen dich die anderen Spieler.');
  if (!name) return H.titleScreen();
  busy('Verbinde mit der Lobby …');
  const r = await net.joinLobby(key, P.name);
  if (r.error) {
    if (isRejoin || r.error === 'missing') { P.mpLobby = null; save(); }
    toast(errText(r.error), 4000);
    return H.titleScreen();
  }
  enter(key);
}

function enter(key) {
  leaveWatch();
  S.key = key; S.l = null; S.playing = 0; S.screen = ''; S.doneShown = false;
  P.mpLobby = key; save();
  S.unsub = net.watch(`lobbies/${key}`, onLobby);
  S.emoUnsub = net.watchEmoji(key, showEmoji);
  clearInterval(S.hostT);
  S.hostT = setInterval(hostTick, 1000);
}
function leaveWatch() {
  if (S.unsub) S.unsub(); if (S.emoUnsub) S.emoUnsub();
  S.unsub = S.emoUnsub = null; clearInterval(S.hostT);
}
async function leave(toTitle = true) {
  const key = S.key;
  leaveWatch();
  if (B.T.cfg && B.T.cfg.mode === 'mp') B.stopRound();
  S.key = null; S.l = null; P.mpLobby = null; P.mpGame = null; save();
  $('#app').classList.remove('mp');
  await net.leaveLobby(key);
  if (toTitle) H.titleScreen();
}

// pause button during a match
export function menu() {
  const running = B.T.cfg && B.T.cfg.mode === 'mp' && !B.T.ended;
  dialog(`<h2>Match</h2><p>${running ? 'Die Zeit läuft weiter, auch während dieses Fenster offen ist!' : 'Lobby „' + esc(S.l ? S.l.title : '') + '“'}</p>
    <div class="btns"><button class="btn primary" data-a="go">Weiterspielen</button><button class="btn" data-a="leave">Match verlassen</button></div>`, {
    go: () => { closeOverlay(); if (!running) render(true); },
    leave: () => dialog('<h2>Wirklich verlassen?</h2><p>Du scheidest aus dem Match aus.</p><div class="btns"><button class="btn primary" data-a="no">Nein, weiterspielen</button><button class="btn" data-a="yes">Ja, verlassen</button></div>', {
      no: () => { closeOverlay(); if (!running) render(true); }, yes: () => leave(),
    }),
  });
}

// ---------------------------------------------------------------- lobby state
function onLobby(l) {
  if (!S.key) return;
  if (!l || !l.players || !l.players[net.myUid()]) {
    if (S.l) toast(l ? 'Du bist nicht mehr in der Lobby.' : 'Die Lobby wurde geschlossen.', 3500);
    leaveWatch(); S.key = null; P.mpLobby = null; save();
    if (B.T.cfg && B.T.cfg.mode === 'mp') B.stopRound();
    return H.titleScreen();
  }
  const prev = S.l;
  S.l = l;
  if (me() && !me().on) net.update(`lobbies/${S.key}/players/${net.myUid()}`, { on: true });
  if (prev && prev.status === 'lobby') {
    const before = Object.keys(prev.players || {}), now = Object.keys(l.players);
    if (now.length > before.length) audio.sfx.pop();
  }
  render();
}

function render(force = false) {
  const l = S.l; if (!l) return;
  const m = me();
  if (l.status === 'lobby') { lobbyScreen(); return; }
  if (l.status === 'round') {
    if (m.inMatch && !m.out && rsOf(m, l.round) === undefined) {
      if (S.playing !== l.round) startMpRound();
      else updateRank();
    } else waitScreen(force);
    return;
  }
  if (l.status === 'results') { if (B.T.cfg && B.T.cfg.mode === 'mp' && !B.T.ended) B.stopRound(); resultsScreen(); return; }
  if (l.status === 'done') { if (B.T.cfg && B.T.cfg.mode === 'mp' && !B.T.ended) B.stopRound(); finalScreen(); }
}

// ---------------------------------------------------------------- lobby screen
function lobbyScreen() {
  const l = S.l, m = me(), host = isHost();
  const list = players().sort((a, b) => a.joined - b.joined);
  const url = lobbyUrl(S.key);
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { /* ignore */ }
  const nOn = list.filter((p) => p.on).length;
  const ready = list.filter((p) => p.on && p.ready).length;
  const hostId = hostUid();
  const rows = list.map((p) => `<div class="prow${p.uid === net.myUid() ? ' me' : ''}${p.on ? '' : ' off'}"><span class="pn">${p.uid === hostId ? '👑 ' : ''}${esc(p.n)}${p.on ? '' : ' <small>(offline)</small>'}</span><span class="pr ${p.ready ? 'ok' : ''}">${p.ready ? 'Bereit ✓' : 'wartet …'}</span></div>`).join('');
  const N = nOn;
  const plan = N >= 2 ? planText(N) : 'Mindestens 2 Spieler nötig.';
  const keepScroll = $('.lobby .scroll') ? $('.lobby .scroll').scrollTop : 0;
  S.screen = 'lobby';
  $('#app').classList.add('title-mode');
  dialog(`<div class="lobby"><h2>Lobby „${esc(l.title)}“</h2>
    <div class="lobby-cols"><div class="qrbox">${qr}<small>QR-Code scannen zum Beitreten</small>
      <div class="row"><button class="btn sm" data-a="share">Link teilen</button><button class="btn sm" data-a="copy">Kopieren</button></div></div>
    <div class="lobby-side"><div class="plist">${rows}</div>
      <p class="plan">${N} Spieler · ${ready}/${N} bereit<br><small>${plan}</small></p>
      <div class="btns"><button class="btn ${m.ready ? '' : 'primary'} big" data-a="ready">${m.ready ? 'Doch nicht bereit' : 'Ich bin bereit!'}</button>
      <button class="btn" data-a="leave">Lobby verlassen</button></div>
      <p class="hint">${host ? 'Du bist Gastgeber. ' : ''}Das Match startet automatisch, sobald alle bereit sind.</p></div></div></div>`, {
    ready: () => { audio.sfx.click(); net.update(`lobbies/${S.key}/players/${net.myUid()}`, { ready: !m.ready }); },
    leave: () => leave(),
    share: async () => { try { if (navigator.share) await navigator.share({ title: 'RajkoTowers', text: `Komm in meine RajkoTowers-Lobby „${l.title}“!`, url }); else { await navigator.clipboard.writeText(url); toast('Link kopiert'); } } catch { /* cancelled */ } },
    copy: async () => { try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch { toast(url, 6000); } },
  }, { wide: true });
  if (keepScroll && $('.lobby .scroll')) $('.lobby .scroll').scrollTop = keepScroll;
}
function planText(n) {
  const outs = [];
  for (let r = 3; r <= 9; r++) { const e = elimAfter(n, r); if (e) outs.push(`nach Runde ${r}${e > 1 ? ` (${e})` : ''}`); }
  return `10 Runden. Ausscheiden: ${outs.join(', ')}. Runde 10 spielt der letzte Übrige allein.`;
}

// ---------------------------------------------------------------- host logic
async function hostTick() {
  const l = S.l;
  if (!l || !S.key || !isHost()) return;
  const now = net.serverNow();
  const k = `lobbies/${S.key}`;
  if (l.status === 'lobby') {
    const on = players(l).filter((p) => p.on);
    if (on.length >= 2 && on.every((p) => p.ready)) {
      await net.tx(k, (cur) => {
        if (!cur) return cur;
        if (cur.status !== 'lobby') return undefined;
        const ps = Object.entries(cur.players || {}).filter(([, p]) => p.on);
        if (ps.length < 2 || !ps.every(([, p]) => p.ready)) return undefined;
        const seeds = MP_POOL.map((b) => b[Math.floor(Math.random() * b.length)]);
        const players2 = {};
        ps.forEach(([u, p]) => { players2[u] = { n: p.n, joined: p.joined, on: true, ready: false, inMatch: true, total: 0, out: 0 }; });
        return { ...cur, status: 'round', round: 1, seeds, n0: ps.length, start: now + COUNTDOWN, touched: now, players: players2, elim: null, next: null, match: now };
      });
    }
  } else if (l.status === 'round') {
    const r = l.round, active = players(l).filter((p) => p.inMatch && !p.out);
    const limit = l.start + rules(r).time * 1000 + GRACE;
    const allIn = active.every((p) => rsOf(p, r) !== undefined || !p.on);
    if (allIn || now > limit) {
      await net.tx(k, (cur) => {
        if (!cur) return cur;
        if (cur.status !== 'round' || cur.round !== r) return undefined;
        const ps = cur.players;
        const act = Object.keys(ps).filter((u) => ps[u].inMatch && !ps[u].out);
        act.forEach((u) => { ps[u].rs = ps[u].rs || {}; if (ps[u].rs['r' + r] === undefined) ps[u].rs['r' + r] = 0; ps[u].total = sumRs(ps[u]); });
        let e = Math.min(elimAfter(cur.n0, r), act.length - 1);
        if (r >= ROUNDS) e = 0;
        const order = act.sort((a, b) => (ps[a].total - ps[b].total) || (ps[a].rs['r' + r] - ps[b].rs['r' + r]));
        const elim = order.slice(0, Math.max(0, e));
        elim.forEach((u) => { ps[u].out = r; });
        cur.elim = elim.length ? elim : null;
        cur.status = 'results'; cur.next = now + RESULTS_MS; cur.touched = now;
        return cur;
      });
    }
  } else if (l.status === 'results') {
    if (now >= l.next) {
      await net.tx(k, (cur) => {
        if (!cur) return cur;
        if (cur.status !== 'results') return undefined;
        const act = Object.values(cur.players).filter((p) => p.inMatch && !p.out && p.on);
        if (cur.round >= ROUNDS || act.length === 0) { cur.status = 'done'; cur.next = null; cur.touched = now; return cur; }
        cur.round += 1; cur.status = 'round'; cur.start = now + COUNTDOWN; cur.elim = null; cur.touched = now;
        return cur;
      });
    }
  }
}

// ---------------------------------------------------------------- playing a round
function mpControls() {
  return `<div class="mprank" id="mprank"></div><button class="cbtn" id="btn-emo"><svg><use href="#i-smile"/></svg><span>Emoji</span></button>`;
}
function bindMpControls(c) {
  $('#btn-emo', c).onclick = () => toggleEmoPop();
}
function toggleEmoPop(force) {
  let pop = $('#emopop');
  if (pop && force !== true) { pop.remove(); return; }
  if (!pop) {
    pop = document.createElement('div'); pop.id = 'emopop'; pop.className = 'emopop';
    pop.innerHTML = EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('');
    (S.screen === 'game' ? $('#stage') : document.body).appendChild(pop);
    $$('button', pop).forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); sendEmo(b.dataset.e); pop.remove(); }; });
  }
}
function sendEmo(e) {
  const t = Date.now();
  if (t - S.lastEmo < 900) return;
  S.lastEmo = t;
  net.sendEmoji(S.key, e);
}
function showEmoji(v) {
  const p = S.l && S.l.players && S.l.players[v.u];
  const el = document.createElement('div');
  el.className = 'emobubble';
  el.style.left = (12 + Math.random() * 70) + '%';
  el.innerHTML = `<span>${esc(v.e)}</span><small>${esc(p ? p.n : '')}</small>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function startMpRound() {
  const l = S.l, r = l.round, uid = net.myUid();
  S.playing = r; S.screen = 'game';
  closeOverlay();
  H.applyTheme(Math.min(9, r - 1));
  const saved = P.mpGame && P.mpGame.key === S.key && P.mpGame.match === l.match && P.mpGame.round === r ? P.mpGame.game : null;
  let lastSent = 0;
  const sendLive = (force) => {
    const t = Date.now();
    if (!force && t - lastSent < 700) return;
    lastSent = t;
    const g = B.T.game;
    net.update(`lobbies/${S.key}/players/${uid}/live`, { r, s: g.score, c: g.cleared });
  };
  B.startRound({
    mode: 'mp', label: `Runde ${r}/${ROUNDS}`, level: r, seed: l.seeds[r - 1], round: r, helpers: false, timed: true, world: Math.min(9, r - 1),
    startAt: l.start, now: net.serverNow,
    controlsHTML: mpControls(), bindControls: bindMpControls,
    onAction: () => {
      sendLive(false);
      P.mpGame = { key: S.key, match: l.match, round: r, game: B.T.game.toJSON() };
      save();
    },
    onEnd: (reason, res) => {
      const m = me();
      const prevTotal = sumRs(m, r - 1);
      net.update(`lobbies/${S.key}/players/${uid}`, { [`rs/r${r}`]: res.total, total: prevTotal + res.total, live: { r, s: res.total, c: B.T.game.cleared, done: true } });
      P.mpGame = null;
      P.stats.mpRounds++;
      H.recordStats(B.T.game, res.won, res.total);
      save();
      res.won ? audio.sfx.win() : audio.sfx.lose();
      if (res.won && P.settings.fx) fx.burst(innerWidth / 2, innerHeight / 2, 40, 1.2);
      S.lastRes = { r, res, misses: B.T.game.misses, penalties: B.T.game.penalties, bestStreak: B.T.game.bestStreak };
      setTimeout(() => { if (S.l && S.l.status === 'round') waitScreen(true); }, res.won ? 900 : 400);
    },
  }, saved);
  updateRank();
}
function updateRank() {
  const el = $('#mprank'); if (!el || !S.l) return;
  const r = S.l.round, uid = net.myUid();
  const list = players().filter((p) => p.inMatch && !p.out).map((p) => {
    const live = p.uid === uid && B.T.game && S.playing === r ? B.T.game.score : (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, cur: sumRs(p, r - 1) + live };
  }).sort((a, b) => b.cur - a.cur);
  el.innerHTML = list.slice(0, 5).map((p, i) => `<span class="${p.uid === uid ? 'me' : ''}${p.live && p.live.done && p.live.r === r ? ' done' : ''}"><i>${i + 1}</i>${esc(p.n)} <b>${shortNum(p.cur)}</b></span>`).join('');
}
setInterval(() => { if (S.key && S.screen === 'game') updateRank(); }, 1000);

// ---------------------------------------------------------------- waiting / spectating during a round
function waitScreen(force) {
  const l = S.l, r = l.round, m = me(), uid = net.myUid();
  if (B.T.cfg && B.T.cfg.mode === 'mp' && !B.T.ended && S.playing === r) return; // still playing
  S.screen = 'wait';
  const list = players().filter((p) => p.inMatch && !p.out).map((p) => {
    const done = rsOf(p, r) !== undefined;
    const s = done ? rsOf(p, r) : (p.live && p.live.r === r ? p.live.s : 0);
    return { ...p, s, done, cur: sumRs(p, r - 1) + s };
  }).sort((a, b) => b.cur - a.cur);
  const left = Math.max(0, Math.ceil((l.start + rules(r).time * 1000 - net.serverNow()) / 1000));
  const out = m.out ? `<div class="reward neg">Du bist nach Runde ${m.out} ausgeschieden. Du kannst weiter zuschauen.</div>` : '';
  const my = S.lastRes && S.lastRes.r === r && !m.out ? `<div class="reward">Deine Runde: <b>${fmt(S.lastRes.res.total)}</b> Punkte${S.lastRes.res.won ? ' · geschafft!' : ''}</div>` : '';
  const html = `<h2>Runde ${r}/${ROUNDS} läuft</h2>${out}${my}<p class="sub">Noch höchstens ${left} s · Live-Stand</p>
    <div class="standings">${list.map((p, i) => `<div class="srow${p.uid === uid ? ' me' : ''}"><span class="rk">${i + 1}</span><span class="nm">${esc(p.n)}${p.on ? '' : ' <small>(offline)</small>'}</span><span class="rs">${p.done ? '✓ ' : '… '}${fmt(p.s)}</span><b>${fmt(p.cur)}</b></div>`).join('')}</div>
    <div class="emorow">${EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
    <div class="btns"><button class="btn" data-a="menu">Match verlassen</button></div>`;
  dialog(html, { menu: () => menu() }, { wide: true });
  $$('.emorow button').forEach((b) => { b.onclick = () => sendEmo(b.dataset.e); });
}
setInterval(() => { if (S.key && S.screen === 'wait' && S.l && S.l.status === 'round') waitScreen(true); if (S.key && S.screen === 'results') tickResults(); }, 1000);

// ---------------------------------------------------------------- standings after each round
function resultsScreen() {
  const l = S.l, r = l.round, uid = net.myUid();
  S.screen = 'results';
  closeEmoPop();
  const elim = l.elim || [];
  const list = ranked();
  const active = list.filter((p) => !p.out);
  const nextE = r < ROUNDS ? Math.min(elimAfter(l.n0, r + 1), Math.max(0, active.length - 1)) : 0;
  const danger = nextE ? active.slice(-nextE).map((p) => p.uid) : [];
  let ann = '';
  if (elim.length) ann += `<div class="announce out">Ausgeschieden: <b>${elim.map((u) => esc(l.players[u].n)).join(', ')}</b></div>`;
  if (r < ROUNDS) {
    ann += nextE ? `<div class="announce warn">Achtung: Nach Runde ${r + 1} ${nextE > 1 ? `scheiden die letzten ${nextE} aus` : 'scheidet der Letzte aus'}!</div>`
      : r + 1 === ROUNDS ? `<div class="announce">Runde 10: ${active.length === 1 ? `<b>${esc(active[0].n)}</b> spielt das Finale allein!` : 'Das Finale!'}</div>`
        : (() => { let k = r + 1; while (k <= 9 && !elimAfter(l.n0, k)) k++; return k <= 9 && k > r + 1 ? `<div class="announce">Ausscheiden ab Runde ${k}.</div>` : ''; })();
  }
  const rows = list.map((p, i) => {
    const rs = rsOf(p, r) !== undefined ? fmt(rsOf(p, r)) : '–';
    const cls = [p.uid === uid ? 'me' : '', p.out && p.out < r ? 'gone' : '', elim.includes(p.uid) ? 'elim' : '', danger.includes(p.uid) ? 'danger' : ''].join(' ');
    return `<div class="srow ${cls}"><span class="rk">${i + 1}</span><span class="nm">${esc(p.n)}${p.out ? ` <small>raus nach R${p.out}</small>` : ''}</span><span class="rs">${p.out && p.out < r ? '' : '+' + rs}</span><b>${fmt(p.total || 0)}</b></div>`;
  }).join('');
  const myRes = S.lastRes && S.lastRes.r === r ? S.lastRes.res : null;
  dialog(`<h2>Zwischenstand nach Runde ${r}</h2>${ann}
    <div class="standings">${rows}</div>
    ${myRes ? `<details class="mybd"><summary>Deine Runde: ${fmt(myRes.total)} Punkte</summary>${bdHTML(myRes)}</details>` : ''}
    <div class="emorow">${EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
    <p class="nextin" id="nextin"></p>`, {}, { wide: true });
  $$('.emorow button').forEach((b) => { b.onclick = () => sendEmo(b.dataset.e); });
  if (elim.includes(uid)) audio.sfx.lose(); else audio.sfx.open();
  tickResults();
}
function bdHTML(res) {
  const s = S.lastRes;
  return `<div class="breakdown"><div><span>Karten & Kombos</span><b>${fmt(res.base)}</b></div>
    ${res.won ? `<div><span>Runde geschafft</span><b>+${fmt(res.clearBonus)}</b></div><div><span>Restkarten (${res.stockLeft})</span><b>+${fmt(res.stockBonus)}</b></div><div><span>Restzeit (${res.timeLeft} s)</span><b>+${fmt(res.timeBonus)}</b></div>` : ''}
    ${s.penalties ? `<div class="neg"><span>Fehlklicks (${s.misses})</span><b>−${fmt(s.penalties)}</b></div>` : ''}<div><span>Beste Kombo</span><b>×${s.bestStreak}</b></div></div>`;
}
function tickResults() {
  const el = $('#nextin'); if (!el || !S.l || S.l.status !== 'results') return;
  const left = Math.max(0, Math.ceil((S.l.next - net.serverNow()) / 1000));
  el.textContent = S.l.round >= ROUNDS ? `Siegerehrung in ${left} s …` : `Runde ${S.l.round + 1} startet in ${left} s …`;
}
function closeEmoPop() { const p = $('#emopop'); if (p) p.remove(); }

// ---------------------------------------------------------------- final + winner
function finalScreen() {
  const l = S.l, uid = net.myUid();
  if (S.screen === 'final') return;
  S.screen = 'final';
  closeEmoPop();
  $('#app').classList.add('title-mode');
  const list = ranked();
  const win = list[0];
  const place = list.findIndex((p) => p.uid === uid) + 1;
  const mine = list.find((p) => p.uid === uid);
  const doneKey = `${S.key}:${l.match}`;
  if (mine && P.mpDoneKey !== doneKey) {
    P.mpDoneKey = doneKey;
    const st = P.stats;
    st.mpMatches++; st.mpPlaces += place; if (place === 1) st.mpWins++;
    st.mpBest = Math.max(st.mpBest, mine.total || 0);
    localMp({ n: P.name, s: mine.total || 0, place, players: list.length, d: today() });
    save();
    net.submitScore('mp', 'best', P.name, mine.total || 0, { w: st.mpWins });
  }
  const rows = list.map((p, i) => `<div class="srow${p.uid === uid ? ' me' : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="nm">${esc(p.n)}${p.out ? ` <small>raus nach R${p.out}</small>` : ''}</span><b>${fmt(p.total || 0)}</b></div>`).join('');
  overlay().className = 'solid';
  overlay().innerHTML = `<div class="winner">
    <div class="wleft"><div class="wtower">${towerSVG()}</div>
    <div class="wname"><small>Sieger</small>${esc(win ? win.n : '')}<span>${fmt(win ? win.total || 0 : 0)} Punkte</span></div></div>
    <div class="dlg wide fin"><h2>${place === 1 ? 'Du hast gewonnen!' : `Du bist ${place}. geworden`}</h2>
    <div class="standings">${rows}</div>
    <div class="btns">${isHost() ? '<button class="btn primary" data-a="again">Revanche in dieser Lobby</button>' : '<p class="hint">Der Gastgeber kann eine Revanche starten.</p>'}
    <button class="btn" data-a="leave">Zurück zum Hauptmenü</button></div></div></div>`;
  bind({
    again: async () => {
      await net.tx(`lobbies/${S.key}`, (cur) => {
        if (!cur) return cur;
        if (cur.status !== 'done') return undefined;
        const ps = {};
        Object.entries(cur.players).filter(([, p]) => p.on).forEach(([u, p]) => { ps[u] = { n: p.n, joined: p.joined, on: true, ready: false, total: 0, out: 0 }; });
        return { title: cur.title, created: cur.created, touched: net.serverNow(), status: 'lobby', round: 0, players: ps };
      });
    },
    leave: () => leave(),
  });
  audio.sfx.fanfare();
  if (P.settings.fx) { fx.fireworks(10); setTimeout(() => fx.fireworks(8), 2500); }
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
