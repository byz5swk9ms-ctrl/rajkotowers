# Generates the 20 world backgrounds (1 to 10 bright -> dark, 11 to 20 see below) and tower tops.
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

# ------------------------------------------------------------------ worlds 11 to 20
# Hue travels round the wheel in small steps: violet night -> ice blue -> turquoise -> emerald -> amber -> copper -> ruby -> plum -> indigo -> black.
# Phones in portrait show x 320..880, phones in landscape y 320..880: the motif has to work in both cuts.
def poly(pts, fill, op=1, extra=''):
    return '<path d="M' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + f'Z" fill="{fill}" opacity="{op}" {extra}/>'

def rect(fill, y=0, h=S):
    return f'<rect y="{y}" width="{S}" height="{h}" fill="{fill}"/>'

def glow(x, y, rx, ry, id, op=1):
    return f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{rx:.0f}" ry="{ry:.0f}" fill="url(#{id})" opacity="{op}"/>'

def w11():  # Polarlicht – northern lights over snow, straight out of the violet dark of world 10
    r = random.Random(111)
    d = grad('sky', [(0, '#120a30', None), (.45, '#1f2560', None), (.75, '#2f5a8c', None), (1, '#6fb0c8', None)])
    d += grad('a1', [(0, '#8f5bff', 0), (.35, '#8f5bff', .5), (.75, '#4dffc8', .75), (1, '#4dffc8', 0)]) + grad('a2', [(0, '#c06bff', 0), (.5, '#6f8cff', .45), (1, '#59ffe0', 0)])
    d += grad('sn', [(0, '#dff3ff', None), (1, '#86b4d8', None)]) + grad('mt', [(0, '#5a78b0', None), (1, '#2c4478', None)])
    b = rect('url(#sky)') + stars(r, 260, 640)
    def curtain(y0, h, amp, fill, ph, op):  # hanging folds of light
        o = ''
        for x in range(-40, 1240, 26):
            y = y0 + amp * math.sin(x / 170 + ph) + amp * .5 * math.sin(x / 61 + ph * 2); hh = h * (.65 + .35 * math.sin(x / 47 + ph))
            y2 = y0 + amp * math.sin((x + 26) / 170 + ph) + amp * .5 * math.sin((x + 26) / 61 + ph * 2)
            o += poly([(x, y - hh), (x + 27, y2 - hh), (x + 27, y2), (x, y)], fill, round(op * (.6 + .4 * math.sin(x / 33 + ph * 3)), 2))
        return o
    b += curtain(330, 330, 60, 'url(#a2)', 2.1, .8) + curtain(500, 380, 70, 'url(#a1)', .4, .95)
    def peak(x, y, w, h):
        return (poly([(x - w, y), (x - w * .3, y - h * .62), (x, y - h), (x + w * .38, y - h * .5), (x + w, y)], 'url(#mt)')
                + poly([(x - w * .3, y - h * .62), (x, y - h), (x + w * .38, y - h * .5), (x + w * .18, y - h * .55), (x + w * .06, y - h * .42), (x - w * .1, y - h * .58)], '#eaf6ff', .92))
    for x, w, h in ((110, 210, 260), (980, 240, 300), (330, 190, 190), (760, 200, 210), (560, 230, 280), (1160, 180, 200)):
        b += peak(x, 900, w, h)
    b += ridge(r, 910, 22, 170, 'url(#sn)')
    for k in range(22):
        x = r.uniform(0, S); h = r.uniform(70, 150); y = 960 + r.uniform(-20, 60)
        b += tree_pine(x, y, h, '#16305a') + poly([(x, y - h), (x + h * .13, y - h * .66), (x + h * .02, y - h * .7), (x - h * .13, y - h * .66)], '#e6f5ff', .9)
    b += ridge(r, 1045, 18, 200, '#cfe8f7')
    # a small hut with warm windows
    b += '<g transform="translate(640 1000)"><path d="M-46 60 V10 H46 V60Z" fill="#3a2a4a"/><path d="M-62 14 L0 -34 L62 14Z" fill="#f4fbff"/><rect x="-26" y="24" width="18" height="20" rx="3" fill="#ffd27a"/><rect x="10" y="24" width="18" height="20" rx="3" fill="#ffd27a"/><path d="M28 -14 V-40 H40 V-4Z" fill="#3a2a4a"/></g>'
    return svg(b, d)

def w12():  # Gletscherreich – palace of ice in pale blue daylight
    r = random.Random(112)
    d = grad('sky', [(0, '#5fa8dc', None), (.5, '#a9d9f3', None), (1, '#eefaff', None)]) + rgrad('sun', [(0, '#ffffff', 1), (.25, '#f4fcff', .8), (1, '#cfeeff', 0)])
    d += grad('ice', [(0, '#f6fdff', None), (.5, '#b5e0f5', None), (1, '#6fb4dc', None)]) + grad('ice2', [(0, '#d6f0fb', None), (1, '#4f98c8', None)]) + grad('fl', [(0, '#e9f8ff', None), (1, '#8cc6e6', None)])
    b = rect('url(#sky)') + glow(600, 330, 420, 420, 'sun')
    for a, c in ((250, .5), (330, .3)):  # halo of ice crystals round the sun
        b += f'<circle cx="600" cy="330" r="{a}" fill="none" stroke="#fff" stroke-width="5" opacity="{c}"/>'
    def crystal(x, y, w, h, lean=0, f='url(#ice)'):
        t = x + lean
        return (poly([(x - w, y), (t - w * .7, y - h * .78), (t, y - h), (t + w * .75, y - h * .7), (x + w, y)], f)
                + poly([(t, y - h), (t + w * .75, y - h * .7), (x + w, y), (x + w * .25, y)], '#3f86ba', .32) + poly([(t - w * .7, y - h * .78), (t, y - h), (x - w * .3, y), (x - w * .55, y)], '#fff', .4))
    for x in range(-20, 1260, 90):
        b += crystal(x + r.uniform(-20, 20), 900, r.uniform(38, 60), r.uniform(120, 260), r.uniform(-30, 30), 'url(#ice2)')
    # the palace: slender towers, joined by arches
    for x, w, h in ((600, 44, 520), (500, 34, 390), (700, 34, 410), (415, 28, 270), (785, 28, 290)):
        b += crystal(x, 910, w, h)
        for k in range(3):
            b += f'<rect x="{x-6}" y="{910 - h * .62 + k * h * .16:.0f}" width="12" height="{h*.07:.0f}" rx="6" fill="#2f78b0" opacity=".55"/>'
    b += '<path d="M455 910 Q600 700 745 910Z" fill="url(#ice)"/><path d="M545 910 Q600 800 655 910Z" fill="#2f78b0" opacity=".55"/>'
    b += rect('url(#fl)', 900, 300)
    for _ in range(26):  # cracks in the frozen lake
        x, y = r.uniform(0, S), r.uniform(925, 1190)
        b += f'<path d="M{x:.0f} {y:.0f} l{r.uniform(20,80):.0f} {r.uniform(-9,9):.0f} l{r.uniform(20,60):.0f} {r.uniform(-14,14):.0f}" stroke="#fff" stroke-width="{r.uniform(1.5,4):.1f}" fill="none" opacity="{r.uniform(.4,.9):.2f}"/>'
    for x, h, l in ((40, 230, -30), (150, 150, 30), (1070, 190, -20), (1170, 260, 30), (345, 100, -20), (850, 110, 26)):
        b += crystal(x, 1140, 40, h, l)
    return svg(b, d)

def w13():  # Korallenriff – sunlit water
    r = random.Random(113)
    d = grad('sea', [(0, '#a8f3ee', None), (.35, '#4fd0d6', None), (.75, '#1fa0ae', None), (1, '#12788a', None)]) + grad('ray', [(0, '#fff', .55), (1, '#fff', 0)]) + grad('sand', [(0, '#ffe9bd', None), (1, '#d9b57a', None)])
    b = rect('url(#sea)')
    for k in range(9):
        x = -80 + k * 160 + r.uniform(-30, 30); w = r.uniform(30, 80)
        b += poly([(x, -10), (x + w, -10), (x + w * 2.6 + 180, 900), (x + 120, 900)], 'url(#ray)', round(r.uniform(.35, .8), 2))
    b += ridge(r, 830, 50, 170, '#2f9fae', .7) + ridge(r, 910, 40, 140, '#1b8394', .85)
    def fan(x, y, s, c):  # fan coral
        o = ''
        for k in range(-5, 6):
            a = k * .2; l = s * (1 - abs(k) * .05)
            ex, ey = x + l * math.sin(a), y - l * math.cos(a)
            o += f'<path d="M{x} {y} Q{x + l*.35*math.sin(a*1.7):.0f} {y - l*.55:.0f} {ex:.0f} {ey:.0f}" stroke="{c}" stroke-width="{s*.075:.1f}" fill="none" stroke-linecap="round"/><circle cx="{ex:.0f}" cy="{ey:.0f}" r="{s*.065:.1f}" fill="{c}"/>'
        return o
    def tubes(x, y, s, c, c2):
        o = ''
        for k in range(5):
            h = s * r.uniform(.5, 1); xx = x + (k - 2) * s * .24
            o += f'<rect x="{xx - s*.1:.0f}" y="{y-h:.0f}" width="{s*.2:.0f}" height="{h:.0f}" rx="{s*.1:.0f}" fill="{c}"/><ellipse cx="{xx:.0f}" cy="{y-h+s*.06:.0f}" rx="{s*.07:.0f}" ry="{s*.045:.0f}" fill="{c2}"/>'
        return o
    def weed(x, y, h, c):
        return f'<path d="M{x} {y} C{x-26} {y-h*.3:.0f} {x+26} {y-h*.6:.0f} {x-4} {y-h}" stroke="{c}" stroke-width="13" fill="none" stroke-linecap="round"/>'
    for _ in range(18):
        b += weed(r.uniform(0, S), 1080, r.uniform(120, 260), r.choice(['#1f9c78', '#2cb58a', '#178068']))
    b += ridge(r, 1050, 16, 190, 'url(#sand)')
    for x, s, c in ((70, 190, '#ff7d8f'), (350, 150, '#ff9d6b'), (890, 170, '#ff6f9c'), (1130, 200, '#ff8f70')):
        b += fan(x, 1090, s, c)
    for x, s in ((220, 130), (760, 110), (1010, 130), (470, 90)):
        b += tubes(x, 1110, s, r.choice(['#b98bf0', '#ffb95e', '#f7a3c8']), '#7a4a9a')
    for x, y, s, c, f in ((250, 560, 1.2, '#ffb02e', 1), (420, 640, .8, '#ff7a5c', 1), (930, 520, 1.1, '#ffd84a', -1), (800, 690, .8, '#ff8fb0', -1), (560, 860, .9, '#ffb02e', 1), (110, 760, .9, '#ffe27a', 1), (1080, 760, 1, '#ff7a5c', -1)):
        b += f'<g transform="translate({x} {y}) scale({s*f} {s})"><path d="M-30 0 L-56 -18 L-50 0 L-56 18Z" fill="{c}"/><ellipse rx="36" ry="21" fill="{c}"/><path d="M-4 -20 Q6 0 -4 20 L6 19 Q16 0 6 -19Z" fill="#fff" opacity=".85"/><circle cx="21" cy="-5" r="4" fill="#123"/></g>'
    for _ in range(50):
        b += f'<circle cx="{r.uniform(0,S):.0f}" cy="{r.uniform(60,1040):.0f}" r="{r.uniform(3,13):.0f}" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".6" stroke-width="1.6"/>'
    return svg(b, d)

def w14():  # Smaragddschungel – waterfall and an old step temple
    r = random.Random(114)
    d = grad('sky', [(0, '#6fd8b4', None), (.5, '#b8efc4', None), (1, '#eefbd0', None)]) + rgrad('sun', [(0, '#fdffe6', 1), (1, '#e9ffc0', 0)])
    d += grad('fall', [(0, '#ffffff', .95), (1, '#bff5ec', .85)]) + grad('st', [(0, '#9fb98a', None), (1, '#5f8566', None)]) + grad('gr', [(0, '#2f9a5c', None), (1, '#0f5a3c', None)]) + rgrad('mist', [(0, '#fff', .8), (1, '#fff', 0)])
    b = rect('url(#sky)') + glow(600, 330, 400, 360, 'sun')
    b += ridge(r, 700, 60, 190, '#8fd6a4') + ridge(r, 780, 50, 150, '#66bd88')
    # temple
    for k in range(6):
        w = 330 - k * 50; y = 900 - k * 52
        b += f'<rect x="{600-w/2:.0f}" y="{y-52}" width="{w}" height="53" fill="url(#st)"/><rect x="{600-w/2-6:.0f}" y="{y-56}" width="{w+12}" height="10" rx="3" fill="#c2d6a4"/>'
    b += '<path d="M570 900 L582 592 H618 L630 900Z" fill="#d4e4b4"/>' + ''.join(f'<path d="M{571 + k * .9:.0f} {892 - k * 22} H{629 - k * .9:.0f}" stroke="#7d9c70" stroke-width="4"/>' for k in range(14))
    b += '<rect x="560" y="528" width="80" height="60" fill="#5f8566"/><path d="M586 588 V556 Q600 540 614 556 V588Z" fill="#153f30"/><path d="M546 530 H654 L636 504 H564Z" fill="#c2d6a4"/>'
    # cliffs with waterfalls
    for sx, x0 in ((1, 0), (-1, S)):
        b += poly([(x0, 420), (x0 + sx * 150, 440), (x0 + sx * 215, 520), (x0 + sx * 260, 700), (x0 + sx * 300, 960), (x0, 960)], '#3d8f63')
        b += f'<path d="M{x0 + sx * 120} 440 Q{x0 + sx * 205} 450 {x0 + sx * 205} 560 V960 H{x0 + sx * 120}Z" fill="url(#fall)"/>'
        for k in range(5):
            b += f'<path d="M{x0 + sx * (132 + k * 15)} {480 + k * 8} V955" stroke="#7fd8cc" stroke-width="3" opacity=".6"/>'
        b += glow(x0 + sx * 165, 960, 150, 60, 'mist')
    def leaf(x, y, l, a, c):  # palm or fern leaf with notches
        o, n = '', 9
        for k in range(1, n + 1):
            t = k / n; px, py = x + l * t * math.cos(a), y + l * t * math.sin(a) + l * .45 * t * t
            q = l * .32 * math.sin(math.pi * (.12 + .86 * t))
            for sd in (-1, 1):
                aa = a + sd * 1.0 + .5 * t
                o += f'M{px:.0f} {py:.0f}q{q*.5*math.cos(aa) - 6*sd:.0f} {q*.5*math.sin(aa):.0f} {q*math.cos(aa):.0f} {q*math.sin(aa):.0f}'
        return f'<path d="{o}" stroke="{c}" stroke-width="{l*.045:.1f}" fill="none" stroke-linecap="round"/><path d="M{x} {y} Q{x + l*.5*math.cos(a):.0f} {y + l*.5*math.sin(a):.0f} {x + l*math.cos(a):.0f} {y + l*math.sin(a) + l*.45:.0f}" stroke="{c}" stroke-width="{l*.035:.1f}" fill="none"/>'
    b += ridge(r, 940, 26, 120, 'url(#gr)')
    for x, y, h, ln in ((60, 1010, 440, 60), (1130, 1010, 470, -70), (300, 1000, 230, -30), (900, 1000, 240, 30)):
        tx, ty = x + ln, y - h
        b += f'<path d="M{x} {y} Q{x + ln*.1:.0f} {y - h*.6:.0f} {tx} {ty}" stroke="#4b6b3c" stroke-width="{h*.05:.0f}" fill="none" stroke-linecap="round"/>'
        for k in range(8):
            b += leaf(tx, ty, h * .46, -math.pi + k * math.pi / 7, r.choice(['#1f8a52', '#2aa364', '#177245']))
    b += ridge(r, 1070, 20, 130, '#0f5238')
    for k in range(17):
        x = k * 78 - 20
        for a in (-2.4, -1.9, -1.3, -.8):
            b += leaf(x, 1200, r.uniform(90, 150), a, r.choice(['#1c7a4c', '#2b9a62', '#0d4a34']))
    for _ in range(16):
        x, y = r.uniform(0, S), r.uniform(1060, 1180); c = r.choice(['#ffd84a', '#ff9f5a', '#fff'])
        b += ''.join(f'<circle cx="{x + 7*math.cos(k*1.257):.0f}" cy="{y + 7*math.sin(k*1.257):.0f}" r="5.5" fill="{c}"/>' for k in range(5)) + f'<circle cx="{x:.0f}" cy="{y:.0f}" r="4" fill="#c2541a"/>'
    return svg(b, d)

def w15():  # Bernsteinhain – giant honey-coloured trees with lanterns
    r = random.Random(115)
    d = grad('sky', [(0, '#c9d884', None), (.4, '#f3e08a', None), (.8, '#ffcf6e', None), (1, '#f6ab4a', None)]) + rgrad('sun', [(0, '#fffdf0', 1), (.4, '#fff2b0', .75), (1, '#ffe07a', 0)])
    d += grad('tr', [(0, '#a8702c', None), (.5, '#c98d3c', None), (1, '#7d4c1c', None)], False) + rgrad('lan', [(0, '#fff8d8', 1), (.3, '#ffd45c', .75), (1, '#ffb02e', 0)]) + grad('gr', [(0, '#dda23c', None), (1, '#8a5a1e', None)])
    b = rect('url(#sky)') + glow(600, 520, 460, 460, 'sun')
    for k in range(16):  # far trunks in the haze
        x = k * 80 + r.uniform(-25, 25); w = r.uniform(12, 24)
        b += f'<path d="M{x-w:.0f} 960 Q{x-w*.5:.0f} 600 {x-w*.8:.0f} 0 H{x+w*.8:.0f} Q{x+w*.5:.0f} 600 {x+w:.0f} 960Z" fill="#d9ad58" opacity=".55"/>'
    b += ridge(r, 930, 22, 160, '#d9a546')
    def crown(cx, cy, rx, ry, n, cols):
        return ''.join(f'<circle cx="{cx + rx*math.sqrt(q)*math.cos(a):.0f}" cy="{cy + ry*math.sqrt(q)*math.sin(a):.0f}" r="{r.uniform(26,62):.0f}" fill="{r.choice(cols)}" opacity=".93"/>' for q, a in ((r.random(), r.uniform(0, 6.283)) for _ in range(n)))
    for x, w, s in ((60, 74, 1), (1140, 80, -1), (300, 36, 1), (905, 38, -1)):
        b += (f'<path d="M{x-w*1.9:.0f} 1070 Q{x-w*.7:.0f} 980 {x-w*.6:.0f} 700 Q{x-w*.7:.0f} 380 {x-w*.95:.0f} 0 H{x+w*.95:.0f} Q{x+w*.7:.0f} 380 {x+w*.6:.0f} 700 Q{x+w*.7:.0f} 980 {x+w*1.9:.0f} 1070Z" fill="url(#tr)"/>'
              f'<path d="M{x} 470 Q{x+s*w*1.6:.0f} 400 {x+s*w*3.2:.0f} 300" stroke="#9c6426" stroke-width="{w*.36:.0f}" fill="none" stroke-linecap="round"/>')
        for k in range(4):
            b += f'<path d="M{x-w*.3+k*w*.2:.0f} {150+k*40} q{r.uniform(-9,9):.0f} 300 {r.uniform(-8,8):.0f} 660" stroke="#6b3f14" stroke-width="3" fill="none" opacity=".35"/>'
        # a drop of amber in the bark
        b += f'<path d="M{x} {600+w} q-{w*.26:.0f} {w*.5:.0f} 0 {w*.72:.0f} q{w*.26:.0f} -{w*.22:.0f} 0 -{w*.72:.0f}Z" fill="#ffb21e"/><circle cx="{x-w*.05:.0f}" cy="{600+w*1.45:.0f}" r="{w*.06:.0f}" fill="#fff3c0"/>'
    cols = ['#f0b13a', '#e59a2a', '#f7c95a', '#d9861f', '#cdbf4a']
    b += crown(120, 40, 330, 130, 34, cols) + crown(1090, 40, 330, 130, 34, cols) + crown(600, -30, 330, 80, 18, cols) + crown(260, 300, 90, 50, 9, cols) + crown(1010, 300, 90, 50, 9, cols)
    for x, y in ((200, 420), (330, 330), (460, 170), (610, 130), (740, 180), (880, 340), (1000, 430)):
        b += f'<path d="M{x} {y-150} V{y}" stroke="#6b3f14" stroke-width="3"/>' + glow(x, y + 26, 74, 74, 'lan') + f'<path d="M{x-15} {y+6} H{x+15} L{x+11} {y+46} H{x-11}Z" fill="#fff0b4" stroke="#8a5210" stroke-width="4"/><path d="M{x-19} {y+7} L{x} {y-10} L{x+19} {y+7}Z" fill="#8a5210"/>'
    b += ridge(r, 1030, 20, 140, 'url(#gr)')
    for x, s in ((420, 1.1), (500, .7), (790, 1), (700, .6), (180, .9), (1010, .9)):  # mushrooms
        b += f'<g transform="translate({x} 1080) scale({s})"><path d="M-9 0 Q-6 -40 -8 -52 H8 Q6 -40 9 0Z" fill="#fff0cc"/><path d="M-42 -44 Q-34 -92 0 -92 Q34 -92 42 -44 Q0 -56 -42 -44Z" fill="#e2701e"/><circle cx="-14" cy="-70" r="6" fill="#fff3d0"/><circle cx="12" cy="-78" r="5" fill="#fff3d0"/><circle cx="22" cy="-60" r="4" fill="#fff3d0"/></g>'
    b += ridge(r, 1120, 14, 120, '#7a4a18')
    for _ in range(46):
        x, y = r.uniform(0, S), r.uniform(1080, 1195)
        b += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="9" ry="4.5" fill="{r.choice(cols)}" transform="rotate({r.uniform(0,180):.0f} {x:.0f} {y:.0f})"/>'
    return svg(b, d)

def gear(x, y, R, n, fill, hole, op=1, rot=0):
    pts = []
    for k in range(n):
        for da, rr in ((-.32, .84), (-.2, 1), (.2, 1), (.32, .84)):
            a = rot + (k + da) / n * 2 * math.pi
            pts.append((x + R * rr * math.cos(a), y + R * rr * math.sin(a)))
    o = poly(pts, fill, op) + f'<circle cx="{x}" cy="{y}" r="{R*.6:.0f}" fill="none" stroke="{hole}" stroke-width="{R*.1:.0f}" opacity="{op}"/><circle cx="{x}" cy="{y}" r="{R*.16:.0f}" fill="{hole}" opacity="{op}"/>'
    return o + ''.join(f'<path d="M{x + R*.18*math.cos(rot+k*1.047):.0f} {y + R*.18*math.sin(rot+k*1.047):.0f} L{x + R*.56*math.cos(rot+k*1.047):.0f} {y + R*.56*math.sin(rot+k*1.047):.0f}" stroke="{hole}" stroke-width="{R*.07:.0f}" opacity="{op}"/>' for k in range(6))

def w16():  # Kupferstadt – clockwork city at dusk
    r = random.Random(116)
    d = grad('sky', [(0, '#5a2a1c', None), (.4, '#a8542a', None), (.75, '#e58f42', None), (1, '#ffc573', None)]) + rgrad('sun', [(0, '#fff0c4', 1), (.3, '#ffcf80', .8), (1, '#ff9a4a', 0)])
    d += grad('cu', [(0, '#7a3a1e', None), (.4, '#d98a4c', None), (1, '#5a2814', None)], False) + grad('roof', [(0, '#4fa08c', None), (1, '#2b6358', None)]) + rgrad('smoke', [(0, '#ffe3c0', .5), (1, '#ffe3c0', 0)])
    b = rect('url(#sky)') + glow(600, 640, 420, 420, 'sun')
    b += gear(170, 230, 210, 16, '#7a3a1e', '#a8542a', .5) + gear(1040, 170, 260, 20, '#6b3019', '#96481f', .5, .1) + gear(860, 420, 110, 12, '#8a4524', '#b8622e', .5, .2) + gear(390, 60, 110, 12, '#8a4524', '#a8542a', .45, .1)
    x = -10
    while x < S:  # far skyline
        w = r.uniform(40, 90); h = r.uniform(120, 330)
        b += f'<rect x="{x:.0f}" y="{930-h:.0f}" width="{w:.0f}" height="{h:.0f}" fill="#a5562c" opacity=".8"/>'
        b += poly([(x, 930 - h), (x + w / 2, 930 - h - r.uniform(20, 70)), (x + w, 930 - h)], '#a5562c', .8); x += w * .9
    def tower(x, w, h, clock=False):
        y = 1010; o = f'<rect x="{x-w/2}" y="{y-h}" width="{w}" height="{h}" fill="url(#cu)"/>'
        for k in range(1, int(h / 90) + 1):
            o += f'<rect x="{x-w/2-6}" y="{y-h+k*90-8}" width="{w+12}" height="11" rx="4" fill="#8a4524"/>'
        o += f'<path d="M{x-w/2-14} {y-h} Q{x-w*.42:.0f} {y-h-w*.7:.0f} {x} {y-h-w*.95:.0f} Q{x+w*.42:.0f} {y-h-w*.7:.0f} {x+w/2+14} {y-h}Z" fill="url(#roof)"/><path d="M{x} {y-h-w*.9:.0f} V{y-h-w*1.4:.0f}" stroke="#2b6358" stroke-width="6"/><circle cx="{x}" cy="{y-h-w*1.4:.0f}" r="8" fill="#ffd27a"/>'
        if clock:
            c = w * .36
            o += f'<circle cx="{x}" cy="{y-h+w*.52:.0f}" r="{c+8:.0f}" fill="#4a2212"/><circle cx="{x}" cy="{y-h+w*.52:.0f}" r="{c:.0f}" fill="#fff0cc"/>' + ''.join(f'<circle cx="{x + c*.8*math.sin(k*.5236):.0f}" cy="{y-h+w*.52 - c*.8*math.cos(k*.5236):.0f}" r="3.4" fill="#5a2814"/>' for k in range(12))
            o += f'<path d="M{x} {y-h+w*.52:.0f} L{x - c*.42:.0f} {y-h+w*.52 - c*.32:.0f} M{x} {y-h+w*.52:.0f} L{x + c*.18:.0f} {y-h+w*.52 - c*.66:.0f}" stroke="#5a2814" stroke-width="7" stroke-linecap="round"/>'
        for k in range(int(h / 90) - (1 if clock else 0)):
            yy = y - 60 - k * 90
            o += ''.join(f'<rect x="{x + q*w*.24 - w*.08:.0f}" y="{yy}" width="{w*.16:.0f}" height="32" rx="{w*.08:.0f}" fill="#ffdc8a"/>' for q in (-1, 1))
        return o
    b += tower(130, 110, 380) + tower(1090, 120, 420) + tower(390, 84, 250) + tower(810, 84, 280) + tower(600, 140, 470, True) + tower(260, 70, 190) + tower(945, 70, 200)
    for x, y in ((250, 330), (900, 560)):  # airships
        b += f'<g transform="translate({x} {y})"><ellipse rx="96" ry="38" fill="#c9743a"/><path d="M-92 -8 Q0 -40 92 -8 M-92 8 Q0 40 92 8" stroke="#7a3a1e" stroke-width="4" fill="none"/><path d="M-84 0 L-122 -28 L-112 0 L-122 28Z" fill="#4fa08c"/><path d="M-32 46 H32 L24 66 H-24Z" fill="#5a2814"/><path d="M-26 34 L-24 48 M26 34 L24 48" stroke="#5a2814" stroke-width="3"/></g>'
    for x, y, q in ((330, 640, 90), (300, 560, 120), (870, 700, 90), (905, 610, 130)):
        b += glow(x, y, q, q * .8, 'smoke')
    b += rect('#4a2212', 1000, 200) + f'<rect y="1000" width="{S}" height="10" fill="#c9743a"/>'
    for k, (R2, n) in enumerate(((90, 14), (70, 12), (100, 16), (64, 12), (92, 14), (76, 12), (96, 14), (70, 12))):
        b += gear(60 + k * 158, 1120 + (k % 2) * 24, R2, n, '#8a4524' if k % 2 else '#b8622e', '#3a1a0e', 1, k * .3)
    return svg(b, d)

def w17():  # Rubinschlucht – canyon of red crystal
    r = random.Random(117)
    d = grad('sky', [(0, '#3d0a18', None), (.45, '#8e1d2c', None), (.8, '#dc5038', None), (1, '#ff9a5e', None)]) + rgrad('moon', [(0, '#ffe2c4', 1), (.75, '#ffb48a', 1), (1, '#ff8a60', 1)]) + rgrad('mg', [(0, '#ff9a70', .6), (1, '#ff5a40', 0)])
    d += grad('w1', [(0, '#a02a30', None), (1, '#5a1020', None)]) + grad('w2', [(0, '#6e1626', None), (1, '#2c0612', None)]) + grad('rub', [(0, '#ffb0a8', None), (.4, '#f0384e', None), (1, '#8a0a28', None)]) + rgrad('rg', [(0, '#ff5a6a', .7), (1, '#ff2a48', 0)])
    b = rect('url(#sky)') + stars(r, 60, 300, '#ffd8c8') + glow(600, 480, 380, 380, 'mg') + '<circle cx="600" cy="480" r="130" fill="url(#moon)"/><circle cx="560" cy="450" r="20" fill="#f09a78" opacity=".5"/><circle cx="640" cy="520" r="30" fill="#f09a78" opacity=".4"/><circle cx="650" cy="430" r="12" fill="#f09a78" opacity=".5"/>'
    for x, w, h in ((420, 90, 190), (800, 110, 230), (560, 60, 120)):  # table mountains
        b += poly([(x - w, 860), (x - w * .8, 860 - h), (x - w * .3, 860 - h - 12), (x + w * .6, 860 - h), (x + w, 860)], '#b33a34', .85)
    b += ridge(r, 850, 20, 140, '#8e2630')
    for sx, x0 in ((1, 0), (-1, S)):  # layered walls
        for k, (f, dx) in enumerate((('url(#w1)', 370), ('url(#w2)', 235))):
            pts = [(x0, 150 + k * 180)]
            for q in range(9):
                pts.append((x0 + sx * (dx * (.35 + .085 * q) + r.uniform(-26, 26)), 190 + k * 180 + q * (100 - k * 20)))
            b += poly(pts + [(x0 + sx * dx * 1.15, 1200), (x0, 1200)], f)
            for q in range(7):
                y = 330 + k * 130 + q * 88
                b += f'<path d="M{x0} {y} q{sx*dx*.25:.0f} {r.uniform(-14,14):.0f} {sx*dx*(.42+.06*q):.0f} {r.uniform(-8,16):.0f}" stroke="#ff7a60" stroke-width="4" fill="none" opacity=".2"/>'
    b += poly([(330, 1200), (520, 860), (680, 860), (870, 1200)], '#ff7a50', .35) + poly([(420, 1200), (560, 860), (640, 860), (780, 1200)], '#ffc08a', .35)
    def gem(x, y, w, h, l):
        t = x + l
        return (poly([(x - w, y), (t - w * .8, y - h * .75), (t, y - h), (t + w * .8, y - h * .7), (x + w, y)], 'url(#rub)') + poly([(t, y - h), (t + w * .8, y - h * .7), (x + w, y), (x + w * .2, y)], '#5a0420', .45) + poly([(t - w * .8, y - h * .75), (t, y - h), (x - w * .1, y), (x - w * .45, y)], '#fff', .28))
    for x, y, s in ((90, 1190, 1.5), (340, 1190, 1), (865, 1190, 1.05), (1110, 1190, 1.6), (230, 800, .6), (985, 760, .65), (600, 1230, .7)):
        b += glow(x, y - 60 * s, 170 * s, 130 * s, 'rg')
        for q, w, h, l in ((-56, 20, 110, -46), (48, 22, 130, 44), (-22, 26, 180, -18), (18, 30, 220, 10)):
            b += gem(x + q * s, y, w * s, h * s, l * s)
    return svg(b, d)

def w18():  # Nachtrosen – garden of thorns under a rose moon
    r = random.Random(118)
    d = grad('sky', [(0, '#1c0a26', None), (.5, '#4a1440', None), (.85, '#8a2a56', None), (1, '#a83e62', None)]) + rgrad('moon', [(0, '#ffeaf0', 1), (.8, '#f7b8cc', 1), (1, '#ee9ab8', 1)]) + rgrad('mg', [(0, '#ff9ac0', .55), (1, '#ff6aa0', 0)])
    b = rect('url(#sky)') + stars(r, 130, 600, '#ffd6ea') + glow(600, 300, 330, 330, 'mg') + '<circle cx="600" cy="300" r="105" fill="url(#moon)"/><circle cx="565" cy="280" r="16" fill="#e58fae" opacity=".5"/><circle cx="635" cy="335" r="24" fill="#e58fae" opacity=".4"/>'
    b += ridge(r, 830, 26, 150, '#5e1c48') + ridge(r, 890, 18, 110, '#451438')
    # wrought-iron arch and fence
    fc = '#1a0818'
    b += f'<path d="M430 1010 V640 Q430 440 600 440 Q770 440 770 640 V1010" stroke="{fc}" stroke-width="20" fill="none"/><path d="M466 1010 V650 Q466 478 600 478 Q734 478 734 650 V1010" stroke="{fc}" stroke-width="8" fill="none"/>'
    for k in range(9):
        a = math.pi + k * math.pi / 8
        b += f'<path d="M{600+150*math.cos(a):.0f} {628+170*math.sin(a):.0f} L{600+134*math.cos(a):.0f} {640+152*math.sin(a):.0f}" stroke="{fc}" stroke-width="7"/>'
    for x in list(range(10, 420, 44)) + list(range(790, 1200, 44)):
        b += f'<path d="M{x} 1010 V790" stroke="{fc}" stroke-width="8"/><path d="M{x-10} 794 L{x} 762 L{x+10} 794Z" fill="{fc}"/>'
    b += f'<path d="M0 830 H425 M0 980 H425 M775 830 H1200 M775 980 H1200" stroke="{fc}" stroke-width="9"/>'
    def rose(x, y, s, c=('#7a0f38', '#b01c50', '#dd3f74', '#ff86a8')):
        o = f'<g transform="translate({x:.0f} {y:.0f}) scale({s:.2f}) rotate({r.uniform(0,70):.0f})">'
        for k in range(5):
            o += f'<ellipse cx="{17*math.cos(k*1.257):.1f}" cy="{17*math.sin(k*1.257):.1f}" rx="19" ry="16" fill="{c[0] if k % 2 else c[1]}"/>'
        for k in range(4):
            o += f'<ellipse cx="{9*math.cos(k*1.571+.5):.1f}" cy="{9*math.sin(k*1.571+.5):.1f}" rx="13" ry="11" fill="{c[2] if k % 2 else c[1]}"/>'
        return o + f'<circle r="8" fill="{c[2]}"/><path d="M-5 1 Q0 -7 5 0 Q3 6 -2 4 Q-4 1 1 0" stroke="{c[3]}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>'
    def vine(p, w):  # thorny stem through the points, with leaves and roses
        q = f'M{p[0][0]} {p[0][1]}'
        for k in range(1, len(p)):
            (ax, ay), (bx, by) = p[k-1], p[k]
            q += f' Q{(ax+bx)/2 + (by-ay)*.28:.0f} {(ay+by)/2 - (bx-ax)*.28:.0f} {bx} {by}'
        o = f'<path d="{q}" stroke="#2a4a34" stroke-width="{w}" fill="none" stroke-linecap="round"/>'
        for x, y in p[1:]:
            for a in (r.uniform(0, 3), r.uniform(3, 6.2)):
                lx, ly = x + 34 * math.cos(a), y + 34 * math.sin(a)
                o += f'<path d="M{x} {y} Q{x + 30*math.cos(a-.6):.0f} {y + 30*math.sin(a-.6):.0f} {lx:.0f} {ly:.0f} Q{x + 30*math.cos(a+.6):.0f} {y + 30*math.sin(a+.6):.0f} {x} {y}Z" fill="#35694a"/>'
        return o + ''.join(rose(x + r.uniform(-6, 6), y + r.uniform(-6, 6), r.uniform(.7, 1.15) * w / 9) for x, y in p[1:])
    b += vine([(430, 1010), (452, 900), (416, 800), (446, 690), (440, 580), (500, 490), (580, 446)], 9) + vine([(770, 1010), (750, 890), (784, 790), (756, 680), (764, 580), (706, 492), (640, 448)], 9)
    b += rect('#260b22', 1005, 195)
    b += '<path d="M500 1200 L560 1008 H640 L700 1200Z" fill="#6b2a52"/>' + ''.join(f'<path d="M{556 - k*k*1.9:.0f} {1024+k*28} H{644 + k*k*1.9:.0f}" stroke="#260b22" stroke-width="4"/>' for k in range(6))
    for x, y in ((0, 1120), (1200, 1100)):
        s = 1 if x == 0 else -1
        b += vine([(x, y), (x + s*90, y - 60), (x + s*180, y + 10), (x + s*280, y - 40), (x + s*380, y + 40)], 13)
        b += vine([(x, 60), (x + s*70, 150), (x + s*30, 260), (x + s*110, 350), (x + s*50, 470)], 11)
    for _ in range(26):
        x, y = r.uniform(0, S), r.uniform(1030, 1190)
        if not 470 < x < 730: b += rose(x, y, r.uniform(.45, .8))
    return svg(b, d)

def w19():  # Sternenmeer – ringed planet and islands in deep indigo
    r = random.Random(119)
    d = grad('sky', [(0, '#0a0826', None), (.5, '#1c1650', None), (1, '#38206a', None)]) + rgrad('n1', [(0, '#c24fb0', .5), (1, '#c24fb0', 0)]) + rgrad('n2', [(0, '#3f7cff', .5), (1, '#3f7cff', 0)])
    d += rgrad('pl', [(0, '#ffe0b8', 1), (.45, '#e58fb0', 1), (.8, '#7a4ab8', 1), (1, '#3a2478', 1)], .35, .3, .8) + grad('ring', [(0, '#ffd9a8', .1), (.5, '#ffe8cc', .95), (1, '#b48cff', .1)], False) + grad('rock', [(0, '#5a4a9a', None), (1, '#1a1240', None)]) + rgrad('p2', [(0, '#bff4ff', 1), (1, '#2f6ab8', 1)], .35, .3, .8)
    b = rect('url(#sky)')
    for x, y, a, c, i in ((250, 420, 420, 200, 'n1'), (900, 650, 460, 240, 'n2'), (500, 900, 400, 170, 'n1'), (760, 130, 360, 160, 'n2')):
        b += f'<g transform="rotate(-24 {x} {y})">' + glow(x, y, a, c, i) + '</g>'
    b += stars(r, 420, S)
    for k in range(200):  # milky way
        t = r.uniform(0, 1); b += f'<circle cx="{t*S:.0f}" cy="{900 - t*700 + r.gauss(0, 55):.0f}" r="{r.uniform(.5,1.7):.1f}" fill="#e6dcff" opacity="{r.uniform(.3,.9):.2f}"/>'
    b += '<g transform="translate(760 250) rotate(-18)"><path d="M-235 0 A235 52 0 0 1 235 0" fill="none" stroke="url(#ring)" stroke-width="26"/><circle r="122" fill="url(#pl)"/><path d="M-112 -44 Q0 -14 112 -46 M-121 4 Q0 38 121 0 M-108 54 Q0 84 106 54" stroke="#fff" stroke-width="9" fill="none" opacity=".16"/><path d="M-235 0 A235 52 0 0 0 235 0" fill="none" stroke="url(#ring)" stroke-width="26"/><path d="M-204 0 A204 42 0 0 0 204 0" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/></g>'
    b += '<circle cx="380" cy="150" r="42" fill="url(#p2)"/><circle cx="170" cy="640" r="24" fill="url(#pl)"/>'
    for c in ([(120, 180), (190, 240), (270, 225), (330, 300), (300, 390), (215, 370)], [(960, 480), (1030, 540), (1100, 510), (1150, 590), (1060, 640)], [(420, 520), (500, 470), (570, 540), (650, 500)]):  # constellations
        b += '<path d="M' + ' L'.join(f'{x} {y}' for x, y in c) + '" stroke="#bcd0ff" stroke-width="2" fill="none" opacity=".45"/>'
        b += ''.join(f'<path d="M{x} {y-11} L{x+3} {y-3} L{x+11} {y} L{x+3} {y+3} L{x} {y+11} L{x-3} {y+3} L{x-11} {y} L{x-3} {y-3}Z" fill="#fff"/>' for x, y in c)
    for x, y in ((560, 90), (1010, 360), (70, 480)):  # shooting stars
        b += f'<path d="M{x} {y} l-120 58" stroke="#fff" stroke-width="3" opacity=".25"/><path d="M{x} {y} l-46 22" stroke="#fff" stroke-width="4" opacity=".7" stroke-linecap="round"/>'
    def island(x, y, w):
        pts = [(x - w, y)] + [(x - w + 2 * w * k / 8, y + w * (1.05 - abs(k - 4) * .24) * r.uniform(.8, 1.15)) for k in range(1, 8)] + [(x + w, y)]
        o = poly(pts, 'url(#rock)') + f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{w*.17:.0f}" fill="#7a66c8"/><ellipse cx="{x}" cy="{y-3}" rx="{w*.9:.0f}" ry="{w*.12:.0f}" fill="#9a86e8"/>'
        for k in range(4):
            tx = x - w * .6 + k * w * .4 + r.uniform(-6, 6); h = w * r.uniform(.4, .75)
            o += f'<path d="M{tx:.0f} {y} V{y-h*.5:.0f}" stroke="#2a1c5a" stroke-width="{w*.05:.0f}"/><circle cx="{tx:.0f}" cy="{y-h*.7:.0f}" r="{h*.34:.0f}" fill="{r.choice(["#c46ad0", "#8a7cff", "#5ab4e8"])}"/><circle cx="{tx-h*.1:.0f}" cy="{y-h*.8:.0f}" r="{h*.12:.0f}" fill="#fff" opacity=".35"/>'
        return o
    b += island(230, 900, 130) + island(985, 960, 150) + island(610, 1070, 175) + island(60, 1110, 90) + island(850, 780, 60) + island(400, 790, 52)
    return svg(b, d)

def w20():  # Schwarze Sonne – the darkest world
    r = random.Random(120)
    d = rgrad('sky', [(0, '#1c0c10', 1), (.45, '#0a0508', 1), (1, '#000', 1)], .5, .3, .8)
    d += rgrad('cor', [(0, '#fff', 0), (.47, '#fff', 0), (.5, '#fff6e6', 1), (.54, '#ffb870', .75), (.68, '#b8361a', .28), (1, '#5a0a10', 0)]) + grad('ob', [(0, '#1c1416', None), (.5, '#0c0809', None), (1, '#000', None)], False) + rgrad('red', [(0, '#c8381c', .5), (1, '#c8381c', 0)])
    b = rect('url(#sky)') + stars(r, 90, 900, '#cbb8b4')
    for k in range(44):  # rays of the corona
        a = k / 44 * 2 * math.pi + r.uniform(-.05, .05); l = r.uniform(220, 460); w = r.uniform(.008, .03)
        b += poly([(600 + 168 * math.cos(a - w), 330 + 168 * math.sin(a - w)), (600 + l * math.cos(a), 330 + l * math.sin(a)), (600 + 168 * math.cos(a + w), 330 + 168 * math.sin(a + w))], '#ffcf9a', round(r.uniform(.06, .3), 2))
    b += '<circle cx="600" cy="330" r="345" fill="url(#cor)"/><circle cx="600" cy="330" r="170" fill="#000"/><circle cx="712" cy="203" r="9" fill="#fff"/><circle cx="712" cy="203" r="26" fill="#ffe8cc" opacity=".35"/>'
    for _ in range(30):  # shattered moon drifting past
        a = r.uniform(0, 6.283); q = r.uniform(300, 560); x, y, s = 600 + q * math.cos(a), 350 + q * .55 * math.sin(a), r.uniform(6, 26)
        b += poly([(x + s * r.uniform(.6, 1.2) * math.cos(k * 1.05), y + s * r.uniform(.5, 1) * math.sin(k * 1.05)) for k in range(6)], '#120c0e', 1, 'stroke="#ff9a5a" stroke-opacity=".35" stroke-width="1.5"')
    b += ridge(r, 850, 60, 90, '#0c0708', sharp=True) + glow(600, 900, 620, 90, 'red', .55)
    for x, w, h in ((90, 46, 520), (1110, 50, 560), (270, 34, 360), (930, 36, 380), (400, 24, 230), (800, 24, 250)):  # obelisks with ember runes
        y = 1080
        b += poly([(x - w, y), (x - w * .66, y - h), (x, y - h - w * 1.1), (x + w * .66, y - h), (x + w, y)], 'url(#ob)', 1, 'stroke="#ff8a4a" stroke-opacity=".28" stroke-width="2"')
        for k in range(int(h / 80)):
            yy = y - h + 40 + k * 70; q = w * .2
            b += f'<path d="M{x-q:.0f} {yy} l{q:.0f} {-q*1.3:.0f} l{q:.0f} {q*1.3:.0f} M{x} {yy-q*1.3:.0f} v{q*2.8:.0f}" stroke="#ff6a34" stroke-width="3.4" fill="none" opacity="{.75 - k*.08:.2f}"/>'
    b += ridge(r, 1060, 22, 80, '#050304', sharp=True)
    for _ in range(9):  # glowing cracks
        x, y = r.uniform(60, 1140), r.uniform(1090, 1180)
        b += f'<path d="M{x:.0f} {y:.0f} l{r.uniform(20,50):.0f} {r.uniform(-12,12):.0f} l{r.uniform(15,40):.0f} {r.uniform(-14,14):.0f} l{r.uniform(10,40):.0f} {r.uniform(-10,10):.0f}" stroke="#e24a20" stroke-width="{r.uniform(2,4):.1f}" fill="none" opacity=".6"/>'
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
    elif kind == 'igloo':  # snow cap with a frozen star
        body = f'<circle cx="100" cy="58" r="56" fill="url(#o)"/>' + ''.join(f'<path d="M100 58 L{100+34*math.cos(k*1.047+.52):.0f} {58+34*math.sin(k*1.047+.52):.0f}" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' for k in range(6)) + f'<path d="M20 220 L100 92 L180 220Z" fill="url(#r)"/><path d="M58 160 L100 92 L142 160 Q128 150 118 164 Q104 146 92 166 Q78 150 58 160Z" fill="#fff"/>'
    elif kind == 'icecrown':
        body = f'<circle cx="100" cy="110" r="90" fill="url(#o)" opacity=".8"/><path d="M22 220 L34 120 L58 176 L74 70 L92 160 L100 16 L108 160 L126 70 L142 176 L166 120 L178 220Z" fill="url(#r)"/><path d="M100 16 L108 160 L126 70 L142 176 L166 120 L178 220 L100 220Z" fill="#3f86ba" opacity=".3"/>'
    elif kind == 'shell':
        body = f'<circle cx="100" cy="70" r="60" fill="url(#o)"/><path d="M24 220 Q14 120 100 88 Q186 120 176 220Z" fill="url(#r)"/>' + ''.join(f'<path d="M100 92 Q{100+q*34} 140 {100+q*36} 220" stroke="#fff" stroke-width="5" fill="none" opacity=".55"/>' for q in (-2, -1, 0, 1, 2)) + f'<circle cx="100" cy="74" r="20" fill="#fff"/><circle cx="93" cy="67" r="7" fill="{glow}"/>'
    elif kind == 'leafroof':
        body = f'<circle cx="100" cy="66" r="50" fill="url(#o)"/>' + ''.join(f'<path d="M100 78 Q{100+q*46} {84+abs(q)*8} {100+q*54} {172+(2-abs(q))*24} Q{100+q*20} {150+(2-abs(q))*10} 100 78Z" fill="{c1 if q % 2 else c2}"/>' for q in (-1.7, 1.7, -1, 1)) + f'<path d="M46 220 L100 80 L154 220Z" fill="url(#r)"/><path d="M100 80 V220" stroke="#fff" stroke-width="3" opacity=".4"/><circle cx="100" cy="62" r="13" fill="{glow}"/>'
    elif kind == 'amber':
        body = f'<circle cx="100" cy="78" r="72" fill="url(#o)"/><path d="M100 22 Q138 74 128 100 Q100 128 72 100 Q62 74 100 22Z" fill="#ffb21e" stroke="#8a5210" stroke-width="5"/><path d="M88 62 Q82 80 90 94" stroke="#fff6d0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M22 220 Q44 140 100 122 Q156 140 178 220Z" fill="url(#r)"/>'
    elif kind == 'gear':
        body = f'<circle cx="100" cy="76" r="68" fill="url(#o)"/>' + gear(100, 76, 50, 10, c2, c1) + f'<path d="M30 220 Q34 146 100 128 Q166 146 170 220Z" fill="url(#r)"/><path d="M28 206 H172" stroke="{c2}" stroke-width="9"/>'
    elif kind == 'ruby':
        body = f'<circle cx="100" cy="84" r="84" fill="url(#o)"/><path d="M62 40 H138 L164 78 L100 156 L36 78Z" fill="#e02a48"/><path d="M62 40 L78 78 H36Z M138 40 L122 78 H164Z" fill="#ff8a90"/><path d="M78 78 H122 L100 156Z" fill="#ff5a6a"/><path d="M62 40 H138 L122 78 H78Z" fill="#ffc0bc"/><path d="M24 220 L70 128 L100 158 L130 128 L176 220Z" fill="url(#r)"/>'
    elif kind == 'rose':
        body = f'<circle cx="100" cy="82" r="72" fill="url(#o)" opacity=".7"/><path d="M26 220 Q60 160 100 118 Q140 160 174 220Z" fill="url(#r)"/><path d="M70 118 Q40 120 30 96 Q62 88 82 108Z M130 118 Q160 120 170 96 Q138 88 118 108Z" fill="#35694a"/>' + ''.join(f'<ellipse cx="{100+24*math.cos(k*1.257):.0f}" cy="{78+24*math.sin(k*1.257):.0f}" rx="28" ry="24" fill="{"#8a1240" if k % 2 else "#c02458"}"/>' for k in range(5)) + '<circle cx="100" cy="78" r="23" fill="#e8507e"/><path d="M88 80 Q100 60 113 78 Q108 94 95 88 Q90 78 102 77" stroke="#ffb0c6" stroke-width="5" fill="none" stroke-linecap="round"/>'
    elif kind == 'orbit':
        body = f'<circle cx="100" cy="74" r="72" fill="url(#o)" opacity=".8"/><path d="M30 86 A72 20 -14 0 1 170 62" stroke="{glow}" stroke-width="7" fill="none"/><circle cx="100" cy="74" r="34" fill="#e59ac0"/><path d="M68 66 Q100 80 133 66" stroke="#fff" stroke-width="5" opacity=".4" fill="none"/><path d="M30 86 A72 20 -14 0 0 170 62" stroke="{glow}" stroke-width="7" fill="none"/><path d="M24 220 L100 112 L176 220Z" fill="url(#r)"/>'
    elif kind == 'eclipse':
        body = f'<circle cx="100" cy="80" r="80" fill="url(#o)"/><circle cx="100" cy="80" r="42" fill="{glow}"/><circle cx="100" cy="80" r="37" fill="#000"/><path d="M34 220 L58 128 L100 150 L142 128 L166 220Z" fill="url(#r)" stroke="{glow}" stroke-opacity=".4" stroke-width="3"/>'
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
    ('igloo', '#3a4a8a', '#6f8cd0', '#7dffd8'),
    ('icecrown', '#7fc0e4', '#f2fcff', '#d8f4ff'),
    ('shell', '#ff8f8a', '#ffc4a8', '#8ff0ec'),
    ('leafroof', '#177245', '#3fb873', '#ffe27a'),
    ('amber', '#8a5210', '#d9983a', '#ffd45c'),
    ('gear', '#5a2814', '#d98a4c', '#ffc573'),
    ('ruby', '#3a0a18', '#8e1d2c', '#ff6a70'),
    ('rose', '#260b22', '#5e1c48', '#ff86a8'),
    ('orbit', '#1c1650', '#4a3a9a', '#ffe0b8'),
    ('eclipse', '#050304', '#241a1c', '#ffb070'),
]

for i, fn in enumerate([w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12, w13, w14, w15, w16, w17, w18, w19, w20], 1):
    open(os.path.join(R, f'bg-w{i}.svg'), 'w').write(fn())
    open(os.path.join(R, f'top-w{i}.svg'), 'w').write(top(*TOPS[i - 1]))
print('ok')
