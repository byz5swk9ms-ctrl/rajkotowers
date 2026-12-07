// RajkoTowers – pure game logic (no DOM). Works in browser and Node.

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['S', 'H', 'D', 'C'];
export const rankOf = (c) => c % 13;
export const suitOf = (c) => (c / 13) | 0;
export const isRed = (c) => suitOf(c) === 1 || suitOf(c) === 2;
export const JOKER = 52;

// Tableau geometry: 28 cards in 4 rows. pos is in "bottom-row card units".
export const ROWS = [[1.5, 4.5, 7.5], [1, 2, 4, 5, 7, 8], [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
export const SLOTS = [];
ROWS.forEach((row, r) => row.forEach((p) => SLOTS.push({ row: r, pos: p })));
// coveredBy[i] = slots in the next row that lie on top of slot i
export const COVERED_BY = SLOTS.map((s) =>
  SLOTS.map((t, j) => (t.row === s.row + 1 && Math.abs(t.pos - s.pos) === 0.5 ? j : -1)).filter((j) => j >= 0));
// which peak (0..2) a slot belongs to (row 0/1 only clear; rows 2/3 shared) – used for "peak cleared" bonus
export const PEAK_TOPS = [0, 1, 2];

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
  const d = Math.abs(rankOf(a) - rankOf(b));
  return d === 1 || d === 12;
}

export const SCORE = {
  card: 100, streakStep: 50, peak: 1000, clearAll: 2500, stockLeft: 300, timeBonusMax: 3000,
};

export class Game {
  constructor(seed, spells = { joker: 2, blitz: 1, shuffle: 1 }) {
    this.seed = seed;
    const deck = shuffledDeck(seed);
    this.tableau = deck.slice(0, 28); // card id per slot
    this.removed = new Array(28).fill(false);
    this.faceUp = new Array(28).fill(false);
    this.stock = deck.slice(28); // last = top
    this.waste = [this.stock.pop()];
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.moves = 0;
    this.elapsed = 0; // seconds, managed by UI
    this.spells = { ...spells };
    this.spellsUsed = 0;
    this.peaksDone = [false, false, false];
    this.history = [];
    this.updateFaces();
  }

  static fromJSON(o) {
    const g = Object.create(Game.prototype);
    Object.assign(g, JSON.parse(JSON.stringify(o)));
    return g;
  }

  toJSON() {
    const { history, ...rest } = this;
    return { ...rest, history: history.slice(-60) };
  }

  isExposed(i) {
    return !this.removed[i] && COVERED_BY[i].every((j) => this.removed[j]);
  }

  updateFaces() {
    const flipped = [];
    for (let i = 0; i < 28; i++) {
      if (!this.removed[i] && !this.faceUp[i] && this.isExposed(i)) {
        this.faceUp[i] = true;
        flipped.push(i);
      }
    }
    return flipped;
  }

  get wasteTop() { return this.waste[this.waste.length - 1]; }
  get cleared() { return this.removed.filter(Boolean).length; }
  isWon() { return this.removed.every(Boolean); }

  canPlay(i) { return this.isExposed(i) && fits(this.tableau[i], this.wasteTop); }
  playable() { const r = []; for (let i = 0; i < 28; i++) if (this.canPlay(i)) r.push(i); return r; }
  hasMove() { return this.stock.length > 0 || this.playable().length > 0; }
  isStuck() {
    return !this.isWon() && !this.hasMove() && this.spells.joker <= 0 && this.spells.blitz <= 0 && this.spells.shuffle <= 0;
  }
  noMovesLeft() { return !this.isWon() && !this.hasMove(); }

  snapshot() {
    return JSON.stringify({ removed: this.removed, faceUp: this.faceUp, stock: this.stock, waste: this.waste, tableau: this.tableau,
      score: this.score, streak: this.streak, bestStreak: this.bestStreak, moves: this.moves, spells: this.spells,
      spellsUsed: this.spellsUsed, peaksDone: this.peaksDone });
  }

  push() { this.history.push(this.snapshot()); if (this.history.length > 200) this.history.shift(); }

  undo() {
    const s = this.history.pop();
    if (!s) return false;
    Object.assign(this, JSON.parse(s));
    return true;
  }

  // returns event info for UI
  play(i) {
    if (!this.canPlay(i)) return null;
    this.push();
    const card = this.tableau[i];
    this.removed[i] = true;
    this.waste.push(card);
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const gained = SCORE.card + SCORE.streakStep * (this.streak - 1);
    this.score += gained;
    this.moves++;
    const ev = { type: 'play', slot: i, card, gained, streak: this.streak, flipped: this.updateFaces(), peaks: [] };
    for (let p = 0; p < 3; p++) {
      if (!this.peaksDone[p] && this.removed[PEAK_TOPS[p]]) {
        this.peaksDone[p] = true;
        this.score += SCORE.peak;
        ev.peaks.push(p);
      }
    }
    if (this.isWon()) ev.won = true;
    return ev;
  }

  draw() {
    if (!this.stock.length) return null;
    this.push();
    const card = this.stock.pop();
    this.waste.push(card);
    this.streak = 0;
    this.moves++;
    return { type: 'draw', card };
  }

  useJoker() {
    if (this.spells.joker <= 0 || this.isWon()) return null;
    this.push();
    this.spells.joker--;
    this.spellsUsed++;
    this.waste.push(JOKER);
    return { type: 'joker' };
  }

  // remove any exposed card without needing a match (keeps the streak)
  useBlitz(i) {
    if (this.spells.blitz <= 0 || !this.isExposed(i)) return null;
    this.push();
    this.spells.blitz--;
    this.spellsUsed++;
    this.removed[i] = true;
    this.waste.unshift(this.tableau[i]); // destroyed card is parked under the waste pile
    this.score += SCORE.card;
    this.moves++;
    const ev = { type: 'blitz', slot: i, card: this.tableau[i], flipped: this.updateFaces(), peaks: [] };
    for (let p = 0; p < 3; p++) {
      if (!this.peaksDone[p] && this.removed[PEAK_TOPS[p]]) { this.peaksDone[p] = true; this.score += SCORE.peak; ev.peaks.push(p); }
    }
    if (this.isWon()) ev.won = true;
    return ev;
  }

  // reshuffle all hidden tableau cards together with the stock
  useShuffle() {
    if (this.spells.shuffle <= 0) return null;
    const hidden = [];
    for (let i = 0; i < 28; i++) if (!this.removed[i] && !this.faceUp[i]) hidden.push(i);
    if (!hidden.length && this.stock.length < 2) return null;
    this.push();
    this.spells.shuffle--;
    this.spellsUsed++;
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
      // prefer a card that uncovers something, then the one that keeps a chain going
      const score = (i) => {
        let s = 0;
        const fakeRemoved = this.removed.slice(); fakeRemoved[i] = true;
        for (let j = 0; j < 28; j++) if (!fakeRemoved[j] && !this.faceUp[j] && COVERED_BY[j].every((k) => fakeRemoved[k])) s += 10;
        for (let j = 0; j < 28; j++) if (j !== i && this.isExposed(j) && fits(this.tableau[j], this.tableau[i])) s += 3;
        return s - SLOTS[i].row * -1;
      };
      p.sort((a, b) => score(b) - score(a));
      return { slot: p[0] };
    }
    if (this.stock.length) return { stock: true };
    return null;
  }

  finish() {
    const stockBonus = this.stock.length * SCORE.stockLeft;
    const timeBonus = Math.max(0, Math.round(SCORE.timeBonusMax - this.elapsed * 10));
    const total = SCORE.clearAll + stockBonus + timeBonus;
    this.score += total;
    return { clearBonus: SCORE.clearAll, stockBonus, timeBonus };
  }
}

// ---------- Solver (used offline to pick solvable, well-paced levels) ----------
export function solve(seed, nodeLimit = 2e6) {
  const deck = shuffledDeck(seed);
  const tab = deck.slice(0, 28);
  const stock = deck.slice(28);
  const coverMask = COVERED_BY.map((c) => c.reduce((m, j) => m | (1 << j), 0));
  const seen = new Set();
  let nodes = 0;
  let best = -1;
  // stockPos: index of next card to draw from stock (drawing from the end)
  function rec(mask, sp, top) {
    if (++nodes > nodeLimit) return;
    if (mask === 0xfffffff) { const left = sp + 1; if (left > best) best = left; return; }
    const key = mask * 64 * 64 + sp * 64 + top;
    if (seen.has(key)) return;
    seen.add(key);
    for (let i = 27; i >= 0; i--) {
      if (mask & (1 << i)) continue;
      if ((mask & coverMask[i]) !== coverMask[i]) continue;
      const c = tab[i];
      const d = Math.abs((c % 13) - (top % 13));
      if (d === 1 || d === 12) rec(mask | (1 << i), sp, c);
    }
    if (sp >= 0) rec(mask, sp - 1, stock[sp]);
  }
  rec(0, stock.length - 2, stock[stock.length - 1]);
  return { solvable: best >= 0, bestStockLeft: best, nodes, complete: nodes <= nodeLimit };
}

// share of random-greedy playouts that win → difficulty estimate (higher = easier)
export function easiness(seed, runs = 300) {
  let wins = 0;
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  for (let r = 0; r < runs; r++) {
    const g = new Game(seed, { joker: 0, blitz: 0, shuffle: 0 });
    g.push = () => {};
    for (;;) {
      const p = g.playable();
      if (p.length) g.play(p[Math.floor(rnd() * p.length)]);
      else if (!g.draw()) break;
      if (g.isWon()) { wins++; break; }
    }
  }
  return wins / runs;
}
