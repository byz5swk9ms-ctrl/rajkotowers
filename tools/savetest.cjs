// Backup, restoring on a new phone, admin area and database rules, against the local Firebase emulator (see mptest.cjs) and a server on :8765.
// NODE_PATH=$(npm root -g) node tools/savetest.cjs [screenshot folder]
const { chromium, devices } = require('playwright');
const U = 'http://127.0.0.1:8765/?nosw&emu', DB = 'http://127.0.0.1:9000', NS = 'ns=demo-rajkotowers-default-rtdb', DIR = process.argv[2];
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts', MAIL = 'admin.rajko@rajkotowers.firebaseapp.com', PW = 'nur-fuer-den-test';
let bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t); };
const post = (u, b) => fetch(`${u}?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
const db = (method, path, token, body) => fetch(`${DB}/${path}.json?${NS}${token && token !== 'owner' ? `&auth=${token}` : ''}`, { method, headers: token === 'owner' ? { Authorization: 'Bearer owner' } : {}, body: body && JSON.stringify(body) });
const NOW = { '.sv': 'timestamp' }, K0 = { joker: 0, blitz: 0, shuffle: 0, undo: 0 };

(async () => {
  for (const p of ['codes', 'saves', 'gifts', 'log', 'lb']) await db('DELETE', p, 'owner');
  await post(`${AUTH}:signUp`, { email: MAIL, password: PW, returnSecureToken: true });
  const adm = (await post(`${AUTH}:signInWithPassword`, { email: MAIL, password: PW, returnSecureToken: true })).idToken;
  const anon = (await post(`${AUTH}:signUp`, { returnSecureToken: true })).idToken;
  const other = (await post(`${AUTH}:signUp`, { email: `x${Date.now()}@example.com`, password: PW, returnSecureToken: true })).idToken;

  // ---- rules
  const C = 'DRACHE-AAAA-2222', yes = async (t, r) => ok((await r).ok, t), no = async (t, r) => { const x = await r; ok(x.status === 401 || x.status === 403 || x.status === 400, `${t} (${x.status})`); };
  await yes('Spieler sichert', db('PATCH', '', anon, { [`codes/${C}`]: { n: 'Mia', l: 3, s: 5, w: 0, dev: 'd1', t: NOW }, [`saves/${C}`]: { d: '{}', t: NOW } }));
  await yes('mit Code lesbar', db('GET', `saves/${C}`, anon));
  for (const [who, tok] of [['ohne Anmeldung', null], ['Spieler', anon], ['fremdes Konto', other]]) {
    for (const p of ['codes', 'saves', 'gifts', ...(tok ? [] : ['log']), '']) await no(`${who}: Liste ${p || 'von allem'} gesperrt`, db('GET', p, tok));
    await no(`${who}: kann nichts schenken`, db('PATCH', '', tok, { [`gifts/${C}/x`]: { ...K0, joker: 5 }, 'log/x': { ...K0, joker: 5, n: 'Mia', c: 1, t: NOW } }));
  }
  await no('ohne Anmeldung kein Spielstand', db('GET', `saves/${C}`, null));
  await no('Spieler kann Code nicht löschen', db('DELETE', `codes/${C}`, anon));
  await no('kein erfundener Code', db('PUT', 'codes/abc', anon, { n: 'x', dev: 'd', t: NOW }));
  await yes('Admin sieht Codes', db('GET', 'codes', adm));
  await no('Admin: kein Geschenk ohne Protokoll', db('PUT', `gifts/${C}/g1`, adm, { ...K0, joker: 2 }));
  await no('Admin: Protokoll mit anderer Zahl', db('PATCH', '', adm, { [`gifts/${C}/g1`]: { ...K0, joker: 9 }, 'log/g1': { ...K0, joker: 1, n: 'Mia', c: 1, t: NOW } }));
  await no('Admin: Protokoll zurückdatieren', db('PATCH', '', adm, { [`gifts/${C}/g1`]: { ...K0, joker: 2 }, 'log/g1': { ...K0, joker: 2, n: 'Mia', c: 1, t: 5 } }));
  await yes('Admin schenkt mit Protokoll', db('PATCH', '', adm, { [`gifts/${C}/g1`]: { ...K0, joker: 2 }, 'log/g1': { ...K0, joker: 2, n: 'Mia', c: 1, t: NOW } }));
  await no('Admin: Protokoll ändern', db('PATCH', 'log/g1', adm, { joker: 1 }));
  await no('Admin: Protokoll löschen', db('DELETE', 'log/g1', adm));
  for (const p of ['codes', 'saves', 'gifts', 'log']) await db('DELETE', p, 'owner');

  // ---- app
  const b = await chromium.launch(), PROFILE = { seenHowto: true, refill501: true, settings: { sound: false, music: false } };
  const phone = async (name, over = {}) => {
    const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'de-AT', timezoneId: 'Europe/Vienna' });
    await c.addInitScript((o) => { if (!localStorage.getItem('rajkotowers.v3')) localStorage.setItem('rajkotowers.v3', JSON.stringify(o)); }, { ...PROFILE, name, ...over });
    const p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('pageerror', name, e.message); });
    await p.goto(U); await p.waitForFunction(() => window.__rt && __rt.net.online()); return p;
  };
  const shot = async (p, n) => { if (DIR) { await p.waitForTimeout(400); await p.screenshot({ path: `${DIR}/${n}.png` }); } };
  const prof = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('rajkotowers.v3')));
  const saved = (p) => p.waitForFunction(() => { const x = __rt.P().bak; return x && x.t; }, null, { timeout: 15000 });
  const lv = { unlocked: 13, stars: { 1: 3, 2: 2, 12: 1 }, best: { 1: 500000, 2: 400000, 12: 900000 }, spells: { joker: 6, blitz: 5, shuffle: 5, undo: 7 }, stats: { played: 20, won: 12, mpWins: 11, mpMatches: 14, mpBest: 7e6 } };
  const [r, m, fresh] = await Promise.all([phone('Robert', lv), phone('Mia', { unlocked: 4, stars: { 1: 2 }, best: { 1: 300000 }, stats: { played: 5, won: 3 } }), phone('Neu')]);
  await Promise.all([saved(r), saved(m)]);
  ok(!(await prof(fresh)).bak, 'ohne gespieltes Level kein Code');
  await r.tap('[data-a=settings]'); await shot(r, 'einstellungen');
  await r.tap('[data-a=bak]'); await r.waitForSelector('.code'); await shot(r, 'code');
  const code = (await r.textContent('.code')).trim(), s0 = await prof(r);
  ok(/^[A-Z]{4,8}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code) && s0.bak.code === code, 'Code wird angezeigt');
  await r.waitForTimeout(1500);

  // new phone: typing mistakes, then restored
  const n = await phone('');
  await n.tap('[data-a=settings]'); await n.tap('[data-a=restore]');
  const enter = async (t) => { await n.fill('#bakcode', t); await n.tap('[data-a=ok]'); };
  await enter('hallo'); ok(/stimmt nicht/.test(await n.textContent('.err')), 'falsche Eingabe');
  await enter('WOLF-2222-3333'); await n.waitForSelector('.err:not(:empty)'); ok(/keinen Spielstand/.test(await n.textContent('.err')), 'unbekannter Code');
  await shot(n, 'wiederherstellen');
  await enter(code.toLowerCase().replace(/-/g, ' ')); await n.waitForSelector('[data-a=yes]'); await shot(n, 'gefunden');
  await Promise.all([n.waitForNavigation(), n.tap('[data-a=yes]')]); await n.waitForFunction(() => window.__rt && __rt.net.online());
  const s1 = await prof(n);
  ok(['name', 'unlocked', 'pid'].every((k) => s1[k] === s0[k]) && ['stars', 'best', 'spells', 'stats', 'got'].every((k) => JSON.stringify(s1[k]) === JSON.stringify(s0[k])), 'neues Handy hat denselben Spielstand');
  ok(s1.bak.code === code && s1.bak.dev !== s0.bak.dev, 'Code gehört jetzt dem neuen Handy');
  await n.waitForTimeout(3000);
  const board = await n.evaluate(async () => ({ t: await __rt.net.totalScores(30), mp: await __rt.net.topScores('mp', 'best') }));
  ok(board.t.filter((x) => x.n === 'Robert').length === 1 && board.t.find((x) => x.n === 'Robert').s === 1800000, 'nur einmal in der Bestenliste');
  ok(board.mp.filter((x) => x.n === 'Robert').length === 1 && board.mp[0].w === 11, 'nur einmal in der Multiplayer-Liste');
  // old phone goes on: must not overwrite the new one's backup
  await r.evaluate(async () => { const P = __rt.P(); P.unlocked = 14; await __rt.backup.now(); });
  const s2 = await prof(r), store = JSON.parse((await (await db('GET', `saves/${code}`, 'owner')).json()).d);
  ok(s2.bak.code !== code && store.unlocked === 13, 'altes Handy bekommt einen neuen Code und überschreibt nichts');

  // admin on Mia's phone, with a level of her own still open
  await n.evaluate(() => __rt.startLevel(13)); await n.waitForFunction(() => !__rt.B.T.busy && !__rt.B.T.paused);
  await n.tap('#stock-count', { force: true }).catch(() => {}); await n.evaluate(() => { __rt.B.T.game.push(); });
  await n.tap('#btn-menu'); await n.tap('[data-a=home]'); const uid = await m.evaluate(() => __rt.net.myUid());
  const login = async (u, w) => { await m.fill('[name=username]', u); await m.fill('[name=password]', w); await m.tap('#admform .primary'); };
  await m.tap('[data-a=settings]'); await m.tap('[data-a=admin]'); await login('Admin.Rajko', 'falsch123');
  await m.waitForSelector('.err:not(:empty)'); ok(/stimmt nicht/.test(await m.textContent('.err')), 'falsches Passwort'); await shot(m, 'login');
  await login('admin.rajko', PW); await m.waitForSelector('.aplayer');
  ok(await m.locator('.aplayer').count() === 3 && (await m.textContent('.adm')).includes(code), 'Admin sieht alle Codes'); await shot(m, 'admin');
  const plus = (k, x) => Promise.resolve().then(async () => { for (let i = 0; i < x; i++) await m.tap(`.steps [data-k=${k}][data-d="1"]`); });
  await m.locator('.aplayer', { hasText: code }).locator('[data-gift]').tap(); await plus('joker', 2); await plus('undo', 1); await shot(m, 'schenken'); await m.tap('[data-a=ok]');
  await n.waitForFunction(() => /Geschenk/.test(document.querySelector('#toast').textContent), null, { timeout: 10000 }); await shot(n, 'geschenk');
  let g = await n.evaluate(() => ({ s: __rt.P().spells, c: __rt.P().current.game.spells, t: __rt.B.T.game.spells, h: JSON.parse(__rt.P().current.game.history.at(-1)).spells }));
  ok([g.s, g.c, g.t, g.h].every((x) => x.joker === 8 && x.undo === 8 && x.blitz === 5), `Geschenk ist da, auch im offenen Level ${JSON.stringify(g)}`);
  await n.reload(); await n.waitForFunction(() => window.__rt && __rt.net.online()); await n.waitForTimeout(1500);
  ok((await prof(n)).spells.joker === 8, 'nur einmal, auch nach Neustart');
  await n.evaluate(() => { const P = __rt.P(); __rt.startLevel(13, P.current.game); }); await n.waitForTimeout(800);
  ok(await n.textContent('#n-joker') === '8', 'im offenen Level nutzbar');
  await m.waitForSelector('.aplayer'); await m.tap('#giftall'); await plus('blitz', 1); await m.tap('[data-a=ok]'); await m.waitForSelector('.aplayer'); await m.waitForTimeout(800);
  await m.tap('[data-a=log]'); ok(/Alle[\s\S]*3 Spieler[\s\S]*1 Blitz[\s\S]*Robert[\s\S]*2 Joker, 1 Zurück/.test(await m.textContent('.adm .scroll')), 'Protokoll'); await m.waitForTimeout(2500); await shot(m, 'protokoll');
  ok(await m.evaluate(() => __rt.net.myUid()) === uid, 'Admin-Handy behält seine eigene Spieler-ID');
  await m.tap('[data-a=out]'); await m.tap('[data-a=admin]'); ok(await m.locator('#admform').count() === 1, 'abgemeldet');
  await m.tap('[data-a=log]'); await m.waitForSelector('.publog .alog'); const pub = await m.textContent('.publog');
  ok(/Alle[\s\S]*1 Blitz[\s\S]*Robert[\s\S]*2 Joker/.test(pub) && !/-[A-Z2-9]{4}-/.test(pub), 'Protokoll für alle sichtbar, ohne Codes'); await m.waitForTimeout(2500); await shot(m, 'protokoll-alle'); await m.tap('[data-a=ok]');
  await m.tap('[data-a=back]'); await m.evaluate(() => { document.querySelector('.admlink').scrollIntoView({ block: 'end' }); }); await shot(m, 'einstellungen-unten'); await m.tap('[data-a=back]'); await m.waitForFunction(() => __rt.P().spells.blitz === 4); ok(true, 'Geschenk an alle kommt auch beim Admin selbst an');
  await b.close();
  console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
