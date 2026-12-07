import sys, asyncio
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name,w,h,mobile in [('iphone',390,844,True),('land',844,390,True),('desk',1440,900,False)]:
            ctx = await b.new_context(viewport={'width':w,'height':h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
            pg = await ctx.new_page()
            errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type in ('error','warning') else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(800)
            if name=='iphone': await pg.screenshot(path=f'/tmp/s_{name}_title.png')
            await pg.evaluate("window.__rt.P().seenHowto=true")
            await pg.click('[data-a=play]'); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f'/tmp/s_{name}_game.png')
            print(name, errs)
            await ctx.close()
        await b.close()
asyncio.run(main())
