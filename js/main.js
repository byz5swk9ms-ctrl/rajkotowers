// RajkoTowers – app shell: menus, single player, daily challenge, statistics, leaderboards, settings.
import { LEVELS, DAILY, DAILY_START } from './levels.js';
import { rules, isRed } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { WORLDS, applyWorld } from './themes.js';
import { LOGO } from './logo.js';
import { $, $$, fmt, esc, dialog, bind, toast, closeOverlay, ask, starsHTML, facts } from './ui.js';
import { P, save, reset, today, worldTotal, worldStars, localWorld, localDaily, nextGift, wasReset } from './profile.js';
import * as B from './board.js';
import * as net from './net.js';
import * as MP from './mp.js';
import * as backup from './backup.js';
import * as admin from './admin.js';
import { TIERS, tierOf, gemSVG, gemFor, winsText } from './gems.js';

export const VERSION = '5.3.0';
const app = $('#app'), overlay = $('#overlay');
let deferredInstall = null, updateReady = false;

// ---------------------------------------------------------------- worlds / theme
const levelSeed = (n) => (n <= LEVELS.length ? LEVELS[n - 1][0] : 70000 + n * 7);
const starNeeds = (n) => (n <= LEVELS.length ? [LEVELS[n - 1][1], LEVELS[n - 1][2]] : [3, 6]);
export const worldOf = (n) => Math.floor((n - 1) / 10) % WORLDS.length;
const roundOf = (n) => ((n - 1) % 10) + 1;
let curWorld = -1;
// w: 0..29 for a world, 'home' for the start screen and all menus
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
  // A finished round is already saved. Its game does not know the helper won with it and would overwrite it.
  if (!g || !B.T.cfg || B.T.cfg.mode !== 'single' || B.T.ended) return;
  P.spells = { ...g.spells };
  P.current = { level, game: g.toJSON() };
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
  }, resumeState);
  persistSingle();
  if (n === 1 && !P.seenHowto) { P.seenHowto = true; save(); setTimeout(() => { B.pause(); howto(0, true); }, 1300); }
}

const HELPER_NAMES = { joker: 'Joker', blitz: 'Blitz', shuffle: 'Mischen', undo: 'Zurück' };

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
  backup.soon();
}

function onSingleEnd(reason, res) {
  const g = B.T.game, n = level, w = worldOf(n), before = { ...P.stats };
  recordStats(g, res.won, res.total);
  P.current = null; P.spells = { ...g.spells };
  if (!res.won) {
    save();
    audio.sfx.lose();
    const canBack = reason === 'stuck' && g.history.length > 0 && g.timeLeft > 0; // without time left it would not help
    const why = reason === 'timeout' ? 'Die Zeit ist abgelaufen.' : 'Keine Züge mehr.';
    dialog(`<h2>${reason === 'timeout' ? 'Zeit abgelaufen' : 'Leider verloren'}</h2><p>${why} ${g.cleared} von 28 Karten abgeräumt. Jedes Level ist lösbar, probier es nochmal!</p>
      <div class="btns"><button class="btn primary" data-a="again">Level wiederholen</button>${canBack ? '<button class="btn" data-a="back">Letzten Zug zurücknehmen <small>gratis</small></button>' : ''}<button class="btn" data-a="map">Beenden</button></div>`, {
      back: () => { P.stats = before; closeOverlay(); B.takeBack(); }, // the round goes on, so it is not lost yet
      again: () => startLevel(n), map: () => levelMap(n),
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
  // one helper for every new level; an old one brings another only with more stars than before, so it can't be farmed
  const gift = firstWin || stars > prev ? nextGift() : null;
  if (gift) P.spells[gift]++;
  if (improved) {
    const tot = worldTotal(w);
    localWorld(w, tot);
    syncWorlds();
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
      ${gift ? `<div class="reward gift"><svg><use href="#i-${gift}"/></svg><span>${firstWin ? 'Helferbonus' : 'Mehr Sterne! Helferbonus'}: <b>+1 ${HELPER_NAMES[gift]}</b></span></div>` : ''}
      ${worldDone ? `<div class="reward">Welt ${w + 1} abgeschlossen! Weiter geht's in ${esc(WORLDS[(w + 1) % WORLDS.length].name)}.</div>` : ''}
      <div class="btns"><button class="btn primary" data-a="next">Weiter zu Level ${n + 1}</button>
      <div class="row"><button class="btn" data-a="again">Nochmal</button><button class="btn" data-a="map">Karte</button></div></div>`, {
      next: () => startLevel(n + 1), again: () => startLevel(n), map: () => levelMap(firstWin ? n + 1 : n),
    });
  }, 1100);
}

// ---------------------------------------------------------------- daily challenge
const DAILY_ROUND = 6;
// 90 seconds instead of 110 since version 5.3.0. The day has to be after the release: on one day everybody gets the same time.
const DAILY_90_FROM = '2026-12-30';
const dailyTime = (day) => (day >= DAILY_90_FROM ? 90 : rules(DAILY_ROUND).time);
function dailyIndex(day = today()) { return Math.round((new Date(day) - new Date(DAILY_START)) / 864e5); }
function dailySeed(day = today()) { const i = dailyIndex(day); return DAILY[((i % DAILY.length) + DAILY.length) % DAILY.length]; }

function dailyScreen() {
  const day = today();
  const done = P.daily[day] !== undefined;
  dialog(`<h2>Tägliche Challenge</h2><p class="weekwin" id="weekwin">Wochensieger wird geladen …</p>
    ${facts([['cards', 'Für alle die gleichen Karten'], ['clock', `${dailyTime(day)} Sekunden Zeit, ohne Helfer`], ['star', 'Nur dein erster Versuch zählt']])}
    ${done ? `<div class="reward">Heute schon gespielt: ${fmt(P.daily[day])} Punkte</div>` : ''}
    <div class="statgrid"><div><b>${P.stats.dailyStreak}</b><span>Tage in Folge</span></div><div><b>${fmt(P.stats.dailyBest)}</b><span>Bester Tag</span></div></div>
    <div class="btns"><button class="btn primary" data-a="go">${done ? 'Nochmal spielen (zählt nicht)' : 'Challenge starten'}</button>
    <button class="btn" data-a="lb">Bestenliste von heute</button><button class="btn quiet" data-a="back">Zurück</button></div>`, {
    go: () => startDaily(), lb: () => leaderboards('daily', day), back: () => titleScreen(),
  });
  showWeekWinner(day);
}
// Who won the last full week (Monday to Sunday) stands on top until the next week is over.
const weekCache = {}; // monday -> result, a finished week does not change any more
async function showWeekWinner(day) {
  const monday = shiftDay(day, -((new Date(day + 'T12:00').getDay() + 6) % 7) - 7);
  const r = weekCache[monday] || await Promise.race([net.weekWinner([0, 1, 2, 3, 4, 5, 6].map((k) => shiftDay(monday, k))),
    new Promise((ok) => { setTimeout(ok, 8000, null); })]); // without internet the database would wait for ever
  if (r) weekCache[monday] = r;
  const el = $('#weekwin'); if (!el) return;
  if (!r) el.textContent = 'Wochensieger: gerade keine Verbindung';
  else if (!r.names.length) el.textContent = 'Letzte Woche hat niemand gespielt';
  else el.innerHTML = `<svg><use href="#i-trophy"/></svg><span><small>Aktueller Wochensieger</small><b>${r.names.map(esc).join(' und ')}</b> · ${fmt(r.s)} Punkte</span>`;
}

function startDaily() {
  const day = today();
  const first = P.daily[day] === undefined, world = ((dailyIndex(day) % WORLDS.length) + WORLDS.length) % WORLDS.length;
  applyTheme(world);
  closeOverlay();
  B.startRound({
    mode: 'daily', label: `Daily ${day.slice(8)}.${day.slice(5, 7)}.`, level: 99, seed: dailySeed(day), round: DAILY_ROUND, helpers: false, timed: true, time: dailyTime(day),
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
        if (P.name) net.submitScore('daily', day, P.name, res.total, { p: P.pid });
      }
      save();
      res.won ? audio.sfx.win() : audio.sfx.lose();
      if (res.won && P.settings.fx) fx.fireworks(5);
      setTimeout(() => (B.T.game !== g || !overlay.classList.contains('hidden')) || dialog(`<h2>${res.won ? 'Challenge geschafft!' : reason === 'timeout' ? 'Zeit abgelaufen' : 'Keine Züge mehr'}</h2>
        ${breakdownHTML(res, g)}<p>${first ? 'Dein Ergebnis ist in der Bestenliste von heute.' : 'Übungsrunde, zählt nicht für die Bestenliste.'}</p>
        <div class="btns"><button class="btn primary" data-a="lb">Bestenliste ansehen</button><button class="btn" data-a="home">Hauptmenü</button></div>`, {
        lb: () => { applyTheme('home'); leaderboards('daily', day); }, home: () => titleScreen(),
      }), res.won ? 1000 : 400);
    },
  });
}

// ---------------------------------------------------------------- menus
function inGame() { return B.T.game && !B.T.ended && B.T.cfg && !MP.active(); }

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
  backup.takeGifts();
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
  P.name = n.slice(0, 16); save(); syncWorlds(); backup.soon();
  return P.name;
}

// focus: the level whose world is shown first. From the main menu it is always the furthest one, also while an old level is still open.
function levelMap(focus = P.unlocked) {
  const fromGame = inGame() && !app.classList.contains('title-mode');
  B.pause();
  if (!fromGame) applyTheme('home');
  const next = P.current ? P.current.level : P.unlocked;
  const total = Math.max(LEVELS.length, Math.ceil(P.unlocked / 10) * 10);
  const fw = Math.floor((focus - 1) / 10);
  let html = '';
  for (let w = 0; w < total / 10; w++) {
    const t = w % WORLDS.length;
    let cells = '';
    for (let n = w * 10 + 1; n <= w * 10 + 10; n++) {
      const s = P.stars[n] || 0, locked = n > P.unlocked;
      cells += `<button class="lv${locked ? ' locked' : ''}${n === P.unlocked ? ' cur' : ''}" data-l="${n}">${locked ? '<svg class="lk"><use href="#i-lock"/></svg>' : n}
        ${locked ? '' : `<span class="st">${starsHTML(s)}</span>`}</button>`;
    }
    html += `<section class="world${Math.abs(w - fw) < 3 ? ' near' : ''}" data-world="${w}" style="--wc:${WORLDS[t].color};background-image:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.55)),url(assets/img/bg-w${t + 1}.svg)"><h3><span>Welt ${w + 1} · ${WORLDS[t].name}</span><small>★ ${worldStars(w)}/30 · ${fmt(worldTotal(w))}</small></h3><div class="grid">${cells}</div></section>`;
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
  const scroll = $('.scroll', overlay), sec = $(`[data-world="${fw}"]`, scroll);
  const show = () => { // the world in the middle
    const a = scroll.getBoundingClientRect(), b = sec.getBoundingClientRect();
    scroll.scrollTop += b.top - a.top - Math.max(8, (a.height - b.height) / 2);
  };
  // once more after the first pictures: worlds further up only have a guessed height until then
  let touched = false;
  scroll.addEventListener('pointerdown', () => { touched = true; }, { once: true });
  scroll.addEventListener('wheel', () => { touched = true; }, { once: true, passive: true });
  show();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!touched && scroll.isConnected) show(); }));
}

function pauseMenu() {
  const cfg = B.T.cfg;
  if (MP.active()) return MP.menu();
  if (!B.T.game || B.T.ended) return titleScreen();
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
    map: () => levelMap(level), howto: () => howto(0, false, pauseMenu), settings: () => settings(pauseMenu), home: () => titleScreen(),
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
    ${row('fast', 'Schnelle Animationen', 'Für flottes Spielen')}</div>
    <div class="btns"><button class="btn primary" data-a="back">Fertig</button><button class="btn" data-a="howto">Anleitung</button><button class="btn" data-a="bak">Spielstand sichern</button><button class="btn" data-a="restore">Spielstand wiederherstellen</button><button class="btn quiet" data-a="reset">Spielstand zurücksetzen</button></div>
    <div class="version">Version ${VERSION}</div><button class="admlink" data-a="admin">Admin</button>`, {
    bak: () => backup.backupScreen(() => settings(back)), restore: () => backup.restoreScreen(() => settings(back)), admin: () => admin.open(() => settings(back)),
    back: () => back(), howto: () => howto(0, false, () => settings(back)),
    name: async () => { const n = await ask('Spielername', '', { value: P.name, max: 16 }); if (n) { P.name = n.slice(0, 16); save(); net.renameEverywhere(P.name); syncWorlds(); backup.soon(); } settings(back); },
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

// A small piece of the table: two open cards in front of a covered one, below them the 7 and the stock.
const demoCard = (cls, id) => `<div class="card ${cls} ${id === undefined ? 'down' : isRed(id) ? 'red' : 'blk'}"><div class="ci"><div class="cf">${id === undefined ? '' : B.faceHTML(id)}</div><div class="cb"></div></div></div>`;
const DEMO = `<div class="demo" role="img" aria-label="Auf der Ablage liegt eine 7. Die 6 und die 8 passen beide darauf.">${demoCard('d-top')}${demoCard('d-six', 18)}${demoCard('d-eight', 46)}${demoCard('d-stock')}${demoCard('d-seven', 6)}
  <svg class="arrows" viewBox="0 0 300 236"><path d="M138 152C131 143 124 137 115 129M114 141l-1-14 14 1M162 152c7-9 14-15 23-23M173 128l14-1-1 14"/></svg>
  <span class="t-six">eins<br>niedriger</span><span class="t-eight">eins<br>höher</span><span class="t-stock">Stapel</span><span class="t-seven">Ablage</span></div>`;
const HOWTO = [
  () => `<h4>So spielst du</h4><div class="split">${DEMO}<div><p><b>Auf die 7 passen die 6 und die 8.</b> Immer eins niedriger oder eins höher, die Farbe ist egal. Das Ass passt auf die 2 und auf den König.</p>
    <p>Passt nichts, tippe auf den Stapel.</p><p>Räume alle Karten ab, bevor die Zeit abläuft.</p></div></div>`,
  () => `<h4>Kombos und Punkte</h4>${facts([
    ['cards', 'Kombo 3 und 10', 'Je eine Extra-Karte klappt auf. Du kannst auf alle offenen spielen.'],
    ['undo', 'Stapel antippen', 'Beendet die Kombo, die Extra-Karten verschwinden.'],
    ['warn', 'Fehlklick', 'Kostet Punkte, die Kombo bleibt.'],
    ['trophy', 'Runde geschafft', 'Bringt 125.000 bis 600.000 Punkte.'],
    ['star', 'Karten übrig im Stapel', 'Je 100.000 Punkte und mehr Sterne.'],
    ['clock', 'Restzeit', 'Jede Sekunde bringt Punkte.']])}`,
  () => `<h4>Helfer im Einzelspieler</h4>${facts([
    ['blitz', 'Blitz', 'Zerstört eine offene Karte deiner Wahl.'],
    ['joker', 'Joker', 'Auf ihn passt jede Karte.'],
    ['shuffle', 'Mischen', 'Mischt verdeckte Karten und Stapel neu.'],
    ['undo', 'Zurück', 'Nimmt deinen letzten Zug zurück.'],
    ['hint', 'Tipp', 'Zeigt dir einen Zug, 3-mal pro Level.']])}
    <p class="note">Zum Start hast du 3 von jedem. Ein neues Level oder mehr Sterne bringen einen zufälligen Helfer dazu.</p>`,
  () => `<h4>Spielarten</h4>${facts([
    ['cards', 'Einzelspieler', `${WORLDS.length} Welten mit je 10 Leveln. Jedes ist lösbar.`],
    ['users', 'Multiplayer', '2 bis 10 Spieler, 10 Runden, gleiche Karten, keine Helfer.'],
    ['cal', 'Tägliche Challenge', 'Für alle die gleichen Karten. Dein erster Versuch zählt.']])}`,
];
function howto(page = 0, first = false, back = null) {
  const last = page === HOWTO.length - 1;
  dialog(`<h2>${first ? 'Willkommen!' : 'Anleitung'}</h2><div class="howto">${HOWTO[page]()}<div class="pg">${page + 1} / ${HOWTO.length}</div></div>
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
  const s = P.stats, W = WORLDS.length, top = W * 10;
  const stars = Object.entries(P.stars).reduce((a, [n, v]) => a + (+n <= top ? v : 0), 0), reached = Math.min(P.unlocked, top);
  const cur = worldOf(reached), pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const ring = (p, inner) => `<div class="sring" style="--p:${p}">${inner}</div>`;
  const fact = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const worlds = WORLDS.map((w, i) => {
    const open = P.unlocked > i * 10, st = worldStars(i);
    return `<button class="wtile${open ? '' : ' locked'}${i === cur ? ' cur' : ''}" data-w="${i}" style="--wc:${w.color};--p:${st / 30};background-image:linear-gradient(rgba(0,0,0,.12),rgba(0,0,0,.62)),url(assets/img/bg-w${i + 1}.svg)">${open ? `<b>${i + 1}</b><small>★ ${st}</small>` : '<svg><use href="#i-lock"/></svg>'}<i></i></button>`;
  }).join('');
  overlay.className = '';
  overlay.innerHTML = `<div class="panel-screen stats"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Statistik</h2></header><div class="scroll">
    <section class="shero" style="background-image:linear-gradient(100deg,rgba(10,4,20,.82),rgba(10,4,20,.35)),url(assets/img/bg-w${cur + 1}.svg)">${ring(reached / top, `<small>Level</small><b>${reached}</b>`)}
      <div><h3>${esc(P.name || 'Dein Spiel')}</h3><p>Welt ${cur + 1} · ${WORLDS[cur].name}</p><p class="sst">★ ${stars} <small>von ${top * 3}</small></p></div></section>
    <div class="srecs">${fact('×' + s.bestStreak, 'Beste Kombo')}${fact(MP.shortNum(s.bestRound), 'Beste Runde')}${fact(pct(s.won, s.played) + '%', 'Gewonnen')}</div>
    <div class="scards"><section class="mpc"><svg><use href="#i-trophy"/></svg><h3>Multiplayer</h3><b>${s.mpWins}</b><p>${s.mpWins === 1 ? 'Sieg' : 'Siege'} in ${s.mpMatches} ${s.mpMatches === 1 ? 'Match' : 'Matches'}</p><div class="bar"><i style="width:${pct(s.mpWins, s.mpMatches)}%"></i></div><small>Rekord ${MP.shortNum(s.mpBest)}</small></section>
      <section class="dac"><svg><use href="#i-cal"/></svg><h3>Daily</h3><b>${s.dailyStreak}</b><p>${s.dailyStreak === 1 ? 'Tag' : 'Tage'} in Folge</p><div class="week">${weekDots()}</div><small>Rekord ${MP.shortNum(s.dailyBest)}</small></section></div>
    ${medalCard(s.mpWins)}
    <h3 class="sec">Deine Welten</h3><div class="wtiles">${worlds}</div><div class="winfo" id="winfo"></div>
    <div class="btns" style="margin:16px 0 4px"><button class="btn primary" data-a="lb"><svg><use href="#i-trophy"/></svg>Bestenlisten</button></div>
  </div></div>`;
  bind({ back: () => titleScreen(), lb: () => leaderboards() });
  const info = (i) => {
    $$('.wtile', overlay).forEach((b, k) => b.classList.toggle('on', k === i));
    $('#winfo').innerHTML = P.unlocked > i * 10 ? `<b>${WORLDS[i].name}</b><span>${fmt(worldTotal(i))} Punkte</span>` : `<b>${WORLDS[i].name}</b><span>ab Level ${i * 10 + 1}</span>`;
  };
  $$('.wtile', overlay).forEach((b) => { b.onclick = () => { audio.sfx.click(); info(+b.dataset.w); }; });
  info(cur);
}
// the five emeralds for multiplayer wins and how far it is to the next one
function medalCard(wins) {
  const t = tierOf(wins), next = TIERS[t + 1], left = next ? next.from - wins : 0;
  return `<section class="medals"><h3>Meisterorden</h3><div class="mrow">${TIERS.map((x, i) => `<div class="${i > t ? 'off' : ''}${i === t ? ' on' : ''}">${gemSVG(i)}<small>${x.from === 1 ? '1 Sieg' : x.from}</small></div>`).join('')}</div>
    <p>${next ? `${t < 0 ? '' : `<b>${TIERS[t].name}</b> · `}noch ${winsText(left)} bis ${t < 0 ? 'zum ersten Orden' : `zum ${next.name[0].toLowerCase()}${next.name.slice(1).replace('er ', 'en ')}`}` : `<b>${TIERS[t].name}</b> · der höchste Orden`}</p></section>`;
}
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDay = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
// the last seven days, filled if the daily challenge was played
const weekDots = () => [6, 5, 4, 3, 2, 1, 0].map((k) => { const d = shiftDay(today(), -k); return `<i class="${P.daily[d] !== undefined ? 'on' : ''}">${'SMDMDFS'[new Date(d + 'T12:00').getDay()]}</i>`; }).join('');

// ---------------------------------------------------------------- leaderboards
// Sends the totals of all worlds that the leaderboard does not have yet (played offline, without a name, name changed).
let syncing = false;
async function syncWorlds() {
  if (!P.name || syncing || !net.online()) return;
  syncing = true;
  for (let w = 0; w < WORLDS.length; w++) {
    const total = worldTotal(w), key = `${total}|${P.name}|${P.pid}`;
    if (total && P.synced[w] !== key && await net.submitScore('world', `w${w + 1}`, P.name, total, { p: P.pid })) { P.synced[w] = key; save(); }
  }
  const s = P.stats, key = `${s.mpBest}|${P.name}|${P.pid}`; // the best match, for the player id
  if (s.mpBest && P.synced.mp !== key && await net.submitScore('mp', 'best', P.name, s.mpBest, { w: s.mpWins, p: P.pid })) { P.synced.mp = key; save(); }
  const days = Object.keys(P.daily).sort().slice(-60), dkey = `${P.name}|${P.pid}`; // a new name also for the days already played
  if (days.length && P.synced.daily !== dkey) {
    const done = await Promise.all(days.map((d) => net.renameScore('daily', d, P.name, P.pid)));
    if (!done.includes(false)) { P.synced.daily = dkey; save(); }
  }
  syncing = false;
}

const BOARDS_SINCE = '2026-12-23'; // the leaderboards started again with version 3.0
const lbState = { cat: 'world', world: -1, day: null }; // world -1 = all worlds together
let lbRun = 0;
export async function leaderboards(cat = null, day = null) {
  const st = lbState, run = ++lbRun;
  if (cat) st.cat = cat;
  if (day || !st.day) st.day = day || today();
  if (!P.name) await ensureName('Mit einem Namen stehst du auch selbst in den Bestenlisten.');
  if (run !== lbRun) return;
  const go = (f) => { audio.sfx.click(); f(); leaderboards(); };
  const tab = (k, l) => `<button class="seg${st.cat === k ? ' on' : ''}" data-cat="${k}">${l}</button>`;
  const chip = (i, l, c) => `<button class="chip${st.world === i ? ' on' : ''}${i < 0 ? ' all' : ''}" data-w="${i}" style="--wc:${c}">${l}</button>`;
  const old = $('.chips', overlay), scroll = old ? old.scrollLeft : 0;
  const filter = st.cat === 'world' ? `<div class="chips">${chip(-1, 'Gesamt', '#ffb347')}${WORLDS.map((w, i) => chip(i, i + 1, w.color)).join('')}</div>`
    : st.cat === 'daily' ? `<div class="datebar"><button data-d="-1" aria-label="Tag davor" ${st.day <= BOARDS_SINCE ? 'disabled' : ''}><svg><use href="#i-back"/></svg></button>
      <label><svg><use href="#i-cal"/></svg><span>${st.day === today() ? 'Heute, ' : st.day === shiftDay(today(), -1) ? 'Gestern, ' : ''}${st.day.split('-').reverse().join('.')}</span><input type="date" id="lbday" value="${st.day}" min="${BOARDS_SINCE}" max="${today()}" aria-label="Datum wählen"></label>
      <button data-d="1" aria-label="Tag danach" ${st.day >= today() ? 'disabled' : ''}><svg><use href="#i-go"/></svg></button></div>` : '';
  const sub = st.cat === 'world' ? (st.world < 0 ? 'Gesamtpunkte aus allen Welten' : `Welt ${st.world + 1} · ${WORLDS[st.world].name}`) : st.cat === 'daily' ? 'Tippe auf das Datum, um einen Tag zu suchen' : 'Bester Match-Score';
  overlay.className = '';
  overlay.innerHTML = `<div class="panel-screen"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Bestenlisten</h2></header>
    <div class="lbbar"><div class="segs">${tab('world', 'Welten')}${tab('daily', 'Daily')}${tab('mp', 'Multiplayer')}</div>${filter}<div class="lbsub">${sub}</div></div>
    <div class="scroll"><div class="lblist" id="lblist"><div class="loading">Lade …</div></div></div></div>`;
  bind({ back: () => { lbRun++; titleScreen(); } });
  const chips = $('.chips', overlay); if (chips) chips.scrollLeft = scroll;
  $$('[data-cat]', overlay).forEach((b) => { b.onclick = () => go(() => { st.cat = b.dataset.cat; }); });
  $$('[data-w]', overlay).forEach((b) => { b.onclick = () => go(() => { st.world = +b.dataset.w; }); });
  $$('[data-d]', overlay).forEach((b) => { b.onclick = () => go(() => { st.day = shiftDay(st.day, +b.dataset.d); }); });
  const inp = $('#lbday');
  if (inp) {
    inp.onclick = () => { try { inp.showPicker(); } catch { /* opens by itself */ } };
    inp.onchange = () => { const v = inp.value; if (v) go(() => { st.day = v > today() ? today() : v < BOARDS_SINCE ? BOARDS_SINCE : v; }); };
  }
  await syncWorlds();
  const rows = st.cat === 'world' ? await (st.world < 0 ? net.totalScores(WORLDS.length) : net.topScores('world', `w${st.world + 1}`)) : await net.topScores(st.cat, st.cat === 'daily' ? st.day : 'best');
  const list = $('#lblist');
  if (!list || run !== lbRun) return;
  if (rows === null) { list.innerHTML = '<div class="loading">Keine Verbindung. Die Bestenlisten brauchen Internet.</div>'; return; }
  if (!rows.length) {
    list.innerHTML = `<div class="loading">${st.cat !== 'daily' ? 'Noch keine Einträge. Sei der Erste!' : st.day === today() ? 'Heute hat noch niemand gespielt.' : 'An diesem Tag hat niemand gespielt.'}</div>`;
    return;
  }
  const extra = (r) => (st.cat === 'mp' && r.w ? `${r.w} ${r.w === 1 ? 'Sieg' : 'Siege'}` : r.worlds ? `${r.worlds} ${r.worlds === 1 ? 'Welt' : 'Welten'}` : '');
  list.innerHTML = rows.map((r, i) => `<div class="lbrow${r.uid === net.myUid() || r.p === P.pid ? ' me' : ''}${i < 3 ? ` t${i + 1}` : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="nm">${st.cat === 'mp' ? gemFor(r.w) : ''}${esc(r.n)}${extra(r) ? `<small>${extra(r)}</small>` : ''}</span><b>${fmt(r.s)}</b></div>`).join('');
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
MP.setup({ applyTheme, titleScreen, ensureName, recordStats, backup: backup.soon });
net.init().then((ok) => { if (ok) { syncWorlds(); backup.watchGifts(); backup.soon(4000); } });
const lobbyParam = new URLSearchParams(location.search).get('lobby');
if (lobbyParam) {
  const q = new URLSearchParams(location.search); q.delete('lobby');
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString().replace(/=(&|$)/g, '$1') : ''));
  MP.joinByKey(lobbyParam);
} else if (MP.shouldRejoin()) MP.rejoin();
else titleScreen();
if (wasReset) { save(); toast('Neue Version 3.0: Alle Fortschritte starten wieder bei null.', 6000); }

window.__rt = { B, P: () => P, backup, startLevel, titleScreen, MP, net, MP_state: () => MP.debugState() };
