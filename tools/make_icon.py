# App icon in the "Blutmond" logo style -> assets/img/icon.svg + PNGs (rendered with headless Chrome).
import sys, asyncio
sys.path.insert(0, 'tools')
from make_logo import castle, flame, GRADS
d, win, gate, flag = castle(256, 400, 1.25)
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>{GRADS}
<radialGradient id="moon" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#ffd2a8"/><stop offset=".55" stop-color="#e0502a"/><stop offset="1" stop-color="#7a0e1e"/></radialGradient>
<radialGradient id="mglow"><stop offset=".4" stop-color="#ff4a2a" stop-opacity=".55"/><stop offset="1" stop-color="#3a0420" stop-opacity="0"/></radialGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0618"/><stop offset="1" stop-color="#3a0b1c"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#sky)"/>
<circle cx="256" cy="220" r="210" fill="url(#mglow)"/><circle cx="256" cy="220" r="150" fill="url(#moon)"/>
<path d="M0 430 Q120 392 200 404 L256 396 L320 404 Q400 392 512 430 L512 512 L0 512Z" fill="#0c0710"/>
<path d="{d}" fill="#0c0710"/><path d="{flag}" fill="#ff5a2a"/>
<g filter="url(#wglow)"><path d="{win}" fill="url(#win)"/></g>
{''.join(f'<path d="{flame(x, y, 46, 18)}" fill="url(#fl-m)" filter="url(#wglow)"/><path d="{flame(x, y, 26, 10)}" fill="url(#fl-i)"/>' for x, y in [(141, 260), (371, 260)])}
</svg>'''
open('assets/img/icon.svg', 'w').write(svg)
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, size, pad in [('icon-512.png', 512, 0), ('icon-192.png', 192, 0), ('apple-touch-icon.png', 180, 0), ('icon-maskable-512.png', 512, 0)]:
            pg = await b.new_page(viewport={'width': size, 'height': size})
            await pg.set_content(f'<body style="margin:0">{svg.replace("<svg ", f"<svg width={size} height={size} ")}</body>')
            await pg.screenshot(path='assets/img/' + name); await pg.close()
        await b.close()
asyncio.run(main())
