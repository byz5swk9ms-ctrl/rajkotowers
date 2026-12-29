// RajkoTowers – pure game logic (no DOM). Works in browser and Node.

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rankOf = (c) => c % 13;
export const suitOf = (c) => (c / 13) | 0;
export const isRed = (c) => suitOf(c) === 1 || suitOf(c) === 2;
export const JOKER = 52;
export const NO_SPELLS = { joker: 0, blitz: 0, shuffle: 0, undo: 0 };
export const HINTS_PER_LEVEL = 3;

// Tableau geometry: 28 cards in 4 rows. pos is in "bottom-row card units".
export const ROWS = [[1.5, 4.5, 7.5], [1, 2, 4, 5, 7, 8], [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
export const SLOTS = [];
ROWS.forEach((row, r) => row.forEach((p) => SLOTS.push({ row: r, pos: p })));
export const COVERED_BY = SLOTS.map((s) =>
  SLOTS.map((t, j) => (t.row === s.row + 1 && Math.abs(t.pos - s.pos) === 0.5 ? j : -1)).filter((j) => j >= 0));
export const PEAK_TOPS = [0, 1, 2];
export const EXTRA_PILE_AT = [3, 10]; // combo that opens the 2nd and 3rd open card

// ---------- scoring per round (1..10). Level k inside a world == round k.
export function rules(round) {
  const r = Math.max(1, Math.min(10, round));
  const m = 1 + (r - 1) * 0.4;                 // multiplier: 1.0 … 4.6
  return {
    round: r, mult: m,
    card: Math.round(6000 * m),               // per card
    step: Math.round(5000 * m),               // extra per combo step
    peak: Math.round(30000 * m),              // per freed tower
    clear: Math.round(125000 + (r - 1) * (475000 / 9)), // 125k … 600k
    stockCard: 100000,                        // per card left in the stock
    perSecond: Math.round(2500 * m),          // remaining time
    penalty: 5000 * r,                        // wrong click
    time: 150 - (r - 1) * 8,                  // seconds: 150 … 78
  };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledDeck(seed) {
  const rnd = mulberry32(seed);
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export function fits(a, b) {
  if (a === JOKER || b === JOKER) return true;
  if (a === undefined || b === undefined) return false;
  const d = Math.abs(rankOf(a) - rankOf(b));
  return d === 1 || d === 12;
}

// Compact move log of a game without helpers: one letter per card (its slot), '-' + letter for a wrong click,
// '.' for drawing. Same seed + same log = same table, so spectators only need these few characters.
const SLOT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZab';
export const parseLog = (log) => String(log || '').match(/-?[A-Za-b]|\./g) || [];

export class Game {
  // opts: { round, spells, helpers (undo/hints/spells allowed), timed, time (seconds, instead of the time of the round) }
  constructor(seed, opts = {}) {
    this.seed = seed;
    this.round = opts.round || 1;
    this.helpers = opts.helpers !== false;
    this.timed = opts.timed !== false;
    if (opts.time) this.time = opts.time;
    const deck = shuffledDeck(seed);
    this.tableau = deck.slice(0, 28);
    this.removed = new Array(28).fill(false);
    this.faceUp = new Array(28).fill(false);
    this.stock = deck.slice(28); // last = top
    this.piles = [[this.stock.pop()]]; // open cards: pile 0 is the main pile
    this.gone = [];                     // closed extra piles and blitzed cards
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.moves = 0;
    this.misses = 0;
    this.penalties = 0;
    this.elapsed = 0;
    this.spells = { ...NO_SPELLS, ...(this.helpers ? opts.spells : null) };
    this.hintsLeft = this.helpers ? HINTS_PER_LEVEL : 0;
    this.spellsUsed = 0;
    this.peaksDone = [false, false, false];
    this.history = [];
    this.result = null;
    if (!this.helpers) this.log = '';
    this.updateFaces();
  }

  // performs one entry of a move log, returns the event like play() / draw()
  step(token) { return token === '.' ? this.draw() : this.play(SLOT_CHARS.indexOf(token.slice(-1))); }
  static replay(seed, opts, log) {
    const g = new Game(seed, { ...opts, helpers: false });
    parseLog(log).forEach((t) => g.step(t));
    return g;
  }
  note(token) { if (this.log !== undefined) this.log += token; }

  static fromJSON(o) {
    const g = Object.create(Game.prototype);
    Object.assign(g, JSON.parse(JSON.stringify(o)));
    return g;
  }
  toJSON() { const { history, ...rest } = this; return { ...rest, history: history.slice(-40) }; }

  get R() { return rules(this.round); }
  get timeLimit() { return this.time || this.R.time; }
  get timeLeft() { return Math.max(0, this.timeLimit - this.elapsed); }
  isExposed(i) { return !this.removed[i] && COVERED_BY[i].every((j) => this.removed[j]); }

  updateFaces() {
    const flipped = [];
    for (let i = 0; i < 28; i++) {
      if (!this.removed[i] && !this.faceUp[i] && this.isExposed(i)) { this.faceUp[i] = true; flipped.push(i); }
    }
    return flipped;
  }

  tops() { return this.piles.map((p) => p[p.length - 1]); }
  get cleared() { return this.removed.filter(Boolean).length; }
  isWon() { return this.removed.every(Boolean); }
  fitsAny(card) { return this.tops().some((t) => fits(card, t)); }
  canPlay(i) { return this.isExposed(i) && this.fitsAny(this.tableau[i]); }
  playable() { const r = []; for (let i = 0; i < 28; i++) if (this.canPlay(i)) r.push(i); return r; }
  hasMove() { return this.stock.length > 0 || this.playable().length > 0; }
  noMovesLeft() { return !this.isWon() && !this.hasMove(); }

  // choose the open pile for card i: the one that leaves the most follow-up moves
  choosePile(i) {
    const card = this.tableau[i];
    let best = -1, bestScore = -1e9;
    this.piles.forEach((p, k) => {
      if (!fits(card, p[p.length - 1])) return;
      const tops = this.tops(); tops[k] = card;
      const rem = this.removed.slice(); rem[i] = true;
      let s = 0;
      for (let j = 0; j < 28; j++) {
        if (rem[j] || !COVERED_BY[j].every((x) => rem[x])) continue;
        if (tops.some((t) => fits(this.tableau[j], t))) s += 2;
      }
      if (p[p.length - 1] === JOKER) s -= 1;
      if (s > bestScore) { bestScore = s; best = k; }
    });
    return best;
  }

  snapshot() {
    return JSON.stringify({ removed: this.removed, faceUp: this.faceUp, stock: this.stock, piles: this.piles, gone: this.gone, tableau: this.tableau,
      score: this.score, streak: this.streak, bestStreak: this.bestStreak, moves: this.moves, spells: this.spells,
      spellsUsed: this.spellsUsed, peaksDone: this.peaksDone });
  }
  push() { if (!this.helpers) return; this.history.push(this.snapshot()); if (this.history.length > 200) this.history.shift(); }
  // free: after a lost round, does not use up the helper
  undo(free = false) {
    if (!this.helpers || (!free && this.spells.undo <= 0)) return false;
    const s = this.history.pop();
    if (!s) return false;
    const left = this.spells.undo - (free ? 0 : 1);
    this.result = null;
    Object.assign(this, JSON.parse(s));
    this.spells.undo = left; // taking a move back gives other helpers back, but never the undo itself
    return true;
  }

  // opens extra open cards when the combo reaches 3 / 10 (drawn from the stock, same for everyone)
  openExtras() {
    const opened = [];
    EXTRA_PILE_AT.forEach((need, k) => {
      if (this.streak >= need && this.piles.length === k + 1 && this.stock.length) {
        this.piles.push([this.stock.pop()]);
        opened.push(k + 1);
      }
    });
    return opened;
  }

  peakCheck(ev) {
    for (let p = 0; p < 3; p++) {
      if (!this.peaksDone[p] && this.removed[PEAK_TOPS[p]]) {
        this.peaksDone[p] = true;
        this.score += this.R.peak;
        ev.peaks.push(p);
      }
    }
  }

  play(i) {
    if (!this.isExposed(i)) return null;
    if (!this.fitsAny(this.tableau[i])) return this.miss(i);
    this.push();
    const pile = this.choosePile(i);
    const card = this.tableau[i];
    this.note(SLOT_CHARS[i]);
    this.removed[i] = true;
    this.piles[pile].push(card);
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const R = this.R;
    const gained = R.card + R.step * (this.streak - 1);
    this.score += gained;
    this.moves++;
    const ev = { type: 'play', slot: i, card, pile, gained, streak: this.streak, flipped: this.updateFaces(), peaks: [] };
    this.peakCheck(ev);
    ev.opened = this.openExtras();
    if (this.isWon()) ev.won = true;
    return ev;
  }

  miss(i) {
    this.note('-' + SLOT_CHARS[i]);
    const pen = Math.min(this.score, this.R.penalty);
    this.score -= pen;
    this.misses++;
    this.penalties += pen;
    return { type: 'miss', slot: i, penalty: pen };
  }

  draw() {
    if (!this.stock.length) return null;
    this.push();
    this.note('.');
    const closed = this.piles.slice(1).map((p) => p[p.length - 1]);
    this.piles.slice(1).forEach((p) => this.gone.push(...p));
    this.piles = [this.piles[0]];
    const card = this.stock.pop();
    this.piles[0].push(card);
    this.streak = 0;
    this.moves++;
    return { type: 'draw', card, closed };
  }

  useJoker() {
    if (!this.helpers || this.spells.joker <= 0 || this.isWon()) return null;
    this.push();
    this.spells.joker--; this.spellsUsed++;
    this.piles[0].push(JOKER);
    return { type: 'joker' };
  }

  useBlitz(i) {
    if (!this.helpers || this.spells.blitz <= 0 || !this.isExposed(i)) return null;
    this.push();
    this.spells.blitz--; this.spellsUsed++;
    this.removed[i] = true;
    this.gone.push(this.tableau[i]);
    this.score += this.R.card;
    this.moves++;
    const ev = { type: 'blitz', slot: i, card: this.tableau[i], flipped: this.updateFaces(), peaks: [] };
    this.peakCheck(ev);
    if (this.isWon()) ev.won = true;
    return ev;
  }

  useShuffle() {
    if (!this.helpers || this.spells.shuffle <= 0) return null;
    const hidden = [];
    for (let i = 0; i < 28; i++) if (!this.removed[i] && !this.faceUp[i]) hidden.push(i);
    if (!hidden.length && this.stock.length < 2) return null;
    this.push();
    this.spells.shuffle--; this.spellsUsed++;
    const pool = hidden.map((i) => this.tableau[i]).concat(this.stock);
    const rnd = mulberry32(this.seed * 31 + this.moves * 7 + 1);
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    hidden.forEach((i, k) => { this.tableau[i] = pool[k]; });
    this.stock = pool.slice(hidden.length);
    return { type: 'shuffle', hidden };
  }

  hint() {
    const p = this.playable();
    if (p.length) {
      const value = (i) => {
        const rem = this.removed.slice(); rem[i] = true;
        let s = 0;
        for (let j = 0; j < 28; j++) if (!rem[j] && !this.faceUp[j] && COVERED_BY[j].every((k) => rem[k])) s += 10;
        for (let j = 0; j < 28; j++) if (j !== i && this.isExposed(j) && fits(this.tableau[j], this.tableau[i])) s += 3;
        return s + SLOTS[i].row;
      };
      p.sort((a, b) => value(b) - value(a));
      return { slot: p[0] };
    }
    if (this.stock.length) return { stock: true };
    return null;
  }

  // ends the round. won = all 28 cards cleared.
  finish(won) {
    if (this.result) return this.result;
    const R = this.R;
    const res = { won, base: this.score, clearBonus: 0, stockBonus: 0, timeBonus: 0, stockLeft: this.stock.length, timeLeft: Math.floor(this.timeLeft) };
    if (won) {
      res.clearBonus = R.clear;
      res.stockBonus = this.stock.length * R.stockCard;
      res.timeBonus = this.timed ? Math.floor(this.timeLeft) * R.perSecond : 0;
    }
    this.score += res.clearBonus + res.stockBonus + res.timeBonus;
    res.total = this.score;
    this.result = res;
    return res;
  }
}

// ---------- Solver for the v2 rules (extra open cards at combo 3 / 10), no spells.
// Returns the best number of stock cards left over (-1 = unsolvable).
export function solve(seed, nodeLimit = 3e6) {
  const deck = shuffledDeck(seed);
  const tab = deck.slice(0, 28);
  const stock = deck.slice(28);
  const coverMask = COVERED_BY.map((c) => c.reduce((m, j) => m | (1 << j), 0));
  const seen = new Set();
  let nodes = 0, best = -1;
  const fit = (a, b) => { const d = Math.abs((a % 13) - (b % 13)); return d === 1 || d === 12; };
  function rec(mask, sp, t0, t1, t2, st) {
    if (++nodes > nodeLimit || best >= 18) return;
    if (mask === 0xfffffff) { const left = sp + 1; if (left > best) best = left; return; }
    const key = `${mask},${sp},${t0},${t1},${t2},${st}`;
    if (seen.has(key)) return;
    seen.add(key);
    for (let i = 27; i >= 0; i--) {
      if (mask & (1 << i)) continue;
      if ((mask & coverMask[i]) !== coverMask[i]) continue;
      const c = tab[i];
      const tops = [t0, t1, t2];
      for (let k = 0; k < 3; k++) {
        if (tops[k] < 0 || !fit(c, tops[k])) continue;
        const nt = tops.slice(); nt[k] = c;
        const nst = Math.min(10, st + 1);
        let nsp = sp;
        if (nst >= 3 && nt[1] < 0 && nsp >= 0) { nt[1] = stock[nsp]; nsp--; }
        if (nst >= 10 && nt[2] < 0 && nsp >= 0) { nt[2] = stock[nsp]; nsp--; }
        rec(mask | (1 << i), nsp, nt[0], nt[1], nt[2], nst);
      }
    }
    if (sp >= 0) rec(mask, sp - 1, stock[sp], -1, -1, 0);
  }
  rec(0, stock.length - 2, stock[stock.length - 1], -1, -1, 0);
  return { solvable: best >= 0, bestStockLeft: best, nodes, complete: nodes <= nodeLimit };
}

// share of random playouts that win (higher = easier)
export function easiness(seed, runs = 200) {
  let wins = 0;
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  for (let r = 0; r < runs; r++) {
    const g = new Game(seed, { helpers: false });
    for (;;) {
      const p = g.playable();
      if (p.length) g.play(p[Math.floor(rnd() * p.length)]);
      else if (!g.draw()) break;
      if (g.isWon()) { wins++; break; }
    }
  }
  return wins / runs;
}
