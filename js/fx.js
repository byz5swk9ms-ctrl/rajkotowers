// Lightweight particle layer: ambient sparkles/embers + bursts. Runs rAF only while needed.
const canvas = document.getElementById('fx');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1, running = false, ambientOn = true, theme = 'night', last = 0, hidden = false;
const parts = [];
const MAX = 260;

export function resizeFx() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function setFxTheme(t) { theme = t; }
export function setAmbient(on) { ambientOn = on; if (on) kick(); }
export function setHidden(h) { hidden = h; if (!h) kick(); }

function colors() {
  return theme === 'ember' ? ['#ffb347', '#ff7a1a', '#ffdd55', '#ff4a00'] : ['#f5d98a', '#d9b3ff', '#ffffff', '#a98bff'];
}

function add(p) { if (parts.length < MAX) parts.push(p); }

function spawnAmbient(dt) {
  if (!ambientOn) return;
  const rate = theme === 'ember' ? 9 : 5; // per second
  if (Math.random() < rate * dt) {
    const c = colors();
    if (theme === 'ember') {
      add({ x: Math.random() * W, y: H + 5, vx: (Math.random() - .5) * 15, vy: -30 - Math.random() * 45, life: 0, max: 5 + Math.random() * 4,
        r: 1 + Math.random() * 1.8, c: c[Math.floor(Math.random() * 2)], wob: Math.random() * 6, amb: 1 });
    } else {
      add({ x: Math.random() * W, y: Math.random() * H * .8, vx: (Math.random() - .5) * 6, vy: -4 - Math.random() * 8, life: 0, max: 3 + Math.random() * 3,
        r: .8 + Math.random() * 1.5, c: c[Math.floor(Math.random() * c.length)], tw: 1, amb: 1 });
    }
  }
}

export function burst(x, y, n = 16, power = 1) {
  const c = colors();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = (60 + Math.random() * 160) * power;
    add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40 * power, g: 220, life: 0, max: .5 + Math.random() * .6, r: 1.2 + Math.random() * 2.2 * power,
      c: c[Math.floor(Math.random() * c.length)], drag: 2.2 });
  }
  kick();
}

export function fireworks(times = 6) {
  for (let k = 0; k < times; k++) {
    setTimeout(() => burst(W * (.15 + Math.random() * .7), H * (.12 + Math.random() * .4), 46, 1.6), k * 280);
  }
}

function kick() { if (!running && !hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

let skip = false;
function frame(now) {
  if (hidden) { running = false; return; }
  // ambient-only: draw at ~30 fps to save battery; bursts get full frame rate
  skip = !skip;
  if (skip && !parts.some((p) => !p.amb)) { requestAnimationFrame(frame); return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  spawnAmbient(dt);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.drag) { p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; }
    if (p.g) p.vy += p.g * dt;
    p.x += (p.vx + (p.wob ? Math.sin((p.life + p.wob) * 3) * 12 : 0)) * dt;
    p.y += p.vy * dt;
    const k = p.life / p.max;
    let a = p.amb ? Math.sin(k * Math.PI) : 1 - k;
    if (p.tw) a *= .5 + .5 * Math.sin(p.life * 9 + p.x);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    if (p.r > 1.6) { ctx.globalAlpha = Math.max(0, a * .25); ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, 6.283); ctx.fill(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (parts.length || ambientOn) requestAnimationFrame(frame); else running = false;
}
