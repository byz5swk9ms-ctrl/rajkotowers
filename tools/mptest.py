# Multiplayer end-to-end test against the local Firebase emulator (start it first, see tools/README or memory).
import asyncio, json, sys, time
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:8765/?nosw&emu'
N=int(sys.argv[1]) if len(sys.argv)>1 else 3
STEP = """()=>{const B=__rt.B,g=B.T.game,G=B.T.G; if(!g||!B.T.cfg||B.T.cfg.mode!=='mp'||B.T.ended) return 'idle'; if(B.T.busy||B.T.paused) return 'busy';
 const pl=g.playable(); let x,y; if(pl.length){const i=pl[0]; x=G.tab[i].x+G.cw/2; y=G.tab[i].y+G.ch*0.8;} else if(g.stock.length){x=G.stock.x+G.cw*G.stock.s/2;y=G.stock.y+G.ch*G.stock.s/2;} else return 'busy';
 const r=document.getElementById('stage').getBoundingClientRect(); return [x+r.left,y+r.top]}"""
async def bot(pg, name, idx, log):
    shots=set()
    t0=time.time()
    while time.time()-t0 < 900:
        if await pg.query_selector('.winner'):
            await pg.wait_for_timeout(3500); await pg.screenshot(path=f'/tmp/mp_{name}_final.png'); return 'final'
        st = await pg.evaluate("(()=>{const l=__rt.MP_state&&__rt.MP_state(); return l})()")
        r = await pg.evaluate(STEP)
        if isinstance(r, list):
            # player idx plays a bit slower / makes occasional wrong clicks
            await pg.mouse.click(r[0], r[1]); await pg.wait_for_timeout(180 + idx*120)
            continue
        if st and st not in shots and idx==0:
            shots.add(st); await pg.screenshot(path=f'/tmp/mp_{name}_{st}.png')
        if st and st not in shots and idx!=0 and st.startswith(('results-8','results-9','wait-')):
            shots.add(st); await pg.screenshot(path=f'/tmp/mp_{name}_{st}.png')
        await pg.wait_for_timeout(300)
    return 'timeout'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pages=[]; errs=[]
        for i in range(N):
            vw,vh = (390,844) if i!=1 else (844,390)
            ctx = await b.new_context(viewport={'width':vw,'height':vh})
            nm = ['Robert','Mia','Tom','Ana','Leo'][i]
            await ctx.add_init_script(f"localStorage.setItem('rajkotowers.v2', JSON.stringify({{name:'{nm}', seenHowto:true, settings:{{sound:false,music:false,vibrate:false,fx:true,fast:true,autohint:false}}}}))")
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e, nm=nm: errs.append(nm+' PAGEERR '+str(e)))
            pg.on('console', lambda m, nm=nm: errs.append(nm+' '+m.text) if m.type=='error' else None)
            pages.append((nm,pg))
        a = pages[0][1]
        await a.goto(BASE); await a.wait_for_timeout(1500)
        await a.click('[data-a=mp]'); await a.wait_for_timeout(500)
        await a.click('[data-a=create]'); await a.wait_for_timeout(300)
        await a.fill('.inp', 'Familie Zwei'); await a.click('[data-a=ok]')
        await a.wait_for_selector('.lobby', timeout=20000)
        for nm,pg in pages[1:]:
            await pg.goto(BASE+'&lobby=familie-zwei'); await pg.wait_for_selector('.lobby', timeout=20000)
        await a.wait_for_timeout(1000)
        await a.screenshot(path='/tmp/mp_lobby.png')
        await pages[1][1].screenshot(path='/tmp/mp_lobby_land.png')
        for nm,pg in pages:
            await pg.click('[data-a=ready]'); await pg.wait_for_timeout(300)
        res = await asyncio.gather(*[bot(pg,nm,i,None) for i,(nm,pg) in enumerate(pages)])
        print(res)
        print('\n'.join(e for e in errs if 'ERR_TUNNEL' not in e)[:3000])
        await b.close()
asyncio.run(main())
