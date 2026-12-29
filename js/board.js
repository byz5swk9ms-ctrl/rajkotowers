// The playing table: layout, rendering, input, timer. Used by single player, daily challenge and multiplayer.
import { Game, SLOTS, RANKS, rankOf, suitOf, isRed, JOKER } from './engine.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import { $, fmt, fmtTime, floater, toast } from './ui.js';
import { P } from './profile.js';

const app = $('#app'), stage = $('#stage'), board = $('#board'), towersEl = $('#towers');
export const T = { game: null, G: null, cfg: null, busy: false, paused: true, ended: true, blitzArmed: false, world: 0 };
const AUTOHINT_LEVELS = 1; // free hints only while learning the game
const cardEls = new Map();
const jokerEls = [];
let timer = 0, lastTick = 0, hintTimer = 0, idleTimer = 0, lastWarn = -1, countdownEl = null;

// ---------------------------------------------------------------- card elements
export function faceHTML(id) {
  const r = RANKS[rankOf(id)], s = suitOf(id);
  const mid = rankOf(id) >= 10 ? `<div class="fig"><b>${r}</b></div>` : `<div class="pip"><svg><use href="#su${s}"/></svg></div>`;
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
function ensureCards() { if (!cardEls.size) for (let id = 0; id < 52; id++) cardEls.set(id, makeCard(id)); }

// ---------------------------------------------------------------- layout
function computeLayout() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const compact = H < 520;
  const big = W >= 900 && H >= 700;
  const hasCtrl = T.cfg && T.cfg.mode === 'single';
  const hud = compact ? 46 : big ? 80 : 58;
  const timeH = 12;
  const ctrl = hasCtrl ? (compact ? 62 : big ? 104 : 76) : (compact ? 50 : 58);
  const comboH = compact ? 34 : big ? 54 : 44, gap = compact ? 6 : 10;
  const SXF = 1.035, TABW = 9 * SXF + 1;
  const top = hud + timeH;
  // stacked (portrait / desktop): tableau, combo, piles row, controls
  const kA = W < 600 ? 0.58 : 0.5;
  let psA = W < 600 ? 1.4 : 1.1;
  let cwA = Math.min((W - 12) / TABW, (H - top - ctrl - comboH - 5 * gap - 18) / (1.4 * (1 + 3 * kA + psA)));
  psA = Math.min(psA, (W - 24 - 3 * 12) / 4 / cwA); // stock + 3 open piles must fit in one row
  // side (landscape phones): stock + piles in a 2x2 block on the right
  const kB = 0.42, psB = 0.92;
  const cwB = Math.min((W - 40) / (TABW + 2 * psB + 0.15), (H - top - ctrl - comboH - 3 * gap) / (1.4 * (1 + 3 * kB)), (H - top - 3 * gap - 10) / (2.8 * psB + 0.2));
  const side = cwB > cwA * 1.06;
  const cw = Math.max(24, Math.min(side ? cwB : cwA, 118));
  const ch = cw * 1.4, ps = side ? psB : psA;
  let k = side ? kB : kA;
  if (!side) k = Math.min(0.8, Math.max(kA, ((H - top - ctrl - comboH - 5 * gap - 40) / ch - 1 - ps) / 3));
  const sx = cw * SXF, sy = ch * k;
  const tabW = 9 * sx + cw, tabH = 3 * sy + ch;
  const cwp = cw * ps, chp = ch * ps, pg = Math.max(10, cw * 0.22);
  const g = { W, H, cw, ch, sx, sy, side, compact, big, hud, top, ctrl, tab: [], piles: [], ps };
  if (!side) {
    const free = Math.max(0, H - (top + gap + tabH + gap + comboH + gap + chp + 22 + ctrl));
    g.tabX = (W - tabW) / 2;
    g.tabY = top + gap + 6 + free * 0.42;
    g.comboY = g.tabY + tabH + gap + free * 0.22;
    g.comboX = 0; g.comboW = W;
    const py = g.comboY + comboH + gap + free * 0.2;
    const rowW = 4 * cwp + 3 * pg + pg * 0.6;
    const x0 = (W - rowW) / 2;
    g.stock = { x: x0, y: py, s: ps };
    for (let i = 0; i < 3; i++) g.piles.push({ x: x0 + cwp + pg * 1.6 + i * (cwp + pg), y: py, s: ps });
    g.ctrlX = 0; g.ctrlW = W;
  } else {
    const colW = 2 * cwp + pg + 20;
    const areaW = W - colW;
    const free = Math.max(0, H - (top + gap + tabH + gap + comboH + ctrl));
    g.tabX = 10 + (areaW - 10 - tabW) / 2;
    g.tabY = top + gap + free * 0.4;
    g.comboY = g.tabY + tabH + gap + free * 0.25;
    g.comboX = 0; g.comboW = areaW;
    const colTop = top + gap, colH = H - colTop - gap;
    const vg = Math.max(12, (colH - 2 * chp) / 3);
    const cx = W - colW + 8;
    g.stock = { x: cx, y: colTop + vg, s: ps };
    g.piles.push({ x: cx + cwp + pg, y: colTop + vg, s: ps });
    g.piles.push({ x: cx, y: colTop + 2 * vg + chp, s: ps });
    g.piles.push({ x: cx + cwp + pg, y: colTop + 2 * vg + chp, s: ps });
    g.ctrlX = 0; g.ctrlW = areaW;
  }
  SLOTS.forEach((s) => g.tab.push({ x: g.tabX + s.pos * sx, y: g.tabY + s.row * sy }));
  return g;
}

export function applyLayout() {
  if (!T.cfg) { fx.resizeFx(); return; }
  const G = T.G = computeLayout();
  app.style.setProperty('--cw', G.cw.toFixed(2) + 'px');
  app.classList.toggle('compact', G.compact);
  app.classList.toggle('bigscreen', G.big);
  const combo = $('#combo');
  combo.style.top = G.comboY + 'px'; combo.style.left = G.comboX + 'px'; combo.style.width = G.comboW + 'px';
  const c = $('#controls'); c.style.left = G.ctrlX + 'px'; c.style.width = G.ctrlW + 'px';
  const sc = $('#stock-count');
  sc.style.left = (G.stock.x + G.cw * G.stock.s - 16) + 'px'; sc.style.top = (G.stock.y - 12) + 'px';
  const tb = $('#timebar'); tb.style.top = (G.hud - (G.compact ? 2 : 4)) + 'px'; tb.style.left = '12px'; tb.style.width = ((G.side ? G.ctrlW : G.W) - 24) + 'px';
  // slot outlines for the extra open cards
  const slots = $('#pileslots');
  slots.innerHTML = G.piles.slice(1).map((p, i) => `<div class="pslot" style="left:${p.x}px;top:${p.y}px;width:${G.cw * p.s}px;height:${G.ch * p.s}px"><span>Kombo ${i ? 10 : 3}</span></div>`).join('');
  towersEl.innerHTML = '';
  [0, 1, 2].forEach((p) => {
    const t = G.tab[p], cx = t.x + G.cw / 2, w = G.cw * 1.25, top = t.y + G.ch * 0.35;
    const el = document.createElement('div');
    el.className = 'tower' + (T.game && T.game.peaksDone[p] ? ' done' : '');
    el.style.cssText = `left:${cx - w / 2}px;width:${w}px;top:${top}px`;
    const tw = G.cw * 1.9;
    el.innerHTML = `<div class="body"></div><div class="top" style="width:${tw}px;height:${tw * 1.1}px;top:${-tw * 1.1 + G.cw * 0.25}px;background-image:url(assets/img/top-w${T.world + 1}.svg)"></div>`;
    towersEl.appendChild(el);
  });
  fx.resizeFx();
}

// ---------------------------------------------------------------- rendering
function place(el, x, y, s = 1, r = 0, z = 1) {
  el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s}) rotate(${r}deg)`;
  el.style.zIndex = z;
}
const FAN = [[0, 0], [-0.1, -5], [-0.18, 5]];

export function render() {
  const g = T.game, G = T.G;
  if (!g || !G) return;
  for (let i = 0; i < 28; i++) {
    if (g.removed[i]) continue;
    const el = cardEls.get(g.tableau[i]), p = G.tab[i];
    el.classList.toggle('down', !g.faceUp[i]);
    el.classList.remove('gone');
    el.style.visibility = '';
    place(el, p.x, p.y, 1, 0, 10 + SLOTS[i].row * 10 + (i % 10));
  }
  const n = g.stock.length;
  g.stock.forEach((id, k) => {
    const el = cardEls.get(id), depth = n - 1 - k;
    el.classList.add('down'); el.classList.remove('gone', 'hint', 'target');
    el.style.visibility = depth > 6 ? 'hidden' : '';
    const off = Math.min(depth, 5) * 1.2;
    place(el, G.stock.x - off, G.stock.y - off, G.stock.s, 0, 100 + k);
  });
  let j = 0;
  g.piles.forEach((pile, pk) => {
    const pos = G.piles[pk], pn = pile.length;
    pile.forEach((id, k) => {
      let el;
      if (id === JOKER) { if (!jokerEls[j]) jokerEls[j] = makeJoker(); el = jokerEls[j++]; } else el = cardEls.get(id);
      const depth = pn - 1 - k;
      el.classList.remove('down', 'hint', 'target', 'gone');
      el.style.visibility = depth > 2 ? 'hidden' : '';
      const [dx, rot] = FAN[Math.min(depth, 2)];
      place(el, pos.x + dx * G.cw, pos.y, pos.s, depth > 2 ? 0 : rot, 300 + pk * 60 + Math.min(k, 59));
    });
  });
  for (; j < jokerEls.length; j++) jokerEls[j].style.visibility = 'hidden';
  g.gone.forEach((id) => {
    const el = id === JOKER ? null : cardEls.get(id);
    if (!el || el.classList.contains('gone')) return;
    el.classList.add('gone');
    setTimeout(() => { if (el.classList.contains('gone')) el.style.visibility = 'hidden'; }, 450);
  });
  $('#stock-count').textContent = n;
  $('#stock-count').classList.toggle('hidden', n === 0);
  document.querySelectorAll('.pslot').forEach((e, i) => e.classList.toggle('open', g.piles.length > i + 1));
  updateHud();
}

export function updateHud() {
  const g = T.game;
  $('#h-label').innerHTML = T.cfg.label;
  $('#h-score').textContent = fmt(g.score);
  const st = g.streak;
  $('#c-mult').textContent = '×' + st;
  const bar = $('#c-bar');
  if (!bar.children.length) bar.innerHTML = '<i></i>'.repeat(10);
  [...bar.children].forEach((e, i) => { e.classList.toggle('on', i < Math.min(st, 10)); e.classList.toggle('mark', i === 2 || i === 9); });
  $('#combo').classList.toggle('zero', st === 0);
  if (T.cfg.mode === 'single') {
    $('#btn-hint').disabled = g.hintsLeft <= 0; $('#n-hint').textContent = g.hintsLeft;
    for (const k of ['undo', 'joker', 'blitz', 'shuffle']) { $('#n-' + k).textContent = g.spells[k]; $('#btn-' + k).disabled = g.spells[k] <= 0; }
    if (!g.history.length) $('#btn-undo').disabled = true;
    $('#btn-blitz').classList.toggle('armed', T.blitzArmed);
  }
  updateTime();
}

function updateTime() {
  const g = T.game;
  const left = g.timeLeft, frac = left / g.timeLimit;
  $('#h-time').textContent = fmtTime(Math.ceil(left));
  const fill = $('#timefill');
  fill.style.transform = `scaleX(${Math.max(0, Math.min(1, frac))})`;
  const tb = $('#timebar');
  tb.classList.toggle('warn', frac < 0.35 && frac >= 0.15);
  tb.classList.toggle('crit', frac < 0.15);
}

const wasteCenter = (k = 0) => { const p = T.G.piles[k]; return { x: p.x + T.G.cw * p.s / 2, y: p.y + T.G.ch * p.s / 2 }; };
const slotCenter = (i) => ({ x: T.G.tab[i].x + T.G.cw / 2, y: T.G.tab[i].y + T.G.ch / 2 });

// vibration only from combo 3 upwards, growing gently, capped
function comboBuzz(streak) {
  if (!P.settings.vibrate || !navigator.vibrate || streak < 3) return;
  navigator.vibrate(Math.min(28, 6 + (streak - 3) * 2.5));
}

// ---------------------------------------------------------------- input
function hitSlot(x, y) {
  const G = T.G, g = T.game, tol = Math.max(4, G.cw * 0.08);
  let best = -1;
  for (let i = 27; i >= 0; i--) {
    if (!g.isExposed(i)) continue;
    const p = G.tab[i];
    if (x >= p.x - tol && x <= p.x + G.cw + tol && y >= p.y - tol && y <= p.y + G.ch + tol) {
      if (best < 0 || g.canPlay(i)) best = i;
      if (g.canPlay(i)) break;
    }
  }
  return best;
}
function inStock(x, y) {
  const s = T.G.stock, w = T.G.cw * s.s, h = T.G.ch * s.s;
  return x >= s.x - 10 && x <= s.x + w + 10 && y >= s.y - 10 && y <= s.y + h + 10;
}
board.addEventListener('pointerdown', (e) => {
  if (!T.game || T.paused || T.ended || T.busy || T.cfg.mode === 'watch') return;
  audio.unlockAudio();
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (inStock(x, y)) return onStock();
  const i = hitSlot(x, y);
  if (i >= 0) onCard(i);
});

function onCard(i) {
  clearHint(); resetIdle();
  if (T.blitzArmed) return doBlitz(i);
  const g = T.game;
  const ev = g.play(i);
  if (ev) showPlay(ev, i);
}

function showPlay(ev, i) {
  const el = cardEls.get(T.game.tableau[i]);
  if (ev.type === 'miss') {
    audio.sfx.miss();
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    const c = slotCenter(i);
    if (ev.penalty) floater('−' + fmt(ev.penalty), c.x, c.y - T.G.ch * 0.3, 'neg');
    updateHud();
    T.cfg.onAction && T.cfg.onAction(ev);
    return;
  }
  render();
  afterPlay(ev);
}

function afterPlay(ev) {
  const g = T.game, wc = wasteCenter(ev.pile || 0);
  audio.sfx.play(ev.streak || 1);
  if (T.cfg.mode !== 'watch') comboBuzz(ev.streak || 0);
  if (ev.gained) floater('+' + fmt(ev.gained), wc.x, wc.y - T.G.ch * 0.4);
  if (P.settings.fx) setTimeout(() => fx.burst(wc.x, wc.y, 10 + Math.min(ev.streak || 1, 12) * 2, 0.8), 180);
  if (ev.streak >= 3) { const c = $('#combo'); c.classList.remove('hot'); void c.offsetWidth; c.classList.add('hot'); }
  if (ev.streak && ev.streak % 5 === 0) floater(`Kombo ×${ev.streak}!`, T.G.comboX + T.G.comboW / 2, T.G.comboY - 6, 'big');
  if (ev.flipped && ev.flipped.length) setTimeout(() => audio.sfx.flip(), 120);
  (ev.opened || []).forEach((k) => setTimeout(() => {
    audio.sfx.open();
    const c = wasteCenter(k);
    floater(k === 1 ? '2. Karte offen!' : '3. Karte offen!', c.x, c.y - T.G.ch * 0.6, 'big');
    if (P.settings.fx) fx.burst(c.x, c.y, 30, 1.1);
  }, 260));
  ev.peaks.forEach((p) => {
    const c = slotCenter(p);
    setTimeout(() => {
      audio.sfx.peak();
      floater('Turm befreit! +' + fmt(g.R.peak), c.x, c.y, 'big');
      if (P.settings.fx) fx.burst(c.x, c.y - T.G.ch, 50, 1.4);
      const t = towersEl.children[p]; if (t) t.classList.add('done');
    }, 250);
  });
  T.cfg.onAction && T.cfg.onAction(ev);
  if (T.cfg.mode === 'watch') return;
  if (ev.won) return end('won');
  checkStuck();
}

function onStock() {
  clearHint(); resetIdle();
  if (T.blitzArmed) { T.blitzArmed = false; clearTargets(); updateHud(); }
  const ev = T.game.draw();
  if (!ev) return;
  showDraw();
  T.cfg.onAction && T.cfg.onAction(ev);
  checkStuck();
}

function showDraw() { audio.sfx.draw(); render(); }

// spectating: shows the next move of the watched player on the table
export function watchStep(token) {
  const ev = T.game.step(token);
  if (!ev) return;
  if (ev.type === 'draw') showDraw(); else showPlay(ev, ev.slot);
}

function clearTargets() { board.querySelectorAll('.target').forEach((e) => e.classList.remove('target')); }

function doBlitz(i) {
  const g = T.game;
  const ev = g.useBlitz(i);
  T.blitzArmed = false; clearTargets();
  if (!ev) { updateHud(); return; }
  const el = cardEls.get(ev.card), c = slotCenter(i);
  audio.sfx.blitz();
  if (P.settings.fx) fx.burst(c.x, c.y, 40, 1.3);
  el.style.transition = 'transform .35s ease-in, opacity .35s';
  el.style.opacity = '0';
  el.style.transform += ' scale(.2) rotate(40deg)';
  T.busy = true;
  setTimeout(() => {
    el.style.visibility = 'hidden'; el.style.opacity = ''; el.style.transition = '';
    el.classList.add('gone');
    T.busy = false;
    render();
    floater('+' + fmt(g.R.card), c.x, c.y);
    afterPlay({ ...ev, streak: 0, gained: 0, pile: 0 });
  }, 360);
}

export function armBlitz() {
  const g = T.game;
  if (!g.helpers || g.spells.blitz <= 0 || T.ended) return;
  T.blitzArmed = !T.blitzArmed;
  clearTargets();
  if (T.blitzArmed) {
    for (let i = 0; i < 28; i++) if (g.isExposed(i)) cardEls.get(g.tableau[i]).classList.add('target');
    toast('Blitz: Tippe eine offene Karte an, um sie zu zerstören.');
  }
  updateHud();
}
export function doJoker() {
  const ev = T.game.useJoker();
  if (!ev) return;
  audio.sfx.spell(); render();
  const wc = wasteCenter(0);
  if (P.settings.fx) fx.burst(wc.x, wc.y, 40, 1.2);
  floater('Joker!', wc.x, wc.y - T.G.ch * 0.5, 'big');
  T.cfg.onAction && T.cfg.onAction(ev);
}
export function doShuffle() {
  const g = T.game, G = T.G;
  const ev = g.useShuffle();
  if (!ev) { toast('Hier gibt es nichts mehr zu mischen.'); return; }
  audio.sfx.spell();
  ev.hidden.forEach((i) => place(cardEls.get(g.tableau[i]), G.stock.x, G.stock.y, G.stock.s, 0, 150));
  T.busy = true;
  setTimeout(() => { render(); T.busy = false; T.cfg.onAction && T.cfg.onAction(ev); checkStuck(); }, 420);
  if (P.settings.fx) fx.burst(G.stock.x + G.cw / 2, G.stock.y + G.ch / 2, 40, 1.2);
}
// the round is lost, but the player takes the last move back and goes on
export function takeBack() {
  if (!T.ended || !T.game.history.length) return;
  T.ended = false; T.busy = false;
  undo(true);
  resume();
}
export function undo(free = false) {
  if (!T.game.undo(free)) return;
  clearHint(); T.blitzArmed = false; clearTargets();
  render();
  [0, 1, 2].forEach((p) => towersEl.children[p] && towersEl.children[p].classList.toggle('done', T.game.peaksDone[p]));
  T.cfg.onAction && T.cfg.onAction({ type: 'undo' });
}
export function showHint(auto = false) {
  clearHint();
  const h = T.game.hint();
  if (!h || (!auto && T.game.hintsLeft <= 0)) return;
  if (!auto) { T.game.hintsLeft--; updateHud(); T.cfg.onAction && T.cfg.onAction({ type: 'hint' }); }
  if (h.slot !== undefined) cardEls.get(T.game.tableau[h.slot]).classList.add('hint');
  else if (T.game.stock.length) cardEls.get(T.game.stock[T.game.stock.length - 1]).classList.add('stockhint');
  if (!auto) audio.sfx.click();
  hintTimer = setTimeout(clearHint, 2600);
}
function clearHint() { clearTimeout(hintTimer); board.querySelectorAll('.hint,.stockhint').forEach((e) => e.classList.remove('hint', 'stockhint')); }
export function resetIdle() {
  clearTimeout(idleTimer);
  if (!T.cfg || !T.cfg.helpers || T.ended || T.cfg.level > AUTOHINT_LEVELS) return;
  idleTimer = setTimeout(() => { if (!T.paused && !T.ended) showHint(true); }, 6000);
}

function checkStuck() {
  const g = T.game;
  if (!g.noMovesLeft() || T.ended) return;
  setTimeout(() => end('stuck'), 500);
}

// ---------------------------------------------------------------- round lifecycle
export function end(reason) {
  if (T.ended) return;
  T.ended = true; T.paused = true; T.blitzArmed = false;
  clearTimeout(idleTimer); clearHint(); clearTargets();
  const res = T.game.finish(reason === 'won');
  res.reason = reason;
  updateHud();
  T.cfg.onEnd && T.cfg.onEnd(reason, res);
}

// multiplayer: stop the clock while a question is on screen, go on with a new start time
export function hold() { if (T.cfg && !T.ended) { T.cfg.hold = true; T.paused = true; hideCountdown(); } }
export function release(startAt) { if (T.cfg && T.cfg.hold) { T.cfg.hold = false; T.cfg.startAt = startAt; } }

export function pause() { T.paused = true; clearTimeout(idleTimer); }
export function resume() { if (T.game && !T.ended && !(T.cfg.startAt && T.cfg.now() < T.cfg.startAt)) { T.paused = false; lastTick = performance.now(); resetIdle(); } }

function tick() {
  if (!T.game || T.ended) return;
  const g = T.game, cfg = T.cfg;
  if (cfg.hold) return;
  if (cfg.startAt) {
    const now = cfg.now();
    if (now < cfg.startAt) { showCountdown(Math.ceil((cfg.startAt - now) / 1000)); return; }
    // do not rely on the countdown having been visible: a sleeping phone can skip it
    hideCountdown();
    if (T.paused) { T.paused = false; if (!T.dealing) T.busy = false; }
    g.elapsed = (now - cfg.startAt) / 1000;
  } else {
    const t = performance.now();
    if (!T.paused && !document.hidden) g.elapsed += (t - lastTick) / 1000;
    lastTick = t;
  }
  if (T.paused && !cfg.startAt) return;
  updateTime();
  const left = Math.ceil(g.timeLeft);
  if (left <= 5 && left !== lastWarn && left > 0) { lastWarn = left; audio.sfx.tick(); }
  if (g.timed && g.timeLeft <= 0 && cfg.mode !== 'watch') end('timeout');
}

function showCountdown(n) {
  if (!countdownEl) { countdownEl = document.createElement('div'); countdownEl.id = 'countdown'; stage.appendChild(countdownEl); }
  if (countdownEl.textContent !== String(n)) { countdownEl.textContent = n; countdownEl.classList.remove('pulse'); void countdownEl.offsetWidth; countdownEl.classList.add('pulse'); audio.sfx.tick(); }
}
function hideCountdown() { if (countdownEl) { countdownEl.remove(); countdownEl = null; audio.sfx.open(); } }

function setupControls(cfg) {
  const c = $('#controls');
  if (cfg.mode === 'single') {
    c.innerHTML = `<button class="cbtn spell" id="btn-undo"><svg><use href="#i-undo"/></svg><span>Zurück</span><em id="n-undo">0</em></button>
      <button class="cbtn" id="btn-hint"><svg><use href="#i-hint"/></svg><span>Tipp</span><em id="n-hint">0</em></button>
      <button class="cbtn spell" id="btn-joker"><svg><use href="#i-joker"/></svg><span>Joker</span><em id="n-joker">0</em></button>
      <button class="cbtn spell" id="btn-blitz"><svg><use href="#i-blitz"/></svg><span>Blitz</span><em id="n-blitz">0</em></button>
      <button class="cbtn spell" id="btn-shuffle"><svg><use href="#i-shuffle"/></svg><span>Mischen</span><em id="n-shuffle">0</em></button>`;
    $('#btn-undo').onclick = () => !T.busy && !T.ended && (audio.sfx.click(), undo());
    $('#btn-hint').onclick = () => !T.busy && !T.ended && showHint();
    $('#btn-joker').onclick = () => !T.busy && !T.ended && doJoker();
    $('#btn-blitz').onclick = () => !T.busy && !T.ended && (audio.sfx.click(), armBlitz());
    $('#btn-shuffle').onclick = () => !T.busy && !T.ended && doShuffle();
  } else {
    c.innerHTML = cfg.controlsHTML || '';
    if (cfg.bindControls) cfg.bindControls(c);
  }
}

// cfg: { mode, label, level, seed, round, helpers, timed, time, spells, startAt, now, world, onAction, onEnd, controlsHTML, bindControls }
export function startRound(cfg, resumeState = null) {
  T.cfg = cfg; T.world = cfg.world || 0;
  T.ended = false; T.blitzArmed = false; T.busy = false; T.dealing = false; lastWarn = -1;
  ensureCards();
  cardEls.forEach((el) => { el.classList.remove('gone', 'hint', 'target', 'stockhint'); el.style.opacity = ''; el.style.transitionDelay = ''; });
  hideCountdown();
  T.game = resumeState ? Game.fromJSON(resumeState) : new Game(cfg.seed, { round: cfg.round, helpers: cfg.helpers, timed: cfg.timed !== false, time: cfg.time, spells: cfg.spells });
  jokerEls.forEach((e) => e.remove()); jokerEls.length = 0;
  app.classList.toggle('mp', cfg.mode !== 'single');
  setupControls(cfg);
  applyLayout();
  const G = T.G, g = T.game;
  if (!resumeState) {
    app.classList.add('noanim');
    cardEls.forEach((el) => { el.classList.add('down'); el.style.visibility = ''; place(el, G.stock.x, G.stock.y, G.stock.s, 0, 100); });
    const faces = g.faceUp.slice();
    g.faceUp.fill(false);
    render();
    for (let i = 0; i < 28; i++) place(cardEls.get(g.tableau[i]), G.stock.x, G.stock.y, G.stock.s, 0, 200 + i);
    void board.offsetWidth;
    app.classList.remove('noanim');
    T.busy = T.dealing = true;
    audio.sfx.deal();
    for (let i = 0; i < 28; i++) cardEls.get(g.tableau[i]).style.transitionDelay = (i * 26) + 'ms';
    render();
    setTimeout(() => {
      if (T.game !== g) return; // another round has started meanwhile
      cardEls.forEach((el) => { el.style.transitionDelay = ''; });
      T.dealing = false;
      g.faceUp = faces;
      render(); audio.sfx.flip();
      T.busy = false;
      resetIdle();
    }, 28 * 26 + 380);
  } else {
    g.updateFaces(); // the game may have been saved while the cards were still being dealt
    app.classList.add('noanim'); render(); g.gone.forEach((id) => { const el = cardEls.get(id); if (el) el.style.visibility = 'hidden'; }); void board.offsetWidth; app.classList.remove('noanim');
    resetIdle();
  }
  T.paused = !!(cfg.startAt && cfg.now() < cfg.startAt);
  lastTick = performance.now();
  clearInterval(timer);
  timer = setInterval(tick, 200);
}

export function stopRound() { clearInterval(timer); T.ended = true; T.paused = true; clearTimeout(idleTimer); hideCountdown(); }

let resizeT = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (!T.game) { fx.resizeFx(); return; }
    app.classList.add('noanim'); applyLayout(); render(); void board.offsetWidth; app.classList.remove('noanim');
  }, 60);
});
