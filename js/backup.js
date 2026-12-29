// RajkoTowers – backup of the progress in the database, found again with a personal code, and presents of the admin.
// codes/<code> = { n: name, l: level, s: stars, w: wins, t: time, dev: device } – the list of it is only readable for the admin
// saves/<code> = { d: the profile as JSON, t: time }
// gifts/<code>/<id> = { joker, blitz, shuffle, undo } – written by the admin, each one has an entry in log/<id>
import { P, save, HELPERS, replace } from './profile.js';
import { $, $$, esc, dialog, toast } from './ui.js';
import * as B from './board.js';
import * as net from './net.js';

const WORDS = ['DRACHE', 'PHOENIX', 'TURM', 'ZAUBER', 'KRONE', 'FEUER', 'STURM', 'MOND', 'STERN', 'BURG', 'RITTER', 'FALKE', 'GREIF', 'MAGIE', 'KOMET', 'WOLF'];
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // without 0 O 1 I L, they are easily mixed up
const SKIP = ['current', 'mpLobby', 'mpGame', 'mpSeen', 'synced', 'bak']; // belong to this device or to a game that is still open
export const HELPER_NAMES = { joker: 'Joker', blitz: 'Blitz', shuffle: 'Mischen', undo: 'Zurück' };

const pick = (a) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
const chars = (n) => Array.from({ length: n }, () => pick(CHARS)).join('');
const newCode = () => `${pick(WORDS)}-${chars(4)}-${chars(4)}`;
// accepts small letters, missing or additional dashes and spaces; null if it can not be a code
export function parseCode(text) {
  const m = text.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/^([A-Z]+)([A-Z2-9]{4})([A-Z2-9]{4})$/);
  return m && WORDS.includes(m[1]) ? m.slice(1).join('-') : null;
}
export const when = (t) => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const starSum = (o) => Object.values(o.stars || {}).reduce((a, b) => a + b, 0);
const worth = () => P.unlocked > 1 || P.stats.played > 0; // nothing to save before the first level
const pack = () => JSON.stringify(Object.fromEntries(Object.entries(P).filter(([k]) => !SKIP.includes(k))));
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; };

// ---------------------------------------------------------------- saving, by itself after every round
let timer = 0, running = null;
export function soon(ms = 2000) { clearTimeout(timer); timer = setTimeout(now, ms); }
// Returns true if the database has the current state.
export function now() {
  return running || (running = store().catch((e) => { console.warn('backup', e); return false; }).finally(() => { running = null; }));
}
async function store() {
  if (!worth() || !(await net.init())) return false;
  const d = pack(), h = hash(d);
  if (P.bak && P.bak.h === h) return true;
  if (P.bak && P.bak.t) { // restored on another phone meanwhile: the code belongs to that one, here a new one starts
    const cur = await net.within(net.get(`codes/${P.bak.code}`));
    if (cur && cur.dev !== P.bak.dev) P.bak = null;
  }
  if (!P.bak) { P.bak = { code: newCode(), dev: chars(16), t: 0, h: '' }; save(); }
  const b = P.bak, t = net.ts();
  await net.within(net.update('/', {
    [`codes/${b.code}`]: { n: P.name || '', l: P.unlocked, s: starSum(P), w: P.stats.mpWins, dev: b.dev, t },
    [`saves/${b.code}`]: { d, t },
  }));
  if (P.bak !== b) return false;
  b.t = Date.now(); b.h = h; save();
  watchGifts();
  return true;
}

// ---------------------------------------------------------------- presents of the admin
let gifts = null, watched = '', unwatch = null;
export function watchGifts() {
  if (!P.bak || !P.bak.t || watched === P.bak.code) return;
  if (unwatch) unwatch();
  watched = P.bak.code;
  unwatch = net.watch(`gifts/${watched}`, (g) => { gifts = g; if ($('#overlay .title')) takeGifts(); });
}
export const giftText = (g) => HELPERS.filter((k) => g[k]).map((k) => `${g[k]} ${HELPER_NAMES[k]}`).join(', ');
// Only on the start screen. A level that is still open has its own count of the helpers, it gets them too.
export function takeGifts() {
  const open = Object.entries(gifts || {}).filter(([id]) => !P.got[id]);
  if (!open.length) return;
  const sum = Object.fromEntries(HELPERS.map((k) => [k, open.reduce((a, [, g]) => a + (g[k] || 0), 0)]));
  const add = (c) => { HELPERS.forEach((k) => { c[k] = (c[k] || 0) + sum[k]; }); return c; };
  const games = [P.current && P.current.game, B.T.cfg && B.T.cfg.mode === 'single' && !B.T.ended && B.T.game].filter(Boolean);
  new Set([P.spells, ...games.map((g) => g.spells)]).forEach(add);
  // the moves that can be taken back hold the helpers as well
  new Set(games.map((g) => g.history)).forEach((l) => l && l.forEach((h, i) => { const o = JSON.parse(h); add(o.spells); l[i] = JSON.stringify(o); }));
  open.forEach(([id]) => { P.got[id] = 1; });
  save(); soon();
  toast(`Geschenk vom Admin: ${giftText(sum)}`, 5000);
}

// ---------------------------------------------------------------- screens
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Code kopiert', 1500); } catch { toast(text, 6000); }
}
export async function backupScreen(back) {
  if (!worth()) {
    dialog('<h2>Spielstand sichern</h2><p>Spiel zuerst ein Level, dann bekommst du hier deinen persönlichen Code.</p><div class="btns"><button class="btn primary" data-a="back">Zurück</button></div>', { back });
    return;
  }
  dialog('<h2>Spielstand sichern</h2><div id="bakwait"><p>Dein Spielstand wird gesichert …</p><div class="spinner"></div></div><div class="btns"><button class="btn quiet" data-a="back">Zurück</button></div>', { back });
  const ok = await now();
  if (!$('#bakwait')) return; // already somewhere else
  if (!P.bak || !P.bak.t) {
    dialog('<h2>Spielstand sichern</h2><p>Das hat nicht geklappt. Prüf deine Internetverbindung und versuch es noch einmal.</p><div class="btns"><button class="btn primary" data-a="again">Nochmal</button><button class="btn quiet" data-a="back">Zurück</button></div>', { again: () => backupScreen(back), back });
    return;
  }
  const { code, t } = P.bak;
  dialog(`<h2>Spielstand sichern</h2><p>Das ist dein persönlicher Code. Mach am besten einen Screenshot davon.</p>
    <div class="code">${code}</div>
    <p>${ok ? 'Alles ist gesichert' : 'Gerade keine Verbindung. Zuletzt gesichert'}: ${when(t)}</p>
    <p class="hint">Gesichert wird von selbst nach jeder Runde. Auf einem neuen Handy gibst du den Code unter „Spielstand wiederherstellen“ ein. Zeig ihn sonst niemandem. Falls du ihn verlierst, kann ihn dir der Admin sagen.</p>
    <div class="btns"><button class="btn primary" data-a="copy">Code kopieren</button><button class="btn quiet" data-a="back">Zurück</button></div>`, { copy: () => copy(code), back });
}
export function restoreScreen(back, typed = '', error = '') {
  dialog(`<h2>Spielstand wiederherstellen</h2><p>Gib den Code ein, den du beim Sichern bekommen hast.</p>
    <input class="inp" id="bakcode" value="${esc(typed)}" maxlength="24" placeholder="DRACHE-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false">
    <p class="err">${error}</p><div class="btns"><button class="btn primary" data-a="ok">Weiter</button><button class="btn quiet" data-a="back">Zurück</button></div>`, { ok: () => go(), back });
  const inp = $('#bakcode');
  const go = async () => {
    const text = inp.value.trim(), code = parseCode(text), again = (e) => restoreScreen(back, text, e);
    if (!text) return inp.focus();
    if (!code) return again('Dieser Code stimmt nicht. Er sieht aus wie DRACHE-XXXX-XXXX.');
    dialog('<h2>Spielstand wiederherstellen</h2><p>Spielstand wird gesucht …</p><div class="spinner"></div>');
    try {
      if (!(await net.init())) throw new Error('offline');
      const [meta, s] = await net.within(Promise.all([net.get(`codes/${code}`), net.get(`saves/${code}`)]));
      if (!meta || !s) return again('Zu diesem Code gibt es keinen Spielstand.');
      confirm(code, meta, s, back);
    } catch (e) { console.warn(e); again('Keine Verbindung. Versuch es gleich noch einmal.'); }
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
}
async function confirm(code, meta, s, back) {
  const o = JSON.parse(s.d);
  if (worth()) await now(); // what is replaced now can be found again too
  const mine = worth() && P.bak && P.bak.t && P.bak.code !== code ? P.bak.code : '';
  dialog(`<h2>Gefunden</h2><div class="reward"><b>${esc(o.name || 'Ohne Namen')}</b><br>Level ${o.unlocked} · ★ ${starSum(o)}<br><small>gesichert am ${when(s.t)}</small></div>
    ${worth() ? `<p>Der Spielstand, der jetzt auf diesem Handy ist, wird ersetzt.${mine ? ` Du findest ihn später unter diesem Code wieder:</p><div class="code small">${mine}</div>` : '</p>'}` : ''}
    <div class="btns"><button class="btn primary" data-a="yes">Wiederherstellen</button><button class="btn quiet" data-a="no">Abbrechen</button></div>`, {
    no: back,
    yes: async (b) => {
      b.disabled = true;
      const dev = chars(16);
      try { await net.within(net.update('/', { [`codes/${code}`]: { ...meta, dev, t: net.ts() } })); } // from now on the code belongs to this phone
      catch (e) { console.warn(e); b.disabled = false; toast('Keine Verbindung. Versuch es gleich noch einmal.'); return; }
      B.stopRound();
      replace({ ...o, bak: { code, dev, t: s.t, h: hash(s.d) } });
      location.reload();
    },
  });
}
