# Generates the 30 world backgrounds (1 to 10 bright -> dark, 11 to 20 and 21 to 30 see below) and tower tops.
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

# ------------------------------------------------------------------ worlds 21 to 30
# Out of the black of world 20 through night blue and cave light into a pink dawn, over bright days (sky, coast, fields) into
# the evening (savanna, bay), the neon night and at last the dragon's cave, which is almost black.
def path(d, fill='none', stroke=None, w=0, op=1, extra=''):
    return f'<path d="{d}" fill="{fill}"' + (f' stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if stroke else '') + f' opacity="{op}" {extra}/>'

def at(x, y, s, body, flip=1):
    return f'<g transform="translate({x:.0f} {y:.0f}) scale({s*flip:.2f} {s:.2f})">{body}</g>'

def w21():  # Laternenfluss – paper lanterns on a night river
    r = random.Random(121)
    d = grad('sky', [(0, '#04050f', None), (.4, '#0f1738', None), (.75, '#2b3064', None), (1, '#5a4a78', None)]) + grad('riv', [(0, '#3a3a70', None), (.35, '#18204a', None), (1, '#070a1e', None)])
    d += rgrad('lg', [(0, '#ffe2a0', .95), (.3, '#ffab48', .5), (1, '#ff7a20', 0)]) + grad('pap', [(0, '#ffd27a', None), (.55, '#ff9a3c', None), (1, '#e8562a', None)]) + rgrad('mg', [(0, '#dfe6ff', .5), (1, '#8fa4ff', 0)])
    b = rect('url(#sky)') + stars(r, 240, 620) + glow(790, 170, 230, 230, 'mg')
    b += path('M790 90 A82 82 0 1 0 862 206 A66 66 0 1 1 790 90Z', '#f3f0ff')
    b += ridge(r, 690, 60, 200, '#1c2250') + ridge(r, 740, 40, 150, '#151a40')
    b += rect('url(#riv)', 780, 420)
    # little houses with light on both banks
    for x, w, h in ((345, 70, 84), (430, 56, 62), (770, 62, 74), (855, 74, 96), (240, 80, 100), (970, 84, 110), (110, 80, 90), (1090, 90, 100)):
        b += f'<rect x="{x-w/2:.0f}" y="{790-h}" width="{w}" height="{h}" fill="#0c1030"/>' + path(f'M{x-w*.75:.0f} {792-h} Q{x-w*.3:.0f} {780-h} {x} {760-h-w*.18:.0f} Q{x+w*.3:.0f} {780-h} {x+w*.75:.0f} {792-h}Z', '#090c26')
        for q in (-.24, .24):
            b += f'<rect x="{x+w*q-7:.0f}" y="{806-h}" width="14" height="22" rx="2" fill="#ffc266"/><rect x="{x+w*q-6:.0f}" y="{800+h*.3:.0f}" width="12" height="{h*.5:.0f}" fill="#ffab48" opacity=".22"/>'
    # moon bridge and its reflection: together a full circle
    b += path('M400 802 Q600 610 800 802 L768 802 Q600 676 432 802Z', '#0a0d28') + path('M400 800 Q600 608 800 800', 'none', '#3c437e', 5)
    b += ''.join(path(f'M{x} {802 - 98*(1-((x-600)/200)**2):.0f} v-30', 'none', '#3c437e', 5) for x in range(430, 790, 34)) + path('M400 772 Q600 578 800 772', 'none', '#3c437e', 6)
    b += path('M432 806 Q600 930 768 806 L800 806 Q600 996 400 806Z', '#05071a', op=.55)
    for x in (470, 600, 730):
        y = 802 - 98*(1-((x-600)/200)**2) - 40
        b += glow(x, y, 46, 46, 'lg') + f'<ellipse cx="{x}" cy="{y:.0f}" rx="11" ry="14" fill="url(#pap)"/>'
    for _ in range(46):
        x, y = r.uniform(0, S), r.uniform(800, 1190)
        b += f'<rect x="{x:.0f}" y="{y:.0f}" width="{r.uniform(30,150):.0f}" height="2.5" rx="1" fill="{r.choice(["#8f9ae8","#ffb866","#6d78c8"])}" opacity="{r.uniform(.12,.4):.2f}"/>'
    def lotus(x, y, s):  # lantern in a lotus flower
        o = glow(0, -26, 110, 100, 'lg') + glow(0, 40, 60, 90, 'lg', .5)
        for q in (-52, -30, 30, 52, -12, 12):
            o += path(f'M{q*.3:.0f} 8 Q{q*1.5-10:.0f} {-18+abs(q)*.2:.0f} {q*1.25:.0f} {-46+abs(q)*.5:.0f} Q{q*.4+12:.0f} -12 {q*.3:.0f} 8Z', '#ff8fa8' if abs(q) > 20 else '#ffc2c8')
        return at(x, y, s, o + '<rect x="-17" y="-54" width="34" height="44" rx="9" fill="url(#pap)"/><path d="M-17 -40 H17 M-17 -25 H17" stroke="#c2481e" stroke-width="2" opacity=".6"/><path d="M-46 4 Q0 26 46 4 Q24 -8 0 -6 Q-24 -8 -46 4Z" fill="#ff7a96"/>')
    for x, y, s in ((520, 900, .6), (700, 880, .5), (390, 960, .85), (820, 975, .9), (610, 1010, 1), (470, 1110, 1.25), (745, 1125, 1.35), (180, 1040, 1), (1030, 1060, 1.1), (270, 900, .6), (930, 890, .6)):
        b += lotus(x, y, s)
    for x, y, s in ((420, 90, .8), (520, 215, .55), (640, 110, .6), (360, 250, .45), (700, 260, .4), (850, 330, .5), (580, 40, .4), (150, 200, .8), (1030, 150, .8), (240, 420, .6), (980, 440, .6), (470, 420, .4), (750, 470, .4)):
        b += at(x, y, s, glow(0, 0, 90, 90, 'lg') + '<path d="M-26 -34 Q0 -48 26 -34 L20 34 H-20Z" fill="url(#pap)"/><ellipse cx="0" cy="34" rx="20" ry="5" fill="#fff0b8"/>')
    for sx, x0 in ((1, 0), (-1, S)):  # willow
        for k in range(12):
            x = x0 + sx * (10 + k * 34); l = r.uniform(130, 330) * (1.25 - k * .07)
            b += path(f'M{x} -10 Q{x+sx*16} {l*.5:.0f} {x+sx*6} {l:.0f}', 'none', '#0b1230', 5) + ''.join(f'<ellipse cx="{x+sx*(9+(j%2)*10-5):.0f}" cy="{j*24+10}" rx="4.5" ry="13" fill="#101a40" transform="rotate({(18 if j%2 else -18)} {x} {j*24+10})"/>' for j in range(int(l / 24)))
    return svg(b, d)

def w22():  # Pilzgrotte – glowing mushrooms in a deep cave
    r = random.Random(122)
    d = rgrad('bgc', [(0, '#1f6a86', 1), (.4, '#173a68', 1), (.75, '#141a44', 1), (1, '#0a0a26', 1)], .5, .62, .75)
    d += rgrad('cy', [(0, '#7ffcf0', .75), (1, '#2ad0e0', 0)]) + rgrad('mag', [(0, '#ff9af0', .7), (1, '#c040e8', 0)]) + rgrad('vio', [(0, '#c0a8ff', .7), (1, '#6a4cf0', 0)])
    d += grad('cc', [(0, '#c8fff6', None), (.4, '#39d8d6', None), (1, '#1a7ea8', None)]) + grad('cm', [(0, '#ffd8fa', None), (.4, '#f070e0', None), (1, '#8a34b8', None)]) + grad('cv', [(0, '#e8deff', None), (.4, '#a088ff', None), (1, '#5638b8', None)])
    d += grad('st', [(0, '#e8f4ff', None), (1, '#5a78b0', None)]) + grad('pool', [(0, '#2fb8c8', None), (1, '#123a66', None)])
    b = rect('url(#bgc)')
    def spikes(base, dirn, col, n, lo, hi, w):
        o = ''
        for k in range(n):
            x = k * S / (n - 1) + r.uniform(-24, 24); h = r.uniform(lo, hi) * (.55 + .75 * abs(x - 600) / 600); ww = r.uniform(.7, 1.2) * w
            o += f'M{x-ww:.0f} {base} Q{x-ww*.25:.0f} {base+dirn*h*.45:.0f} {x:.0f} {base+dirn*h:.0f} Q{x+ww*.25:.0f} {base+dirn*h*.45:.0f} {x+ww:.0f} {base}Z '
        return path(o, col)
    b += spikes(-5, 1, '#1b2c66', 15, 200, 420, 56) + spikes(860, -1, '#1a3f70', 13, 60, 200, 60)
    b += '<rect y="850" width="1200" height="350" fill="#123058"/>' + spikes(-5, 1, '#111a48', 12, 120, 330, 72) + rect('#0f1640', 0, 26)
    b += '<ellipse cx="600" cy="960" rx="330" ry="58" fill="url(#pool)"/><ellipse cx="600" cy="952" rx="280" ry="38" fill="#7ff4ee" opacity=".22"/>' + ''.join(f'<rect x="{r.uniform(330,800):.0f}" y="{r.uniform(925,990):.0f}" width="{r.uniform(24,80):.0f}" height="3" rx="1" fill="#d8fffa" opacity=".5"/>' for _ in range(12))
    def shroom(x, y, s, c, g, lean=0):
        o = glow(lean, -150, 190, 150, g) + path(f'M-16 0 Q-6 -70 {lean-13} -140 H{lean+13} Q12 -70 18 0Z', 'url(#st)')
        o += f'<g transform="translate({lean} -140) rotate({lean*.25:.0f})"><ellipse rx="66" ry="15" fill="#20164e" opacity=".55"/>' + ''.join(path(f'M{q} 8 L{q*.35:.0f} -4', 'none', '#fff', 2, .35) for q in range(-56, 57, 14))
        o += path('M-92 0 Q-88 -84 0 -92 Q88 -84 92 0 Q46 18 0 18 Q-46 18 -92 0Z', f'url(#{c})') + path('M-72 -26 Q-60 -72 -10 -80', 'none', '#fff', 7, .5)
        o += ''.join(f'<ellipse cx="{a}" cy="{q}" rx="{e}" ry="{e*.7:.0f}" fill="#fff" opacity=".7"/>' for a, q, e in ((-40, -30, 11), (8, -56, 13), (44, -26, 10), (-6, -16, 7), (62, -6, 5))) + '</g>'
        return at(x, y, s, o)
    b += shroom(505, 900, .62, 'cv', 'vio', -14) + shroom(690, 905, .7, 'cm', 'mag', 16) + shroom(600, 890, .45, 'cc', 'cy')
    b += shroom(215, 960, 1.5, 'cc', 'cy', 20) + shroom(1000, 960, 1.6, 'cm', 'mag', -24) + shroom(80, 1010, 1.2, 'cm', 'mag', 10) + shroom(1140, 1020, 1.25, 'cv', 'vio', -10)
    b += shroom(362, 1010, 1.15, 'cm', 'mag', 14) + shroom(845, 1015, 1.2, 'cc', 'cy', -16)
    b += ridge(r, 1050, 22, 120, '#0b1236')
    for x, y, s, c, g in ((430, 1115, .7, 'cc', 'cy'), (500, 1140, .45, 'cv', 'vio'), (770, 1130, .62, 'cv', 'vio'), (700, 1150, .4, 'cm', 'mag'), (300, 1130, .7, 'cv', 'vio'), (920, 1130, .7, 'cm', 'mag')):
        b += shroom(x, y, s, c, g, r.uniform(-14, 14))
    b += ridge(r, 1140, 16, 90, '#070b24')
    for k in range(34):  # glow worms on threads
        x = r.uniform(0, S); l = r.uniform(60, 260)
        b += f'<path d="M{x:.0f} 0 V{l:.0f}" stroke="#7fd8f0" stroke-width="1" opacity=".3"/><circle cx="{x:.0f}" cy="{l:.0f}" r="3.4" fill="#c8fff6"/><circle cx="{x:.0f}" cy="{l:.0f}" r="13" fill="url(#cy)"/>'
    for _ in range(70):
        b += f'<circle cx="{r.uniform(0,S):.0f}" cy="{r.uniform(200,1150):.0f}" r="{r.uniform(1.2,4):.1f}" fill="{r.choice(["#a8fff4","#ffb8f4","#d0c0ff"])}" opacity="{r.uniform(.3,.9):.2f}"/>'
    return svg(b, d)

def w23():  # Kirschtempel – pagoda at dawn
    r = random.Random(123)
    d = grad('sky', [(0, '#8d86cf', None), (.35, '#d7a3cc', None), (.65, '#ffc4bf', None), (1, '#ffe9cf', None)]) + rgrad('sg', [(0, '#fff', .8), (1, '#fff0e0', 0)]) + grad('fuji', [(0, '#8c86c4', None), (1, '#c8a4cc', None)])
    d += grad('wat', [(0, '#ffd9cc', None), (1, '#b49ad0', None)]) + grad('roof', [(0, '#5a4a86', None), (1, '#33285a', None)]) + grad('red', [(0, '#e8574e', None), (1, '#b8303e', None)])
    b = rect('url(#sky)') + glow(600, 430, 420, 420, 'sg') + '<circle cx="600" cy="430" r="150" fill="#ff8f86" opacity=".9"/>'
    b += path('M130 800 Q400 700 515 520 Q600 494 685 520 Q800 700 1070 800Z', 'url(#fuji)') + path('M515 520 Q600 494 685 520 Q714 566 742 606 L700 588 L672 622 L640 584 L606 628 L570 586 L534 620 L500 588 L458 606 Q490 562 515 520Z', '#fff8fa')
    for x, y, w in ((250, 620, 200), (900, 560, 230), (520, 700, 260), (1050, 690, 200), (120, 480, 170)):
        b += f'<rect x="{x-w/2}" y="{y}" width="{w}" height="16" rx="8" fill="#fff" opacity=".5"/><rect x="{x-w/2+50}" y="{y+22}" width="{w*.8:.0f}" height="11" rx="5" fill="#fff" opacity=".35"/>'
    b += ridge(r, 800, 20, 130, '#b58fbe') + ridge(r, 835, 16, 100, '#8f6fa6') + rect('url(#wat)', 880, 320)
    def pagoda(x, y, s):
        o, yy = '', 0
        for k in range(5):
            w = 108 - k * 15; h = 46 - k * 3
            o += f'<rect x="{-w/2:.0f}" y="{yy-h}" width="{w}" height="{h}" fill="url(#red)"/>' + ''.join(f'<rect x="{q*w*.27-w*.08:.0f}" y="{yy-h+12}" width="{w*.16:.0f}" height="{h-18}" rx="2" fill="#ffe2a6"/>' for q in (-1, 0, 1))
            yy -= h; e = w * .5 + 38
            o += path(f'M{-e:.0f} {yy-4} Q{-e*.66:.0f} {yy-2} {-w*.4:.0f} {yy-30} H{w*.4:.0f} Q{e*.66:.0f} {yy-2} {e:.0f} {yy-4} Q{e*.8:.0f} {yy+10} {w*.5:.0f} {yy+9} H{-w*.5:.0f} Q{-e*.8:.0f} {yy+10} {-e:.0f} {yy-4}Z', 'url(#roof)')
            yy -= 27
        return at(x, y, s, o + path(f'M0 {yy} V{yy-62}', 'none', '#d9a441', 6) + ''.join(f'<circle cx="0" cy="{yy-14-q*13}" r="{8-q}" fill="#f2c65a"/>' for q in range(4)) + '<rect x="-76" y="0" width="152" height="16" fill="#6a5a92"/>')
    b += path('M330 890 Q470 826 640 852 Q820 826 900 890Z', '#7a5c94') + pagoda(690, 858, .98)
    for x, y, s in ((400, 872, .55), (468, 862, .5), (560, 862, .55), (830, 868, .6)):  # round blossom trees by the temple
        b += at(x, y, s, path('M0 0 V-60', 'none', '#5a3a56', 10) + ''.join(f'<circle cx="{r.uniform(-50,50):.0f}" cy="{-92+r.uniform(-34,30):.0f}" r="{r.uniform(20,34):.0f}" fill="{r.choice(["#ffb6cf","#ffd0df","#f99cbf"])}"/>' for _ in range(11)))
    # reflection and torii in the water
    b += f'<g opacity=".28">{path("M615 900 H765 L742 1010 H638Z", "#c8485a")}<ellipse cx="600" cy="960" rx="130" ry="50" fill="#ff8f86"/></g>'
    for _ in range(34):
        b += f'<rect x="{r.uniform(0,S):.0f}" y="{r.uniform(895,1180):.0f}" width="{r.uniform(40,170):.0f}" height="3" rx="1" fill="#fff" opacity="{r.uniform(.25,.65):.2f}"/>'
    b += at(470, 1078, 1.05, '<g opacity=".25"><rect x="-62" y="0" width="16" height="80" fill="#a02838"/><rect x="46" y="0" width="16" height="80" fill="#a02838"/></g>' + path('M-62 0 L-56 -170 H-42 L-44 0Z M62 0 L56 -170 H42 L44 0Z', 'url(#red)') + '<rect x="-76" y="-138" width="152" height="13" fill="#c83a44"/><rect x="-9" y="-172" width="18" height="36" fill="#c83a44"/>' + path('M-104 -196 Q0 -172 104 -196 L98 -168 Q0 -152 -98 -168Z', '#3a2c5e'))
    def branch(p, s):  # blossom branch
        q = f'M{p[0][0]} {p[0][1]} ' + ' '.join(f'L{x} {y}' for x, y in p[1:])
        o = path(q, 'none', '#4c3150', 12 * s)
        for k in range(1, len(p)):
            (ax, ay), (bx, by) = p[k-1], p[k]
            for _ in range(int(15 * s)):
                t = r.random(); x, y = ax + (bx - ax) * t + r.gauss(0, 26 * s), ay + (by - ay) * t + r.gauss(0, 24 * s); q = r.uniform(7, 13) * s; c = r.choice(['#ffc2d8', '#ffdbe7', '#ff9fc2', '#fff2f6'])
                o += ''.join(f'<circle cx="{x+q*.8*math.cos(j*1.257):.0f}" cy="{y+q*.8*math.sin(j*1.257):.0f}" r="{q*.62:.1f}" fill="{c}"/>' for j in range(5)) + f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{q*.32:.1f}" fill="#d9487c"/>'
        return o
    b += branch([(0, 60), (170, 110), (330, 90), (450, 150)], 1.2) + branch([(170, 110), (270, 210), (380, 240)], 1) + branch([(1200, 30), (1010, 90), (860, 70), (760, 120)], 1.2) + branch([(1010, 90), (930, 190), (850, 215)], 1)
    b += branch([(1200, 1130), (1040, 1090), (900, 1130), (800, 1110)], 1.1) + branch([(0, 1170), (160, 1120), (320, 1165)], 1.1)
    for _ in range(50):
        x, y = r.uniform(0, S), r.uniform(0, S)
        b += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="7" ry="4" fill="#ff9fc2" opacity=".75" transform="rotate({r.uniform(0,180):.0f} {x:.0f} {y:.0f})"/>'
    return svg(b, d)

def w24():  # Wolkenreich – islands above the clouds
    r = random.Random(124)
    d = grad('sky', [(0, '#6db7f2', None), (.45, '#b5defb', None), (.8, '#fdeedb', None), (1, '#ffe0c4', None)]) + rgrad('sun', [(0, '#fff', 1), (.3, '#fffbe8', .8), (1, '#fff3cc', 0)])
    d += grad('rock', [(0, '#b7a3c8', None), (1, '#7d78b4', None)]) + grad('wall', [(0, '#ffffff', None), (.6, '#f3ecf8', None), (1, '#cfc6e6', None)], False) + grad('gold', [(0, '#fff0b0', None), (.5, '#f5c04a', None), (1, '#c98a24', None)], False)
    b = rect('url(#sky)') + glow(600, 250, 440, 400, 'sun')
    for k, c in enumerate(('#ff9aa8', '#ffc78a', '#fff0a0', '#b4ecb8', '#a8d4ff', '#c9b4f8')):  # rainbow
        b += f'<circle cx="600" cy="980" r="{560-k*15}" fill="none" stroke="{c}" stroke-width="15" opacity=".5"/>'
    for x, y, s, o in ((180, 200, 1.2, .8), (1010, 150, 1.3, .85), (420, 110, .8, .7), (820, 330, .9, .6), (330, 420, 1, .6), (1080, 480, 1.1, .7), (90, 560, 1.1, .7)):
        b += cloud(x, y, s, op=o)
    def spire(x, y, w, h, dome=True):
        o = f'<rect x="{x-w/2:.0f}" y="{y-h}" width="{w}" height="{h}" fill="url(#wall)"/><rect x="{x-w*.62:.0f}" y="{y-h}" width="{w*1.24:.0f}" height="{w*.16:.0f}" rx="3" fill="url(#gold)"/>'
        o += (path(f'M{x-w*.5:.0f} {y-h} Q{x-w*.72:.0f} {y-h-w*.62:.0f} {x} {y-h-w*1.15:.0f} Q{x+w*.72:.0f} {y-h-w*.62:.0f} {x+w*.5:.0f} {y-h}Z', 'url(#gold)') if dome else path(f'M{x-w*.6:.0f} {y-h} L{x} {y-h-w*1.7:.0f} L{x+w*.6:.0f} {y-h}Z', '#7fa8ea')) + path(f'M{x} {y-h-w*(1.1 if dome else 1.65):.0f} v{-w*.4:.0f}', 'none', '#d99c2e', 4)
        return o + ''.join(path(f'M{x-w*.12:.0f} {y-h+w*.55+j*w*.8:.0f} v-{w*.16:.0f} q{w*.12:.0f} -{w*.2:.0f} {w*.24:.0f} 0 v{w*.16:.0f}Z', '#7f9ad8') for j in range(max(1, int(h / w / .85) - 1)))
    def isle(x, y, w, body, fall=0):
        pts = [(-w, 0)] + [(-w + 2*w*k/9, w * (1.0 - abs(k - 4.5) * .2) * r.uniform(.75, 1.15)) for k in range(1, 9)] + [(w, 0)]
        o = poly(pts, 'url(#rock)') + f'<ellipse rx="{w}" ry="{w*.17:.0f}" fill="#8fd08e"/><ellipse cy="-4" rx="{w*.92:.0f}" ry="{w*.12:.0f}" fill="#b2e6a4"/>'
        if fall: o += path(f'M{fall} 6 q12 6 12 26 V{w*1.9:.0f} H{fall-14} V30Z', '#fff', op=.75)
        return at(x, y, 1, o + body)
    b += isle(600, 800, 215, spire(-96, -4, 38, 92, False) + spire(96, -4, 38, 100, False) + spire(-50, -4, 42, 150) + spire(52, -4, 42, 140) + spire(0, 4, 60, 215) + path('M-17 4 v-34 q17 -24 34 0 v34Z', '#7f9ad8'), 150)
    b += isle(395, 700, 62, spire(0, -2, 26, 60)) + isle(840, 690, 74, spire(-16, -2, 24, 48, False) + spire(20, -2, 28, 74)) + isle(160, 800, 120, spire(-30, 0, 34, 90) + spire(30, 0, 30, 60, False), -70) + isle(1060, 840, 130, spire(-30, 0, 36, 80, False) + spire(30, 0, 38, 110), 80)
    b += path('M452 716 Q425 752 398 706 M800 706 Q774 748 752 800', 'none', '#c79a5a', 5)
    for x, y, s in ((480, 250, 1), (530, 215, .7), (735, 205, .9), (690, 245, .6)):  # birds
        b += path(f'M{x-20*s} {y} q{10*s} {-14*s} {20*s} 0 q{10*s} {-14*s} {20*s} 0', 'none', '#5a7ab8', 4 * s)
    for y, c, o, s in ((985, '#ffe9dc', .95, 1.5), (1050, '#fff4ee', 1, 1.8), (1125, '#ffffff', 1, 2.1)):  # sea of clouds
        for k in range(8):
            b += cloud(k * 170 + r.uniform(-40, 40), y + r.uniform(-16, 16), s * r.uniform(.85, 1.15), c, o)
    b += rect('#ffffff', 1120, 80)
    for k in range(9):
        b += path(f'M{r.uniform(0,1100):.0f} {r.uniform(1040,1180):.0f} q50 -26 100 0', 'none', '#f5cdbf', 5, .6)
    return svg(b, d)

def w25():  # Marmorküste – white temple above a turquoise sea
    r = random.Random(125)
    d = grad('sky', [(0, '#2f8fe0', None), (.6, '#9ad4f7', None), (1, '#e4f6ff', None)]) + grad('sea', [(0, '#1f7fc8', None), (.4, '#22aecb', None), (1, '#7fe6da', None)]) + grad('mar', [(0, '#ffffff', None), (.6, '#eef2f8', None), (1, '#b9c8de', None)], False)
    d += grad('cl', [(0, '#f7e6cc', None), (1, '#cfa884', None)]) + rgrad('sun', [(0, '#fff', 1), (1, '#fff8d8', 0)])
    b = rect('url(#sky)') + glow(420, 170, 250, 250, 'sun') + cloud(850, 190, 1, op=.9) + cloud(250, 330, .8, op=.7) + cloud(620, 90, .6, op=.8)
    b += rect('url(#sea)', 740, 460) + path('M0 742 Q120 700 250 742Z M880 742 Q1010 690 1200 742Z', '#7fa8c8', op=.8)
    for _ in range(40):
        b += f'<rect x="{r.uniform(0,S):.0f}" y="{r.uniform(752,1000):.0f}" width="{r.uniform(30,120):.0f}" height="3" rx="1" fill="#fff" opacity="{r.uniform(.25,.7):.2f}"/>'
    for x, y, s in ((400, 800, .8), (330, 850, 1.1)):  # sailing boats
        b += at(x, y, s, path('M-34 0 H36 L24 16 H-24Z', '#c8563c') + path('M0 -4 V-72 L34 -10Z', '#fff') + path('M-5 -4 V-60 L-28 -10Z', '#ffe2c0'))
    # headland with temple
    b += poly([(480, 1010), (500, 900), (540, 850), (560, 790), (640, 772), (1200, 760), (1200, 1200), (520, 1200)], 'url(#cl)')
    for _ in range(16):
        x, y = r.uniform(560, 1180), r.uniform(830, 1000); b += path(f'M{x:.0f} {y:.0f} l{r.uniform(-16,16):.0f} {r.uniform(30,70):.0f}', 'none', '#b48a66', 4, .4)
    o = '<rect x="-150" y="-14" width="300" height="14" fill="#dfe6f0"/><rect x="-138" y="-28" width="276" height="14" fill="#f5f8fc"/><rect x="-122" y="-150" width="244" height="124" fill="#7f9cc4"/>'
    for k in range(7):
        x = -126 + k * 42
        o += f'<rect x="{x-10}" y="-146" width="20" height="118" fill="url(#mar)"/><rect x="{x-14}" y="-152" width="28" height="9" rx="2" fill="#fff"/><rect x="{x-13}" y="-34" width="26" height="7" fill="#fff"/><path d="M{x-3} -140 V-36 M{x+4} -140 V-36" stroke="#a9bbd6" stroke-width="2"/>'
    o += '<rect x="-146" y="-176" width="292" height="25" fill="#f8fbff"/>' + ''.join(f'<rect x="{-136+k*30}" y="-172" width="14" height="16" fill="#5a8fd0"/>' for k in range(10)) + '<path d="M-158 -176 L0 -244 L158 -176Z" fill="#fff"/><path d="M-116 -182 L0 -230 L116 -182Z" fill="#5a8fd0"/><circle cx="0" cy="-198" r="14" fill="#f5c04a"/>'
    b += at(715, 776, 1, o)
    def house(x, y, w, h, dome):
        q = f'<rect x="{x}" y="{y-h}" width="{w}" height="{h}" fill="#fff"/><rect x="{x+w*.72:.0f}" y="{y-h}" width="{w*.28:.0f}" height="{h}" fill="#cfdcec"/><rect x="{x+w*.2:.0f}" y="{y-h*.7:.0f}" width="{w*.18:.0f}" height="{h*.28:.0f}" rx="2" fill="#2f78c8"/>'
        return q + (path(f'M{x+4} {y-h} A{w/2-4:.0f} {w/2-4:.0f} 0 0 1 {x+w-4} {y-h}Z', '#2f78c8') + path(f'M{x+w/2:.0f} {y-h-w/2+4:.0f} v-18 m-7 7 h14', 'none', '#fff', 4) if dome else '')
    for a in ((900, 860, 90, 70, 1), (1000, 850, 100, 90, 0), (1100, 850, 100, 80, 1), (640, 900, 78, 58, 0), (726, 896, 84, 66, 1), (820, 906, 84, 60, 0), (930, 940, 96, 76, 0), (1060, 940, 110, 80, 1), (596, 984, 82, 62, 1), (690, 980, 74, 52, 0), (776, 996, 90, 72, 1), (876, 1010, 90, 66, 0), (980, 1020, 100, 70, 1), (1090, 1030, 130, 84, 0), (650, 1050, 88, 60, 0), (748, 1064, 80, 58, 0)):
        b += house(*a)
    b += poly([(0, 960), (90, 930), (210, 990), (330, 1060), (430, 1100), (600, 1070), (1200, 1050), (1200, 1200), (0, 1200)], '#f3dcba')
    # olive tree and bougainvillea in front
    b += path('M150 1120 Q130 1010 190 940 M165 1050 Q210 1000 260 980', 'none', '#7a5a44', 24) + ''.join(f'<ellipse cx="{200+r.gauss(0,75):.0f}" cy="{900+r.gauss(0,48):.0f}" rx="28" ry="17" fill="{r.choice(["#7fa06a","#9ab884","#64885a"])}" transform="rotate({r.uniform(-40,40):.0f} 200 900)"/>' for _ in range(44))
    for cx, cy, a, c, n in ((370, 1150, 110, 40, 60), (830, 1150, 130, 40, 70), (600, 1185, 140, 20, 40), (1060, 1140, 120, 50, 60), (90, 1160, 110, 40, 40)):
        b += ''.join(f'<circle cx="{r.gauss(cx,a*.5):.0f}" cy="{r.gauss(cy,c*.6):.0f}" r="{r.uniform(9,17):.0f}" fill="{r.choice(["#e0408c","#f468a8","#c42c78","#5f9a58","#7ab46c"])}"/>' for _ in range(n))
    for x, y, s in ((520, 640, 1), (590, 610, .7), (380, 620, .8)):
        b += path(f'M{x-24*s} {y} q{12*s} {-16*s} {24*s} 0 q{12*s} {-16*s} {24*s} 0', 'none', '#fff', 6 * s)
    return svg(b, d)

def w26():  # Sonnenblumental – windmills and balloons
    r = random.Random(126)
    d = grad('sky', [(0, '#58b4e8', None), (.5, '#c4e8ec', None), (.85, '#fff0b8', None), (1, '#ffe08a', None)]) + rgrad('sun', [(0, '#fffef0', 1), (.35, '#fff0a0', .75), (1, '#ffe27a', 0)]) + grad('f1', [(0, '#d8d45a', None), (1, '#9ab83e', None)]) + grad('f2', [(0, '#f5c832', None), (1, '#c8961a', None)])
    b = rect('url(#sky)') + glow(600, 640, 420, 340, 'sun') + cloud(260, 170, 1, op=.85) + cloud(980, 260, 1.1, op=.8) + cloud(640, 90, .6, op=.8)
    def balloon(x, y, s, c1, c2):
        o = path('M-60 -20 A60 60 0 1 1 60 -20 Q50 30 14 66 H-14 Q-50 30 -60 -20Z', c1) + path('M-32 -20 Q-34 -76 0 -80 Q34 -76 32 -20 Q26 30 8 66 H-8 Q-26 30 -32 -20Z', c2) + path('M-10 -20 Q-10 -74 0 -80 Q10 -74 10 -20 Q8 30 3 66 H-3 Q-8 30 -10 -20Z', c1)
        return at(x, y, s, o + path('M-13 66 L-9 88 M13 66 L9 88', 'none', '#7a5530', 2) + '<rect x="-12" y="88" width="24" height="17" rx="3" fill="#a06a34"/>')
    b += balloon(415, 130, .85, '#e8503c', '#ffd45c') + balloon(800, 170, 1.05, '#3a86d0', '#fff2d8') + balloon(560, 235, .5, '#f08a2c', '#fff0c0') + balloon(170, 330, .9, '#9a5ac8', '#ffd0e0') + balloon(1060, 420, .7, '#3aa86a', '#fff0a8')
    b += ridge(r, 770, 34, 220, '#a9cf8a') + ridge(r, 820, 26, 180, '#c4d468')
    def mill(x, y, s, a):
        o = path('M-46 0 L-28 -160 H28 L46 0Z', '#fffaf0') + path('M10 -160 H28 L46 0 H22Z', '#d8ccb8') + path('M-36 -156 Q0 -214 36 -156Z', '#b8482e') + '<rect x="-13" y="-46" width="26" height="46" rx="13" fill="#7a4a2a"/><circle cx="0" cy="-104" r="10" fill="#5a9ac8"/>'
        for k in range(4):
            o += f'<g transform="translate(0 -168) rotate({a+k*90})"><path d="M0 0 V-132" stroke="#7a4a2a" stroke-width="7"/><path d="M4 -34 H34 V-130 H4Z" fill="#fff" stroke="#a87a4a" stroke-width="3"/><path d="M4 -58 H34 M4 -82 H34 M4 -106 H34 M19 -34 V-130" stroke="#a87a4a" stroke-width="2"/></g>'
        return at(x, y, s, o + '<circle cx="0" cy="-168" r="11" fill="#5a3418"/>')
    b += mill(455, 826, .72, 20) + mill(765, 850, 1.05, 38) + mill(150, 850, 1.1, 10) + mill(1040, 836, .8, 60)
    b += ridge(r, 868, 14, 200, 'url(#f1)') + rect('url(#f2)', 925, 275)
    for k in range(9):  # rows of the field run to the horizon
        x = 600 + (k - 4) * 34
        b += poly([(x - 5, 885), (x + 5, 885), (600 + (k - 4) * 330 + 46, 1200), (600 + (k - 4) * 330 - 46, 1200)], '#7d9a30', .5)
    def bloom(a):
        o = path('M0 0 Q6 50 0 130', 'none', '#5a8a2c', 11) + path('M0 70 Q-44 40 -66 62 Q-40 92 0 80Z M0 90 Q44 62 66 84 Q40 112 0 100Z', '#6fa338')
        o += ''.join(f'<ellipse cx="0" cy="-37" rx="10.5" ry="23" fill="{"#ffc21a" if k % 2 else "#ffd84a"}" transform="rotate({k*22.5+a:.0f})"/>' for k in range(16))
        return o + ('<circle r="25" fill="#6a3a14"/><circle r="17" fill="#8a5220"/>' + ''.join(f'<circle cx="{11*math.cos(k*.9):.0f}" cy="{11*math.sin(k*.9):.0f}" r="2" fill="#4a260a"/>' for k in range(7)))
    d += ''.join(f'<g id="fl{q}">{bloom(a)}</g>' for q, a in enumerate((-9, 0, 8)))
    for row, (y, s, n) in enumerate(((905, .2, 34), (930, .3, 26), (965, .43, 20), (1012, .6, 15), (1075, .85, 11), (1150, 1.15, 9))):
        for k in range(n + 1):
            b += at(k * S / n + (S / n / 2 if row % 2 else 0) + r.uniform(-8, 8), y + r.uniform(-9, 9) * s, s * r.uniform(.9, 1.1), f'<use href="#fl{r.randrange(3)}"/>')
    return svg(b, d)

def w27():  # Savannenglut – animals in front of a huge evening sun
    r = random.Random(127)
    d = grad('sky', [(0, '#7a2a4a', None), (.35, '#d8503a', None), (.65, '#ff9a3c', None), (1, '#ffd878', None)]) + grad('sun', [(0, '#fff6c8', None), (1, '#ffb63c', None)]) + rgrad('sg', [(0, '#ffe08a', .8), (1, '#ff8a30', 0)]) + grad('gr', [(0, '#c8682a', None), (1, '#6e2a1c', None)])
    b = rect('url(#sky)') + glow(600, 700, 470, 420, 'sg') + '<circle cx="600" cy="690" r="205" fill="url(#sun)"/>'
    for x, y, w in ((260, 210, 330), (840, 150, 380), (560, 270, 300), (1010, 360, 280), (140, 420, 260), (690, 640, 300), (480, 720, 260)):
        b += f'<rect x="{x-w/2}" y="{y}" width="{w}" height="13" rx="6" fill="#ffcf86" opacity=".45"/><rect x="{x-w/2+70}" y="{y+18}" width="{w*.55:.0f}" height="8" rx="4" fill="#ffcf86" opacity=".32"/>'
    b += path('M60 860 L200 770 H330 L460 860Z M820 860 L900 800 H1010 L1130 860Z', '#b8482e', op=.75) + ridge(r, 858, 10, 160, '#a03c28') + rect('url(#gr)', 868, 332)
    dk = '#3a1218'
    def acacia(x, y, s):
        o = path('M-7 0 Q-4 -90 -40 -150 M4 0 Q6 -90 52 -168 M0 -60 Q4 -120 6 -180', 'none', dk, 13)
        for cx, cy, a, c in ((-52, -160, 78, 17), (50, -182, 96, 20), (4, -206, 76, 16), (-14, -178, 90, 14)):
            o += f'<ellipse cx="{cx}" cy="{cy}" rx="{a}" ry="{c}" fill="{dk}"/>'
        return at(x, y, s, o)
    b += acacia(385, 905, 1.15) + acacia(1000, 900, 1.3) + acacia(140, 890, .9)
    # giraffe, elephants
    gi = path('M-46 0 L-42 -74 L-46 -112 Q-34 -128 0 -128 L34 -138 L66 -232 Q66 -250 82 -252 L106 -240 Q112 -230 100 -228 L86 -226 L66 -128 Q58 -104 48 -96 L50 0 H40 L34 -80 L28 -78 L30 0 H20 L16 -78 L-20 -78 L-24 0 H-34 L-32 -72 L-36 -70 L-36 0Z', dk) + path('M76 -252 v-14 M86 -252 v-14 M-46 -112 Q-58 -90 -54 -66', 'none', dk, 4)
    b += at(742, 935, 1.12, gi) + at(958, 930, .8, gi, -1)
    el = path('M-78 0 L-80 -62 Q-86 -118 -28 -124 Q14 -128 34 -116 Q52 -136 82 -122 Q104 -108 102 -70 Q104 -30 112 -14 Q116 -4 106 -4 Q96 -6 92 -28 L86 -62 Q74 -52 60 -56 L56 0 H32 L30 -42 Q0 -34 -30 -42 L-32 0 H-54 L-56 -34 L-58 0Z', dk) + path('M40 -112 Q66 -116 66 -84 Q58 -62 42 -72 Q30 -92 40 -112Z', '#5a2420') + path('M84 -62 Q98 -48 112 -54', 'none', '#f6d8a0', 6) + path('M-79 -96 Q-92 -70 -86 -52', 'none', dk, 4)
    b += at(500, 948, 1, el) + at(392, 958, .5, el) + at(1090, 985, .9, el, -1)
    for x, y, s in ((470, 180, 1), (520, 150, .8), (570, 185, .8), (425, 215, .7), (710, 230, .7), (750, 205, .6)):
        b += path(f'M{x-24*s} {y-6*s} q{14*s} {-10*s} {24*s} {6*s} q{10*s} {-16*s} {24*s} {-6*s}', 'none', '#4a1420', 5 * s)
    # waterhole with the last light
    b += '<ellipse cx="620" cy="1040" rx="250" ry="34" fill="#ffb95a"/><ellipse cx="620" cy="1034" rx="200" ry="20" fill="#fff0b0" opacity=".75"/>'
    for y0, n, c, h in ((1110, 130, '#54201a', 70), (1200, 170, '#2c0e12', 110)):  # high grass
        b += path(''.join(f'M{(x := r.uniform(-10, S)):.0f} {y0+10} q{r.uniform(-8,8):.0f} {-h*.6:.0f} {r.uniform(-34,34):.0f} {-h*r.uniform(.6,1.2):.0f} q-6 {h*.6:.0f} -10 {h*1.1:.0f}Z' for _ in range(n)), c) + f'<rect y="{y0-6}" width="{S}" height="{S-y0+10}" fill="{c}"/>'
    return svg(b, d)

def w28():  # Piratenbucht – a ship at anchor in the last light
    r = random.Random(128)
    d = grad('sky', [(0, '#16143e', None), (.4, '#43306e', None), (.72, '#a04a7c', None), (1, '#f0886a', None)]) + grad('sea', [(0, '#a8567c', None), (.25, '#3a4a80', None), (1, '#0b2a48', None)]) + rgrad('mo', [(0, '#fff', 1), (.8, '#ffeccc', 1), (1, '#ffd6a8', 1)]) + rgrad('mg', [(0, '#ffdca8', .6), (1, '#ff9a80', 0)])
    d += grad('sail', [(0, '#f4e4cc', None), (1, '#b88a86', None)]) + rgrad('lam', [(0, '#fff0b0', 1), (.3, '#ffb84a', .6), (1, '#ff8a20', 0)]) + grad('gold', [(0, '#fff0a0', None), (1, '#d9901e', None)])
    b = rect('url(#sky)') + stars(r, 170, 520, '#ffe8f4') + glow(470, 230, 280, 280, 'mg') + '<circle cx="470" cy="230" r="82" fill="url(#mo)"/><circle cx="440" cy="212" r="14" fill="#e8c8a0" opacity=".6"/><circle cx="500" cy="256" r="20" fill="#e8c8a0" opacity=".5"/>'
    b += cloud(780, 300, 1.2, '#7a4a86', .5) + cloud(220, 420, 1.3, '#8a4a80', .5) + cloud(960, 480, 1.1, '#c0607e', .45)
    b += rect('url(#sea)', 850, 350)
    # skull rock
    sk = '#2a1f4a'
    b += path('M150 870 Q120 760 200 660 Q230 560 340 560 Q450 566 456 670 Q470 720 430 760 L436 800 Q470 830 480 870Z', sk) + '<ellipse cx="300" cy="680" rx="36" ry="42" fill="#120c2a"/><ellipse cx="402" cy="684" rx="30" ry="40" fill="#120c2a"/><path d="M350 728 L336 764 H368Z" fill="#120c2a"/><path d="M290 870 V818 Q360 776 426 818 V870Z" fill="#120c2a"/>' + ''.join(f'<rect x="{304+k*24}" y="804" width="15" height="28" rx="4" fill="{sk}"/>' for k in range(5)) + glow(358, 856, 80, 40, 'lam', .9)
    b += path('M1200 870 V640 Q1080 640 1040 740 Q1000 830 960 870Z', '#241a44')
    # ship
    wd = '#2c1628'
    o = path('M-150 -34 Q-140 30 -96 46 H104 Q150 30 172 -62 L120 -56 L116 -28 H-96 L-104 -52 L-160 -66Z', '#4a2434') + path('M-138 -10 H142 M-128 10 H128', 'none', '#7a4038', 5) + ''.join(f'<rect x="{-92+k*36}" y="-8" width="16" height="14" rx="2" fill="#ffc25a"/>' for k in range(6))
    o += path('M-70 -30 V-250 M16 -30 V-310 M92 -40 V-230 M170 -60 L250 -108', 'none', wd, 9)
    for x, ys in ((-70, ((-236, 54, 62), (-164, 72, 96))), (16, ((-296, 52, 60), (-226, 72, 72), (-144, 88, 92))), (92, ((-216, 44, 56), (-150, 58, 80)))):
        for y, w, h in ys:
            o += path(f'M{x-w} {y} H{x+w} Q{x+w*1.22:.0f} {y+h*.55:.0f} {x+w*.96:.0f} {y+h} Q{x} {y+h*.8:.0f} {x-w*.96:.0f} {y+h} Q{x-w*.74:.0f} {y+h*.5:.0f} {x-w} {y}Z', 'url(#sail)') + path(f'M{x-w-6} {y} H{x+w+6}', 'none', wd, 6)
    o += path('M118 -226 L240 -104 L112 -70Z', 'url(#sail)', op=.92) + path('M16 -310 V-352 M16 -350 Q44 -362 70 -348 L68 -314 Q42 -326 16 -316', '#17102c', wd, 4) + '<circle cx="42" cy="-338" r="7" fill="#fff"/><path d="M32 -322 L54 -332 M32 -332 L54 -322" stroke="#fff" stroke-width="3"/>'
    o += ''.join(glow(x, y, 44, 44, 'lam') + f'<circle cx="{x}" cy="{y}" r="6" fill="#fff4c0"/>' for x, y in ((-158, -78), (168, -76), (16, -44)))
    b += at(690, 880, 1.0, o) + '<ellipse cx="690" cy="934" rx="190" ry="14" fill="#0b1838" opacity=".55"/>'
    for k in range(13):
        b += f'<rect x="{470 + r.uniform(-46,46) - 30:.0f}" y="{862+k*12}" width="{r.uniform(40,90):.0f}" height="4" rx="2" fill="#ffd9a8" opacity="{.75-k*.05:.2f}"/>'
    for _ in range(40):
        x, y = r.uniform(0, S), r.uniform(880, 1080); b += path(f'M{x:.0f} {y:.0f} q16 -9 32 0 q16 9 32 0', 'none', '#d88aa8', 2.5, round(r.uniform(.15, .5), 2))
    b += path('M0 1090 Q200 1030 420 1086 Q640 1130 860 1076 Q1040 1040 1200 1080 V1200 H0Z', '#5a3a56') + path('M0 1120 Q240 1064 460 1112 Q700 1156 900 1106 Q1060 1076 1200 1110 V1200 H0Z', '#43294a')
    def palm(x, y, h, ln):
        tx, ty = x + ln, y - h; o = path(f'M{x} {y} Q{x+ln*.1:.0f} {y-h*.6:.0f} {tx} {ty}', 'none', '#1c1030', h * .05)
        for k in range(8):
            a = -math.pi + k * math.pi / 7; l = h * .42; ex, ey = tx + l * math.cos(a), ty + l * math.sin(a) + l * .5
            o += path(f'M{tx} {ty} Q{tx+l*.6*math.cos(a):.0f} {ty+l*.9*math.sin(a)-14:.0f} {ex:.0f} {ey:.0f} Q{tx+l*.4*math.cos(a):.0f} {ty+l*.5*math.sin(a)+16:.0f} {tx} {ty}Z', '#1c1030')
        return o
    b += palm(90, 1110, 460, 80) + palm(200, 1120, 330, -50) + palm(1130, 1100, 470, -80) + palm(1010, 1120, 300, 40)
    chest = glow(0, -40, 170, 120, 'lam', .8) + path('M-70 -44 Q-70 -104 0 -104 Q70 -104 70 -44Z', '#7a4028') + path('M-56 -48 Q-20 -84 6 -66 Q30 -86 56 -48Z', 'url(#gold)') + '<rect x="-70" y="-48" width="140" height="56" rx="6" fill="#8a4a2c"/><path d="M-70 -30 H70 M-40 -48 V8 M40 -48 V8" stroke="#e0a83c" stroke-width="7"/><rect x="-12" y="-42" width="24" height="26" rx="4" fill="url(#gold)"/>'
    b += at(455, 1150, 1.1, chest) + ''.join(f'<ellipse cx="{r.uniform(350,580):.0f}" cy="{r.uniform(1156,1176):.0f}" rx="10" ry="5" fill="url(#gold)"/>' for _ in range(18))
    return svg(b, d)

def w29():  # Neonstadt – skyline in magenta and cyan
    r = random.Random(129)
    d = grad('sky', [(0, '#07061c', None), (.45, '#1f1050', None), (.75, '#6a1c8a', None), (1, '#e03c98', None)]) + grad('sun', [(0, '#ffe07a', None), (.5, '#ff6a9a', None), (1, '#c030c8', None)]) + rgrad('pg', [(0, '#ff4ac0', .65), (1, '#a020d0', 0)]) + rgrad('cg', [(0, '#3af0ff', .6), (1, '#1080ff', 0)])
    d += grad('fl', [(0, '#5a1688', None), (.4, '#1c0c48', None), (1, '#07051a', None)]) + grad('b1', [(0, '#3a2288', None), (1, '#7a2c9c', None)]) + grad('b2', [(0, '#15103c', None), (1, '#2c1458', None)])
    b = rect('url(#sky)') + stars(r, 150, 420, '#e4dcff') + glow(600, 640, 440, 360, 'pg')
    b += '<circle cx="600" cy="610" r="215" fill="url(#sun)"/>' + ''.join(f'<rect x="370" y="{590+k*32}" width="460" height="{6+k*3}" fill="#6a1c8a"/>' for k in range(7))
    def tower29(x, w, h, f, lit, y=860, roof=0):
        o = f'<rect x="{x}" y="{y-h}" width="{w}" height="{h}" fill="{f}"/>'
        if roof == 1: o += path(f'M{x} {y-h} L{x+w/2:.0f} {y-h-w*.7:.0f} L{x+w} {y-h}Z', f) + path(f'M{x+w/2:.0f} {y-h-w*.7:.0f} v-46', 'none', '#ff5ac8', 4)
        if roof == 2: o += f'<rect x="{x+w*.2:.0f}" y="{y-h-26}" width="{w*.6:.0f}" height="26" fill="{f}"/>' + path(f'M{x+w/2:.0f} {y-h-26} v-60', 'none', '#4af0ff', 3) + f'<circle cx="{x+w/2:.0f}" cy="{y-h-88}" r="5" fill="#ff5a7a"/>'
        for yy in range(int(y - h + 16), y - 14, 22):
            for xx in range(int(x + 9), int(x + w - 12), 17):
                if r.random() < lit: o += f'<rect x="{xx}" y="{yy}" width="9" height="12" fill="{r.choice(["#ffd86a","#5af0ff","#ff7ad8","#fff2c8","#8a7cff"])}" opacity="{r.uniform(.5,1):.2f}"/>'
        return o
    for k in range(17):
        b += tower29(k * 72 - 20 + r.uniform(-8, 8), r.uniform(48, 74), 90 + 170 * abs(k - 8) / 8 + r.uniform(0, 110), 'url(#b1)', .22, 860, r.choice((0, 0, 2)))
    for x, w, h, q in ((-10, 120, 520, 0), (118, 96, 400, 2), (222, 92, 470, 1), (322, 80, 300, 2), (410, 70, 210, 0), (722, 76, 240, 0), (806, 84, 350, 1), (898, 96, 460, 2), (1002, 90, 380, 0), (1100, 120, 540, 2)):
        b += tower29(x, w, h, 'url(#b2)', .42, 880, q) + path(f'M{x} {880-h} V880 M{x+w} {880-h} V880', 'none', r.choice(['#ff4ac0', '#3af0ff', '#a06aff']), 3, .8)
    # neon signs: the four suits
    su = ['M0 -30 C-10 -14 -30 -4 -30 12 C-30 28 -8 30 -3 16 L-9 34 H9 L3 16 C8 30 30 28 30 12 C30 -4 10 -14 0 -30Z', 'M0 30 C-10 14 -30 4 -30 -12 C-30 -30 -8 -32 0 -14 C8 -32 30 -30 30 -12 C30 4 10 14 0 30Z', 'M0 -34 L26 0 L0 34 L-26 0Z', 'M0 -32 a14 14 0 0 1 12 21 a14 14 0 1 1 -8 25 L9 34 H-9 L-4 14 a14 14 0 1 1 -8 -25 a14 14 0 0 1 12 -21Z']
    for x, y, s, k, c in ((364, 640, .9, 1, '#ff5ac8'), (850, 610, .95, 0, '#4af0ff'), (268, 520, 1.1, 2, '#ffd84a'), (948, 510, 1.1, 3, '#9aff8a')):
        b += at(x, y, s, glow(0, 0, 80, 80, 'pg' if k in (1, 2) else 'cg') + f'<rect x="-42" y="-48" width="84" height="96" rx="12" fill="#0d0828" stroke="{c}" stroke-width="5"/>' + path(su[k], 'none', c, 6) + path(su[k], 'none', '#fff', 2))
    b += rect('url(#fl)', 878, 322) + '<rect y="876" width="1200" height="5" fill="#ff7ad8"/>'
    for k in range(-14, 15):
        b += path(f'M{600+k*42} 880 L{600+k*230} 1200', 'none', '#d048e8', 3, .55)
    for k in range(9):
        b += path(f'M0 {884+k*k*4.6+k*5:.0f} H1200', 'none', '#d048e8', 2 + k * .3, .55)
    b += f'<ellipse cx="600" cy="930" rx="230" ry="60" fill="url(#pg)"/>'
    def car(x, y, s, c, f=1):  # flying cars with a trail of light
        return at(x, y, s, path('M-64 0 H-260', 'none', c, 9, .35) + path('M-64 4 H-180', 'none', '#fff', 3, .6) + path('M-62 8 Q-60 -10 -30 -13 Q-12 -32 16 -30 Q38 -28 48 -10 Q70 -6 70 8 Q60 16 0 16 Q-54 16 -62 8Z', '#1a1040', c, 4) + path('M-20 -13 Q-8 -24 14 -23 Q30 -22 38 -10Z', c, op=.8), f)
    b += car(520, 205, .75, '#4af0ff') + car(720, 130, .6, '#ff5ac8', -1) + car(440, 820, .8, '#ffd84a') + car(790, 760, .7, '#4af0ff', -1) + car(200, 250, .9, '#ff5ac8') + car(1040, 300, .8, '#9aff8a', -1)
    for x, w in ((330, 26), (870, 26)):  # street lamps in front
        b += path(f'M{x} 1200 V1000 Q{x} 960 {x + (w if x < 600 else -w)*2} 960', 'none', '#120a34', 14) + path(f'M{x + (w if x < 600 else -w)*1.1:.0f} 962 H{x + (w if x < 600 else -w)*3}', 'none', '#5af0ff', 9) + glow(x + (w if x < 600 else -w) * 2, 975, 90, 70, 'cg')
    return svg(b, d)

def w30():  # Drachenhort – almost black: only the eyes, the glowing chest and the gold
    r = random.Random(130)
    d = rgrad('cave', [(0, '#171a14', 1), (.5, '#090b0a', 1), (1, '#000', 1)], .5, .6, .7) + rgrad('eye', [(0, '#f4ffb0', 1), (.45, '#a8f03c', 1), (1, '#2c7a14', 1)]) + rgrad('eg', [(0, '#9cff3a', .55), (1, '#3a9a10', 0)]) + rgrad('gg', [(0, '#ffb83c', .55), (1, '#c86a10', 0)])
    d += grad('gold', [(0, '#ffe68a', None), (.5, '#d9982a', None), (1, '#6a3e0c', None)]) + grad('sc', [(0, '#1c211b', None), (1, '#070908', None)]) + grad('wing', [(0, '#151914', None), (1, '#050706', None)]) + grad('horn', [(0, '#6a6450', None), (1, '#1a1a14', None)])
    b = rect('url(#cave)')
    for k in range(17):  # stalactites
        x = k * 75 + r.uniform(-20, 20); h = r.uniform(40, 130) * (.5 + abs(x - 600) / 500); w = r.uniform(24, 44)
        b += poly([(x - w, -5), (x + r.uniform(-6, 6), h), (x + w, -5)], '#0c0e0d')
    rim = 'stroke="#8fd04a" stroke-opacity=".3" stroke-width="3"'
    for s in (1, -1):  # wings
        X = lambda v: 600 + s * v
        tips = [(150, 60), (300, 40), (470, 110), (590, 260)]
        b += f'<path d="M{X(60)} 760 Q{X(90)} 420 {X(150)} 60 Q{X(215)} 150 {X(300)} 40 Q{X(370)} 180 {X(470)} 110 Q{X(500)} 260 {X(590)} 260 Q{X(500)} 480 {X(330)} 800 Q{X(200)} 900 {X(60)} 900Z" fill="url(#wing)" {rim}/>'
        b += ''.join(f'<path d="M{X(120)} 700 Q{X(90+a*.55):.0f} {420+c*.3:.0f} {X(a)} {c}" stroke="#8fd04a" stroke-width="4" fill="none" opacity=".2"/>' for a, c in tips)
        b += poly([(X(150), 60), (X(140), 18), (X(168), 74)], '#6a6450', .8)
    # body with glowing chest, neck
    b += path('M430 1200 Q410 960 505 860 H695 Q790 960 770 1200Z', 'url(#sc)') + glow(600, 1080, 210, 190, 'gg', .8)
    for k in range(8):
        w = 62 + k * 9; y = 905 + k * 34
        b += path(f'M{600-w} {y} Q600 {y+30} {600+w} {y} Q600 {y+52} {600-w} {y}Z', '#e89a2c', op=round(.2 + k * .05, 2))
    # head from the front
    for s in (1, -1):
        X = lambda v: 600 + s * v
        b += path(f'M{X(58)} 662 Q{X(110)} 600 {X(96)} 500 Q{X(92)} 470 {X(116)} 440 Q{X(170)} 520 {X(150)} 620 Q{X(140)} 680 {X(92)} 712Z', 'url(#horn)', '#b8e07a', 2, 1, 'stroke-opacity=".35"')
        b += path(f'M{X(96)} 712 L{X(176)} 676 L{X(136)} 742 L{X(186)} 752 L{X(118)} 790Z', '#12160f', '#8fd04a', 2, 1, 'stroke-opacity=".35"')
    b += path('M600 636 Q664 636 704 690 Q716 746 694 790 Q672 822 660 880 Q650 936 600 942 Q550 936 540 880 Q528 822 506 790 Q484 746 496 690 Q536 636 600 636Z', 'url(#sc)', '#8fd04a', 3, 1, 'stroke-opacity=".32"')
    b += ''.join(poly([(600 - 13 + k, 652 + k * 26), (600, 632 + k * 26), (600 + 13 - k, 652 + k * 26)], '#2c3424') for k in range(7))
    for s in (1, -1):
        X = lambda v: 600 + s * v
        b += glow(X(58), 760, 120, 90, 'eg') + path(f'M{X(24)} 782 Q{X(44)} 734 {X(96)} 730 Q{X(92)} 778 {X(24)} 782Z', 'url(#eye)') + f'<ellipse cx="{X(60)}" cy="757" rx="6" ry="21" fill="#050805" transform="rotate({s*18} {X(60)} 757)"/>' + path(f'M{X(16)} 778 Q{X(44)} 720 {X(104)} 718', 'none', '#0a0d08', 13) + path(f'M{X(20)} 768 Q{X(46)} 714 {X(104)} 710', 'none', '#8fd04a', 2, .5)
        b += path(f'M{X(16)} 890 Q{X(24)} 872 {X(36)} 880 Q{X(30)} 896 {X(16)} 890Z', '#ff9a3c', op=.85) + poly([(X(20), 926), (X(28), 956), (X(36), 920)], '#c8c0a0', .8) + poly([(X(42), 916), (X(48), 938), (X(54), 904)], '#c8c0a0', .65)
    # hoard
    b += glow(600, 1190, 640, 190, 'gg')
    b += path('M0 1150 Q160 1080 330 1120 Q450 1060 600 1100 Q760 1060 880 1118 Q1040 1070 1200 1140 V1200 H0Z', '#5a360c')
    for k in range(330):
        x = r.uniform(0, S); y0 = 1108 + 22 * math.cos(x / 88); y = r.uniform(y0, 1200); q = r.uniform(8, 13)
        b += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{q:.0f}" ry="{q*r.uniform(.35,.8):.0f}" fill="{r.choice(["#e8b03a","#c88a22","#f8d468","#9a6414"])}" stroke="#4a2c08" stroke-width="1.5"/>'
    for x, y, s, c in ((400, 1118, 1, '#e0304a'), (800, 1112, 1.1, '#38c8f0'), (520, 1140, .8, '#54e07a'), (700, 1150, .9, '#b85cff'), (240, 1130, 1.1, '#54e07a'), (960, 1130, 1, '#e0304a')):
        b += at(x, y, s, path('M-20 -8 L-10 -22 H10 L20 -8 L0 18Z', c, '#120a04', 2) + path('M-10 -22 L-6 -8 H6 L10 -22 M-20 -8 H20', 'none', '#fff', 2, .55))
    b += at(610, 1112, 1.15, path('M-40 0 L-46 -44 L-22 -20 L0 -56 L22 -20 L46 -44 L40 0Z', 'url(#gold)', '#4a2c08', 2) + '<circle cx="0" cy="-12" r="6" fill="#e0304a"/><circle cx="-22" cy="-10" r="4" fill="#38c8f0"/><circle cx="22" cy="-10" r="4" fill="#38c8f0"/>')
    for _ in range(26):
        x, y = r.uniform(330, 870), r.uniform(1090, 1190)
        b += path(f'M{x:.0f} {y-9:.0f} l2.4 6.6 l6.6 2.4 l-6.6 2.4 l-2.4 6.6 l-2.4 -6.6 l-6.6 -2.4 l6.6 -2.4Z', '#fff8d8', op=round(r.uniform(.5, 1), 2))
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
    elif kind == 'paper':  # paper lantern under a small roof
        body = f'<circle cx="100" cy="104" r="100" fill="url(#o)"/><path d="M100 18 V52" stroke="{c1}" stroke-width="6"/><circle cx="100" cy="18" r="8" fill="{glow}"/><path d="M40 66 Q80 62 100 40 Q120 62 160 66 Q140 78 100 78 Q60 78 40 66Z" fill="{c1}"/><rect x="58" y="76" width="84" height="84" rx="26" fill="{glow}"/><path d="M58 100 H142 M58 118 H142 M58 136 H142" stroke="{c2}" stroke-width="4" opacity=".55"/><ellipse cx="100" cy="118" rx="22" ry="30" fill="#fff" opacity=".5"/><path d="M34 220 L62 158 H138 L166 220Z" fill="url(#r)"/>'
    elif kind == 'shroom':
        body = f'<circle cx="100" cy="100" r="100" fill="url(#o)" opacity=".8"/><path d="M70 220 Q80 170 76 126 H124 Q120 170 130 220Z" fill="#cfe0ff"/><path d="M12 136 Q14 38 100 32 Q186 38 188 136 Q144 152 100 152 Q56 152 12 136Z" fill="url(#r)"/><ellipse cx="60" cy="92" rx="15" ry="11" fill="#fff" opacity=".75"/><ellipse cx="108" cy="64" rx="17" ry="12" fill="#fff" opacity=".75"/><ellipse cx="148" cy="104" rx="13" ry="10" fill="#fff" opacity=".75"/><ellipse cx="100" cy="118" rx="9" ry="7" fill="#fff" opacity=".6"/>'
    elif kind == 'pagoda':
        body = f'<path d="M100 14 V70" stroke="#d9a441" stroke-width="6"/>' + ''.join(f'<circle cx="100" cy="{26+q*11}" r="{6+q}" fill="{glow}"/>' for q in range(4)) + ''.join(f'<rect x="{100-w}" y="{y}" width="{2*w}" height="34" fill="{c2}"/><rect x="{100-w*.4:.0f}" y="{y+8}" width="{w*.8:.0f}" height="26" fill="#ffe2a6"/>' for w, y in ((28, 98), (40, 158))) + ''.join(f'<path d="M{100-w} {y+8} Q{100-w*.55:.0f} {y+4} {100-w*.3:.0f} {y-28} H{100+w*.3:.0f} Q{100+w*.55:.0f} {y+4} {100+w} {y+8} Q100 {y+22} {100-w} {y+8}Z" fill="{c1}"/>' for w, y in ((62, 92), (78, 152))) + f'<path d="M12 214 Q50 208 62 188 H138 Q150 208 188 214 V220 H12Z" fill="{c1}"/>'
    elif kind == 'skydome':
        body = f'<circle cx="100" cy="66" r="62" fill="url(#o)"/><path d="M100 18 V74" stroke="{c1}" stroke-width="6"/><circle cx="100" cy="22" r="9" fill="{c2}"/><path d="M40 160 Q14 98 100 62 Q186 98 160 160Z" fill="url(#r)"/><path d="M72 156 Q58 104 100 66 M128 156 Q142 104 100 66" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/><rect x="34" y="156" width="132" height="18" rx="6" fill="#fff"/><rect x="46" y="174" width="108" height="46" fill="#f0ebf8"/><path d="M84 220 V194 Q100 176 116 194 V220Z" fill="#7f9ad8"/>'
    elif kind == 'temple':
        body = f'<path d="M100 62 L186 118 H14Z" fill="#fff"/><path d="M100 78 L152 112 H48Z" fill="{c1}"/><circle cx="100" cy="100" r="9" fill="{glow}"/><rect x="18" y="118" width="164" height="15" fill="{c2}"/>' + ''.join(f'<rect x="{x}" y="133" width="19" height="74" fill="#fff"/><path d="M{x+7} 136 V206 M{x+13} 136 V206" stroke="#b9c8de" stroke-width="2"/>' for x in (28, 69, 112, 153)) + '<rect x="16" y="206" width="168" height="14" fill="#eef2f8"/>'
    elif kind == 'mill':
        body = f'<path d="M44 220 L64 120 H136 L156 220Z" fill="#fffaf0"/><path d="M116 120 H136 L156 220 H128Z" fill="#d8ccb8"/><path d="M52 124 Q100 48 148 124Z" fill="{c1}"/>' + ''.join(f'<g transform="translate(100 96) rotate({k*90+28})"><path d="M0 0 V-88" stroke="#7a4a2a" stroke-width="6"/><rect x="3" y="-86" width="24" height="62" fill="#fff" stroke="#a87a4a" stroke-width="3"/><path d="M3 -66 H27 M3 -46 H27" stroke="#a87a4a" stroke-width="2"/></g>' for k in range(4)) + f'<circle cx="100" cy="96" r="10" fill="{glow}" stroke="#7a4a2a" stroke-width="4"/>'
    elif kind == 'acacia':
        body = f'<circle cx="100" cy="76" r="74" fill="url(#o)"/><circle cx="100" cy="76" r="38" fill="#ffd66a"/><path d="M92 220 Q96 160 58 112 M106 220 Q104 160 146 104 M100 180 Q100 140 104 96" stroke="{c1}" stroke-width="13" fill="none" stroke-linecap="round"/><ellipse cx="54" cy="108" rx="50" ry="15" fill="{c1}"/><ellipse cx="146" cy="100" rx="50" ry="16" fill="{c1}"/><ellipse cx="102" cy="84" rx="58" ry="15" fill="{c2}"/><path d="M40 220 Q70 190 100 190 Q130 190 160 220Z" fill="{c1}"/>'
    elif kind == 'mast':
        body = f'<circle cx="100" cy="120" r="70" fill="url(#o)" opacity=".7"/><path d="M100 220 V12" stroke="#4a2434" stroke-width="10"/><path d="M104 16 Q140 2 178 18 L174 74 Q138 58 104 72Z" fill="#17102c"/><circle cx="140" cy="34" r="11" fill="#fff"/><path d="M124 58 L156 44 M124 44 L156 58" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="136" cy="34" r="3" fill="#17102c"/><circle cx="145" cy="34" r="3" fill="#17102c"/><path d="M50 128 H150 L138 176 H62Z" fill="{c2}"/><path d="M44 126 H156 M56 152 H144" stroke="{c1}" stroke-width="8"/><path d="M62 176 L40 220 H160 L138 176Z" fill="url(#r)"/>'
    elif kind == 'neon':
        body = f'<circle cx="100" cy="40" r="44" fill="url(#o)"/><path d="M100 100 V34" stroke="{glow}" stroke-width="5"/><circle cx="100" cy="32" r="8" fill="#fff"/><path d="M62 220 V120 L100 92 L138 120 V220Z" fill="{c1}" stroke="{glow}" stroke-width="5"/><path d="M28 220 V164 L62 146 V220Z M172 220 V164 L138 146 V220Z" fill="{c2}" stroke="#ff5ac8" stroke-width="4"/>' + ''.join(f'<rect x="{x}" y="{y}" width="12" height="14" fill="{q}"/>' for x, y, q in ((78, 134, '#ffd84a'), (110, 134, glow), (78, 162, '#ff7ad8'), (110, 162, '#ffd84a'), (78, 190, glow), (110, 190, '#ff7ad8')))
    elif kind == 'dragon':  # horns around a dragon's eye
        body = f'<circle cx="100" cy="128" r="84" fill="url(#o)" opacity=".75"/><path d="M36 220 Q20 120 44 30 Q58 90 82 130 L100 104 L118 130 Q142 90 156 30 Q180 120 164 220Z" fill="url(#r)" stroke="{glow}" stroke-opacity=".5" stroke-width="3"/><path d="M52 172 Q100 122 148 172 Q100 212 52 172Z" fill="{glow}"/><ellipse cx="100" cy="169" rx="9" ry="25" fill="#050805"/>'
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
    ('paper', '#141a48', '#c2481e', '#ffb65a'),
    ('shroom', '#8a34b8', '#f58ae8', '#8ff8f0'),
    ('pagoda', '#3a2c62', '#d8464a', '#f2c65a'),
    ('skydome', '#d9982e', '#ffe08a', '#fff4c8'),
    ('temple', '#5a8fd0', '#dfe8f4', '#f5c04a'),
    ('mill', '#b8482e', '#d8ccb8', '#ffd84a'),
    ('acacia', '#3a1218', '#5e241e', '#ffb94a'),
    ('mast', '#4a2434', '#7a4038', '#ffc25a'),
    ('neon', '#1a1048', '#2c1458', '#4af0ff'),
    ('dragon', '#0a0d09', '#2a3224', '#a8f03c'),
]

for i, fn in enumerate([w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12, w13, w14, w15, w16, w17, w18, w19, w20, w21, w22, w23, w24, w25, w26, w27, w28, w29, w30], 1):
    open(os.path.join(R, f'bg-w{i}.svg'), 'w').write(fn())
    open(os.path.join(R, f'top-w{i}.svg'), 'w').write(top(*TOPS[i - 1]))
print('ok')
