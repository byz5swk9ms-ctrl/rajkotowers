// The winner's tower: one crystal block per round slams down, then a crown falls from the sky and everything lights up.
// Every picture depends only on the time t (seconds), nothing is accumulated. So it can be skipped and filmed.
const PAL = ['#4a1f96', '#6d2bb0', '#9a34ac', '#cc3f90', '#ee5668', '#ff7a3e', '#ff9c34', '#ffbc3c', '#ffd75e', '#ffeb9a'];
const JEWEL = ['#ffd83d', '#35dd7c', '#3fa9ff', '#ff4a50', '#c65cff'];
const SPARK = ['#ffe9a8', '#ffb347', '#ffffff', '#ff7ab6'];
const FIRE = [['#ffd34d', '#fff6d0'], ['#ff6ab0', '#ffd0e8'], ['#6af0ff', '#e0fcff'], ['#b98bff', '#efe4ff'], ['#8dffb0', '#e8ffee'], ['#ff8a4a', '#ffe0c0']];
const SUITS = ['M12 1.5C9.2 5.6 3.8 8.7 3.8 13.4c0 2.6 2 4.7 4.6 4.7 1.4 0 2.5-.6 3.1-1.4-.2 2.1-1 3.8-2.6 5.6h6.2c-1.6-1.8-2.4-3.5-2.6-5.6.6.8 1.7 1.4 3.1 1.4 2.6 0 4.6-2.1 4.6-4.7 0-4.7-5.4-7.8-8.2-11.9z',
  'M12 21.6S3.2 15.9 3.2 9.4C3.2 6 5.7 3.6 8.6 3.6c1.5 0 2.7.7 3.4 1.8.7-1.1 1.9-1.8 3.4-1.8 2.9 0 5.4 2.4 5.4 5.8 0 6.5-8.8 12.2-8.8 12.2z',
  'M12 2a4.4 4.4 0 0 0-4.1 6A4.4 4.4 0 1 0 9.4 16.6c1 0 1.8-.3 2.3-.8-.2 2.5-1 4.3-2.8 6.2h6.2c-1.8-1.9-2.6-3.7-2.8-6.2.5.5 1.3.8 2.3.8a4.4 4.4 0 1 0 1.5-8.6A4.4 4.4 0 0 0 12 2z', 'M12 1.5 19.5 12 12 22.5 4.5 12z'].map((d) => new Path2D(d));
const BH = 42, DAIS = 34, FALL = 0.36, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const shade = (hex, k) => { // k < 0 darker, k > 0 lighter
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

export function plan(rounds) {
  const n = clamp(rounds, 6, 10), land = [];
  let t = 0.9, gap = 0.42;
  for (let i = 0; i < n; i++) { land.push(t); t += gap; gap *= 0.9; }
  const crown = land[n - 1] + 1.15;
  return { n, land, crown, sheet: crown + 2.6 };
}

// opts: steps (points per round), tier (0..4, colour of the jewel), still (no movement, only the last picture),
// onBlock(i, sum), onCrown(), onSheet()
export function victory(canvas, { steps = [], tier = 0, still = false, manual = false, onBlock = () => {}, onCrown = () => {}, onSheet = () => {} } = {}) {
  const ctx = canvas.getContext('2d'), T = plan(steps.length), { n, land } = T;
  const all = steps.reduce((a, v) => a + v, 0), sumAt = (i) => (steps.length === n ? steps.slice(0, i + 1).reduce((a, v) => a + v, 0) : Math.round((all * (i + 1)) / n));
  const width = (i) => 150 - i * (50 / (n - 1)), top = (i) => DAIS + (i + 1) * BH, peak = top(n - 1);
  let W = 0, H = 0, dpr = 1, blocks = [], sky = null, t0 = 0, skipTo = 0, dead = false, said = { block: 0, crown: false, sheet: false };
  const stage = { side: false };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; stage.side = W > H && H <= 560;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    blocks = [...Array(n)].map((_, i) => drawBlock(i));
    sky = drawSky();
  }

  // ---------------------------------------------------------------- pictures that never change
  function drawBlock(i) {
    const w = width(i), c = PAL[Math.round((i / (n - 1)) * (PAL.length - 1))], k = 2.6, pad = 12, cv = document.createElement('canvas');
    cv.width = (w + pad * 2) * k; cv.height = (BH + pad * 2 + 10) * k;
    const x = cv.getContext('2d'); x.scale(k, k); x.translate(pad, pad + 10);
    const q = w * 0.25, face = (x0, x1, y0a, y0b, y1a, y1b, a, b) => {
      const g = x.createLinearGradient(x0, 0, x1, BH); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g;
      x.beginPath(); x.moveTo(x0, y0a); x.lineTo(x1, y0b); x.lineTo(x1, y1b); x.lineTo(x0, y1a); x.closePath(); x.fill();
    };
    // three sides of a six-sided crystal
    face(0, q, -3, 3, BH - 6, BH, shade(c, -0.18), shade(c, -0.5));
    face(q, w - q, 3, 3, BH, BH, shade(c, 0.34), shade(c, -0.14));
    face(w - q, w, 3, -3, BH, BH - 6, shade(c, -0.34), shade(c, -0.62));
    // top
    x.fillStyle = shade(c, 0.62); x.beginPath(); x.moveTo(0, -3); x.lineTo(q, -9); x.lineTo(w - q, -9); x.lineTo(w, -3); x.lineTo(w - q, 3); x.lineTo(q, 3); x.closePath(); x.fill();
    // cut facets and light edges
    x.globalAlpha = 0.28; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(q, 3); x.lineTo(q + w * 0.2, 3); x.lineTo(q, BH * 0.72); x.closePath(); x.fill();
    x.globalAlpha = 0.16; x.beginPath(); x.moveTo(w - q, BH); x.lineTo(w - q - w * 0.24, BH); x.lineTo(w - q, BH * 0.3); x.closePath(); x.fill();
    x.globalAlpha = 0.75; x.strokeStyle = shade(c, 0.75); x.lineWidth = 1.1; x.beginPath(); x.moveTo(0, -3); x.lineTo(q, 3); x.lineTo(w - q, 3); x.lineTo(w, -3); x.moveTo(q, 3); x.lineTo(q, BH); x.moveTo(w - q, 3); x.lineTo(w - q, BH); x.stroke();
    // golden band
    x.globalAlpha = 1; const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#8a5210'); g.addColorStop(0.35, '#fff0b0'); g.addColorStop(0.6, '#f0ac34'); g.addColorStop(1, '#6a3c0a');
    x.strokeStyle = g; x.lineWidth = 3.6; x.beginPath(); x.moveTo(0, BH - 8); x.lineTo(q, BH - 2); x.lineTo(w - q, BH - 2); x.lineTo(w, BH - 8); x.stroke();
    // a glowing suit
    x.save(); x.translate(w / 2 - 11, BH / 2 - 11.5); x.scale(22 / 24, 22 / 24); x.shadowColor = '#fff3c0'; x.shadowBlur = 16; x.fillStyle = '#fffbe6'; x.fill(SUITS[i % 4]); x.restore();
    return { cv, w, pad, c };
  }
  function drawSky() {
    const cv = document.createElement('canvas'), k = Math.min(dpr, 1.5); cv.width = W * k; cv.height = H * k;
    const x = cv.getContext('2d'); x.scale(k, k);
    const g = x.createLinearGradient(0, 0, 0, H);
    [[0, '#07031a'], [0.4, '#1d0b38'], [0.72, '#4c1748'], [0.9, '#8a2f4a'], [1, '#c2553c']].forEach(([o, c]) => g.addColorStop(o, c));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { // coloured mist
      const cx = rnd(i + 5) * W, cy = rnd(i + 15) * H * 0.7, r = (0.35 + rnd(i + 25) * 0.4) * Math.max(W, H) * 0.7, m = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      m.addColorStop(0, ['rgba(150,60,200,.24)', 'rgba(230,80,110,.18)', 'rgba(70,80,220,.2)'][i % 3]); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, W, H);
    }
    return cv;
  }

  // ---------------------------------------------------------------- camera
  const seat = () => (stage.side ? { x: W * 0.25, zoom: (H * 0.6) / (peak + 80), y: H * 0.96 } : { x: W / 2, zoom: Math.min((H * 0.285) / (peak + 100), W / 330), y: H * 0.485 });
  function camera(t) {
    const cx = stage.side ? mix(W / 2, seat().x, smooth((t - T.sheet) / 0.9)) : W / 2;
    let h = DAIS; land.forEach((a, i) => { h = mix(h, top(i), smooth((t - a + 0.2) / 0.34)); });
    const near = Math.min(W / 235, H / 330), far = Math.min((H * 0.6) / (peak + 100), W / 260), s = seat();
    let zoom = near, y = Math.max(H * 0.8, H * 0.52 + h * near);
    const back = smooth((t - land[n - 1] - 0.25) / 0.75);
    zoom = mix(zoom, far, back); y = mix(y, H * 0.86, back);
    const k = smooth((t - T.sheet) / 0.9);
    zoom = mix(zoom, s.zoom, k); y = mix(y, s.y, k);
    let sx = 0, sy = 0;
    const jolt = (at, amp, damp) => { const d = t - at; if (d > 0 && d < 1.2) { sx += Math.sin(d * 71) * amp * Math.exp(-d * damp); sy += Math.cos(d * 58) * amp * Math.exp(-d * damp); } };
    land.forEach((a, i) => jolt(a, 3 + i * 0.5, 11)); jolt(T.crown, 17, 5);
    return { zoom, x: cx + sx, y: y + sy };
  }

  // ---------------------------------------------------------------- drawing
  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  function halo(x, y, r, color, a) { // color: 'r,g,b'
    if (a <= 0 || r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(0.4, `rgba(${color},${a * 0.36})`); g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function ring(x, y, r, flat, w, color, a) {
    if (a <= 0) return;
    ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, r, r * flat, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // sparks flying from a point: closed form with air drag and gravity
  function sparks(seed, d, x, y, count, power, life, spread, colors, size = 2.2) {
    if (d <= 0 || d > life) return;
    for (let i = 0; i < count; i++) {
      const a = spread(rnd(seed + i * 3.1)), v = power * (0.35 + 0.65 * rnd(seed + i * 5.7)), e = (1 - Math.exp(-2.6 * d)) / 2.6, L = life * (0.55 + 0.45 * rnd(seed + i * 7.3));
      if (d > L) continue;
      const px = x + Math.cos(a) * v * e, py = y + Math.sin(a) * v * e + 150 * d * d;
      ctx.globalAlpha = (1 - d / L) * (0.7 + 0.3 * Math.sin(d * 40 + i)); ctx.fillStyle = colors[i % colors.length]; dot(px, py, size * (0.5 + rnd(seed + i)) * (1 - 0.5 * d / L));
    }
    ctx.globalAlpha = 1;
  }
  function crown(x, y, s, tilt, shine) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(tilt);
    const g = ctx.createLinearGradient(-52, -30, 52, 10); [[0, '#a8650f'], [0.25, '#ffe27a'], [0.45, '#fff7cf'], [0.62, '#f6b531'], [1, '#8a4c0a']].forEach(([o, c]) => g.addColorStop(o, c));
    const back = ctx.createLinearGradient(0, -50, 0, 0); back.addColorStop(0, '#c47a16'); back.addColorStop(1, '#5a2c04');
    ctx.fillStyle = back; ctx.beginPath(); ctx.moveTo(-46, -8); ctx.lineTo(-36, -48); ctx.lineTo(-18, -24); ctx.lineTo(0, -52); ctx.lineTo(18, -24); ctx.lineTo(36, -48); ctx.lineTo(46, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a1432'; ctx.beginPath(); ctx.ellipse(0, -16, 40, 17, 0, Math.PI, TAU); ctx.fill(); // velvet
    ctx.fillStyle = g; ctx.strokeStyle = '#7a430a'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-50, 4); ctx.lineTo(-60, -50); ctx.quadraticCurveTo(-42, -22, -30, -20); ctx.quadraticCurveTo(-22, -36, -27, -62); ctx.quadraticCurveTo(-8, -34, 0, -74); ctx.quadraticCurveTo(8, -34, 27, -62); ctx.quadraticCurveTo(22, -36, 30, -20); ctx.quadraticCurveTo(42, -22, 60, -50); ctx.lineTo(50, 4); ctx.quadraticCurveTo(0, 19, -50, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-51, -6); ctx.quadraticCurveTo(0, 9, 51, -6); ctx.lineTo(49, 9); ctx.quadraticCurveTo(0, 25, -49, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    [[-60, -53, 5], [-27, -66, 5.5], [27, -66, 5.5], [60, -53, 5]].forEach(([a, b, r]) => { ctx.fillStyle = '#ffe9a0'; dot(a, b, r); ctx.fillStyle = '#fff'; dot(a - r * 0.3, b - r * 0.3, r * 0.35); });
    const jewel = (a, b, r, c) => { ctx.fillStyle = c; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(a, b - r * 1.25); ctx.lineTo(a + r, b); ctx.lineTo(a, b + r * 1.25); ctx.lineTo(a - r, b); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(a, b - r * 1.25); ctx.lineTo(a, b); ctx.lineTo(a - r, b); ctx.closePath(); ctx.fill(); };
    jewel(0, -80, 8, '#ffffff'); jewel(0, -20, 11, JEWEL[clamp(tier, 0, 4)]);
    [[-36, 3.5, '#ff5a6a'], [-18, 8, '#6af0ff'], [0, 9.5, '#ffffff'], [18, 8, '#6af0ff'], [36, 3.5, '#ff5a6a']].forEach(([a, b, c]) => { ctx.fillStyle = c; dot(a, b, 3.6); ctx.fillStyle = 'rgba(255,255,255,.8)'; dot(a - 1, b - 1, 1.2); });
    if (shine > 0) { // a glint wandering over the points
      ctx.globalCompositeOperation = 'lighter';
      [[-60, -53], [-27, -66], [0, -84], [27, -66], [60, -53]].forEach(([a, b], i) => { const k = Math.max(0, Math.sin(shine * 2.4 - i * 1.1)) ** 12; if (k > 0.02) star(a, b, 24 * k, k); });
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
  function star(x, y, r, a) {
    ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const q = (i * TAU) / 8, l = i % 2 ? r * 0.12 : r; ctx.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); }
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }

  function draw(t) {
    if (!W) resize();
    const C = camera(t), Z = C.zoom, X = (x) => C.x + x * Z, Y = (h) => C.y - h * Z, dc = t - T.crown, won = smooth(dc / 0.5), hush = smooth((t - land[n - 1] - 0.3) / 0.4) * (1 - smooth(dc / 0.12));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sky, 0, 0, W, H);
    // stars
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) { ctx.globalAlpha = (0.25 + 0.6 * rnd(i + 0.5)) * (0.6 + 0.4 * Math.sin(t * (1 + rnd(i) * 2) + i)); dot(rnd(i + 40) * W, rnd(i + 80) * H * 0.75 + (Y(0) - H * 0.8) * 0.06, 0.5 + rnd(i + 120) * 1.1); }
    ctx.globalAlpha = 1;
    const cy = Y(peak), cx = X(0);
    // the blood moon of the logo stands behind the tower and turns to gold
    const mr = Math.min(W, H) * (stage.side ? 0.3 : 0.31) * mix(1, 0.66, smooth((t - T.sheet) / 0.9)), my = mix(H * 0.4, cy, smooth((t - land[n - 1]) / 1));
    halo(cx, my, mr * 2.6, won > 0.5 ? '255,176,70' : '232,70,70', 0.42 + 0.2 * won);
    const moon = ctx.createRadialGradient(cx - mr * 0.3, my - mr * 0.3, mr * 0.1, cx, my, mr);
    moon.addColorStop(0, won > 0 ? '#ffe9a6' : '#ff9a70'); moon.addColorStop(0.65, won > 0 ? '#ffb43e' : '#dd3a3e'); moon.addColorStop(1, won > 0 ? '#ec6a24' : '#8a1430');
    ctx.globalAlpha = 0.9; ctx.fillStyle = moon; dot(cx, my, mr); ctx.globalAlpha = 1;
    // rays and the pillar of light
    if (dc > 0) {
      const R = Math.hypot(W, H), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.75), a = 0.34 * won + 0.4 * Math.exp(-dc * 3);
      g.addColorStop(0, `rgba(255,232,160,${a})`); g.addColorStop(0.45, `rgba(255,170,80,${a * 0.4})`); g.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const q = t * 0.13 + (i * TAU) / 16, w = 0.07 + 0.045 * Math.sin(i * 2.3 + t * 0.7); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(q - w) * R, cy + Math.sin(q - w) * R); ctx.lineTo(cx + Math.cos(q + w) * R, cy + Math.sin(q + w) * R); }
      ctx.fill();
      const bw = (46 + 6 * Math.sin(t * 5)) * Z * (1 + 2.2 * Math.exp(-dc * 4)), b = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0), ba = 0.5 * won;
      b.addColorStop(0, 'rgba(255,200,110,0)'); b.addColorStop(0.35, `rgba(255,214,130,${ba * 0.6})`); b.addColorStop(0.5, `rgba(255,252,230,${ba})`); b.addColorStop(0.65, `rgba(255,214,130,${ba * 0.6})`); b.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = b; ctx.fillRect(cx - bw, -5, bw * 2, cy + 5);
      ctx.globalCompositeOperation = 'source-over';
    }
    // hills
    [[0.05, '#2a0f30', 34], [0, '#180820', 22]].forEach(([p, c, amp], k) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-5, H + 5);
      for (let i = 0; i <= 24; i++) ctx.lineTo((i / 24) * (W + 10) - 5, C.y - Z * (p * 400 + amp * (0.3 + rnd(i + k * 50)) * (0.5 + Math.abs(i - 12) / 14)));
      ctx.lineTo(W + 5, H + 5); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#12051a'; ctx.fillRect(0, C.y, W, Math.max(0, H - C.y));
    // round steps with golden edges
    halo(cx, C.y, 210 * Z, '255,130,60', 0.3 + 0.3 * won);
    [[118, 0, 12], [102, 12, 11], [88, 23, 11]].forEach(([w, h, d]) => {
      const g = ctx.createLinearGradient(X(-w), 0, X(w), 0); g.addColorStop(0, '#23102e'); g.addColorStop(0.45, '#7a4a78'); g.addColorStop(1, '#1a0a24');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, Y(h), w * Z, w * 0.13 * Z, 0, 0, Math.PI); ctx.lineTo(X(-w), Y(h + d)); ctx.lineTo(X(w), Y(h + d)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c3560'; ctx.beginPath(); ctx.ellipse(cx, Y(h + d), w * Z, w * 0.13 * Z, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffc25a'; ctx.lineWidth = 1.6 * Z; ctx.beginPath(); ctx.ellipse(cx, Y(h + d), w * Z, w * 0.13 * Z, 0, 0, Math.PI); ctx.stroke();
    });
    // blocks
    for (let i = 0; i < n; i++) {
      const d = t - land[i]; if (d < -FALL) continue;
      const B = blocks[i], k = clamp(1 + d / FALL), off = d < 0 ? (H / Z) * 0.8 * (1 - k * k) : 0, q = d > 0 ? 0.2 * Math.exp(-9 * d) * Math.cos(26 * d) : -0.1 * k;
      const next = i < n - 1 ? t - land[i + 1] : dc, dip = next > 0 ? 4 * Math.exp(-10 * next) * Math.cos(24 * next) : 0;
      const w = B.w * (1 + q * 0.55), h = 1 - q, y = Y(top(i) - BH + off - dip), sw = (B.w + B.pad * 2) * (w / B.w) * Z, sh = (BH + B.pad * 2 + 10) * h * Z;
      if (d < 0) { // tail of light
        const g = ctx.createLinearGradient(0, y - 230 * Z, 0, y); g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(1, 'rgba(255,220,150,.55)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X(-w * 0.12), y - 230 * Z); ctx.lineTo(X(w * 0.12), y - 230 * Z); ctx.lineTo(X(w * 0.46), y - BH * Z); ctx.lineTo(X(-w * 0.46), y - BH * Z); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(B.cv, cx - sw / 2, y - (BH + 10 + B.pad) * h * Z, sw, sh);
      // flash on landing, a wave of light before the crown comes, breathing afterwards
      const wave = Math.max(0, 1 - Math.abs((t - land[n - 1] - 0.35) / 0.6 - i / n) * 5), lit = (d > 0 ? 0.85 * Math.exp(-7 * d) : 0) + wave * 0.7 + (dc > 0 ? 0.7 * Math.exp(-3 * dc) + 0.1 + 0.1 * Math.sin(t * 2.4 - i * 0.6) : 0);
      if (lit > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(lit); ctx.drawImage(B.cv, cx - sw / 2, y - (BH + 10 + B.pad) * h * Z, sw, sh); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.globalCompositeOperation = 'lighter';
    land.forEach((a, i) => {
      const d = t - a; if (d <= 0 || d > 0.9) return;
      const y = Y(top(i) - BH);
      ring(cx, y, (60 + 330 * d) * Z, 0.17, 5 * Z * (1 - d / 0.9), '#ffd98a', 0.8 * (1 - d / 0.6));
      halo(cx, y, 130 * Z, '255,190,90', 0.6 * Math.exp(-8 * d));
      sparks(i * 97 + 3, d, X((rnd(i) - 0.5) * 20), y, 26, 420 * Z, 0.8, (r) => (r < 0.5 ? Math.PI + r * 0.9 : -(r - 0.5) * 0.9), SPARK, 2 * Math.sqrt(Z));
    });
    // light is drawn together at the top
    if (hush > 0) for (let i = 0; i < 46; i++) { const k = (rnd(i + 7) + (t - land[n - 1]) * 1.5) % 1, a = rnd(i + 9) * TAU + k * 1.6, r = (1 - k) * 170 * Z; ctx.globalAlpha = hush * k; ctx.fillStyle = SPARK[i % 4]; dot(cx + Math.cos(a) * r, cy - 26 * Z + Math.sin(a) * r * 0.75, 2.2 * k * Math.sqrt(Z) + 0.4); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (hush > 0) { ctx.fillStyle = `rgba(6,1,14,${0.34 * hush})`; ctx.fillRect(0, 0, W, H); halo(cx, cy, 110 * Z, '255,240,200', 0.75 * hush); }
    // the crown
    if (dc > -0.42) {
      const k = clamp(1 + dc / 0.42), off = dc < 0 ? (H / Z) * 0.95 * (1 - k * k) : 9 * Math.exp(-6 * dc) * Math.abs(Math.cos(13 * dc)), y = Y(peak + 12 + off + (dc > 0.8 ? 1.5 * Math.sin((dc - 0.8) * 2) : 0));
      ctx.globalCompositeOperation = 'lighter';
      if (dc < 0) { const g = ctx.createLinearGradient(0, y - 420 * Z, 0, y); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(1, 'rgba(255,240,190,.8)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, y - 420 * Z); ctx.lineTo(X(52), y); ctx.lineTo(X(-52), y); ctx.closePath(); ctx.fill(); }
      halo(cx, y - 26 * Z, 150 * Z, '255,210,110', 0.55 + (dc > 0 ? 0.4 * Math.exp(-2 * dc) : 0));
      ctx.globalCompositeOperation = 'source-over';
      crown(cx, y, Z * 1.02, dc < 0 ? (1 - k) * 0.5 : 0.07 * Math.exp(-4 * dc) * Math.sin(16 * dc), dc > 0 ? dc : 0);
    }
    if (dc > 0) {
      ctx.globalCompositeOperation = 'lighter';
      [0, 0.12, 0.28].forEach((a, i) => { const d = dc - a; if (d > 0 && d < 1.3) ring(cx, cy, (50 + 900 * d) * Z, i === 1 ? 0.95 : 0.24, (12 - 3 * i) * Z * (1 - d / 1.3), i === 1 ? '#ffb0d8' : '#ffe6a0', 0.85 * (1 - d / 1.3)); });
      sparks(1234, dc, cx, cy - 20 * Z, 110, 900 * Z, 2, (r) => r * TAU, SPARK, 3 * Math.sqrt(Z));
      // fireworks: a dense opening, afterwards one now and then
      for (let i = 0; i < 400; i++) {
        const at = i < 10 ? 0.5 + i * 0.34 : 4.2 + (i - 10) * 1.15, d = dc - at; if (d < -0.5) break; if (d > 1.7) continue;
        const fx = W * (stage.side && t > T.sheet ? 0.05 + 0.4 * rnd(i + 31) : 0.1 + 0.8 * rnd(i + 31)), fy = H * (0.08 + 0.3 * rnd(i + 61)), col = FIRE[Math.floor(rnd(i + 91) * FIRE.length)], big = Math.min(W, H) * (0.55 + 0.4 * rnd(i + 11));
        if (d < 0) { const k = 1 + d / 0.5; ctx.globalAlpha = 0.8; ctx.fillStyle = col[1]; for (let j = 0; j < 5; j++) dot(fx + Math.sin(k * 9) * 3, mix(H * 0.8, fy, Math.min(1, k)) + j * 7, 2 - j * 0.3); ctx.globalAlpha = 1; continue; }
        halo(fx, fy, big * 0.6, '255,240,210', 0.5 * Math.exp(-7 * d));
        for (let j = 0; j < 72; j++) {
          const a = j * 2.39996 + i, v = big * (0.35 + 0.95 * Math.sqrt((j + 1) / 72)), e = (1 - Math.exp(-2.9 * d)) / 2.9, f = Math.max(0, 1 - d / (1.1 + 0.6 * rnd(j + 3)));
          if (!f) continue;
          const px = fx + Math.cos(a) * v * e, py = fy + Math.sin(a) * v * e + 34 * d * d, tail = 0.06 * Math.exp(-2.4 * d);
          ctx.globalAlpha = f * (d > 0.7 ? 0.55 + 0.45 * Math.sin(d * 50 + j) : 1); ctx.strokeStyle = col[0]; ctx.lineWidth = 2.4 * f + 0.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(a) * v * tail, py - Math.sin(a) * v * tail - 2); ctx.stroke();
          ctx.fillStyle = col[1]; dot(px, py, 1.7 * f + 0.4);
        }
        ctx.globalAlpha = 1;
      }
      // golden dust rises for as long as the screen is open
      for (let i = 0; i < 34; i++) { const k = (rnd(i + 200) + dc * (0.06 + 0.07 * rnd(i + 210))) % 1; ctx.globalAlpha = won * Math.sin(k * Math.PI) * 0.8; ctx.fillStyle = i % 3 ? '#ffd98a' : '#fff'; dot(cx + (rnd(i + 220) - 0.5) * 330 * Z + Math.sin(dc + i) * 9, C.y - k * (peak + 160) * Z, 0.8 + rnd(i + 230) * 1.4); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // confetti
      if (dc < 7) for (let i = 0; i < 120; i++) {
        const a = -Math.PI / 2 + (rnd(i + 300) - 0.5) * 2.5, v = Math.max(W, H) * (0.5 + 0.9 * rnd(i + 310)), e = (1 - Math.exp(-2.2 * dc)) / 2.2, x = cx + Math.cos(a) * v * e + Math.sin(dc * 2.2 + i) * 13, y = cy + Math.sin(a) * v * e + (46 + 60 * rnd(i + 320)) * dc + 11 * dc * dc;
        if (y > H + 10) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate(i + dc * (1 + 3 * rnd(i + 330))); ctx.scale(1, Math.cos(dc * (3 + 4 * rnd(i + 340)) + i)); ctx.globalAlpha = clamp((7 - dc) / 1.5); ctx.fillStyle = ['#ffd34d', '#ff6ab0', '#6af0ff', '#b98bff', '#ffffff', '#ff8a4a'][i % 6]; ctx.fillRect(-4, -2.4, 8, 4.8); ctx.restore();
      }
      const flash = 0.95 * Math.exp(-7 * dc); if (flash > 0.01) { ctx.fillStyle = `rgba(255,248,225,${flash})`; ctx.fillRect(0, 0, W, H); }
    }
    const dark = 1 - smooth(t / 0.5); if (dark > 0) { ctx.fillStyle = `rgba(7,2,14,${dark})`; ctx.fillRect(0, 0, W, H); }
  }

  // tells the screen what has happened up to t (after skipping: only the last block)
  function tell(t) {
    let i = said.block; while (i < n && t >= land[i]) i++;
    if (i > said.block) { said.block = i; if (t < T.crown) onBlock(i - 1, sumAt(i - 1)); }
    if (!said.crown && t >= T.crown) { said.crown = true; onCrown(); }
    if (!said.sheet && t >= T.sheet) { said.sheet = true; onSheet(); }
  }
  const at = () => (performance.now() - t0) / 1000 + skipTo;
  const again = () => { if (canvas.isConnected) { resize(); if (still) draw(T.sheet + 1.2); } else window.removeEventListener('resize', again); };
  window.addEventListener('resize', again);
  resize();
  if (still) { tell(T.sheet); draw(T.sheet + 1.2); return { T, draw, tell }; }
  if (manual) return { T, draw, tell };
  t0 = performance.now();
  const loop = () => { if (dead || !canvas.isConnected) return; const t = at(); if (!document.hidden) { draw(t); tell(t); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  canvas.addEventListener('pointerdown', () => { const t = at(); if (t > 0.6 && t < T.crown - 0.4) skipTo += T.crown - 0.4 - t; }); // impatient: straight to the crown
  return { T, draw, tell, stop: () => { dead = true; } };
}
