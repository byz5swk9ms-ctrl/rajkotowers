// RajkoTowers – app shell: menus, single player, daily challenge, statistics, leaderboards, settings.
import { LEVELS, DAILY, DAILY_START } from './levels.js';
import { rules } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { WORLDS, applyWorld } from './themes.js';
import { LOGO } from './logo.js';
import { $, $$, fmt, esc, dialog, bind, toast, closeOverlay, ask, starsHTML } from './ui.js';
import { P, save, reset, today, worldTotal, worldStars, localWorld, localDaily, giftFor, wasReset } from './profile.js';
import * as B from './board.js';
import * as net from './net.js';
import * as MP from './mp.js';

export const VERSION = '3.0.0';
const app = $('#app'), overlay = $('#overlay');
let deferredInstall = null, updateReady = false;

// ---------------------------------------------------------------- worlds / theme
const levelSeed = (n) => (n <= LEVELS.length ? LEVELS[n - 1][0] : 70000 + n * 7);
const starNeeds = (n) => (n <= LEVELS.length ? [LEVELS[n - 1][1], LEVELS[n - 1][2]] : [3, 6]);
export const worldOf = (n) => Math.floor((n - 1) / 10) % 10;
const roundOf = (n) => ((n - 1) % 10) + 1;
let curWorld = -1;
// w: 0..9 for a world, 'home' for the start screen and all menus
export function applyTheme(w) {
  const W = applyWorld(w);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = w === 'home' ? '#1a0b26' : W.dark ? '#0b0614' : W.color;
  if (w !== curWorld) {
    const layers = $$('.bgl');
    const next = layers[0].style.opacity === '0' ? layers[0] : layers[1];
    const prev = next === layers[0] ? layers[1] : layers[0];
    next.classList.toggle('home', w === 'home');
    next.style.backgroundImage = w === 'home' ? '' : `url(assets/img/bg-w${w + 1}.svg)`;
    next.style.opacity = '1'; prev.style.opacity = '0';
    curWorld = w;
  }
  audio.setTheme(W.dark ? 'night' : 'day'); fx.setFxTheme(W.fx);
}

// ---------------------------------------------------------------- single player
let level = 1;
function persistSingle() {
  const g = B.T.game;
  if (!g || !B.T.cfg || B.T.cfg.mode !== 'single') return;
  P.spells = { ...g.spells };
  P.current = B.T.ended ? null : { level, game: g.toJSON() };
  save();
}
let saveT = 0;
setInterval(() => { if (B.T.cfg && B.T.cfg.mode === 'single' && !B.T.ended && !B.T.paused && ++saveT % 5 === 0) persistSingle(); }, 1000);

export function startLevel(n, resumeState = null) {
  level = n; P.last = n;
  const w = worldOf(n);
  applyTheme(w);
  closeOverlay();
  B.startRound({
    mode: 'single', label: `Level ${n}`, level: n, seed: levelSeed(n), round: roundOf(n), helpers: true, timed: true, spells: { ...P.spells }, world: w,
    onAction: () => persistSingle(),
    onEnd: onSingleEnd,
    onStuck: stuckDialog,
  }, resumeState);
  persistSingle();
  if (n === 1 && !P.seenHowto) { P.seenHowto = true; save(); setTimeout(() => { B.pause(); howto(0, true); }, 1300); }
}

const HELPER_NAMES = { joker: 'Joker', blitz: 'Blitz', shuffle: 'Mischen', undo: 'Zurück' };

function stuckDialog() {
  const g = B.T.game;
  const canShuffle = g.spells.shuffle > 0 && g.faceUp.some((f, i) => !f && !g.removed[i]);
  const opts = [];
  if (g.spells.joker > 0) opts.push(['joker', `Joker einsetzen <small>(${g.spells.joker})</small>`]);
  if (g.spells.blitz > 0) opts.push(['blitz', `Blitz einsetzen <small>(${g.spells.blitz})</small>`]);
  if (canShuffle) opts.push(['shuffle', `Mischen <small>(${g.spells.shuffle})</small>`]);
  const canUndo = g.spells.undo > 0 && g.history.length > 0;
  if (!opts.length && !canUndo) return false;
  setTimeout(() => {
    B.pause();
    dialog(`<h2>Keine Züge mehr</h2><p>Der Stapel ist leer und keine Karte passt. Mit einem Helfer kannst du weiterspielen. Die Zeit ist angehalten.</p>
      <div class="btns">${opts.map(([k, t]) => `<button class="btn primary" data-a="${k}">${t}</button>`).join('')}
      ${canUndo ? `<button class="btn${opts.length ? '' : ' primary'}" data-a="undo">Zug zurücknehmen <small>(${g.spells.undo})</small></button>` : ''}<button class="btn quiet" data-a="give">Aufgeben</button></div>`, {
      joker: () => { closeOverlay(); B.resume(); B.doJoker(); },
      blitz: () => { closeOverlay(); B.resume(); B.armBlitz(); },
      shuffle: () => { closeOverlay(); B.resume(); B.doShuffle(); },
      undo: () => { closeOverlay(); B.resume(); B.undo(); },
      give: () => { closeOverlay(); B.end('stuck'); },
    });
  }, 450);
  return true;
}

export function breakdownHTML(res, g) {
  return `<div class="breakdown"><div><span>Karten & Kombos</span><b>${fmt(res.base)}</b></div>
    ${res.won ? `<div><span>Runde geschafft</span><b>+${fmt(res.clearBonus)}</b></div>
    <div><span>Restkarten (${res.stockLeft} × 100.000)</span><b>+${fmt(res.stockBonus)}</b></div>
    <div><span>Restzeit (${res.timeLeft} s)</span><b>+${fmt(res.timeBonus)}</b></div>` : ''}
    ${g.penalties ? `<div class="neg"><span>Fehlklicks (${g.misses})</span><b>−${fmt(g.penalties)}</b></div>` : ''}
    <div><span>Beste Kombo</span><b>×${g.bestStreak}</b></div>
    <div class="total"><span>Punkte</span><b>${fmt(res.total)}</b></div></div>`;
}

export function recordStats(g, won, total = g.score) {
  const st = P.stats;
  st.played++; won ? st.won++ : st.lost++;
  st.cards += g.cleared; st.misses += g.misses; st.time += Math.round(g.elapsed);
  st.bestStreak = Math.max(st.bestStreak, g.bestStreak);
  st.bestRound = Math.max(st.bestRound, total); st.totalScore += total;
}

function onSingleEnd(reason, res) {
  const g = B.T.game, n = level, w = worldOf(n);
  recordStats(g, res.won, res.total);
  P.current = null; P.spells = { ...g.spells };
  if (!res.won) {
    save();
    audio.sfx.lose();
    const why = reason === 'timeout' ? 'Die Zeit ist abgelaufen.' : 'Keine Züge mehr.';
    dialog(`<h2>${reason === 'timeout' ? 'Zeit abgelaufen' : 'Leider verloren'}</h2><p>${why} ${g.cleared} von 28 Karten abgeräumt. Jedes Level ist lösbar, probier es nochmal!</p>
      <div class="btns"><button class="btn primary" data-a="again">Nochmal versuchen</button><button class="btn" data-a="map">Zur Level-Karte</button></div>`, {
      again: () => startLevel(n), map: () => levelMap(),
    });
    return;
  }
  const [n2, n3] = starNeeds(n);
  const left = res.stockLeft;
  const stars = left >= n3 ? 3 : left >= n2 ? 2 : 1;
  const prev = P.stars[n] || 0;
  P.stars[n] = Math.max(prev, stars);
  const improved = res.total > (P.best[n] || 0);
  P.best[n] = Math.max(P.best[n] || 0, res.total);
  if (stars === 3 && prev < 3) P.stats.threeStars++;
  const firstWin = n >= P.unlocked;
  P.unlocked = Math.max(P.unlocked, n + 1);
  const gift = firstWin ? giftFor(n) : null;
  if (gift) P.spells[gift]++;
  if (improved) {
    const tot = worldTotal(w);
    localWorld(w, tot);
    if (P.name) net.submitScore('world', `w${w + 1}`, P.name, tot);
  }
  save();
  audio.sfx.win();
  if (P.settings.fx) fx.fireworks(6);
  const worldDone = n % 10 === 0;
  setTimeout(() => {
    if (B.T.game !== g || !overlay.classList.contains('hidden')) return; // already somewhere else
    dialog(`<h2>${firstWin ? 'Level geschafft!' : 'Geschafft!'}</h2><div class="stars">${starsHTML(stars)}</div>
      <p>${stars < 3 ? `Für ${stars + 1} Sterne: mindestens ${stars === 1 ? n2 : n3} Karten im Stapel übrig lassen.` : 'Perfekt gespielt!'}${improved ? ' Neuer Rekord für dieses Level!' : ''}</p>
      ${breakdownHTML(res, g)}
      ${gift ? `<div class="reward gift"><svg><use href="#i-${gift}"/></svg><span>Helfer gefunden: <b>+1 ${HELPER_NAMES[gift]}</b></span></div>` : ''}
      ${worldDone ? `<div class="reward">Welt ${w + 1} abgeschlossen! Weiter geht's in ${esc(WORLDS[(w + 1) % 10].name)}.</div>` : ''}
      <div class="btns"><button class="btn primary" data-a="next">Weiter zu Level ${n + 1}</button>
      <div class="row"><button class="btn" data-a="again">Nochmal</button><button class="btn" data-a="map">Karte</button></div></div>`, {
      next: () => startLevel(n + 1), again: () => startLevel(n), map: () => levelMap(),
    });
  }, 1100);
}

// ---------------------------------------------------------------- daily challenge
const DAILY_ROUND = 6;
function dailyIndex(day = today()) { return Math.round((new Date(day) - new Date(DAILY_START)) / 864e5); }
function dailySeed(day = today()) { const i = dailyIndex(day); return DAILY[((i % DAILY.length) + DAILY.length) % DAILY.length]; }

function dailyScreen() {
  const day = today();
  const done = P.daily[day] !== undefined;
  const r = rules(DAILY_ROUND);
  dialog(`<h2>Tägliche Challenge</h2><p>Heute für alle die gleichen Karten. Ohne Tipps, Joker und Zurück, mit ${r.time} Sekunden Zeit. Gewertet wird dein <b>erster Versuch</b> des Tages.</p>
    ${done ? `<div class="reward">Heute schon gespielt: ${fmt(P.daily[day])} Punkte</div>` : ''}
    <div class="statgrid"><div><b>${P.stats.dailyStreak}</b><span>Tage in Folge</span></div><div><b>${fmt(P.stats.dailyBest)}</b><span>Bester Tag</span></div></div>
    <div class="btns"><button class="btn primary" data-a="go">${done ? 'Nochmal spielen (zählt nicht)' : 'Challenge starten'}</button>
    <button class="btn" data-a="lb">Bestenliste von heute</button><button class="btn quiet" data-a="back">Zurück</button></div>`, {
    go: () => startDaily(), lb: () => leaderboards('daily'), back: () => titleScreen(),
  });
}

function startDaily() {
  const day = today();
  const first = P.daily[day] === undefined, world = ((dailyIndex(day) % 10) + 10) % 10;
  applyTheme(world);
  closeOverlay();
  B.startRound({
    mode: 'daily', label: `Daily ${day.slice(8)}.${day.slice(5, 7)}.`, level: 99, seed: dailySeed(day), round: DAILY_ROUND, helpers: false, timed: true,
    world, controlsHTML: '',
    onEnd: (reason, res) => {
      const g = B.T.game;
      recordStats(g, res.won, res.total);
      const st = P.stats;
      if (first) {
        P.daily[day] = res.total;
        st.dailyPlayed++;
        const y = new Date(Date.now() - 864e5); const yd = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
        st.dailyStreak = st.lastDaily === yd ? st.dailyStreak + 1 : 1;
        st.lastDaily = day;
        st.dailyBest = Math.max(st.dailyBest, res.total);
        localDaily(day, res.total);
        if (P.name) net.submitScore('daily', day, P.name, res.total);
      }
      save();
      res.won ? audio.sfx.win() : audio.sfx.lose();
      if (res.won && P.settings.fx) fx.fireworks(5);
      setTimeout(() => (B.T.game !== g || !overlay.classList.contains('hidden')) || dialog(`<h2>${res.won ? 'Challenge geschafft!' : reason === 'timeout' ? 'Zeit abgelaufen' : 'Keine Züge mehr'}</h2>
        ${breakdownHTML(res, g)}<p>${first ? 'Dein Ergebnis ist in der Bestenliste von heute.' : 'Übungsrunde, zählt nicht für die Bestenliste.'}</p>
        <div class="btns"><button class="btn primary" data-a="lb">Bestenliste ansehen</button><button class="btn" data-a="home">Hauptmenü</button></div>`, {
        lb: () => { applyTheme('home'); leaderboards('daily'); }, home: () => titleScreen(),
      }), res.won ? 1000 : 400);
    },
  });
}

// ---------------------------------------------------------------- menus
function inGame() { return B.T.game && !B.T.ended && B.T.cfg && B.T.cfg.mode !== 'mp'; }

export function titleScreen() {
  B.pause();
  if (B.T.cfg && B.T.cfg.mode !== 'single' && !B.T.ended) B.stopRound();
  if (updateReady) return location.reload();
  applyTheme('home');
  const n = P.current ? P.current.level : P.unlocked, dailyDone = P.daily[today()] !== undefined;
  overlay.className = 'solid';
  app.classList.add('title-mode');
  overlay.innerHTML = `<div class="title"><div class="tl-logo"><div class="logo">${LOGO}</div></div>
    <div class="tl-menu">${MP.rejoinHTML()}
    <button class="mode primary" data-a="map"><svg><use href="#i-cards"/></svg><span><b>Einzelspieler</b><small>Level ${n} · ${WORLDS[worldOf(n)].name}</small></span><svg class="go"><use href="#i-go"/></svg></button>
    <button class="mode primary alt" data-a="mp"><svg><use href="#i-users"/></svg><span><b>Multiplayer</b><small>Mit Freunden, 2 bis 10 Spieler</small></span><svg class="go"><use href="#i-go"/></svg></button>
    <button class="mode slim" data-a="daily"><svg><use href="#i-cal"/></svg><span><b>Tägliche Challenge</b></span><small>${dailyDone ? 'gespielt ✓' : 'neu'}</small></button>
    <nav class="dock"><button data-a="lb"><svg><use href="#i-trophy"/></svg>Bestenlisten</button><button data-a="stats"><svg><use href="#i-stats"/></svg>Statistik</button><button data-a="settings"><svg><use href="#i-gear"/></svg>Einstellungen</button></nav>
    ${deferredInstall ? '<button class="btn quiet" data-a="install">App installieren</button>' : ''}${iosInstallHint()}</div></div>`;
  bind({
    map: () => levelMap(), daily: () => dailyScreen(), mp: () => MP.home(), stats: () => statsScreen(), lb: () => leaderboards(),
    settings: () => settings(titleScreen), rejoin: () => MP.rejoin(),
    install: async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; titleScreen(); },
  });
}
function iosInstallHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone) return '';
  return '<p class="hint-ios">Tipp: In Safari auf <b>Teilen</b> und <b>„Zum Home-Bildschirm“</b>, dann läuft RajkoTowers wie eine App.</p>';
}

export async function ensureName(why = '') {
  if (P.name) return P.name;
  const n = await ask('Wie heißt du?', why || 'Dein Name erscheint in Bestenlisten und im Multiplayer.', { placeholder: 'Spielername', max: 16 });
  if (!n) return null;
  P.name = n.slice(0, 16); save();
  return P.name;
}

function levelMap() {
  const fromGame = inGame() && !app.classList.contains('title-mode');
  B.pause();
  if (!fromGame) applyTheme('home');
  const next = P.current ? P.current.level : P.unlocked;
  const total = Math.max(LEVELS.length, Math.ceil(P.unlocked / 10) * 10);
  let html = '';
  for (let w = 0; w < total / 10; w++) {
    const t = w % 10;
    let cells = '';
    for (let n = w * 10 + 1; n <= w * 10 + 10; n++) {
      const s = P.stars[n] || 0, locked = n > P.unlocked;
      cells += `<button class="lv${locked ? ' locked' : ''}${n === P.unlocked ? ' cur' : ''}" data-l="${n}">${locked ? '<svg class="lk"><use href="#i-lock"/></svg>' : n}
        ${locked ? '' : `<span class="st">${starsHTML(s)}</span>`}</button>`;
    }
    html += `<section class="world" style="--wc:${WORLDS[t].color};background-image:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.55)),url(assets/img/bg-w${t + 1}.svg)"><h3><span>Welt ${w + 1} · ${WORLDS[t].name}</span><small>★ ${worldStars(w)}/30 · ${fmt(worldTotal(w))}</small></h3><div class="grid">${cells}</div></section>`;
  }
  overlay.className = '';
  overlay.innerHTML = `<div class="panel-screen"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Einzelspieler</h2></header><div class="scroll">${html}</div>
    <footer><button class="btn primary big" data-a="play">${P.current && P.current.level === next ? 'Weiterspielen' : 'Spielen'} <small>Level ${next}</small></button>
    <div class="helpers" title="Deine Helfer">${Object.keys(HELPER_NAMES).map((k) => `<span class="${P.spells[k] ? '' : 'none'}"><svg><use href="#i-${k}"/></svg>${P.spells[k]}</span>`).join('')}</div></footer></div>`;
  const open = (n) => (P.current && P.current.level === n ? startLevel(n, P.current.game) : startLevel(n));
  bind({ back: () => (fromGame ? pauseMenu() : titleScreen()), play: () => open(next) });
  $$('.lv', overlay).forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.l;
    if (n > P.unlocked) { audio.sfx.miss(); return; }
    audio.unlockAudio(); audio.sfx.click();
    open(n);
  }));
  const cur = $(`.lv[data-l="${next}"]`, overlay);
  if (cur) cur.scrollIntoView({ block: 'center' });
}

function pauseMenu() {
  const cfg = B.T.cfg;
  if (!B.T.game || B.T.ended) return titleScreen();
  if (cfg.mode === 'mp') return MP.menu();
  B.pause();
  const label = cfg.mode === 'daily' ? 'Tägliche Challenge' : `Level ${level} · ${WORLDS[worldOf(level)].name}`;
  dialog(`<h2>Pause</h2><p>${label}. Die Zeit ist angehalten.</p>
    <div class="btns"><button class="btn primary" data-a="go">Weiterspielen</button>
    ${cfg.mode === 'single' ? '<button class="btn" data-a="restart">Level neu starten</button><button class="btn" data-a="map">Level-Karte</button>' : '<button class="btn" data-a="give">Aufgeben</button>'}
    <div class="row"><button class="btn" data-a="howto">Anleitung</button><button class="btn" data-a="settings">Optionen</button></div>
    <button class="btn" data-a="home">Hauptmenü</button></div>`, {
    go: () => { closeOverlay(); B.resume(); },
    restart: () => { P.spells = { ...B.T.game.spells }; startLevel(level); },
    give: () => { closeOverlay(); B.end('stuck'); },
    map: () => levelMap(), howto: () => howto(0, false, pauseMenu), settings: () => settings(pauseMenu), home: () => titleScreen(),
  });
}
$('#btn-menu').onclick = () => { audio.unlockAudio(); audio.sfx.click(); pauseMenu(); };

function settings(back) {
  const s = P.settings;
  const row = (k, label, sub) => `<label><span>${label}<small>${sub}</small></span><span class="sw"><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}><i></i></span></label>`;
  dialog(`<h2>Einstellungen</h2><div class="set">
    <label><span>Spielername<small>${P.name ? esc(P.name) : 'noch keiner'}</small></span><button class="btn sm" data-a="name">Ändern</button></label>
    ${row('sound', 'Soundeffekte', 'Sanfte magische Klänge')}${row('music', 'Musik', 'Ruhige Hintergrundmusik')}
    ${row('vibrate', 'Vibration', 'Ab Kombo 3, leicht (nicht auf iPhones)')}${row('fx', 'Effekte', 'Partikel und Feuerwerk')}
    ${row('fast', 'Schnelle Animationen', 'Für flottes Spielen')}${row('autohint', 'Automatische Tipps', 'Nur in den ersten 3 Leveln')}</div>
    <div class="btns"><button class="btn primary" data-a="back">Fertig</button><button class="btn" data-a="howto">Anleitung</button><button class="btn quiet" data-a="reset">Spielstand zurücksetzen</button></div>
    <div class="version">Version ${VERSION}</div>`, {
    back: () => back(), howto: () => howto(0, false, () => settings(back)),
    name: async () => { const n = await ask('Spielername', '', { value: P.name, max: 16 }); if (n) { P.name = n.slice(0, 16); save(); net.renameEverywhere(P.name); } settings(back); },
    reset: () => dialog('<h2>Wirklich zurücksetzen?</h2><p>Alle Level, Sterne und Statistiken auf diesem Gerät werden gelöscht.</p><div class="btns"><button class="btn primary" data-a="no">Abbrechen</button><button class="btn" data-a="yes">Ja, alles löschen</button></div>', {
      no: () => settings(back), yes: () => { reset(); B.stopRound(); titleScreen(); },
    }),
  });
  $$('input[data-k]', overlay).forEach((inp) => inp.addEventListener('change', () => {
    s[inp.dataset.k] = inp.checked; save(); applySettings(); audio.unlockAudio(); audio.sfx.click();
  }));
}
function applySettings() {
  const s = P.settings;
  audio.setSound(s.sound); audio.setMusic(s.music); fx.setAmbient(s.fx);
  app.classList.toggle('fast', s.fast);
}

const HOWTO = [
  `<h4>Ziel</h4><p>Räume alle 28 Karten von den drei Türmen ab, bevor die Zeit abläuft.</p>
   <h4>So geht's</h4><p>Tippe eine offene Karte an, die <b>um eins höher oder niedriger</b> ist als eine offene Karte unten. Farbe ist egal. Ass und König passen auch zusammen (K → A → 2).</p>
   <div class="demo"><div class="mini">7</div>→<div class="mini r">6</div>oder<div class="mini">8</div></div>`,
  `<h4>Kombos öffnen Karten</h4><p>Ab <b>Kombo 3</b> klappt eine <b>zweite Karte</b> aus dem Stapel auf, ab <b>Kombo 10</b> eine <b>dritte</b>. Du kannst dann auf alle offenen Karten spielen.</p>
   <p>Tippst du auf den Stapel, verschwinden die Extra-Karten wieder und die Kombo ist vorbei.</p>
   <h4>Fehlklick</h4><p>Eine Karte, die nirgends passt, kostet Punkte (Level 1: −5.000 bis Level 10: −50.000). Die Kombo bleibt.</p>`,
  `<h4>Punkte</h4><p>Je weiter du in einer Welt kommst, desto mehr Punkte gibt es pro Karte. Dazu kommen:</p>
   <p>• Bonus fürs Abschließen: 125.000 bis 600.000<br>• <b>100.000</b> für jede Karte, die im Stapel übrig bleibt<br>• Restzeit wird in Punkte umgewandelt<br>• Jeder befreite Turm gibt Extra-Punkte</p>`,
  `<h4>Helfer (nur Einzelspieler)</h4><p><b>Joker</b> passt auf alles. <b>Blitz</b> zerstört eine offene Karte. <b>Mischen</b> mischt die verdeckten Karten neu. <b>Zurück</b> nimmt einen Zug zurück.</p>
   <p>Du startest mit 3 von jeder Sorte. Neue sind selten: In je 10 Leveln sind 2 bis 3 zufällige Helfer versteckt. Den <b>Tipp</b> gibt es 3-mal pro Level.</p>
   <h4>Welten</h4><p>10 Welten mit je 10 Leveln, von Sonnenaufgang bis Schattenthron. Jedes Level ist garantiert lösbar.</p>
   <h4>Multiplayer & Daily</h4><p>Dort gibt es keine Hilfen: alle spielen die gleichen Karten, nur Können zählt.</p>`,
];
function howto(page = 0, first = false, back = null) {
  const last = page === HOWTO.length - 1;
  dialog(`<h2>${first ? 'Willkommen!' : 'Anleitung'}</h2><div class="howto">${HOWTO[page]}<div class="pg">${page + 1} / ${HOWTO.length}</div></div>
    <div class="btns"><div class="row">${page > 0 ? '<button class="btn" data-a="prev">Zurück</button>' : ''}
    <button class="btn primary" data-a="next">${last ? (first ? "Los geht's!" : 'Fertig') : 'Weiter'}</button></div></div>`, {
    prev: () => howto(page - 1, first, back),
    next: () => {
      if (!last) return howto(page + 1, first, back);
      if (back) return back();
      if (inGame()) { closeOverlay(); B.resume(); } else titleScreen();
    },
  });
}

// ---------------------------------------------------------------- statistics
function statsScreen() {
  const s = P.stats;
  const stars = Object.values(P.stars).reduce((a, b) => a + b, 0);
  const rate = s.played ? Math.round((s.won / s.played) * 100) : 0;
  const box = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  let worlds = '';
  for (let w = 0; w < 10; w++) {
    const done = Object.keys(P.stars).filter((n) => worldOf(+n) === w && +n <= 100).length;
    worlds += `<div class="wrow" style="--wc:${WORLDS[w].color}"><span class="dot"></span><span class="wn">${w + 1}. ${WORLDS[w].name}</span><span class="ws">★ ${worldStars(w)}/30</span><b>${fmt(worldTotal(w))}</b><small>${done}/10</small></div>`;
  }
  const avgPlace = s.mpMatches ? (s.mpPlaces / s.mpMatches).toFixed(1) : '–';
  overlay.className = '';
  overlay.innerHTML = `<div class="panel-screen"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Statistik${P.name ? ` · ${esc(P.name)}` : ''}</h2></header><div class="scroll">
    <h3 class="sec">Allgemein</h3><div class="statgrid g3">
      ${box(Math.min(P.unlocked, 100), 'Level erreicht')}${box(stars, 'Sterne')}${box(s.threeStars, 'Level mit 3 ★')}
      ${box(s.played, 'Runden gespielt')}${box(s.won, 'Gewonnen')}${box(rate + '%', 'Gewinnquote')}
      ${box(fmt(s.bestRound), 'Beste Runde')}${box(fmt(s.totalScore), 'Punkte gesamt')}${box('×' + s.bestStreak, 'Beste Kombo')}
      ${box(fmt(s.cards), 'Karten abgeräumt')}${box(fmt(s.misses), 'Fehlklicks')}${box(Math.round(s.time / 60) + ' min', 'Spielzeit')}</div>
    <h3 class="sec">Welten <small>Summe der besten Level-Punkte</small></h3><div class="wlist">${worlds}</div>
    <h3 class="sec">Tägliche Challenge</h3><div class="statgrid g3">${box(s.dailyPlayed, 'Gespielt')}${box(s.dailyStreak, 'Tage in Folge')}${box(fmt(s.dailyBest), 'Bester Tag')}</div>
    <h3 class="sec">Multiplayer</h3><div class="statgrid g3">${box(s.mpMatches, 'Matches')}${box(s.mpWins, 'Siege')}${box(fmt(s.mpBest), 'Bester Score')}
      ${box(s.mpRounds, 'Runden gespielt')}${box(avgPlace, 'Ø Platz')}${box(s.mpMatches ? Math.round((s.mpWins / s.mpMatches) * 100) + '%' : '–', 'Siegquote')}</div>
    <div class="btns" style="margin:18px 0"><button class="btn primary" data-a="lb"><svg><use href="#i-trophy"/></svg>Zu den Bestenlisten</button></div>
  </div></div>`;
  bind({ back: () => titleScreen(), lb: () => leaderboards() });
}

// ---------------------------------------------------------------- leaderboards
const lbState = { cat: 'world', scope: 'global', world: 0 };
export async function leaderboards(cat = null) {
  if (cat) lbState.cat = cat;
  const st = lbState;
  if (st.scope === 'global' && !P.name) { const n = await ensureName('Für die globale Bestenliste brauchst du einen Namen.'); if (!n) st.scope = 'local'; }
  const tab = (k, l) => `<button class="seg${st.cat === k ? ' on' : ''}" data-cat="${k}">${l}</button>`;
  const sc = (k, l) => `<button class="seg${st.scope === k ? ' on' : ''}" data-scope="${k}">${l}</button>`;
  const worlds = st.cat === 'world' ? `<div class="chips">${WORLDS.map((w, i) => `<button class="chip${st.world === i ? ' on' : ''}" data-w="${i}" style="--wc:${w.color}">${i + 1}</button>`).join('')}</div>` : '';
  const sub = st.cat === 'world' ? `Welt ${st.world + 1} · ${WORLDS[st.world].name}` : st.cat === 'daily' ? `Challenge vom ${today().split('-').reverse().join('.')}` : 'Bester Match-Score';
  overlay.className = '';
  overlay.innerHTML = `<div class="panel-screen"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Bestenlisten</h2></header>
    <div class="lbbar"><div class="segs">${tab('world', 'Welten')}${tab('daily', 'Daily')}${tab('mp', 'Multiplayer')}</div><div class="segs">${sc('global', 'Global')}${sc('local', 'Lokal')}</div>${worlds}<div class="lbsub">${sub}</div></div>
    <div class="scroll"><div class="lblist" id="lblist"><div class="loading">Lade …</div></div></div></div>`;
  bind({ back: () => titleScreen() });
  $$('[data-cat]', overlay).forEach((b) => { b.onclick = () => { audio.sfx.click(); st.cat = b.dataset.cat; leaderboards(); }; });
  $$('[data-scope]', overlay).forEach((b) => { b.onclick = () => { audio.sfx.click(); st.scope = b.dataset.scope; leaderboards(); }; });
  $$('[data-w]', overlay).forEach((b) => { b.onclick = () => { audio.sfx.click(); st.world = +b.dataset.w; leaderboards(); }; });
  let rows = null;
  if (st.scope === 'local') {
    rows = st.cat === 'world' ? (P.local.worlds[st.world] || []) : st.cat === 'daily' ? (P.local.daily[today()] || []) : P.local.mp.map((e) => ({ n: e.n, s: e.s, x: `Platz ${e.place}/${e.players} · ${String(e.d).split('-').reverse().join('.')}` }));
  } else {
    const key = st.cat === 'world' ? `w${st.world + 1}` : st.cat === 'daily' ? today() : 'best';
    rows = await net.topScores(st.cat, key, 50);
    if (rows) rows = rows.map((r) => ({ ...r, me: r.uid === net.myUid(), x: st.cat === 'mp' && r.w ? `${r.w} Siege` : '' }));
  }
  const list = $('#lblist');
  if (!list) return;
  if (rows === null) { list.innerHTML = '<div class="loading">Keine Verbindung. Globale Bestenlisten brauchen Internet.</div>'; return; }
  if (!rows.length) { list.innerHTML = `<div class="loading">Noch keine Einträge${st.cat === 'daily' ? ' für heute' : ''}. Sei der Erste!</div>`; return; }
  list.innerHTML = rows.map((r, i) => `<div class="lbrow${r.me || (st.scope === 'local' && r.n === P.name) ? ' me' : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="nm">${esc(r.n)}${r.x ? `<small>${esc(r.x)}</small>` : ''}</span><b>${fmt(r.s)}</b></div>`).join('');
}

// ---------------------------------------------------------------- PWA
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if ($('.title', overlay)) titleScreen(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !new URLSearchParams(location.search).has('nosw')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  // A new version has taken over: reload, but never in the middle of a game (then on the way back to the menu).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || updateReady) return;
    updateReady = true;
    if ($('.title', overlay)) location.reload();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { persistSingle(); audio.suspend(); fx.setHidden(true); }
  else { audio.resume(); fx.setHidden(false); }
});
window.addEventListener('pagehide', persistSingle);

// ---------------------------------------------------------------- boot
document.addEventListener('pointerdown', () => audio.unlockAudio(), { once: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
applySettings();
fx.resizeFx();
applyTheme('home');
MP.setup({ applyTheme, titleScreen, ensureName, recordStats });
net.init();
const lobbyParam = new URLSearchParams(location.search).get('lobby');
if (lobbyParam) {
  const q = new URLSearchParams(location.search); q.delete('lobby');
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString().replace(/=(&|$)/g, '$1') : ''));
  MP.joinByKey(lobbyParam);
} else if (MP.shouldRejoin()) MP.rejoin();
else titleScreen();
if (wasReset) { save(); toast('Neue Version 3.0: Alle Fortschritte starten wieder bei null.', 6000); }

window.__rt = { B, P: () => P, startLevel, titleScreen, MP, net, MP_state: () => MP.debugState() };
