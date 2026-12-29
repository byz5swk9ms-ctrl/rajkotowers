// Small UI helpers shared by all screens.
import * as audio from './audio.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const fmt = (n) => Math.round(n).toLocaleString('de-DE');
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const overlay = () => document.getElementById('overlay');
const app = () => document.getElementById('app');

export function closeOverlay() {
  const o = overlay();
  o.className = 'hidden'; o.innerHTML = '';
  app().classList.remove('title-mode');
}

// shows html in the overlay; actions maps data-a values to handlers
export function dialog(html, actions = {}, { cls = '', wide = false, bare = false } = {}) {
  const o = overlay();
  o.className = cls;
  o.innerHTML = bare ? html : `<div class="dlg${wide ? ' wide' : ''}">${html}</div>`;
  bind(actions);
  return o;
}

export function bind(actions, root = overlay()) {
  $$('[data-a]', root).forEach((b) => b.addEventListener('click', (e) => {
    audio.unlockAudio(); audio.sfx.click();
    const f = actions[b.dataset.a];
    if (f) f(b, e);
  }));
}

export function toast(msg, ms = 2600, onclick = null) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = '';
  t.onclick = onclick;
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), ms);
}

export function floater(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = 'fl ' + cls;
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.getElementById('floaters').appendChild(el);
  setTimeout(() => el.remove(), cls.includes('big') ? 1700 : 1150);
}

// simple prompt inside our own dialog style; resolves with the text or null
export function ask(title, text, { value = '', placeholder = '', ok = 'OK', max = 16 } = {}) {
  return new Promise((resolve) => {
    dialog(`<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}<input class="inp" maxlength="${max}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" autocapitalize="off" spellcheck="false">
      <div class="btns"><button class="btn primary" data-a="ok">${ok}</button><button class="btn" data-a="cancel">Abbrechen</button></div>`, {
      ok: () => { const v = $('#overlay .inp').value.trim(); if (v) resolve(v); },
      cancel: () => resolve(null),
    });
    const inp = $('#overlay .inp');
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.trim()) resolve(inp.value.trim()); });
    setTimeout(() => inp.focus(), 50);
  });
}

// short rules, one line with an icon each: [icon, title, text]
export const facts = (list, cls = '') => `<ul class="facts ${cls}">${list.map(([icon, title, text]) => `<li><i><svg><use href="#i-${icon}"/></svg></i><span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span></li>`).join('')}</ul>`;

export function starsHTML(n, total = 3) {
  return [...Array(total)].map((_, i) => `<svg class="${i < n ? 'on' : ''}"><use href="#i-star"/></svg>`).join('');
}

// iPhones leave the page shifted up after the keyboard closes. As a home screen app they also make the page shorter by
// the height of the status bar, at the latest when the keyboard opens for the first time, and keep it like that (a dark
// strip at the bottom). Two things are known to bring the height back: a document as high as the screen (.iosapp in
// style.css), and making WebKit measure it again by taking it out of the layout for a moment or by a tiny scroll.
// #app itself keeps to the visible part, so nothing is cut off on an iPhone where neither helps.
const typing = () => /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName);
function tooShort() {
  const gap = screen.height - innerHeight;
  return !!navigator.standalone && innerWidth < innerHeight && gap >= 5 && gap <= 80 && !typing();
}
let healT = 0, misses = 0;
export function healViewport(tries = 4) {
  if (!tooShort() || !tries || misses >= 12) return; // where nothing helps it stops trying
  misses++;
  const root = document.documentElement, b = document.body;
  if (tries % 2 === 0) {
    const scrolled = $$('.dlg, .scroll, .winner, .board, #emopop').map((el) => [el, el.scrollTop]);
    root.style.height = '0'; b.style.display = 'none'; void root.offsetHeight;
    root.style.height = ''; b.style.display = ''; void root.offsetHeight;
    scrolled.forEach(([el, y]) => { el.scrollTop = y; });
    if (document.getAnimations) document.getAnimations().forEach((x) => { try { x.finish(); } catch { /* endless ones go on */ } }); // no entrance a second time
  } else {
    root.style.height = 'calc(100vh + 20px)'; window.scrollTo(0, 20);
    requestAnimationFrame(() => requestAnimationFrame(() => { window.scrollTo(0, 0); root.style.height = ''; }));
  }
  healT = setTimeout(() => { if (tooShort()) healViewport(tries - 1); else misses = 0; }, 350);
}
function healSoon(ms) { clearTimeout(healT); healT = setTimeout(healViewport, ms); }
document.addEventListener('focusout', () => {
  setTimeout(() => { if (!typing()) window.scrollTo(0, 0); }, 60);
  healSoon(400);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) healSoon(300); });
healSoon(900); // right after the start the page may still grow by itself
