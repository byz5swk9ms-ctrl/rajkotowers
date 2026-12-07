// RajkoTowers – UI, rendering, screens, persistence.
import { Game, SLOTS, RANKS, rankOf, suitOf, isRed, JOKER } from './engine.js';
import { LEVELS } from './levels.js';
import * as audio from './audio.js';
import * as fx from './fx.js';

const VERSION = '1.0.0';
const $ = (s) => document.querySelector(s);
const app = $('#app'), stage = $('#stage'), board = $('#board'), towersEl = $('#towers'), overlay = $('#overlay');

// ---------------------------------------------------------------- profile
const KEY = 'rajkotowers.v1';
const DEFAULTS = {
  unlocked: 1, last: 1, stars: {}, best: {}, spells: { joker: 3, blitz: 2, shuffle: 2 },
  settings: { sound: true, music: true, vibrate: true, fx: true, fast: false, autohint: true },
  stats: { played: 0, won: 0, lost: 0, cards: 0, bestStreak: 0, bestScore: 0, totalScore: 0, time: 0, threeStars: 0 },
  current: null, seenHowto: false,
};
let P = load();
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!o) return structuredClone(DEFAULTS);
    return { ...structuredClone(DEFAULTS), ...o, settings: { ...DEFAULTS.settings, ...o.settings }, stats: { ...DEFAULTS.stats, ...o.stats } };
  } catch { return structuredClone(DEFAULTS); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* storage full or private mode */ } }

// ---------------------------------------------------------------- levels & themes
const levelSeed = (n) => (n <= LEVELS.length ? LEVELS[n - 1][0] : 50000 + n * 7);
const starNeeds = (n) => (n <= LEVELS.length ? [LEVELS[n - 1][1], LEVELS[n - 1][2]] : [2, 5]);
const worldOf = (n) => Math.floor((n - 1) / 10);
const themeOf = (n) => (worldOf(n) % 2 === 0 ? 'night' : 'ember');
const WORLD_NAMES = { night: 'Arkane Nacht', ember: 'Glutschmiede' };
function applyTheme(t) {
  document.body.classList.toggle('theme-night', t === 'night');
  document.body.classList.toggle('theme-ember', t === 'ember');
  document.querySelector('meta[name=theme-color]').content = t === 'ember' ? '#1a0503' : '#140a2a';
  audio.setTheme(t); fx.setFxTheme(t);
}

// ---------------------------------------------------------------- state
let game = null, level = 1, G = null; // G = geometry
let blitzArmed = false, busy = false, paused = true, hintTimer = 0, idleTimer = 0, ended = false;
const cardEls = new Map(); // card id -> element
const jokerEls = [];

// ---------------------------------------------------------------- card elements
function faceHTML(id) {
  const r = RANKS[rankOf(id)], s = suitOf(id);
  const suit = `<svg><use href="#su${s}"/></svg>`;
  const mid = rankOf(id) >= 10 ? `<div class="fig"><b>${r}</b></div>` : `<div class="pip">${suit}</div>`;
  return `<div class="idx">${r}</div><svg class="sui"><use href="#su${s}"/></svg>${mid}`;
}
function makeCard(id) {
  const el = document.createElement('div');
  el.className = 'card down ' + (isRed(id) ? 'red' : 'blk');
  el.innerHTML = `<div class="ci"><div class="cf">${faceHTML(id)}</div><div class="cb"></div></div>`;
  board.appendChild(el);
  return el;
}
function makeJoker() {
  const el = document.createElement('div');
  el.className = 'card joker';
  el.innerHTML = `<div class="ci"><div class="cf"><svg><use href="#i-joker"/></svg><b>Joker</b></div><div class="cb"></div></div>`;
  board.appendChild(el);
  return el;
}
function ensureCards() {
  if (cardEls.size) return;
  for (let id = 0; id < 52; id++) cardEls.set(id, makeCard(id));
}

// ---------------------------------------------------------------- layout
function computeLayout() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const compact = H < 520;
  const big = W >= 900 && H >= 700;
  const hud = compact ? 46 : big ? 80 : 58, ctrl = compact ? 62 : big ? 104 : 76, comboH = compact ? 34 : big ? 54 : 44, gap = compact ? 6 : 10;
  const SXF = 1.035, TABW = 9 * SXF + 1; // tableau width in card widths
  // stacked (portrait/desktop): tableau, combo, piles, controls under each other
  const kA = W < 600 ? 0.58 : 0.5, psA = W < 600 ? 1.6 : 1.15;
  const cwA = Math.min((W - 12) / TABW, (H - hud - ctrl - comboH - 5 * gap - 18) / (1.4 * (1 + 3 * kA + psA)));
  // side (landscape phones): piles in a column at the right
  const kB = 0.42, psB = 1.12;
  const cwB = Math.min((W - 36) / (TABW + psB), (H - hud - ctrl - comboH - 3 * gap) / (1.4 * (1 + 3 * kB)), (H - hud - 2 * gap - 30) / (2.8 * psB));
  const side = cwB > cwA * 1.06;
  const cw = Math.max(24, Math.min(side ? cwB : cwA, 118));
  const ch = cw * 1.4, ps = side ? psB : psA;
  // tall screens: spread the tower rows further apart so more of each card is visible
  let k = side ? kB : kA;
  if (!side) k = Math.min(0.8, Math.max(kA, ((H - hud - ctrl - comboH - 5 * gap - 40) / ch - 1 - ps) / 3));
  const sx = cw * SXF, sy = ch * k;
  const tabW = 9 * sx + cw, tabH = 3 * sy + ch;
  const cwp = cw * ps, chp = ch * ps;
  const g = { W, H, cw, ch, sx, sy, side, compact, hud, ctrl, tab: [] };
  if (!side) {
    const free = Math.max(0, H - (hud + gap + tabH + gap + comboH + gap + chp + 22 + ctrl));
    g.tabX = (W - tabW) / 2;
    g.tabY = hud + gap + 6 + free * 0.3;
    g.comboY = g.tabY + tabH + gap + free * 0.32;
    g.comboX = 0; g.comboW = W;
    const py = g.comboY + comboH + gap + free * 0.2;
    g.stock = { x: W / 2 - cwp - Math.max(14, cw * 0.4), y: py, s: ps };
    g.waste = { x: W / 2 + Math.max(14, cw * 0.4), y: py, s: ps };
    g.ctrlX = 0; g.ctrlW = W;
  } else {
    const colW = cwp + 24;
    const areaW = W - colW;
    const free = Math.max(0, H - (hud + gap + tabH + gap + comboH + ctrl));
    g.tabX = 12 + (areaW - 12 - tabW) / 2;
    g.tabY = hud + gap + free * 0.4;
    g.comboY = g.tabY + tabH + gap + free * 0.25;
    g.comboX = 0; g.comboW = areaW;
    const colTop = hud + gap + 8, colH = H - colTop - gap;
    const vgap = Math.max(18, (colH - 2 * chp) / 3);
    g.stock = { x: W - colW + 8, y: colTop + vgap * 0.6, s: ps };
    g.waste = { x: W - colW + 8, y: colTop + vgap * 1.6 + chp, s: ps };
    g.ctrlX = 0; g.ctrlW = areaW;
  }
  SLOTS.forEach((s) => g.tab.push({ x: g.tabX + s.pos * sx, y: g.tabY + s.row * sy }));
  return g;
}

function applyLayout() {
  G = computeLayout();
  app.style.setProperty('--cw', G.cw.toFixed(2) + 'px');
  board.classList.toggle('sm', G.cw < 58);
  app.classList.toggle('compact', G.compact);
  const combo = $('#combo');
  combo.style.top = G.comboY + 'px'; combo.style.left = G.comboX + 'px'; combo.style.width = G.comboW + 'px';
  const c = $('#controls'); c.style.left = G.ctrlX + 'px'; c.style.width = G.ctrlW + 'px'; c.style.right = 'auto';
  const sc = $('#stock-count');
  sc.style.left = (G.stock.x + G.cw * G.stock.s - 16) + 'px'; sc.style.top = (G.stock.y - 12) + 'px';
  // towers behind the three peaks
  const towerY = (towersEl.getBoundingClientRect().top - stage.getBoundingClientRect().top);
  towersEl.innerHTML = '';
  [0, 1, 2].forEach((p) => {
    const t = G.tab[p];
    const cx = t.x + G.cw / 2;
    const w = G.cw * 1.25, top = t.y - towerY + G.ch * 0.35;
    const el = document.createElement('div');
    el.className = 'tower' + (game && game.peaksDone[p] ? ' done' : '');
    el.style.cssText = `left:${cx - w / 2}px;width:${w}px;top:${top}px`;
    const tw = G.cw * 1.9;
    el.innerHTML = `<div class="body"></div><div class="top" style="width:${tw}px;height:${tw * 1.1}px;top:${-tw * 1.1 + G.cw * 0.25}px"></div>`;
    towersEl.appendChild(el);
  });
  fx.resizeFx();
}

// ---------------------------------------------------------------- rendering
function place(el, x, y, s = 1, r = 0, z = 1) {
  el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s}) rotate(${r}deg)`;
  el.style.zIndex = z;
}
const WASTE_FAN = [[0, 0], [-0.13, -5], [-0.24, 6]];

function render() {
  if (!game || !G) return;
  const seen = new Set();
  // tableau
  for (let i = 0; i < 28; i++) {
    if (game.removed[i]) continue;
    const id = game.tableau[i], el = cardEls.get(id), p = G.tab[i];
    seen.add(id);
    el.classList.toggle('down', !game.faceUp[i]);
    el.style.visibility = '';
    el.dataset.slot = i;
    place(el, p.x, p.y, 1, 0, 10 + SLOTS[i].row * 10 + (i % 10));
  }
  // stock
  const n = game.stock.length;
  game.stock.forEach((id, k) => {
    const el = cardEls.get(id), depth = n - 1 - k;
    seen.add(id);
    el.classList.add('down');
    delete el.dataset.slot;
    const off = Math.min(depth, 5) * 1.2;
    el.style.visibility = depth > 6 ? 'hidden' : '';
    place(el, G.stock.x - off, G.stock.y - off + 0, G.stock.s, 0, 100 + k);
  });
  // waste
  let j = 0;
  const wn = game.waste.length;
  game.waste.forEach((id, k) => {
    let el;
    if (id === JOKER) { if (!jokerEls[j]) jokerEls[j] = makeJoker(); el = jokerEls[j++]; }
    else { el = cardEls.get(id); seen.add(id); }
    const depth = wn - 1 - k;
    el.classList.remove('down', 'hint', 'target');
    delete el.dataset.slot;
    el.style.visibility = depth > 2 ? 'hidden' : '';
    const [dx, rot] = WASTE_FAN[Math.min(depth, 2)];
    place(el, G.waste.x + dx * G.cw, G.waste.y, G.waste.s, depth > 2 ? 0 : rot, 300 + k);
  });
  for (; j < jokerEls.length; j++) jokerEls[j].style.visibility = 'hidden';
  $('#stock-count').textContent = n;
  $('#stock-count').classList.toggle('hidden', n === 0);
  updateHud();
}

function updateHud() {
  $('#h-level').textContent = level;
  $('#h-score').textContent = game.score.toLocaleString('de-DE');
  $('#h-time').textContent = fmtTime(game.elapsed);
  const st = game.streak;
  $('#c-mult').textContent = '×' + st;
  const bar = $('#c-bar');
  if (!bar.children.length) bar.innerHTML = '<i></i>'.repeat(8);
  const on = st === 0 ? 0 : ((st - 1) % 8) + 1;
  [...bar.children].forEach((e, i) => e.classList.toggle('on', i < on));
  $('#combo').classList.toggle('zero', st === 0);
  $('#btn-undo').disabled = !game.history.length;
  for (const k of ['joker', 'blitz', 'shuffle']) {
    $('#n-' + k).textContent = game.spells[k];
    $('#btn-' + k).disabled = game.spells[k] <= 0;
  }
  $('#btn-blitz').classList.toggle('armed', blitzArmed);
}
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function floater(text, x, y, big = false) {
  const el = document.createElement('div');
  el.className = 'fl' + (big ? ' big' : '');
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  $('#floaters').appendChild(el);
  setTimeout(() => el.remove(), big ? 1600 : 1100);
}
function buzz(ms = 12) { if (P.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); }
function wasteCenter() { return { x: G.waste.x + G.cw * G.waste.s / 2, y: G.waste.y + G.ch * G.waste.s / 2 }; }
function slotCenter(i) { return { x: G.tab[i].x + G.cw / 2, y: G.tab[i].y + G.ch / 2 }; }

// ---------------------------------------------------------------- input
function hitSlot(x, y) {
  const tol = Math.max(4, G.cw * 0.08);
  let best = -1;
  for (let i = 27; i >= 0; i--) {
    if (!game.isExposed(i)) continue;
    const p = G.tab[i];
    if (x >= p.x - tol && x <= p.x + G.cw + tol && y >= p.y - tol && y <= p.y + G.ch + tol) {
      if (best < 0 || game.canPlay(i)) best = i;
      if (game.canPlay(i)) break;
    }
  }
  return best;
}
function inStock(x, y) {
  const s = G.stock, w = G.cw * s.s, h = G.ch * s.s;
  return x >= s.x - 10 && x <= s.x + w + 10 && y >= s.y - 10 && y <= s.y + h + 10;
}

board.addEventListener('pointerdown', (e) => {
  if (!game || paused || ended || busy) return;
  audio.unlockAudio();
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (inStock(x, y)) return onStock();
  const i = hitSlot(x, y);
  if (i >= 0) onCard(i);
});

function onCard(i) {
  clearHint(); resetIdle();
  if (blitzArmed) return doBlitz(i);
  const ev = game.play(i);
  const el = cardEls.get(game.tableau[i]);
  if (!ev) {
    audio.sfx.error(); buzz(30);
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    return;
  }
  render();
  afterPlay(ev);
}

function afterPlay(ev) {
  const wc = wasteCenter();
  audio.sfx.play(ev.streak || 1); buzz();
  if (ev.gained) floater('+' + ev.gained, wc.x, wc.y - G.ch * 0.4);
  setTimeout(() => P.settings.fx && fx.burst(wc.x, wc.y, 10 + Math.min(ev.streak || 1, 12) * 2, 0.8), 180);
  if (ev.streak >= 3) { const c = $('#combo'); c.classList.remove('hot'); void c.offsetWidth; c.classList.add('hot'); }
  if (ev.streak && ev.streak % 5 === 0) floater(`Kombo ×${ev.streak}!`, G.W / 2, G.comboY - 6, true);
  if (ev.flipped.length) setTimeout(() => audio.sfx.flip(), 120);
  ev.peaks.forEach((p) => {
    const c = slotCenter(p);
    setTimeout(() => {
      audio.sfx.peak();
      floater('Turm befreit! +1000', c.x, c.y, true);
      if (P.settings.fx) fx.burst(c.x, c.y - G.ch, 50, 1.4);
      const t = towersEl.children[p]; if (t) t.classList.add('done');
    }, 250);
  });
  P.stats.cards++;
  persist();
  if (ev.won) return onWin();
  checkStuck();
}

function onStock() {
  clearHint(); resetIdle();
  if (blitzArmed) { blitzArmed = false; updateHud(); }
  const ev = game.draw();
  if (!ev) return;
  audio.sfx.draw(); buzz(6);
  render(); persist(); checkStuck();
}

function doBlitz(i) {
  const ev = game.useBlitz(i);
  blitzArmed = false;
  board.querySelectorAll('.target').forEach((e) => e.classList.remove('target'));
  if (!ev) { updateHud(); return; }
  const el = cardEls.get(ev.card), c = slotCenter(i);
  audio.sfx.blitz(); buzz(40);
  if (P.settings.fx) fx.burst(c.x, c.y, 40, 1.3);
  el.style.transition = 'transform .35s ease-in, opacity .35s';
  el.style.opacity = '0';
  el.style.transform += ' scale(.2) rotate(40deg)';
  busy = true;
  setTimeout(() => {
    el.style.visibility = 'hidden'; el.style.opacity = ''; el.style.transition = '';
    busy = false;
    render();
    floater('+100', c.x, c.y);
    afterPlay({ ...ev, streak: 0, gained: 0 });
  }, 360);
}

function armBlitz() {
  if (game.spells.blitz <= 0) return;
  blitzArmed = !blitzArmed;
  board.querySelectorAll('.target').forEach((e) => e.classList.remove('target'));
  if (blitzArmed) {
    for (let i = 0; i < 28; i++) if (game.isExposed(i)) cardEls.get(game.tableau[i]).classList.add('target');
    toast('Blitz: Tippe eine offene Karte an, um sie zu zerstören.');
  }
  audio.sfx.click(); updateHud();
}

function doJoker() {
  const ev = game.useJoker();
  if (!ev) return;
  audio.sfx.spell(); buzz(20);
  render();
  const wc = wasteCenter();
  if (P.settings.fx) fx.burst(wc.x, wc.y, 40, 1.2);
  floater('Joker!', wc.x, wc.y - G.ch * 0.5, true);
  persist();
}

function doShuffle() {
  const ev = game.useShuffle();
  if (!ev) { toast('Hier gibt es nichts mehr zu mischen.'); return; }
  audio.sfx.spell(); buzz(20);
  // fly the hidden cards to the stock first, then deal them back
  ev.hidden.forEach((i) => { const el = cardEls.get(game.tableau[i]); place(el, G.stock.x, G.stock.y, G.stock.s, 0, 150); });
  busy = true;
  setTimeout(() => { render(); busy = false; persist(); checkStuck(); }, 420);
  if (P.settings.fx) fx.burst(G.stock.x + G.cw / 2, G.stock.y + G.ch / 2, 40, 1.2);
}

function undo() {
  if (!game.undo()) return;
  clearHint(); blitzArmed = false;
  board.querySelectorAll('.target').forEach((e) => e.classList.remove('target'));
  audio.sfx.click();
  render(); persist();
  [0, 1, 2].forEach((p) => towersEl.children[p] && towersEl.children[p].classList.toggle('done', game.peaksDone[p]));
}

function showHint(auto = false) {
  clearHint();
  const h = game.hint();
  if (!h) return;
  if (h.slot !== undefined) cardEls.get(game.tableau[h.slot]).classList.add('hint');
  else if (game.stock.length) cardEls.get(game.stock[game.stock.length - 1]).classList.add('stockhint');
  if (!auto) audio.sfx.click();
  hintTimer = setTimeout(clearHint, 2600);
}
function clearHint() {
  clearTimeout(hintTimer);
  board.querySelectorAll('.hint,.stockhint').forEach((e) => e.classList.remove('hint', 'stockhint'));
}
function resetIdle() {
  clearTimeout(idleTimer);
  if (!P.settings.autohint || ended) return;
  idleTimer = setTimeout(() => { if (!paused && !ended) showHint(true); }, level <= 3 ? 5000 : 12000);
}

$('#btn-undo').onclick = () => !busy && undo();
$('#btn-hint').onclick = () => !busy && showHint();
$('#btn-joker').onclick = () => !busy && doJoker();
$('#btn-blitz').onclick = () => !busy && armBlitz();
$('#btn-shuffle').onclick = () => !busy && doShuffle();
$('#btn-menu').onclick = () => { audio.sfx.click(); pauseMenu(); };

// ---------------------------------------------------------------- game flow
function persist() {
  P.spells = { ...game.spells };
  P.current = ended ? null : { level, game: game.toJSON() };
  save();
}

function startLevel(n, resumeState = null) {
  level = n; ended = false; blitzArmed = false; P.last = n;
  applyTheme(themeOf(n));
  ensureCards();
  game = resumeState ? Game.fromJSON(resumeState) : new Game(levelSeed(n), { ...P.spells });
  jokerEls.forEach((e) => e.remove()); jokerEls.length = 0;
  applyLayout();
  closeOverlay();
  paused = false;
  if (!resumeState) {
    // deal animation: everything starts on the stock pile
    app.classList.add('noanim');
    cardEls.forEach((el) => { el.classList.add('down'); el.style.visibility = ''; place(el, G.stock.x, G.stock.y, G.stock.s, 0, 100); });
    const faces = game.faceUp.slice();
    game.faceUp.fill(false);
    render();
    // put tableau back on the stock for the start of the deal
    for (let i = 0; i < 28; i++) place(cardEls.get(game.tableau[i]), G.stock.x, G.stock.y, G.stock.s, 0, 200 + i);
    void board.offsetWidth;
    app.classList.remove('noanim');
    busy = true;
    audio.sfx.deal();
    for (let i = 0; i < 28; i++) {
      const el = cardEls.get(game.tableau[i]);
      el.style.transitionDelay = (i * 28) + 'ms';
    }
    render();
    setTimeout(() => {
      cardEls.forEach((el) => { el.style.transitionDelay = ''; });
      game.faceUp = faces;
      render(); audio.sfx.flip();
      busy = false;
      resetIdle();
    }, 28 * 28 + 380);
  } else {
    app.classList.add('noanim'); render(); void board.offsetWidth; app.classList.remove('noanim');
    resetIdle();
  }
  persist();
  if (n === 1 && !P.seenHowto) { P.seenHowto = true; save(); setTimeout(() => howto(0, true), 1300); }
}

function checkStuck() {
  if (!game.noMovesLeft()) return;
  const canShuffle = game.spells.shuffle > 0 && game.faceUp.some((f, i) => !f && !game.removed[i]);
  const options = [];
  if (game.spells.joker > 0) options.push(['joker', `Joker einsetzen <small>(${game.spells.joker})</small>`]);
  if (game.spells.blitz > 0) options.push(['blitz', `Blitz einsetzen <small>(${game.spells.blitz})</small>`]);
  if (canShuffle) options.push(['shuffle', `Mischen <small>(${game.spells.shuffle})</small>`]);
  setTimeout(() => {
    if (!options.length) return onLose();
    dialog(`<h2>Keine Züge mehr</h2><p>Der Stapel ist leer und keine Karte passt. Mit einem Zauber kannst du weiterspielen.</p>
      <div class="btns">${options.map(([k, t]) => `<button class="btn primary" data-a="${k}">${t}</button>`).join('')}
      <button class="btn" data-a="undo">Zug zurücknehmen</button><button class="btn" data-a="give">Aufgeben</button></div>`, {
      joker: () => { closeOverlay(); resume(); doJoker(); },
      blitz: () => { closeOverlay(); resume(); armBlitz(); },
      shuffle: () => { closeOverlay(); resume(); doShuffle(); },
      undo: () => { closeOverlay(); resume(); undo(); },
      give: () => onLose(),
    });
    pause();
  }, 500);
}

function onWin() {
  ended = true; paused = true; clearTimeout(idleTimer);
  const b = game.finish();
  const [n2, n3] = starNeeds(level);
  const left = game.stock.length;
  const stars = left >= n3 ? 3 : left >= n2 ? 2 : 1;
  const prevStars = P.stars[level] || 0;
  P.stars[level] = Math.max(prevStars, stars);
  P.best[level] = Math.max(P.best[level] || 0, game.score);
  const firstWin = level >= P.unlocked;
  P.unlocked = Math.max(P.unlocked, level + 1);
  const st = P.stats;
  st.played++; st.won++; st.totalScore += game.score; st.bestScore = Math.max(st.bestScore, game.score);
  st.bestStreak = Math.max(st.bestStreak, game.bestStreak); st.time += game.elapsed;
  if (stars === 3 && prevStars < 3) st.threeStars++;
  // rewards: one spell per win, one extra for three stars
  const rewards = [];
  const kinds = ['joker', 'blitz', 'shuffle'];
  const give = () => { const k = kinds[Math.floor(Math.random() * 3)]; game.spells[k]++; rewards.push(k); };
  give(); if (stars === 3) give();
  P.spells = { ...game.spells };
  P.current = null;
  save();
  audio.sfx.win(); buzz(60);
  if (P.settings.fx) fx.fireworks(7);
  const names = { joker: 'Joker', blitz: 'Blitz', shuffle: 'Mischen' };
  setTimeout(() => {
    const starHTML = [1, 2, 3].map((i) => `<svg class="${i <= stars ? 'on' : ''}"><use href="#i-star"/></svg>`).join('');
    dialog(`<h2>${firstWin ? 'Level geschafft!' : 'Geschafft!'}</h2><div class="stars">${starHTML}</div>
      <p>${stars < 3 ? `Für ${stars + 1} Sterne: mindestens ${stars === 1 ? n2 : n3} Karten im Stapel übrig lassen.` : 'Perfekt gespielt!'}</p>
      <div class="breakdown"><div><span>Alle Türme befreit</span><b>+${b.clearBonus}</b></div>
      <div><span>Restkarten (${left}×300)</span><b>+${b.stockBonus}</b></div><div><span>Zeitbonus</span><b>+${b.timeBonus}</b></div>
      <div><span>Beste Kombo</span><b>×${game.bestStreak}</b></div><div class="total"><span>Punkte</span><b>${game.score.toLocaleString('de-DE')}</b></div></div>
      <div class="reward">Belohnung: ${rewards.map((r) => '+1 ' + names[r]).join(', ')}</div>
      <div class="btns"><button class="btn primary" data-a="next">Weiter zu Level ${level + 1}</button>
      <div class="row"><button class="btn" data-a="again">Nochmal</button><button class="btn" data-a="map">Karte</button></div></div>`, {
      next: () => startLevel(level + 1), again: () => startLevel(level), map: () => levelMap(),
    });
  }, 1100);
}

function onLose() {
  ended = true; paused = true; clearTimeout(idleTimer);
  P.stats.played++; P.stats.lost++; P.stats.time += game.elapsed;
  P.current = null; P.spells = { ...game.spells };
  // small consolation so nobody gets stuck forever
  let gift = '';
  if (P.spells.joker + P.spells.blitz + P.spells.shuffle === 0) { P.spells.joker = 1; gift = '<div class="reward">Trostpreis: +1 Joker</div>'; }
  save();
  audio.sfx.lose();
  dialog(`<h2>Leider verloren</h2><p>${game.cleared} von 28 Karten abgeräumt. Jede Runde ist lösbar, probier es nochmal!</p>${gift}
    <div class="btns"><button class="btn primary" data-a="again">Nochmal versuchen</button><button class="btn" data-a="map">Zur Level-Karte</button></div>`, {
    again: () => startLevel(level), map: () => levelMap(),
  });
}

// ---------------------------------------------------------------- pause / timer
function pause() { paused = true; clearTimeout(idleTimer); }
function resume() { if (game && !ended) { paused = false; resetIdle(); } }
setInterval(() => {
  if (!game || paused || ended || document.hidden) return;
  game.elapsed++;
  $('#h-time').textContent = fmtTime(game.elapsed);
  if (game.elapsed % 5 === 0) persist();
}, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (game && !ended) persist(); audio.suspend(); fx.setHidden(true); }
  else { audio.resume(); fx.setHidden(false); }
});
window.addEventListener('pagehide', () => game && !ended && persist());

let resizeT = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (!game) { fx.resizeFx(); return; }
    app.classList.add('noanim'); applyLayout(); render(); void board.offsetWidth; app.classList.remove('noanim');
  }, 60);
});

// ---------------------------------------------------------------- overlays
function closeOverlay() { overlay.className = 'hidden'; overlay.innerHTML = ''; app.classList.remove('title-mode'); }
function dialog(html, actions = {}, cls = '') {
  overlay.className = cls;
  overlay.innerHTML = `<div class="dlg">${html}</div>`;
  overlay.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { audio.unlockAudio(); audio.sfx.click(); actions[b.dataset.a] && actions[b.dataset.a](); }));
}
function toast(msg, ms = 2600, onclick = null) {
  const t = $('#toast');
  t.textContent = msg; t.className = '';
  t.onclick = onclick;
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), ms);
}

function titleScreen() {
  pause();
  applyTheme(themeOf(P.current ? P.current.level : P.last));
  const cont = P.current ? `<button class="btn primary" data-a="resume">Weiterspielen <small>Level ${P.current.level}</small></button>`
    : `<button class="btn primary" data-a="play">${P.unlocked > 1 ? `Spielen <small>Level ${P.unlocked}</small>` : 'Spielen'}</button>`;
  const install = deferredInstall ? '<button class="btn" data-a="install">App installieren</button>' : '';
  overlay.className = 'solid';
  app.classList.add('title-mode');
  overlay.innerHTML = `<div class="title"><div class="logo">RajkoTowers</div><div class="logo-sub">Magisches Karten-Solitär</div>
    <div class="btns">${cont}<button class="btn" data-a="map">Level-Karte</button>
    <div class="row" style="display:flex;gap:12px"><button class="btn" style="flex:1" data-a="howto">Anleitung</button><button class="btn" style="flex:1" data-a="stats">Statistik</button></div>
    <button class="btn" data-a="settings">Einstellungen</button>${install}</div>
    ${iosInstallHint()}<div class="version">Version ${VERSION} · Testversion</div></div>`;
  bind({
    resume: () => startLevel(P.current.level, P.current.game),
    play: () => startLevel(P.unlocked),
    map: () => levelMap(), howto: () => howto(0), stats: () => stats(), settings: () => settings(titleScreen),
    install: async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; titleScreen(); },
  });
}
function bind(actions) {
  overlay.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { audio.unlockAudio(); audio.sfx.click(); actions[b.dataset.a] && actions[b.dataset.a](b); }));
}
function iosInstallHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone) return '';
  return '<p style="margin-top:16px;font-size:13px;color:var(--sub);font-family:system-ui">Tipp: In Safari auf <b>Teilen</b> und dann <b>„Zum Home-Bildschirm“</b> tippen, dann läuft RajkoTowers wie eine App im Vollbild.</p>';
}

function levelMap() {
  pause();
  const total = Math.max(LEVELS.length, Math.ceil(P.unlocked / 10) * 10);
  let html = '';
  for (let w = 0; w < total / 10; w++) {
    const t = w % 2 === 0 ? 'night' : 'ember';
    let got = 0, cells = '';
    for (let n = w * 10 + 1; n <= w * 10 + 10; n++) {
      const s = P.stars[n] || 0; got += s;
      const locked = n > P.unlocked;
      cells += `<button class="lv${locked ? ' locked' : ''}${n === P.unlocked ? ' cur' : ''}" data-l="${n}">${locked ? '<svg class="lk"><use href="#i-lock"/></svg>' : n}
        ${locked ? '' : `<span class="st">${[1, 2, 3].map((i) => `<svg class="${i <= s ? 'on' : ''}"><use href="#i-star"/></svg>`).join('')}</span>`}</button>`;
    }
    html += `<section class="world w-${t}"><h3>Welt ${w + 1} · ${WORLD_NAMES[t]}<small>★ ${got}/30</small></h3><div class="grid">${cells}</div></section>`;
  }
  overlay.className = '';
  overlay.innerHTML = `<div class="levels"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-undo"/></svg></button><h2>Level-Karte</h2></header><div class="scroll">${html}</div></div>`;
  bind({ back: () => (game && !ended ? pauseMenu() : titleScreen()) });
  overlay.querySelectorAll('.lv').forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.l;
    if (n > P.unlocked) { audio.sfx.error(); return; }
    audio.unlockAudio(); audio.sfx.click();
    if (P.current && P.current.level === n) startLevel(n, P.current.game); else startLevel(n);
  }));
  const cur = overlay.querySelector('.lv.cur');
  if (cur) cur.scrollIntoView({ block: 'center' });
}

function pauseMenu() {
  if (!game || ended) return titleScreen();
  pause();
  dialog(`<h2>Pause</h2><p>Level ${level} · ${WORLD_NAMES[themeOf(level)]}</p>
    <div class="btns"><button class="btn primary" data-a="go">Weiterspielen</button><button class="btn" data-a="restart">Level neu starten</button>
    <button class="btn" data-a="map">Level-Karte</button><div class="row"><button class="btn" data-a="howto">Anleitung</button><button class="btn" data-a="settings">Optionen</button></div>
    <button class="btn" data-a="home">Hauptmenü</button></div>`, {
    go: () => { closeOverlay(); resume(); },
    restart: () => { P.spells = { ...game.spells }; startLevel(level); },
    map: () => levelMap(), howto: () => howto(0, false, pauseMenu), settings: () => settings(pauseMenu), home: () => titleScreen(),
  });
}

function settings(back) {
  const s = P.settings;
  const row = (k, label, sub) => `<label>${label}<small>${sub}</small><span class="sw"><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}><i></i></span></label>`;
  dialog(`<h2>Einstellungen</h2><div class="set">
    ${row('sound', 'Soundeffekte', 'Karten, Kombos, Zauber')}${row('music', 'Musik', 'Ruhige Hintergrundmusik')}
    ${row('vibrate', 'Vibration', 'Kurzes Feedback (Android)')}${row('fx', 'Effekte', 'Funken, Glut und Feuerwerk')}
    ${row('fast', 'Schnelle Animationen', 'Für flottes Spielen')}${row('autohint', 'Automatische Tipps', 'Zeigt einen Zug, wenn du länger wartest')}</div>
    <div class="btns"><button class="btn primary" data-a="back">Fertig</button><button class="btn" data-a="reset">Spielstand zurücksetzen</button></div>`, {
    back: () => back(),
    reset: () => dialog('<h2>Wirklich zurücksetzen?</h2><p>Alle Level, Sterne und Statistiken werden gelöscht.</p><div class="btns"><button class="btn primary" data-a="no">Abbrechen</button><button class="btn" data-a="yes">Ja, alles löschen</button></div>', {
      no: () => settings(back), yes: () => { const keep = P.settings; P = structuredClone(DEFAULTS); P.settings = keep; save(); game = null; ended = true; titleScreen(); },
    }),
  });
  overlay.querySelectorAll('input[data-k]').forEach((inp) => inp.addEventListener('change', () => {
    s[inp.dataset.k] = inp.checked; save(); applySettings(); audio.unlockAudio(); audio.sfx.click();
  }));
}
function applySettings() {
  const s = P.settings;
  audio.setSound(s.sound); audio.setMusic(s.music); fx.setAmbient(s.fx);
  app.classList.toggle('fast', s.fast);
  if (!s.autohint) clearTimeout(idleTimer);
}

const HOWTO = [
  `<h4>Ziel</h4><p>Räume alle Karten von den drei Türmen ab. Wenn alle 28 Karten weg sind, ist das Level geschafft.</p>
   <h4>So geht's</h4><p>Tippe eine offene Karte an, die <b>um eins höher oder niedriger</b> ist als die oberste Karte auf der Ablage. Farbe und Symbol sind egal.</p>
   <div class="demo"><div class="mini">7</div>→<div class="mini r">6</div>oder<div class="mini">8</div></div>`,
  `<h4>Rundherum</h4><p>Ass und König passen auch zusammen: <b>K → A → 2</b> und umgekehrt.</p>
   <div class="demo"><div class="mini">K</div>→<div class="mini r">A</div>→<div class="mini">2</div></div>
   <h4>Stapel</h4><p>Passt keine Karte, tippe auf den <b>Stapel</b> und ziehe eine neue Karte auf die Ablage. Aber Achtung: Ziehen beendet deine Kombo.</p>`,
  `<h4>Kombos und Punkte</h4><p>Jede Karte hintereinander ohne zu ziehen erhöht die Kombo und bringt mehr Punkte. Für jeden befreiten Turm gibt es 1000 Bonuspunkte.</p>
   <h4>Sterne</h4><p>Je mehr Karten am Ende noch im Stapel liegen, desto mehr Sterne (bis zu 3) und Bonuspunkte bekommst du.</p>`,
  `<h4>Zauber</h4><p><b>Joker</b> legt eine Joker-Karte auf die Ablage, auf die jede Karte passt.<br><b>Blitz</b> zerstört eine beliebige offene Karte.<br><b>Mischen</b> mischt alle verdeckten Karten und den Stapel neu.</p>
   <p>Nach jedem gewonnenen Level bekommst du einen neuen Zauber, bei 3 Sternen sogar zwei.</p>
   <h4>Welten</h4><p>Alle 10 Level wechselt die Welt: Arkane Nacht und Glutschmiede. Jedes Level ist garantiert lösbar.</p>`,
];
function howto(page = 0, first = false, back = null) {
  pause();
  const last = page === HOWTO.length - 1;
  dialog(`<h2>${first ? 'Willkommen!' : 'Anleitung'}</h2><div class="howto">${HOWTO[page]}<div class="pg">${page + 1} / ${HOWTO.length}</div></div>
    <div class="btns"><div class="row">${page > 0 ? '<button class="btn" data-a="prev">Zurück</button>' : ''}
    <button class="btn primary" data-a="next">${last ? (first ? "Los geht's!" : 'Fertig') : 'Weiter'}</button></div></div>`, {
    prev: () => howto(page - 1, first, back),
    next: () => {
      if (!last) return howto(page + 1, first, back);
      if (back) return back();
      if (game && !ended) { closeOverlay(); resume(); } else titleScreen();
    },
  });
}

function stats() {
  const s = P.stats;
  const stars = Object.values(P.stars).reduce((a, b) => a + b, 0);
  const rate = s.played ? Math.round((s.won / s.played) * 100) : 0;
  dialog(`<h2>Statistik</h2><div class="statgrid">
    <div><b>${Math.min(P.unlocked, 999)}</b><span>Aktuelles Level</span></div><div><b>${stars}</b><span>Sterne</span></div>
    <div><b>${s.won}</b><span>Gewonnen</span></div><div><b>${rate}%</b><span>Gewinnquote</span></div>
    <div><b>${s.bestScore.toLocaleString('de-DE')}</b><span>Rekord</span></div><div><b>×${s.bestStreak}</b><span>Beste Kombo</span></div>
    <div><b>${s.cards.toLocaleString('de-DE')}</b><span>Karten gespielt</span></div><div><b>${Math.round(s.time / 60)} min</b><span>Spielzeit</span></div></div>
    <div class="btns"><button class="btn primary" data-a="back">Zurück</button></div>`, { back: () => titleScreen() });
}

// ---------------------------------------------------------------- PWA
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (!game || ended) { if (overlay.querySelector('.title')) titleScreen(); } });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          toast('Neue Version verfügbar – hier tippen zum Aktualisieren', 15000, () => { if (game && !ended) persist(); nw.postMessage('skip'); });
        }
      });
    });
  }).catch(() => {});
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && hadController) { reloaded = true; location.reload(); } });
}

// ---------------------------------------------------------------- boot
document.addEventListener('pointerdown', () => audio.unlockAudio(), { once: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
applySettings();
fx.resizeFx();
applyTheme(themeOf(P.last));
document.fonts && document.fonts.ready.then(() => { if (game) { applyLayout(); render(); } });
titleScreen();

// expose for automated tests
window.__rt = { get game() { return game; }, get G() { return G; }, startLevel, P: () => P, render };
