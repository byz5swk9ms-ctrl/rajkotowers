# v2 smoke test: menus + autoplay a level in portrait and landscape.
import asyncio, sys
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/?nosw'
STEP = """()=>{const B=__rt.B,g=B.T.game,G=B.T.G; if(!g||B.T.ended) return 'end'; if(B.T.busy) return 'busy';
 const pl=g.playable(); let x,y; if(pl.length){const i=pl[0]; x=G.tab[i].x+G.cw/2; y=G.tab[i].y+G.ch*0.8;} else if(g.stock.length){x=G.stock.x+G.cw*G.stock.s/2;y=G.stock.y+G.ch*G.stock.s/2;} else return 'stuck';
 const r=document.getElementById('stage').getBoundingClientRect(); return [x+r.left,y+r.top]}"""
async def autoplay(pg, shots=None, maxsteps=120):
    n=0
    for i in range(maxsteps):
        r = await pg.evaluate(STEP)
        if r=='end' or r=='stuck': return r
        if r=='busy': await pg.wait_for_timeout(120); continue
        await pg.mouse.click(r[0], r[1]); n+=1
        await pg.wait_for_timeout(260)
        if shots and n in shots: await pg.screenshot(path=shots[n])
    return 'max'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name,w,h in [('port',390,844),('land',844,390)]:
            ctx = await b.new_context(viewport={'width':w,'height':h}, device_scale_factor=1)
            pg = await ctx.new_page()
            errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'firebase' not in m.text.lower() else None); pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1200)
            await pg.screenshot(path=f'/tmp/t_{name}_title.png')
            await pg.evaluate("(()=>{const P=__rt.P(); P.seenHowto=true; P.name='Robert'})()")
            await pg.click('[data-a=play]'); await pg.wait_for_timeout(1800)
            res = await autoplay(pg, {6: f'/tmp/t_{name}_game.png'})
            await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f'/tmp/t_{name}_end.png')
            print(name, 'autoplay', res)
            await pg.evaluate("__rt.titleScreen()"); await pg.wait_for_timeout(400)
            for a in ['stats','lb','map']:
                await pg.click(f'[data-a={a}]'); await pg.wait_for_timeout(900)
                await pg.screenshot(path=f'/tmp/t_{name}_{a}.png')
                await pg.click('[data-a=back]'); await pg.wait_for_timeout(300)
            await pg.click('[data-a=daily]'); await pg.wait_for_timeout(400)
            await pg.click('[data-a=go]'); await pg.wait_for_timeout(1800)
            res = await autoplay(pg, {8: f'/tmp/t_{name}_daily.png'})
            await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'/tmp/t_{name}_dailyend.png')
            print(name, 'daily', res, errs)
            await ctx.close()
        await b.close()
asyncio.run(main())
