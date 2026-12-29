// RajkoTowers – admin screens: players with their codes, presents, log. Who may do that is decided by the database rules.
import { P, HELPERS } from './profile.js';
import { $, $$, esc, dialog, bind, toast } from './ui.js';
import { HELPER_NAMES, giftText, when, copy } from './backup.js';
import * as audio from './audio.js';
import * as net from './net.js';

const MAX = 10; // of each kind in one present, the same number is in the database rules
const ERR = {
  wrong: 'Benutzername oder Passwort stimmt nicht.', many: 'Zu viele Versuche. Warte ein paar Minuten.',
  setup: 'Der Admin-Zugang ist in Firebase noch nicht eingerichtet.', offline: 'Keine Verbindung. Versuch es gleich noch einmal.',
};
let data = null, tab = 'players', home = null;

export function open(back) {
  home = back;
  if (net.isAdmin()) return load();
  dialog(`<h2>Admin</h2><form id="admform"><input class="inp" name="username" placeholder="Benutzername" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false">
    <input class="inp" name="password" type="password" placeholder="Passwort" autocomplete="current-password"><p class="err"></p>
    <div class="btns"><button class="btn primary">Anmelden</button><button type="button" class="btn" data-a="log">Protokoll der Geschenke</button><button type="button" class="btn quiet" data-a="back">Zurück</button></div></form>`, { back, log: () => publicLog(back) });
  const f = $('#admform');
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const b = $('.primary', f), err = $('.err', f);
    if (b.disabled || !f.username.value.trim() || !f.password.value) return;
    b.disabled = true; err.textContent = '';
    const e = await net.adminLogin(f.username.value, f.password.value);
    if (!f.isConnected) return net.adminLogout();
    if (!e) return load();
    b.disabled = false; err.textContent = ERR[e]; f.password.value = '';
  };
}

async function load() {
  frame('<div class="loading">Lade …</div>');
  try {
    const [codes, gifts, log] = await Promise.all(['codes', 'gifts', 'log'].map(net.adminGet));
    data = {
      players: Object.entries(codes || {}).map(([code, p]) => ({ code, ...p, got: sum(Object.values((gifts || {})[code] || {})) })).sort((a, b) => b.t - a.t),
      log: Object.values(log || {}).sort((a, b) => b.t - a.t),
    };
    if ($('.adm')) show();
  } catch (e) {
    console.warn(e);
    if ($('.adm')) $('.adm .scroll').innerHTML = `<div class="loading">${/permission/i.test(e.message) ? 'Firebase lehnt den Zugriff ab. Sind die neuen Datenbank-Regeln eingefügt?' : ERR.offline}</div>`;
  }
}
const sum = (list) => Object.fromEntries(HELPERS.map((k) => [k, list.reduce((a, g) => a + (g[k] || 0), 0)]));

function frame(html) {
  const o = $('#overlay');
  o.className = '';
  o.innerHTML = `<div class="panel-screen adm"><header><button class="hbtn" data-a="back" aria-label="Zurück"><svg><use href="#i-back"/></svg></button><h2>Admin</h2><button class="btn sm" data-a="out">Abmelden</button></header>
    <div class="lbbar"><div class="segs"><button class="seg${tab === 'players' ? ' on' : ''}" data-a="players">Spieler</button><button class="seg${tab === 'log' ? ' on' : ''}" data-a="log">Protokoll</button></div></div>
    <div class="scroll">${html}</div></div>`;
  const go = (t) => () => { tab = t; if (data) show(); };
  bind({ back: () => home(), out: () => { net.adminLogout(); data = null; tab = 'players'; home(); }, players: go('players'), log: go('log') });
}
function show() {
  if (tab === 'log') return frame(logHTML(data.log));
  const l = data.players;
  frame(!l.length ? '<div class="loading">Noch keine Spieler. Sie erscheinen, sobald sie die neue Version einmal mit Internet geöffnet haben.</div>'
    : `<button class="btn primary all" id="giftall">Allen Helfer schenken</button>${l.map((p, i) => `<section class="aplayer"><div class="ahead"><div><b>${esc(p.n || 'Ohne Namen')}${P.bak && P.bak.code === p.code ? ' <small>(dieses Handy)</small>' : ''}</b><small>Level ${+p.l || 1} · ★ ${+p.s || 0} · zuletzt ${when(p.t)}</small></div><button class="btn sm" data-gift="${i}">Schenken</button></div>
      <button class="acode" data-copy="${i}"><span>${esc(p.code)}</span><small>kopieren</small></button><small class="agot">Vom Admin geschenkt: ${giftText(p.got) || 'noch nichts'}</small></section>`).join('')}`);
  $('#giftall') && ($('#giftall').onclick = () => { audio.sfx.click(); give(l); });
  $$('[data-gift]').forEach((b) => { b.onclick = () => { audio.sfx.click(); give([l[+b.dataset.gift]]); }; });
  $$('[data-copy]').forEach((b) => { b.onclick = () => copy(l[+b.dataset.copy].code); });
}
export function logHTML(log) {
  return log.length ? log.map((g) => `<div class="alog"><div><b>${esc(g.n)}${g.c > 1 ? ` <small>(${+g.c} Spieler)</small>` : ''}</b><small>${when(g.t)}</small></div><span>${giftText(g)}</span></div>`).join('')
    : '<div class="loading">Bisher wurden keine Helfer geschenkt.</div>';
}

// Everybody can look up what the admin has given away.
async function publicLog(back) {
  const again = () => open(back);
  const show = (html) => dialog(`<h2>Protokoll</h2><p>Hier steht jeder Helfer, den der Admin verschenkt hat, auch an sich selbst.</p><div class="publog">${html}</div><div class="btns"><button class="btn primary" data-a="ok">Zurück</button></div>`, { ok: again });
  show('<div class="spinner"></div>');
  let html = `<div class="loading">${ERR.offline}</div>`;
  try { if (await net.init()) html = logHTML(Object.values((await net.within(net.get('log'))) || {}).sort((a, b) => b.t - a.t)); } catch (e) { console.warn(e); }
  if ($('.publog')) show(html);
}

// to: one player or all of them
function give(to) {
  const all = to.length > 1, name = all ? `Alle ${to.length} Spieler` : to[0].n || 'Ohne Namen', g = Object.fromEntries(HELPERS.map((k) => [k, 0]));
  dialog(`<h2>Helfer schenken</h2><p>${all ? name : `An <b>${esc(name)}</b>`}${all ? ' bekommen jeweils:' : ''}</p>
    <div class="steps">${HELPERS.map((k) => `<div><svg><use href="#i-${k}"/></svg><span>${HELPER_NAMES[k]}</span><button data-k="${k}" data-d="-1" aria-label="weniger">−</button><b id="g-${k}">0</b><button data-k="${k}" data-d="1" aria-label="mehr">+</button></div>`).join('')}</div>
    <p class="hint">Jedes Geschenk steht im Protokoll und lässt sich nicht mehr löschen. Es kommt an, sobald ${all ? 'die Spieler' : 'der Spieler'} die App mit Internet öffnet.</p>
    <div class="btns"><button class="btn primary" data-a="ok" disabled>Schenken</button><button class="btn quiet" data-a="no">Abbrechen</button></div>`, {
    no: () => show(),
    ok: async (b) => {
      b.disabled = true;
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, v = {};
      to.forEach((p) => { v[`gifts/${p.code}/${id}`] = { ...g }; });
      v[`log/${id}`] = { ...g, n: all ? 'Alle' : name, c: to.length, t: net.ts() };
      try { await net.adminUpdate(v); toast(`Geschenkt: ${giftText(g)}`); load(); } catch (e) {
        console.warn(e); toast(/permission/i.test(e.message) ? 'Firebase hat das Geschenk abgelehnt.' : 'Keine Antwort vom Server. Schau ins Protokoll, ob es angekommen ist.', 5000); load();
      }
    },
  });
  $$('.steps button').forEach((b) => { b.onclick = () => {
    const k = b.dataset.k; g[k] = Math.max(0, Math.min(MAX, g[k] + +b.dataset.d)); audio.sfx.click();
    $(`#g-${k}`).textContent = g[k]; $('[data-a=ok]').disabled = !HELPERS.some((x) => g[x]);
  }; });
}
