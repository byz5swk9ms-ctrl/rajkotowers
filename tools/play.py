import asyncio, sys
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/'
LV=int(sys.argv[1]) if len(sys.argv)>1 else 1
W,H=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (390,844)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate(f"window.__rt.P().seenHowto=true; window.__rt.P().unlocked={LV}")
        await pg.evaluate(f"window.__rt.startLevel({LV})"); await pg.wait_for_timeout(1500)
        sr = await pg.evaluate("(()=>{const r=document.getElementById('stage').getBoundingClientRect();return [r.left,r.top]})()")
        moves=0; shot=False
        while moves<200:
            st = await pg.evaluate("""(()=>{const g=window.__rt.game,G=window.__rt.G; if(g.isWon()) return {won:1};
              const ov=!document.getElementById('overlay').classList.contains('hidden'); if(ov) return {ov:1};
              const p=g.playable(); if(p.length){const t=G.tab[p[0]]; return {x:t.x+G.cw/2,y:t.y+G.ch*0.8}}
              if(g.stock.length) return {x:G.stock.x+G.cw*G.stock.s/2,y:G.stock.y+G.ch*G.stock.s/2}; return {stuck:1}})()""")
            if 'x' not in st: print('state',st); break
            await pg.mouse.click(sr[0]+st['x'], sr[1]+st['y']); moves+=1
            await pg.wait_for_timeout(420)
            if moves==14 and not shot:
                await pg.screenshot(path=f'/tmp/p_{LV}_{W}_mid.png'); shot=True
        await pg.wait_for_timeout(1600)
        await pg.screenshot(path=f'/tmp/p_{LV}_{W}_end.png')
        print('moves',moves,'errors',errs, await pg.evaluate("[window.__rt.game.score, window.__rt.game.cleared]"))
        await b.close()
asyncio.run(main())
