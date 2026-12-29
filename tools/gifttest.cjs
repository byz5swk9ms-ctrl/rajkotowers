// Helpers won with a level must survive: next level, app to the background or closed on the win screen, restart of the page.
// Start `python3 -m http.server 8765` in the repo first, then: NODE_PATH=$(npm root -g) node tools/gifttest.cjs
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://127.0.0.1:8765/?nosw';
const KEY = 'rajkotowers.v3', KINDS = ['joker', 'blitz', 'shuffle', 'undo'];
const WAYS = ['next', 'hide+next', 'map+hide', 'home+reload'];

(async () => {
  const b = await chromium.launch(); let bad = 0;
  const run = async (kind, way) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => { bad++; console.log('pageerror', e.message); });
    await p.goto(URL); await p.waitForFunction(() => window.__rt);
    const hide = () => p.evaluate(() => {
      for (const h of [true, false]) { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }
    });
    // win level 1 with one real last move, one joker was used in the level; the level hides `kind`
    await p.evaluate((k) => {
      const P = __rt.P(); P.name = 'Test'; P.seenHowto = true; P.gifts = { 0: { 1: k } };
      __rt.startLevel(1);
    }, kind);
    await p.waitForFunction(() => !__rt.B.T.busy);
    await p.click('#btn-joker');
    await p.evaluate(() => { const g = __rt.B.T.game; g.removed.fill(true); g.removed[0] = false; g.updateFaces(); });
    const before = await p.evaluate(() => ({ ...__rt.B.T.game.spells }));
    const pos = await p.evaluate(() => { const T = __rt.B.T, r = document.querySelector('#board').getBoundingClientRect(), s = T.G.tab[0]; return [r.left + s.x + T.G.cw / 2, r.top + s.y + T.G.ch / 2]; });
    await p.mouse.click(...pos); // the joker on the pile takes any card
    await p.waitForSelector('.reward.gift');
    if (way === 'hide+next') await hide();
    if (way === 'map+hide') { await p.click('[data-a=map]'); await hide(); }
    if (way === 'home+reload') { await p.click('[data-a=map]'); await p.evaluate(() => __rt.titleScreen()); await p.reload(); await p.waitForFunction(() => window.__rt); }
    if (way.endsWith('next')) await p.click('[data-a=next]'); else await p.evaluate(() => __rt.startLevel(2));
    await p.waitForFunction(() => !__rt.B.T.busy);
    const want = { ...before, [kind]: before[kind] + 1 };
    const got = await p.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, +document.querySelector('#n-' + k).textContent])), KINDS);
    const stored = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).spells, KEY);
    const ok = KINDS.every((k) => got[k] === want[k] && stored[k] === want[k]);
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', kind, way, ok ? '' : `want ${JSON.stringify(want)} got ${JSON.stringify(got)}`);
    await ctx.close();
  };
  const jobs = KINDS.flatMap((k) => WAYS.map((w) => [k, w]));
  await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await run(...jobs.shift()); }));
  await b.close();
  console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
})();
