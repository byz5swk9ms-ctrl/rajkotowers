// Level map opens at the current world, time of the daily challenge, free hints only in level 1, manual.
// Start `python3 -m http.server 8765` in the repo first, then: NODE_PATH=$(npm root -g) node tools/uitest.cjs
const { chromium, devices } = require('playwright');
const U = 'http://127.0.0.1:8765/?nosw';
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const check = (ok, ...t) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...t); };
  const page = async (profile, dev = 'iPhone 13', day = null) => {
    const c = await b.newContext({ ...devices[dev], defaultBrowserType: undefined, timezoneId: 'Europe/Vienna', locale: 'de-AT' });
    await c.addInitScript((o) => localStorage.getItem('rajkotowers.v3') || localStorage.setItem('rajkotowers.v3', JSON.stringify({ name: 'Test', seenHowto: true, refill501: true, settings: { sound: false, music: false, autohint: false }, ...o })), profile);
    const p = await c.newPage();
    p.on('pageerror', (e) => check(false, 'pageerror', e.message));
    if (day) await p.clock.install({ time: new Date(day + 'T12:00:00+01:00') });
    await p.goto(U); await p.waitForFunction(() => window.__rt);
    return p;
  };
  // the world in the middle of the list
  const middle = (p) => p.evaluate(() => { const s = document.querySelector('.scroll').getBoundingClientRect(), m = s.top + s.height / 2;
    const all = [...document.querySelectorAll('.world')].map((w, i) => [i + 1, w.getBoundingClientRect()]).filter(([, q]) => q.top >= s.top - 1 && q.bottom <= s.bottom + 1);
    return all.length ? all.sort((x, y) => Math.abs(x[1].top + x[1].height / 2 - m) - Math.abs(y[1].top + y[1].height / 2 - m))[0][0] : 0; });
  const jobs = [];
  for (const dev of ['iPhone 13', 'iPhone 13 landscape']) for (const [unlocked, old, world] of [[195, 0, 20], [195, 3, 20], [150, 0, 15], [200, 12, 20], [201, 0, 21]]) jobs.push(async () => {
    const p = await page({ unlocked }, dev);
    if (old) { await p.evaluate((n) => __rt.startLevel(n), old); await p.waitForTimeout(1400); await p.evaluate(() => __rt.titleScreen()); }
    await p.tap('[data-a=map]'); await p.waitForTimeout(600);
    const w = await middle(p); check(w === world, dev, `Level ${unlocked}${old ? `, Level ${old} offen` : ''}: Welt ${w}`);
    if (old) { // from the pause of the old level its own world
      await p.tap('[data-a=play]'); await p.waitForTimeout(300); await p.tap('#btn-menu'); await p.tap('[data-a=map]'); await p.waitForTimeout(600);
      const own = await p.evaluate((n) => { const s = document.querySelector('.scroll').getBoundingClientRect(), q = document.querySelector(`.lv[data-l="${n}"]`).getBoundingClientRect(); return q.top >= s.top && q.bottom <= s.bottom; }, old);
      check(own, dev, `aus der Pause von Level ${old}`);
    }
    await p.context().close();
  });
  for (const [day, sec] of [['2026-12-29', 110], ['2026-12-30', 90], ['2027-01-15', 90]]) jobs.push(async () => {
    const p = await page({}, 'iPhone 13', day);
    await p.tap('[data-a=daily]'); const text = await p.textContent('.facts');
    await p.tap('[data-a=go]'); await p.clock.runFor(1500);
    const [limit, left] = await p.evaluate(() => [__rt.B.T.game.timeLimit, __rt.B.T.game.timeLeft]);
    check(text.includes(`${sec} Sekunden`) && limit === sec && left > sec - 3, 'Daily', day, limit);
    await p.clock.runFor((sec - 4) * 1000); const before = await p.evaluate(() => __rt.B.T.ended);
    await p.clock.runFor(5000); check(!before && await p.evaluate(() => __rt.B.T.ended), 'Daily', day, 'endet nach der Zeit');
    await p.context().close();
  });
  for (const n of [1, 2, 3]) jobs.push(async () => {
    const p = await page({ unlocked: 5 }, 'iPhone 13', '2026-12-29');
    await p.evaluate((k) => __rt.startLevel(k), n); await p.clock.runFor(8000);
    const hint = await p.evaluate(() => !!document.querySelector('.hint, .stockhint'));
    check(hint === (n === 1), `Level ${n}: Tipp von allein`, hint);
    await p.context().close();
  });
  jobs.push(async () => { // a new player sees the manual once, then the round goes on
    const p = await page({ seenHowto: false }); await p.tap('[data-a=map]'); await p.tap('[data-a=play]'); await p.waitForSelector('.howto');
    const pages = []; for (let i = 0; i < 4; i++) { pages.push(await p.textContent('.howto h4')); await p.tap('[data-a=next]'); }
    check(await p.evaluate(() => !__rt.B.T.paused && document.querySelector('#overlay').classList.contains('hidden')), 'Anleitung beim ersten Start', pages.join(', '));
    await p.evaluate(() => __rt.titleScreen()); await p.tap('[data-a=settings]');
    check(!/Tipps/.test(await p.textContent('.set')), 'Einstellungen ohne Tipps'); await p.context().close();
  });
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
  await b.close();
  console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
})();
