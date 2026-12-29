// Multiplayer end to end against the local Firebase emulator (database + auth, project demo-rajkotowers) and a server on :8765.
// node tools/mptest.cjs <players> <scenario> [screenshot folder]
// scenarios: ready (everybody presses ready) | timer (nobody does) | host (the host disappears in round 2) | reload
//   watch (3+ players: eliminated players spectate, the table must match move by move; whoever is still in can not)
//   leave (one player leaves in round 3: a notice, with 2 players the question whether to go on alone) | stop (the same, answer: end the match)
//   final (the winner ends the match in round 10) | blip (one is ready, the other one loses the connection for a moment)
const { chromium, devices } = require('playwright');
const N = +(process.argv[2] || 2), SC = process.argv[3] || 'ready', DIR = process.argv[4];
const ROUNDS = SC === 'timer' ? 3 : SC === 'blip' ? 1 : 10;
const U = 'http://127.0.0.1:8765/?nosw&emu', LOB = `t${SC}${Date.now() % 1e6}`;
const NAMES = ['Robert', 'Mia', 'Tom', 'Ana', 'Leo', 'Eva', 'Max', 'Ida', 'Ben', 'Zoe'];
const fail = (m) => { console.error('FEHLER', SC, m); process.exit(1); };
(async () => {
  const b = await chromium.launch(), errs = [], P = [], gaps = [];
  for (let i = 0; i < N; i++) {
    const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 });
    await c.addInitScript(`if(!localStorage.getItem('rajkotowers.v3'))localStorage.setItem('rajkotowers.v3',JSON.stringify({name:'${NAMES[i]}',seenHowto:true,settings:{sound:false,music:false,fx:false}}))`);
    const p = await c.newPage(); P.push(p); p.nm = NAMES[i];
    p.on('pageerror', (e) => errs.push(NAMES[i] + ' ' + e));
    p.on('console', (m) => { if (/warn|error/.test(m.type()) && !/ERR_|WebSocket/.test(m.text())) errs.push(NAMES[i] + ' ' + m.text().slice(0, 200)); });
  }
  const shot = (p, n) => (DIR ? p.screenshot({ path: `${DIR}/mp-${SC}-${n}.png` }) : null);
  const st = (p) => p.evaluate(() => __rt.MP_state());
  await P[0].goto(U); await P[0].tap('[data-a=mp]'); await P[0].tap('[data-a=create]'); await P[0].fill('.inp', LOB); await P[0].tap('[data-a=ok]'); await P[0].waitForSelector('.lobby');
  for (const p of P.slice(1)) {
    if (p === P[1] && SC === 'ready') { // with one tap instead of the link
      await p.goto(U); await p.tap('[data-a=mp]'); await p.tap('[data-a=join]'); await p.waitForSelector('#quickjoin'); await p.waitForTimeout(400); await shot(p, 'join');
      if (!(await p.textContent('#quickjoin')).includes(LOB)) fail('letzte Lobby fehlt'); await p.tap('#quickjoin');
    } else await p.goto(`${U}&lobby=${LOB}`);
    await p.waitForSelector('.lobby');
  }
  await P[0].waitForTimeout(400); await shot(P[0], 'lobby');
  for (const p of P) await p.tap('#btn-ready');
  let alive = P.slice(), lastEnd = 0, watched = 0, shown = false;
  for (let r = 1; r <= ROUNDS; r++) {
    let act = [];
    await Promise.all(alive.map((p) => p.waitForFunction((k) => { const s = __rt.MP_state(); return s === `game-${k}` || s === `wait-${k}` || s === `watch-${k}`; }, r, { timeout: 25000 }).catch(async () => fail(`Runde ${r} startet nicht bei ${p.nm}: ${await st(p)} ${errs.slice(-2)}`))));
    for (const p of alive) if (await st(p) === `game-${r}`) act.push(p);
    await Promise.all(act.map((p) => p.waitForFunction(() => !__rt.B.T.paused && !__rt.B.T.busy, null, { timeout: 15000 })));
    if (lastEnd) gaps.push(((Date.now() - lastEnd) / 1000).toFixed(1));
    // everybody spams emojis, the reason for the old bug
    if (SC === 'final' && r === 10) { await act[0].waitForSelector('#btn-fin:not(.hidden)'); await shot(act[0], 'round10'); await act[0].tap('#btn-fin'); await act[0].waitForTimeout(400); await shot(act[0], 'stop'); await act[0].tap('[data-a=fin]'); break; }
    await Promise.all(act.map(async (p) => { await p.tap('#btn-emo'); await p.tap('#emopop [data-e]'); }));
    // smileys float for everybody, also for those who are still playing
    if (r === 1) await Promise.all(act.map((p) => p.waitForSelector('.emobubble.game', { state: 'attached', timeout: 3000 }).catch(() => fail('Smiley schwebt nicht bei ' + p.nm))));
    if (SC === 'reload' && r === 2) { await act[1].reload(); await act[1].waitForFunction(() => __rt.MP_state() === 'game-2', null, { timeout: 10000 }).catch(() => fail('kommt nach Neuladen nicht zurück')); }
    // eliminated players choose somebody to watch; from the next round on the choice is kept
    const outs = SC === 'watch' ? alive.filter((p) => !act.includes(p)) : [];
    const target = act[act.length - 1];
    for (const p of outs) {
      if (!(await p.evaluate(() => __rt.MP_state().startsWith('watch')))) await p.tap(`.lrow[data-watch]:has-text("${target.nm}")`);
      else if ((await p.textContent('#h-label')) !== target.nm) await p.tap(`#watchbar button:has-text("${target.nm}")`);
      await p.waitForFunction((n) => document.querySelector('#h-label').textContent === n, target.nm, { timeout: 5000 }).catch(() => fail('kein Zuschauen bei ' + p.nm));
    }
    // real taps on cards
    await Promise.all(act.map(async (p, i) => { for (let k = 0; k < 5 + i * 2; k++) {
      const xy = await p.evaluate(() => { const B = __rt.B, g = B.T.game, G = B.T.G, R = document.getElementById('stage').getBoundingClientRect(), pl = g.playable(); if (B.T.ended) return null;
        return pl.length ? [G.tab[pl[0]].x + G.cw / 2 + R.left, G.tab[pl[0]].y + G.ch * 0.85 + R.top] : [G.stock.x + 20 + R.left, G.stock.y + 30 + R.top]; });
      if (xy) await p.touchscreen.tap(xy[0], xy[1]); await p.waitForTimeout(90); } }));
    if (r === 1) await shot(act[0], 'game');
    // three messages in a row: never more than two, and no card is covered
    if (SC === 'ready' && r === 2) for (const p of act) {
      const v = await p.evaluate(async (from) => {
        const l = __rt.MP, B = __rt.B; for (const t of ['Robi ist der Krasseste', 'Gleich hole ich euch alle ein, wartet nur ab, ihr Loser', '🇮🇱']) l.testSay(from, t);
        await new Promise((s) => setTimeout(s, 450));
        const y = B.T.G.tabY + document.getElementById('stage').getBoundingClientRect().top, e = [...document.querySelectorAll('#says .say')].map((x) => x.getBoundingClientRect().bottom);
        return { n: e.length, ok: e.every((b) => b <= y) };
      }, NAMES[0]);
      if (v.n < 1 || v.n > 2 || !v.ok) fail('Nachrichten im Spiel: ' + JSON.stringify(v)); if (p === act[0]) await shot(p, 'says');
      const low = await p.evaluate(async (from) => { // smileys come from below and never reach the towers
        document.querySelectorAll('.emobubble').forEach((x) => x.remove());
        const G = __rt.B.T.G, y = Math.max(...G.tab.map((t) => t.y)) + G.ch + document.getElementById('stage').getBoundingClientRect().top; let top = 1e9, first = 0;
        __rt.MP.testEmoji(from, '😎'); const el = document.querySelector('.emobubble');
        const c = G.piles[0], q = el.getBoundingClientRect(), beside = q.right <= c.x + 6 || q.left >= c.x + G.cw * G.ps - 6; // the open card stays readable
        for (const t0 = Date.now(); Date.now() - t0 < 2300;) { const b = el.getBoundingClientRect(); first = first || b.top; top = Math.min(top, b.top); await new Promise((s) => setTimeout(s, 50)); }
        return { beside, up: first - top, free: top - y, says: document.querySelectorAll('#says .say b').length && [...document.querySelectorAll('#says .say b')].some((x) => x.textContent === '😎') };
      }, NAMES[0]);
      if (!low.beside || low.up < 40 || low.free < 0 || low.says) fail('Smiley im Spiel: ' + JSON.stringify(low));
    }
    if (SC === 'host' && r === 2) { await alive[0].context().close(); alive = alive.slice(1); act = act.slice(1); }
    if ((SC === 'leave' || SC === 'stop') && r === 3) { await act[1].evaluate(() => __rt.MP.menu()); await act[1].tap('[data-a=leave]'); await act[1].tap('[data-a=yes]'); alive = alive.filter((p) => p !== act[1]); act = act.filter((p) => alive.includes(p));
      if (alive.length > 1) { await act[0].waitForSelector('#notice', { timeout: 5000 }); await act[0].waitForTimeout(400); await shot(act[0], 'notice'); }
      else { // the clock stands still until there is an answer
        await act[0].waitForSelector('.soloask', { timeout: 5000 }); await act[0].waitForTimeout(3000); await shot(act[0], 'ask');
        const t = await act[0].evaluate(() => __rt.B.T.game.elapsed);
        if (SC === 'stop') { await act[0].tap('[data-a=fin]'); break; }
        await act[0].tap('[data-a=go]'); await act[0].waitForFunction(() => !__rt.B.T.paused && document.querySelector('#overlay').classList.contains('hidden'), null, { timeout: 5000 }).catch(() => fail('geht allein nicht weiter'));
        const d = await act[0].evaluate(() => __rt.B.T.game.elapsed) - t; if (d < 0 || d > 1.6) fail('Uhr lief während der Frage weiter: ' + d);
      } }
    await act[0].evaluate(() => __rt.B.end('stuck'));
    if (SC === 'watch') {
      if (act.length > 1) { await act[0].waitForSelector('.board', { timeout: 5000 }); if (await act[0].$('.lrow[data-watch]')) fail('Zuschauen möglich, obwohl noch im Spiel'); }
      const viewers = outs;
      const state = (p) => p.evaluate(() => { const g = __rt.B.T.game; return JSON.stringify([g.removed, g.faceUp, g.piles, g.stock, g.score, g.streak]); });
      // a few more moves (also a wrong click) while they are watching
      if (target !== act[0]) await target.evaluate(async () => { const B = __rt.B, G = B.T.G, R = document.getElementById('stage').getBoundingClientRect();
        for (let k = 0; k < 6; k++) { const g = B.T.game; let i = g.playable()[0];
          if (k === 2) { const bad = [...Array(28).keys()].find((x) => g.isExposed(x) && !g.canPlay(x)); if (bad !== undefined) i = bad; }
          const [x, y] = i === undefined ? [G.stock.x + 20, G.stock.y + 30] : [G.tab[i].x + G.cw / 2, G.tab[i].y + G.ch * 0.85];
          document.getElementById('board').dispatchEvent(new PointerEvent('pointerdown', { clientX: x + R.left, clientY: y + R.top, bubbles: true })); await new Promise((s) => setTimeout(s, 150)); } });
      if (target !== act[0]) for (const v of viewers) { const want = await state(target); let got; for (let k = 0; k < 40 && got !== want; k++) { got = await state(v); await v.waitForTimeout(120); } if (got !== want) fail(`Runde ${r}: ${v.nm} sieht einen anderen Tisch als ${target.nm}`); watched++; }
      const v = viewers[0];
      if (v && target !== act[0]) {
        const before = await state(v), xy = await v.evaluate(() => { const G = __rt.B.T.G; return [G.stock.x + 20, G.stock.y + 30]; }); await v.touchscreen.tap(...xy); if (await state(v) !== before) fail('Zuschauer kann mitspielen');
        await v.tap('#btn-emo'); await v.waitForTimeout(300); if ([1, 9].includes(r)) await shot(v, 'watch' + r); await v.tap('#emopop [data-q=robi]'); await target.waitForSelector('.say'); if (r === 3) { await target.waitForTimeout(400); await shot(target, 'say-game'); await shot(v, 'watching'); }
        await v.tap('#btn-emo'); await v.waitForTimeout(700); await v.fill('.sayform .inp', 'Zuschauer <b>grüßt</b>'); await v.tap('.sayform .btn'); await target.waitForSelector('.say b:has-text("Zuschauer <b>grüßt</b>")', { timeout: 4000 }).catch(() => fail('Text kommt nicht an'));
      }
    }
    if (act.length > 1) { await act[0].waitForSelector('.board', { timeout: 5000 }); await act[0].tap('.emorow button'); if (r === 1) { await act[0].waitForTimeout(600); await shot(act[0], 'wait'); }
      // the waiting screen must not be rebuilt all the time (the "hanging" of the old version)
      const n = await act[0].evaluate(() => new Promise((res) => { let k = 0; const o = new MutationObserver(() => k++); o.observe(document.getElementById('overlay'), { childList: true }); setTimeout(() => { o.disconnect(); res(k); }, 1500); }));
      if (n > 1) fail(`Wartebildschirm ${n}x neu aufgebaut`); }
    // whoever is typing keeps the text field, the text and the focus (keyboard) while the last player finishes
    const typed = act.length > 1 && [1, 3, 4].includes(r);
    if (typed) await act[0].evaluate(() => { const i = document.querySelector('.sayform .inp'); i.focus(); i.dataset.same = '1'; window.__blur = 0; i.addEventListener('blur', () => window.__blur++); }).then(() => act[0].keyboard.type('Halb getip'));
    for (const p of act.slice(1)) await p.evaluate(() => __rt.B.end('stuck'));
    lastEnd = Date.now();
    await Promise.all(alive.map((p) => p.waitForFunction((k) => __rt.MP_state() === `results-${k}`, r, { timeout: 25000 }).catch(async () => fail(`keine Rangliste ${r} bei ${p.nm}: ${await st(p)}`))));
    lastEnd = Date.now();
    if (typed) {
      await act[0].keyboard.type('pter Text');
      const t = await act[0].evaluate(() => { const i = document.querySelector('.sayform .inp'); return [document.activeElement === i, i.dataset.same, window.__blur, i.value].join('|'); });
      if (t !== 'true|1|0|Halb getippter Text') fail('Tippen unterbrochen: ' + t);
      await act[0].fill('.sayform .inp', '');
    }
    if (SC === 'blip') {
      await P[0].waitForTimeout(800); await P[0].tap('#btn-next'); await P[1].evaluate(() => { const n = __rt.net; n.offline(); setTimeout(() => n.reconnect(), 2500); });
      await P[0].waitForFunction(() => __rt.MP_state() === 'game-2', null, { timeout: 20000 }).catch(() => fail('Runde 2 startet nicht'));
      const t = (Date.now() - lastEnd) / 1000; if (t < 9) fail(`Runde beginnt nach ${t} s, obwohl nicht alle bereit sind`);
      console.log('OK blip', t); return b.close();
    }
    const tot = await Promise.all(alive.map((p) => p.$$eval('.lrow .lpt b', (e) => e.map((x) => x.dataset.v).join(' '))));
    if (new Set(tot).size !== 1) fail('Ranglisten verschieden: ' + tot.join(' | '));
    // up to four players are always completely visible, just like the text field at the bottom
    for (const p of alive) {
      const v = await p.evaluate(() => { const b = document.querySelector('.board').getBoundingClientRect(), i = document.querySelector('.sayform').getBoundingClientRect(), d = document.querySelector('.dlg');
        const rows = [...document.querySelectorAll('.lrow')], seen = rows.filter((e) => { const x = e.getBoundingClientRect(); return x.top >= b.top - 2 && x.bottom <= b.bottom + 2; }).length; return { n: rows.length, seen, form: i.bottom <= innerHeight, scroll: d.scrollHeight - d.clientHeight }; });
      if ((v.n <= 4 && v.seen < v.n) || !v.form || v.scroll > 1) fail('Zwischenstand passt nicht auf den Bildschirm: ' + JSON.stringify(v));
    }
    await alive[0].tap('.emorow button');
    await alive[alive.length - 1].tap('.sayrow [data-q=king]');
    if (r === 1) { const q = alive[alive.length - 1]; await q.waitForTimeout(950); await q.fill('.sayform .inp', 'Gleich hole ich euch alle ein, wartet nur ab'); await q.tap('.sayform .btn'); await alive[0].waitForSelector('.say.long', { timeout: 4000 }).catch(() => fail('Text kommt nicht an')); await alive[0].waitForTimeout(500); await shot(alive[0], 'text'); }
    if (SC === 'watch') { await alive[0].waitForSelector('.say'); await alive[0].waitForTimeout(300); for (const p of alive) if (await p.$('.lrow[data-watch]')) { await shot(p, 'out' + r); break; } }
    if (SC === 'timer') { if (r === 1) { await alive[0].waitForTimeout(700); await shot(alive[0], 'results'); } if (r === ROUNDS) break; continue; }
    await alive[0].waitForTimeout(800);
    if (DIR && !shown && await alive[0].$('.lrow.danger')) { shown = true; await alive[0].evaluate(() => { document.querySelector('.dlg').scrollTop = 0; }); await shot(alive[0], 'danger'); await alive[0].setViewportSize({ width: 844, height: 390 }); await alive[0].waitForTimeout(300); await shot(alive[0], 'danger-quer'); await alive[0].setViewportSize({ width: 390, height: 664 }); }
    if (r === 9 || (r === 2 && SC === 'ready') || (r === 4 && SC === 'leave')) { for (const [k, p] of alive.entries()) if (k < 3) await shot(p, `results${r}-${k}`); }
    for (const p of alive) { const btn = await p.$('#btn-next:not([disabled]):not(.hidden)'); if (btn) await btn.tap().catch(() => {}); if (p === alive[0] && [1, 5].includes(r)) { await p.waitForTimeout(150); await shot(p, 'ready' + r); } }
  }
  if (SC !== 'timer') {
    await Promise.all(alive.map((p) => p.waitForSelector('.winner', { timeout: 20000 }).catch(() => fail('keine Siegerehrung bei ' + p.nm))));
    await alive[0].waitForTimeout(3200); await shot(alive[0], 'final');
    if (SC === 'stop' || SC === 'final') {
      const s = await P[0].evaluate(() => ({ ...__rt.P().stats })), place = await alive[0].textContent('.fin h2');
      const wins = await Promise.all(alive.map((p) => p.evaluate(() => __rt.P().stats.mpWins))); if (wins.reduce((a, x) => a + x, 0) !== 1) fail('Sieg nicht gezählt ' + wins + place + s.mpMatches);
    }
    if (SC === 'final') { // the others stay on the winner's screen until they go back themselves
      await alive[0].tap('#btn-again'); await alive[0].waitForSelector('#btn-ready'); await alive[1].waitForTimeout(700); if (!(await alive[1].$('.winner'))) fail('Siegerehrung weg'); await shot(alive[1], 'again');
      // everybody leaves, the lobby is still there for one tap
      for (const p of alive) { await p.evaluate(() => __rt.titleScreen()); if (await p.$('.winner')) fail('?'); }
      for (const p of alive) { await p.reload(); await p.waitForTimeout(1500); const lv = await p.$('.lobby [data-a=leave]') || await p.$('.winner [data-a=leave]'); if (lv) { await lv.tap(); await p.waitForSelector('.title'); } }
      const p = alive[1]; await p.tap('[data-a=mp]'); await p.tap('[data-a=join]'); await p.waitForSelector('#quickjoin', { timeout: 5000 }); if (!/Gerade leer/.test(await p.textContent('#quickjoin'))) fail('Lobby nicht leer: ' + await p.textContent('#quickjoin'));
      await p.tap('#quickjoin'); await p.waitForSelector('.lobby', { timeout: 5000 });
    }
    if (SC === 'ready') { // rematch in the same lobby
      for (const p of P) { await p.tap('#btn-again'); await p.waitForSelector('#btn-ready'); await p.tap('#btn-ready'); }
      await Promise.all(P.map((p) => p.waitForFunction(() => __rt.MP_state() === 'game-1', null, { timeout: 15000 }).catch(() => fail('Revanche startet nicht'))));
    }
  }
  if (SC === 'watch' && !watched) fail('niemand hat zugeschaut');
  console.log(`OK ${N} Spieler, ${SC}.${watched ? ` ${watched}x zugeschaut.` : ''} Sekunden von Rangliste bis Spielbeginn: ${gaps.join(' ')}`, errs.length ? '\nWarnungen: ' + [...new Set(errs)].slice(0, 6).join('\n') : '');
  await b.close();
})().catch((e) => fail(e));
