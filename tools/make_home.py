# Fixed start screen background in the colours of the logo: sky (covers everything) + castle silhouettes (stand on the bottom edge).
import random
random.seed(7)
stars = ''.join(f'<circle cx="{random.uniform(0,1600):.0f}" cy="{random.uniform(0,900):.0f}" r="{random.choice([1,1.3,1.7,2.3])}" opacity="{random.uniform(.25,.85):.2f}"/>' for _ in range(120))
cloud = lambda x, y, w, o: f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{w*.11:.0f}" opacity="{o}"/>'
clouds = ''.join(cloud(*c) for c in [(300,820,420,.35),(1250,760,480,.3),(800,960,640,.4),(240,1080,460,.35),(1380,1120,420,.35),(760,480,380,.14),(1100,300,300,.1)])
open('assets/img/home-sky.svg', 'w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1600" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140822"/><stop offset=".34" stop-color="#2c1040"/><stop offset=".6" stop-color="#5c1c4c"/><stop offset=".8" stop-color="#a63a34"/><stop offset="1" stop-color="#e8762c"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="#ff6a2a" stop-opacity=".42"/><stop offset=".5" stop-color="#c22f3c" stop-opacity=".16"/><stop offset="1" stop-color="#7a1c4c" stop-opacity="0"/></radialGradient>
<radialGradient id="c"><stop offset="0" stop-color="#8d2c5c"/><stop offset="1" stop-color="#8d2c5c" stop-opacity="0"/></radialGradient></defs>
<rect width="1600" height="1600" fill="url(#s)"/><g fill="#ffe3c4">{stars}</g><circle cx="800" cy="430" r="560" fill="url(#g)"/><g fill="url(#c)">{clouds}</g></svg>''')

def tower(x, w, h, base, roof=1.5, win=True):
    top = base - h
    s = f'<path d="M{x} {base+60}V{top}h{w}V{base+60}z"/><path d="M{x-w*.16:.1f} {top+2}L{x+w/2:.1f} {top-w*roof:.1f}L{x+w*1.16:.1f} {top+2}z"/>'
    if win:
        for k in range(int(h // 60)):
            s += f'<rect class="w" x="{x+w/2-w*.09:.1f}" y="{top+18+k*56}" width="{w*.18:.1f}" height="{w*.32:.1f}" rx="{w*.09:.1f}"/>'
    return s
back = ''.join(tower(x, w, h, 520, 1.7, False) for x, w, h in [(470,30,120),(520,40,170),(575,28,105),(1010,30,110),(1055,42,185),(1112,30,130),(760,26,60),(820,30,84)])
front = ''.join(tower(*t) for t in [(60,60,210,520),(135,86,300,520),(236,58,190,520),(312,44,120,520),(1240,46,130,520),(1300,62,220,520),(1376,90,320,520),(1482,58,200,520)])
open('assets/img/home-castle.svg', 'w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 640"><defs>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#43163f"/><stop offset="1" stop-color="#6b2340"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d0b28"/><stop offset="1" stop-color="#0d0514"/></linearGradient></defs>
<style>.w{{fill:#ffb347;opacity:.9}}</style>
<g fill="url(#b)"><path d="M0 470C200 400 330 450 520 430S900 480 1080 430S1420 400 1600 460V640H0z"/>{back}</g>
<g fill="url(#f)"><path d="M0 520C160 480 330 500 480 545S860 600 1080 555S1400 480 1600 515V640H0z"/>{front}</g></svg>''')
