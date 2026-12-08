// Lightweight particle layer: ambient effects per world + bursts. rAF runs only while needed.
const canvas = document.getElementById('fx');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1, running = false, ambientOn = true, kind = 'sparkle', last = 0, hidden = false, skip = false;
const parts = [];
const MAX = 280;

export function resizeFx() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
export function setFxTheme(k) { kind = k; for (let i = parts.length - 1; i >= 0; i--) if (parts[i].amb) parts.splice(i, 1); kick(); }
export function setAmbient(on) { ambientOn = on; if (on) kick(); }
export function setHidden(h) { hidden = h; if (!h) kick(); }

const PAL = {
  motes: ['#ffffff', '#fff4c2', '#ffe27a'], petals: ['#ffb3cf', '#ffd6e5', '#fff0f5'], dust: ['#fff0c9', '#ffd98a', '#ffffff'],
  leaves: ['#ff9a5c', '#ffb070', '#d9566a'], embers: ['#ffb347', '#ff7a1a', '#ffdd55'], rain: ['#bcd6ee', '#ffffff'],
  sparkle: ['#f5d98a', '#d9b3ff', '#ffffff', '#a98bff'], wisps: ['#9dffc4', '#6dffa8', '#c8ffd8'], void: ['#b98bff', '#7ff6ff', '#ffffff'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function add(p) { if (parts.length < MAX) parts.push(p); }

function spawnAmbient(dt) {
  if (!ambientOn) return;
  const c = PAL[kind] || PAL.sparkle;
  const rate = { rain: 40, embers: 9, petals: 4, leaves: 3, wisps: 2, dust: 5, motes: 4, sparkle: 5, void: 5 }[kind] || 4;
  if (Math.random() > rate * dt) return;
  const base = { life: 0, amb: 1, c: pick(c) };
  switch (kind) {
    case 'rain': add({ ...base, x: Math.random() * W * 1.2, y: -20, vx: -60, vy: 700 + Math.random() * 200, max: 1.4, line: 14, r: 1 }); break;
    case 'embers': add({ ...base, x: Math.random() * W, y: H + 5, vx: (Math.random() - .5) * 15, vy: -30 - Math.random() * 45, max: 5 + Math.random() * 4, r: 1 + Math.random() * 1.8, wob: Math.random() * 6 }); break;
    case 'petals': case 'leaves':
      add({ ...base, x: Math.random() * W, y: -10, vx: 15 + Math.random() * 25, vy: 25 + Math.random() * 25, max: 12, r: kind === 'petals' ? 3.5 : 4.5, wob: Math.random() * 6, rot: Math.random() * 6, leaf: 1 }); break;
    case 'wisps': add({ ...base, x: Math.random() * W, y: H * (.4 + Math.random() * .6), vx: (Math.random() - .5) * 20, vy: -6 - Math.random() * 8, max: 6 + Math.random() * 4, r: 3 + Math.random() * 3, wob: Math.random() * 6, glow: 1 }); break;
    case 'dust': add({ ...base, x: -10, y: H * (.3 + Math.random() * .7), vx: 30 + Math.random() * 40, vy: -4 + Math.random() * 8, max: 8, r: .8 + Math.random() * 1.4 }); break;
    case 'void': add({ ...base, x: Math.random() * W, y: Math.random() * H, vx: 0, vy: -8 - Math.random() * 10, max: 4 + Math.random() * 3, r: .8 + Math.random() * 1.6, tw: 1, glow: Math.random() < .3 ? 1 : 0 }); break;
    default: add({ ...base, x: Math.random() * W, y: Math.random() * H * .85, vx: (Math.random() - .5) * 6, vy: -4 - Math.random() * 8, max: 3 + Math.random() * 3, r: .8 + Math.random() * 1.5, tw: 1 });
  }
}

export function burst(x, y, n = 16, power = 1, colors = null) {
  const c = colors || PAL[kind] || PAL.sparkle;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = (60 + Math.random() * 160) * power;
    add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40 * power, g: 220, life: 0, max: .5 + Math.random() * .6, r: 1.2 + Math.random() * 2.2 * power, c: pick(c), drag: 2.2 });
  }
  kick();
}
export function fireworks(times = 6) {
  const colors = ['#ffd34d', '#ff7ab6', '#7ff6ff', '#b98bff', '#9dffc4', '#ffffff'];
  for (let k = 0; k < times; k++) setTimeout(() => burst(W * (.15 + Math.random() * .7), H * (.12 + Math.random() * .4), 50, 1.6, [pick(colors), pick(colors), '#fff']), k * 260);
}

function kick() { if (!running && !hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

function frame(now) {
  if (hidden) { running = false; return; }
  skip = !skip;
  const bursting = parts.some((p) => !p.amb);
  if (skip && !bursting && kind !== 'rain') { requestAnimationFrame(frame); return; } // ambient at ~30 fps
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  spawnAmbient(dt);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max || p.y > H + 30 || p.x > W + 30) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.drag) { p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; }
    if (p.g) p.vy += p.g * dt;
    p.x += (p.vx + (p.wob ? Math.sin((p.life + p.wob) * 2.5) * 14 : 0)) * dt;
    p.y += p.vy * dt;
    const k = p.life / p.max;
    let a = p.amb ? Math.min(1, Math.sin(k * Math.PI) * 1.4) : 1 - k;
    if (p.tw) a *= .5 + .5 * Math.sin(p.life * 9 + p.x);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.c; ctx.strokeStyle = p.c;
    if (p.line) {
      ctx.globalAlpha = .35; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * .02, p.y - p.line); ctx.stroke();
    } else if (p.leaf) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 1.5); ctx.scale(1, .55 + .45 * Math.sin(p.life * 3));
      ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.283); ctx.fill(); ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      if (p.r > 1.6 || p.glow) { ctx.globalAlpha = Math.max(0, a * .22); ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.glow ? 4 : 3), 0, 6.283); ctx.fill(); }
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (parts.length || ambientOn) requestAnimationFrame(frame); else running = false;
}
