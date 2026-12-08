# Generates the 10 world backgrounds (bright -> dark) and tower tops.
# Run: python3 tools/make_worlds.py
import random, math, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'img')
os.makedirs(R, exist_ok=True)
S = 1200

def svg(body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" preserveAspectRatio="xMidYMid slice"><defs>{defs}</defs>{body}</svg>'

def grad(id, stops, vertical=True):
    xy = 'x1="0" y1="0" x2="0" y2="1"' if vertical else 'x1="0" y1="0" x2="1" y2="0"'
    return f'<linearGradient id="{id}" {xy}>' + ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a}"' if a is not None else '') + '/>' for o, c, a in stops) + '</linearGradient>'

def rgrad(id, stops, cx=.5, cy=.5, r=.5):
    return f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r="{r}">' + ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops) + '</radialGradient>'

def ridge(rnd, base, amp, step, col, op=1, sharp=False):
    pts = []
    x = -20
    while x < S + 40:
        y = base + rnd.uniform(-amp, amp)
        pts.append(f'{x:.0f} {y:.0f}')
        x += step * rnd.uniform(.6, 1.4)
    if sharp:
        d = 'M' + ' L'.join(pts)
    else:
        d = 'M' + pts[0]
        for i in range(1, len(pts)):
            px, py = map(float, pts[i - 1].split()); cx, cy = map(float, pts[i].split())
            d += f' Q{px + (cx - px) / 2:.0f} {py:.0f} {(px + cx) / 2:.0f} {(py + cy) / 2:.0f}'
    return f'<path d="{d} L{S + 40} {S} L-20 {S}Z" fill="{col}" opacity="{op}"/>'

def stars(rnd, n, ymax, col='#fff'):
    return ''.join(f'<circle cx="{rnd.uniform(0,S):.0f}" cy="{rnd.uniform(0,ymax):.0f}" r="{rnd.uniform(.4,1.8):.1f}" fill="{col}" opacity="{rnd.uniform(.25,1):.2f}"/>' for _ in range(n))

def cloud(x, y, s, col='#fff', op=1):
    return (f'<g fill="{col}" opacity="{op}"><ellipse cx="{x}" cy="{y}" rx="{90*s}" ry="{30*s}"/><circle cx="{x-40*s}" cy="{y-14*s}" r="{32*s}"/>'
            f'<circle cx="{x+15*s}" cy="{y-30*s}" r="{44*s}"/><circle cx="{x+60*s}" cy="{y-8*s}" r="{28*s}"/></g>')

def tree_pine(x, y, h, col):
    w = h * .32
    return f'<path d="M{x} {y-h} L{x+w*.55} {y-h*.55} L{x+w*.3} {y-h*.55} L{x+w} {y} L{x-w} {y} L{x-w*.3} {y-h*.55} L{x-w*.55} {y-h*.55}Z" fill="{col}"/>'

def blossom_tree(rnd, x, y, s):
    o = f'<path d="M{x} {y} C{x-6*s} {y-60*s} {x+8*s} {y-90*s} {x} {y-120*s}" stroke="#7a5a4a" stroke-width="{10*s}" fill="none" stroke-linecap="round"/>'
    for _ in range(14):
        o += f'<circle cx="{x + rnd.uniform(-70,70)*s:.0f}" cy="{y - 130*s + rnd.uniform(-45,40)*s:.0f}" r="{rnd.uniform(22,40)*s:.0f}" fill="{rnd.choice(["#ffc1d9","#ffd6e5","#ffb0cc","#fff0f5"])}" opacity=".95"/>'
    return o

# ------------------------------------------------------------------ worlds
def w1():  # Sonnenaufgang – bright morning
    r = random.Random(11)
    d = grad('sky', [(0, '#6cc3ff', None), (.55, '#bfe6ff', None), (1, '#fff3da', None)]) + rgrad('sun', [(0, '#fffbe8', 1), (.3, '#fff2b0', .9), (1, '#ffe27a', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><circle cx="880" cy="260" r="260" fill="url(#sun)"/>'
    b += cloud(220, 260, 1.3, op=.95) + cloud(900, 430, 1.1, op=.9) + cloud(560, 150, .8, op=.8) + cloud(120, 520, .9, op=.85)
    b += ridge(r, 860, 30, 140, '#a9dca0') + ridge(r, 930, 25, 120, '#86c97f') + ridge(r, 1010, 20, 100, '#6bb468')
    for _ in range(26):
        x, y = r.uniform(0, S), r.uniform(980, 1180)
        b += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(3,6):.0f}" fill="{r.choice(["#fff","#ffe14d","#ff9ec4"])}"/>'
    return svg(b, d)

def w2():  # Blütental – pastel spring
    r = random.Random(12)
    d = grad('sky', [(0, '#9fdcff', None), (.6, '#ffe6f0', None), (1, '#fff6e8', None)]) + rgrad('sun', [(0, '#ffffff', 1), (1, '#ffd6e8', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><circle cx="300" cy="220" r="220" fill="url(#sun)"/>'
    b += cloud(850, 230, 1.1, op=.9) + cloud(380, 420, .8, '#fff', .7)
    b += ridge(r, 840, 40, 160, '#c8e6b8') + ridge(r, 920, 30, 130, '#a8d89a')
    for x in (70, 260, 960, 1130, 620):
        b += blossom_tree(r, x, 1000 + r.uniform(-20, 30), r.uniform(.9, 1.3))
    b += ridge(r, 1050, 15, 100, '#8fcb80')
    for _ in range(60):
        x, y = r.uniform(0, S), r.uniform(0, S)
        b += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r.uniform(4,7):.0f}" ry="{r.uniform(2,4):.0f}" fill="#ffb3cf" opacity="{r.uniform(.5,.9):.2f}" transform="rotate({r.uniform(0,180):.0f} {x:.0f} {y:.0f})"/>'
    return svg(b, d)

def w3():  # Goldene Dünen – warm afternoon
    r = random.Random(13)
    d = grad('sky', [(0, '#ffb347', None), (.5, '#ffd98a', None), (1, '#fff0c9', None)]) + rgrad('sun', [(0, '#fffbe0', 1), (.35, '#ffe9a0', .8), (1, '#ffcf5a', 0)])
    d += grad('dune1', [(0, '#f2b45a', None), (1, '#d98b35', None)]) + grad('dune2', [(0, '#e9a04a', None), (1, '#b86b24', None)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><circle cx="600" cy="420" r="320" fill="url(#sun)"/>'
    for k in range(5):
        x = 150 + k * 230; y = 820 + r.uniform(-20, 10)
        b += f'<path d="M{x-80} {y} L{x-40} {y-r.uniform(90,160):.0f} L{x} {y}Z" fill="#e8a65a" opacity=".55"/>'
    b += ridge(r, 860, 50, 260, 'url(#dune1)') + ridge(r, 960, 60, 300, 'url(#dune2)') + ridge(r, 1070, 40, 260, '#a85f20')
    return svg(b, d)

def w4():  # Kristallsee – clear lake
    r = random.Random(14)
    d = grad('sky', [(0, '#4fb6c9', None), (.55, '#a8eef0', None), (1, '#e4fffb', None)]) + grad('lake', [(0, '#5cc6cf', None), (1, '#1d7f93', None)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/>' + cloud(240, 240, 1, op=.7) + cloud(900, 180, .9, op=.6)
    peaks = ''
    for k in range(9):
        x = k * 150 + r.uniform(-30, 30); h = r.uniform(200, 380)
        peaks += f'<path d="M{x-150} 860 L{x} {860-h:.0f} L{x+150} 860Z" fill="#6aa9b8"/><path d="M{x} {860-h:.0f} L{x+40} {860-h+70:.0f} L{x+10} {860-h+55:.0f} L{x-30} {860-h+80:.0f}Z" fill="#f4ffff"/>'
    b += peaks + f'<rect y="860" width="{S}" height="{S-860}" fill="url(#lake)"/>'
    for k in range(18):
        y = 880 + k * 18
        b += f'<rect x="{r.uniform(0,1000):.0f}" y="{y}" width="{r.uniform(60,220):.0f}" height="2" fill="#e8ffff" opacity=".45"/>'
    for _ in range(9):
        x = r.uniform(0, S); h = r.uniform(60, 140)
        b += f'<path d="M{x-14} 900 L{x} {900-h:.0f} L{x+14} 900Z" fill="#c9f7ff" opacity=".85"/><path d="M{x} {900-h:.0f} L{x+14} 900 L{x+3} 900Z" fill="#7fd6e6" opacity=".8"/>'
    return svg(b, d)

def w5():  # Abendrot – sunset forest
    r = random.Random(15)
    d = grad('sky', [(0, '#4a2a6e', None), (.45, '#d9566a', None), (.75, '#ff9a5c', None), (1, '#ffd08a', None)]) + rgrad('sun', [(0, '#fff0c0', 1), (.4, '#ffb070', .7), (1, '#ff7050', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><circle cx="600" cy="760" r="300" fill="url(#sun)"/>' + stars(r, 30, 240)
    b += cloud(250, 330, 1.2, '#ffb59a', .5) + cloud(950, 400, 1, '#ff9a8a', .45)
    b += ridge(r, 850, 40, 160, '#7a3550')
    g = ''
    for k in range(34):
        x = k * 38 + r.uniform(-10, 10); g += tree_pine(x, 1010 + r.uniform(-10, 10), r.uniform(120, 220), '#3d1a36')
    b += g + f'<rect y="1000" width="{S}" height="200" fill="#2a1026"/>'
    return svg(b, d)

def w6():  # Glutschmiede – dusk volcano
    r = random.Random(16)
    d = grad('sky', [(0, '#1a0503', None), (.5, '#4a0f06', None), (1, '#8a2a08', None)]) + rgrad('heat', [(0, '#ff7a1a', .7), (1, '#ff3d00', 0)], .5, 1, .8)
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><rect width="{S}" height="{S}" fill="url(#heat)"/>'
    for _ in range(90):
        b += f'<circle cx="{r.uniform(0,S):.0f}" cy="{r.uniform(0,1100):.0f}" r="{r.uniform(.8,2.6):.1f}" fill="#ffb347" opacity="{r.uniform(.2,.8):.2f}"/>'
    b += ridge(r, 860, 70, 170, '#200805', sharp=True) + f'<path d="M0 1050 L{S} 1030 L{S} {S} L0 {S}Z" fill="#120403"/>'
    b += f'<ellipse cx="600" cy="1200" rx="700" ry="160" fill="url(#heat)" opacity=".9"/>'
    for _ in range(9):
        b += f'<ellipse cx="{r.uniform(0,S):.0f}" cy="{r.uniform(1060,1180):.0f}" rx="{r.uniform(30,90):.0f}" ry="{r.uniform(3,7):.0f}" fill="#ff7a1a" opacity="{r.uniform(.35,.7):.2f}"/>'
    return svg(b, d)

def w7():  # Sturmküste – stormy twilight
    r = random.Random(17)
    d = grad('sky', [(0, '#0f1a2b', None), (.55, '#2c3e57', None), (1, '#4c6a85', None)]) + grad('sea', [(0, '#1f3550', None), (1, '#0a1524', None)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/>'
    for k in range(6):
        b += cloud(r.uniform(0, S), r.uniform(80, 420), r.uniform(1.2, 2.2), '#1a2638', .8)
    b += '<path d="M780 120 L740 300 L790 300 L720 520" stroke="#cfe9ff" stroke-width="5" fill="none" opacity=".9"/><path d="M780 120 L740 300 L790 300 L720 520" stroke="#7fd0ff" stroke-width="16" fill="none" opacity=".2"/>'
    b += ridge(r, 860, 50, 120, '#14202f', sharp=True)
    b += f'<rect y="900" width="{S}" height="{S-900}" fill="url(#sea)"/>'
    for k in range(40):
        x = r.uniform(0, S); y = r.uniform(910, 1190)
        b += f'<path d="M{x:.0f} {y:.0f} q15 -8 30 0" stroke="#9fc4e6" stroke-width="2" fill="none" opacity="{r.uniform(.2,.6):.2f}"/>'
    for _ in range(140):
        x = r.uniform(0, S); y = r.uniform(0, S)
        b += f'<line x1="{x:.0f}" y1="{y:.0f}" x2="{x-8:.0f}" y2="{y+26:.0f}" stroke="#bcd6ee" stroke-width="1" opacity=".25"/>'
    return svg(b, d)

def w8():  # Arkane Nacht – purple night
    r = random.Random(18)
    d = grad('sky', [(0, '#0b0820', None), (.55, '#2a1250', None), (1, '#4a1d5e', None)]) + rgrad('moon', [(0, '#fff8e6', 1), (.7, '#f3e2b8', 1), (1, '#f3e2b8', 0)])
    d += rgrad('mg', [(0, '#c9a8ff', .4), (1, '#c9a8ff', 0)]) + rgrad('neb', [(0, '#7b3fd1', .35), (1, '#7b3fd1', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><ellipse cx="300" cy="380" rx="420" ry="200" fill="url(#neb)"/>' + stars(r, 320, 820)
    b += '<circle cx="820" cy="230" r="230" fill="url(#mg)"/><circle cx="820" cy="230" r="72" fill="url(#moon)"/>'
    b += ridge(r, 860, 50, 150, '#1c0f36', sharp=True) + ridge(r, 970, 35, 200, '#120a24', sharp=True)
    return svg(b, d)

def w9():  # Nebelmoor – dark swamp
    r = random.Random(19)
    d = grad('sky', [(0, '#030806', None), (.6, '#0d1f1a', None), (1, '#16302a', None)]) + rgrad('wisp', [(0, '#c8ffd8', .9), (.3, '#6dffa8', .4), (1, '#2dff7a', 0)])
    d += grad('fog', [(0, '#7fa89a', 0), (.5, '#7fa89a', .22), (1, '#7fa89a', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#sky)"/>' + stars(r, 60, 400, '#cfe')
    b += '<circle cx="300" cy="200" r="46" fill="#d8e8dc" opacity=".35"/>'
    for k in range(14):
        x = r.uniform(0, S); y = 1000 + r.uniform(-30, 20); h = r.uniform(180, 380)
        b += f'<path d="M{x} {y} C{x-10} {y-h*.5} {x+20} {y-h*.7} {x+5} {y-h}" stroke="#08130f" stroke-width="{r.uniform(8,16):.0f}" fill="none"/>'
        b += f'<path d="M{x+5} {y-h*.7} l-50 -40 M{x+2} {y-h*.5} l45 -30" stroke="#08130f" stroke-width="5" fill="none"/>'
    b += ridge(r, 960, 25, 120, '#0a1612')
    for k in range(4):
        b += f'<rect x="-50" y="{760 + k * 90}" width="{S+100}" height="120" fill="url(#fog)"/>'
    for _ in range(14):
        b += f'<circle cx="{r.uniform(0,S):.0f}" cy="{r.uniform(500,1100):.0f}" r="{r.uniform(14,30):.0f}" fill="url(#wisp)"/>'
    return svg(b, d)

def w10():  # Schattenthron – the void
    r = random.Random(20)
    d = rgrad('void', [(0, '#1a0a33', 1), (.6, '#07020f', 1), (1, '#000000', 1)], .5, .3, .9)
    d += rgrad('corona', [(0, '#000', 1), (.62, '#000', 1), (.68, '#e9d0ff', 1), (.75, '#9b4dff', .7), (1, '#5a1aff', 0)])
    d += rgrad('cy', [(0, '#7ff6ff', .5), (1, '#7ff6ff', 0)])
    b = f'<rect width="{S}" height="{S}" fill="url(#void)"/>' + stars(r, 200, 1000, '#cbb6ff')
    b += '<circle cx="600" cy="300" r="190" fill="url(#corona)"/>'
    runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'
    for k in range(24):
        a = k / 24 * 2 * math.pi
        x, y = 600 + 300 * math.cos(a), 300 + 300 * math.sin(a)
        b += f'<text x="{x:.0f}" y="{y:.0f}" font-size="26" fill="#b98bff" opacity=".35" text-anchor="middle" font-family="serif">{runes[k]}</text>'
    b += '<circle cx="600" cy="300" r="300" fill="none" stroke="#9b4dff" stroke-width="1.5" opacity=".3"/><circle cx="600" cy="300" r="340" fill="none" stroke="#7ff6ff" stroke-width="1" opacity=".15" stroke-dasharray="4 10"/>'
    for _ in range(8):
        x = r.uniform(0, S); y = r.uniform(500, 900); s = r.uniform(20, 50)
        b += f'<path d="M{x} {y-s} L{x+s*.4} {y} L{x} {y+s*.5} L{x-s*.4} {y}Z" fill="#1c0f33" stroke="#9b4dff" stroke-opacity=".5"/>'
    b += ridge(r, 900, 80, 110, '#050208', sharp=True)
    b += f'<ellipse cx="600" cy="1150" rx="600" ry="120" fill="url(#cy)" opacity=".5"/>'
    return svg(b, d)

# ------------------------------------------------------------------ tower tops (viewBox 200x220, bottom edge = tower top)
def top(kind, c1, c2, glow):
    defs = f'''<defs><radialGradient id="o"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="{glow}" stop-opacity=".85"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="{c1}"/><stop offset=".55" stop-color="{c2}"/><stop offset="1" stop-color="{c1}"/></linearGradient></defs>'''
    if kind == 'spire':
        body = f'<circle cx="100" cy="62" r="58" fill="url(#o)"/><path d="M100 42 L112 62 L100 82 L88 62Z" fill="#fff"/><path d="M18 220 L100 98 L182 220Z" fill="url(#r)"/><path d="M100 98 L182 220 L150 220Z" fill="#000" opacity=".18"/>'
    elif kind == 'flag':
        body = f'<path d="M100 20 L100 100" stroke="#6b4a2a" stroke-width="5"/><path d="M100 22 L150 36 L100 50Z" fill="{glow}"/><path d="M18 220 L100 90 L182 220Z" fill="url(#r)"/><path d="M100 90 L182 220 L150 220Z" fill="#000" opacity=".15"/>'
    elif kind == 'dome':
        body = f'<circle cx="100" cy="60" r="50" fill="url(#o)"/><path d="M100 40 L100 92" stroke="{c2}" stroke-width="5"/><circle cx="100" cy="40" r="7" fill="{glow}"/><path d="M28 220 Q28 110 100 96 Q172 110 172 220Z" fill="url(#r)"/><path d="M100 96 Q172 110 172 220 L140 220 Q140 120 100 96Z" fill="#000" opacity=".15"/>'
    elif kind == 'crystal':
        body = f'<circle cx="100" cy="90" r="80" fill="url(#o)"/><path d="M100 10 L130 120 L100 220 L70 120Z" fill="url(#r)" opacity=".95"/><path d="M100 10 L130 120 L100 220Z" fill="#fff" opacity=".35"/><path d="M50 220 L62 150 L76 220Z M150 220 L138 160 L124 220Z" fill="url(#r)"/>'
    elif kind == 'lantern':
        body = f'<circle cx="100" cy="120" r="70" fill="url(#o)"/><path d="M30 170 L100 80 L170 170Z" fill="{c1}"/><rect x="70" y="160" width="60" height="60" fill="{c2}"/><rect x="82" y="172" width="36" height="40" rx="4" fill="{glow}"/>'
    elif kind == 'fire':
        body = f'<ellipse cx="100" cy="110" rx="95" ry="110" fill="url(#o)"/><path d="M30 175 L170 175 L160 220 L40 220Z" fill="{c1}" stroke="{glow}" stroke-opacity=".6" stroke-width="3"/><path d="M60 175 Q70 120 100 95 Q92 140 120 130 Q125 155 140 175Z" fill="#ffcf40" opacity=".85"/>'
    elif kind == 'beacon':
        body = f'<path d="M100 120 L-60 60 L-60 180Z" fill="{glow}" opacity=".18"/><path d="M100 120 L260 60 L260 180Z" fill="{glow}" opacity=".18"/><circle cx="100" cy="125" r="40" fill="url(#o)"/><rect x="72" y="105" width="56" height="45" fill="{c2}" opacity=".5"/><path d="M60 105 L100 70 L140 105Z" fill="{c1}"/><rect x="50" y="150" width="100" height="70" fill="{c1}"/><rect x="50" y="150" width="100" height="12" fill="{c2}"/>'
    elif kind == 'ruin':
        body = f'<circle cx="80" cy="130" r="40" fill="url(#o)"/><path d="M30 220 L30 140 L50 150 L62 120 L80 150 L100 110 L118 140 L140 125 L170 160 L170 220Z" fill="url(#r)"/>'
    else:  # void
        body = f'<circle cx="100" cy="70" r="70" fill="url(#o)"/><path d="M100 30 L118 70 L100 110 L82 70Z" fill="#0b0414" stroke="{glow}" stroke-width="3"/><path d="M40 220 L100 120 L160 220Z" fill="url(#r)"/><path d="M100 120 L100 220" stroke="{glow}" stroke-width="2" opacity=".6"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" overflow="visible">{defs}{body}</svg>'

TOPS = [
    ('flag', '#4f8fd9', '#7fb4f0', '#ffcf3a'),
    ('flag', '#e77aa5', '#ffaecb', '#ffe36b'),
    ('dome', '#d6a24f', '#f3cf7a', '#3fd0c9'),
    ('crystal', '#7fe3ef', '#e8ffff', '#bff8ff'),
    ('lantern', '#3d1a36', '#6b2e4f', '#ffb347'),
    ('fire', '#1a0b08', '#2b1612', '#ff7a1a'),
    ('beacon', '#1a2638', '#4c6a85', '#cfe9ff'),
    ('spire', '#2b2050', '#3a2c66', '#c9a0ff'),
    ('ruin', '#0d1a15', '#1c3029', '#6dffa8'),
    ('void', '#0b0414', '#24113d', '#b98bff'),
]

for i, fn in enumerate([w1, w2, w3, w4, w5, w6, w7, w8, w9, w10], 1):
    open(os.path.join(R, f'bg-w{i}.svg'), 'w').write(fn())
    open(os.path.join(R, f'top-w{i}.svg'), 'w').write(top(*TOPS[i - 1]))
print('ok')
