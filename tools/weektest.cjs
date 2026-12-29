// Winner of the week on the daily challenge screen, against the local Firebase emulator (see mptest.cjs) and a server on :8765.
// NODE_PATH=$(npm root -g) node tools/weektest.cjs [screenshot folder]
const { chromium, devices } = require('playwright');
const U = 'http://127.0.0.1:8765/?nosw&emu', DB = 'http://127.0.0.1:9000', NS = '?ns=demo-rajkotowers-default-rtdb', DIR = process.argv[2];
// day -> { uid: [name, score] }
const DATA = {
  '2026-12-20': { u3: ['Tom', 9e6] }, // Sunday before: must not count
  '2026-12-21': { u1: ['Robi', 1e6], u2: ['Mia', 1.5e6] },
  '2026-12-24': { u1: ['Robert', 1.2e6] }, // the same player with a new name
  '2026-12-27': { u2: ['Mia', 0.5e6], u3: ['Tom', 1e5] },
  '2026-12-28': { u3: ['Maximilian Mustr', 23e6] }, // Monday after: counts for the next week
  '2027-02-01': { u1: ['Robert', 1e6], u2: ['Mia', 1.5e6] }, // before version 5.2.0: without player id
  '2027-02-03': { u1: ['Robert', 1e6, 'pidR'] }, // the same phone afterwards
  '2027-02-04': { u9: ['Robert', 0.5e6, 'pidR'] }, // and his new phone
  '2027-01-11': { u1: ['Robert', 1e6], u2: ['Mia', 1e6] }, // a draw
};
const CASES = [
  ['Dienstag', '2026-12-29T12:00', 'Robert', '2.200.000'],
  ['Sonntag kurz vor Schluss', '2027-01-03T23:58', 'Robert', '2.200.000'],
  ['Montag: neue Woche', '2027-01-04T00:01', 'Maximilian Mustr', '23.000.000'],
  ['Woche ohne Spieler', '2027-01-12T12:00', 'Letzte Woche hat niemand gespielt', ''],
  ['Gleichstand', '2027-01-20T12:00', 'Mia und Robert', '1.000.000'],
  ['Sommerzeit', '2027-04-01T12:00', 'Letzte Woche hat niemand gespielt', ''],
  ['mit und ohne Spieler-ID', '2027-02-09T12:00', 'Robert', '2.500.000'],
  ['ohne Internet', '2026-12-29T12:00', 'gerade keine Verbindung', ''],
];
(async () => {
  for (const [day, l] of Object.entries(DATA)) {
    const body = Object.fromEntries(Object.entries(l).map(([u, [n, s, p]]) => [u, { n, s, t: Date.parse(day), ...(p ? { p } : {}) }]));
    const r = await fetch(`${DB}/lb/daily-s2/${day}.json${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await r.text());
  }
  const b = await chromium.launch(); let bad = 0;
  await Promise.all(CASES.map(async ([title, now, who, pts], i) => {
    const off = title === 'ohne Internet';
    const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, timezoneId: 'Europe/Vienna', locale: 'de-AT' });
    await c.addInitScript(() => localStorage.setItem('rajkotowers.v3', JSON.stringify({ name: 'Test', seenHowto: true, settings: { sound: false, music: false } })));
    const p = await c.newPage();
    p.on('pageerror', (e) => { bad++; console.log('pageerror', title, e.message); });
    await p.clock.setFixedTime(new Date(now + ':00' + (now > '2027-03-28' ? '+02:00' : '+01:00')));
    if (off) await p.route(/:9099/, (r) => r.abort());
    await p.goto(U); await p.waitForFunction(() => window.__rt);
    await p.tap('[data-a=daily]');
    const h0 = await p.evaluate(() => document.querySelector('.dlg').offsetHeight);
    await p.waitForFunction(() => !/geladen/.test(document.querySelector('#weekwin').textContent), null, { timeout: 20000 }).catch(() => {});
    const text = await p.textContent('#weekwin'), h1 = await p.evaluate(() => document.querySelector('.dlg').offsetHeight);
    const ok = text.includes(who) && text.includes(pts) && h0 === h1;
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', title, '|', text, h0 === h1 ? '' : `Höhe ${h0} -> ${h1}`);
    if (DIR) { await p.waitForTimeout(500); await p.screenshot({ path: `${DIR}/woche-${i}.png` }); }
    await c.close();
  }));
  // a new name replaces the old one on the days already played, score and time stay
  const c = await b.newContext(), p = await c.newPage(), day = '2026-12-23';
  await c.addInitScript((d) => localStorage.getItem('rajkotowers.v3') || localStorage.setItem('rajkotowers.v3', JSON.stringify({ name: 'Alt', seenHowto: true, refill501: true, daily: { [d]: 777, '2026-12-24': 5 } })), day);
  await p.goto(U); await p.waitForFunction(() => window.__rt && __rt.net.online() && __rt.P().synced.daily);
  const uid = await p.evaluate(() => __rt.net.myUid()), path = `${DB}/lb/daily-s2/${day}/${uid}.json${NS}`, H = { Authorization: 'Bearer owner' };
  await fetch(path, { method: 'PUT', headers: H, body: JSON.stringify({ n: 'Alt', s: 777, t: 5 }) });
  await p.click('[data-a=settings]'); await p.click('[data-a=name]'); await p.fill('.inp', 'Neu'); await p.click('[data-a=ok]'); await p.waitForFunction(() => /^Neu/.test(__rt.P().synced.daily));
  const e = await (await fetch(path, { headers: H })).json(), none = await (await fetch(path.replace(day, '2026-12-24'), { headers: H })).json();
  const good = e.n === 'Neu' && e.s === 777 && e.t === 5 && e.p && none === null; if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', 'Namensänderung bei gespielten Dailies', JSON.stringify(e), none);
  await b.close();
  console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
})();
