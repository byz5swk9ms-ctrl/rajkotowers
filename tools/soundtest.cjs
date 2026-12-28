// Renders the game's sounds offline and measures how bright they are: a long combo must not get shrill.
// node tools/soundtest.cjs [folder for a combo WAV] [other audio.js to compare]   (server on :8765)
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2], OTHER = process.argv[3];
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  if (OTHER) await p.route('**/js/audio.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(OTHER, 'utf8') }));
  await p.goto('http://127.0.0.1:8765/manifest.webmanifest');
  const res = await p.evaluate(async () => {
    const SR = 44100;
    let n = 0, last = null;
    const render = async (secs, fn) => {
      let c; window.AudioContext = function () { c = new OfflineAudioContext(1, SR * secs, SR); c.resume = () => Promise.resolve(); return c; };
      const A = await import('/js/audio.js?' + n++);
      A.unlockAudio(); fn(A.sfx, c);
      return (await c.startRendering()).getChannelData(0);
    };
    // share of energy above 2 kHz, brightness (spectral centroid) and peak
    const measure = (d) => {
      const N = 8192, x = d.slice(400, 400 + N); const spec = []; let hi = 0, all = 0, cen = 0, best = 0, f0 = 0;
      for (let f = 60; f < 9000; f += 20) { let re = 0, im = 0; const w = 2 * Math.PI * f / SR; for (let i = 0; i < N; i++) { const h = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); re += h * Math.cos(w * i); im += h * Math.sin(w * i); } const e = re * re + im * im; all += e; spec.push(Math.sqrt(e)); cen += e * f; if (f > 2000) hi += e; if (e > best) { best = e; f0 = f; } }
      last = spec; return { hi: +(100 * hi / all).toFixed(2), centroid: Math.round(cen / all), loudest: f0, peak: +d.reduce((a, v) => Math.max(a, Math.abs(v)), 0).toFixed(2) };
    };
    const out = {}, diff = [];
    for (let k = 1; k <= 28; k++) { const before = last; out['Kombo ' + k] = measure(await render(2, (s) => s.play(k))); if (k > 1) { let ab = 0, aa = 0, bb = 0; last.forEach((v, i) => { ab += v * before[i]; aa += v * v; bb += before[i] ** 2; }); diff.push({ k, v: 1 - ab / Math.sqrt(aa * bb) }); } }
    for (const k of ['draw', 'flip', 'miss', 'click', 'open', 'peak', 'spell', 'blitz', 'tick', 'win', 'lose', 'deal', 'fanfare', 'pop', 'crown']) out[k] = measure(await render(3, (s) => s[k]()));
    for (const k of [0, 4, 9]) out['Block ' + (k + 1)] = measure(await render(2, (s) => s.stone(k)));
    // 28 cards in a row, as in a perfect round
    const all = new Float32Array(SR * 15);
    for (let k = 1; k <= 28; k++) { const d = await render(2, (s) => s.play(k)); const at = Math.floor(SR * 0.45 * (k - 1)); for (let i = 0; i < d.length; i++) if (at + i < all.length) all[at + i] += d[i]; }
    return { out, diff, pcm: Array.from(all, (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)))) };
  });
  console.table(res.out);
  if (OUT) {
    const h = Buffer.alloc(44), data = Buffer.from(Int16Array.from(res.pcm).buffer);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
    fs.writeFileSync(`${OUT}/kombo-1-bis-28.wav`, Buffer.concat([h, data]));
  }
  const bad = OTHER ? [] : Object.entries(res.out).filter(([, m]) => m.hi > 3 || m.centroid > 1000 || m.peak > 1);
  await b.close();
  // neighbouring cards of a combo must differ clearly in their spectrum
  const same = OTHER ? [] : res.diff.filter((d) => d.v < 0.25);
  console.log('Unterschied zur vorigen Karte (0 = gleich, 1 = ganz anders):', res.diff.map((d) => d.v.toFixed(2)).join(' '));
  if (same.length) { console.error('KLINGT GLEICH: Kombo', same.map((d) => d.k).join(', ')); process.exit(1); }
  if (bad.length) { console.error('ZU SCHRILL ODER ZU LAUT:', bad.map(([k]) => k).join(', ')); process.exit(1); }
})();
