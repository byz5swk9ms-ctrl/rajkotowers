# Generates RajkoTowers logo variants (SVG strings) + preview HTML.
import random, json, sys
random.seed(7)

def flame(x, y, h, w, lean=0):
    tip = (x + lean, y - h)
    return (f"M{x-w/2:.1f} {y:.1f} C{x-w*0.62:.1f} {y-h*0.35:.1f} {x-w*0.2+lean*0.3:.1f} {y-h*0.55:.1f} {x-w*0.18+lean*0.6:.1f} {y-h*0.72:.1f} "
            f"C{x-w*0.05+lean*0.8:.1f} {y-h*0.8:.1f} {tip[0]-w*0.05:.1f} {tip[1]+h*0.08:.1f} {tip[0]:.1f} {tip[1]:.1f} "
            f"C{tip[0]+w*0.12:.1f} {tip[1]+h*0.18:.1f} {x+w*0.32+lean*0.4:.1f} {y-h*0.55:.1f} {x+w*0.25+lean*0.3:.1f} {y-h*0.42:.1f} "
            f"C{x+w*0.55:.1f} {y-h*0.5:.1f} {x+w*0.62:.1f} {y-h*0.2:.1f} {x+w/2:.1f} {y:.1f} Z")

def fire_wall(cx, base, width, maxh, n, seed):
    r = random.Random(seed)
    out = []
    for layer, (grad, scale) in enumerate([('fl-o', 1.0), ('fl-m', 0.72), ('fl-i', 0.45)]):
        for i in range(n):
            t = i / (n - 1) - 0.5
            x = cx + t * width + r.uniform(-6, 6)
            env = (1 - (2 * abs(t)) ** 1.6)
            h = maxh * scale * (0.45 + 0.55 * env) * r.uniform(0.8, 1.1)
            w = width / n * 2.1 * (0.7 + 0.3 * scale)
            out.append(f'<path d="{flame(x, base, h, w, r.uniform(-12, 12))}" fill="url(#{grad})"/>')
    return '\n'.join(out)

def embers(cx, cy, w, h, n, seed):
    r = random.Random(seed)
    return ''.join(f'<circle cx="{cx+r.uniform(-w,w):.1f}" cy="{cy-r.uniform(0,h)*1.4:.1f}" r="{r.uniform(.8,2.2):.1f}" fill="#ffc760" opacity="{r.uniform(.4,1):.2f}"/>' for _ in range(n))

def crenel(x1, x2, y, mw=9, mh=8):
    # merlons along top from x1 to x2 at y; returns path pieces going right
    n = max(2, int((x2 - x1) / (mw * 1.7)))
    step = (x2 - x1) / (n * 2 - 1)
    d = f"L{x1:.1f} {y-mh:.1f} "
    x = x1
    for i in range(n * 2 - 1):
        nx = x + step
        if i % 2 == 0:
            d += f"L{nx:.1f} {y-mh:.1f} L{nx:.1f} {y:.1f} "
        else:
            d += f"L{nx:.1f} {y:.1f} L{nx:.1f} {y-mh:.1f} "
        x = nx
    return d

def castle(cx, base, s=1.0):
    S = lambda v: v * s
    parts = []
    # back wall
    wl, wr, wy = cx - S(120), cx + S(120), base - S(58)
    parts.append(f"M{wl:.1f} {base:.1f} L{wl:.1f} {wy:.1f} " + crenel(wl, wr, wy, S(9), S(9)) + f"L{wr:.1f} {base:.1f} Z")
    # side towers
    for sx in (-1, 1):
        tx = cx + sx * S(92); tw = S(30); ty = base - S(112)
        parts.append(f"M{tx-tw/2:.1f} {base:.1f} L{tx-tw/2:.1f} {ty:.1f} L{tx-tw/2-S(4):.1f} {ty:.1f} L{tx-tw/2-S(4):.1f} {ty-S(8):.1f} " + crenel(tx-tw/2-S(4), tx+tw/2+S(4), ty-S(8), S(6), S(9))[0:0] +
                     f"L{tx-tw/2-S(4):.1f} {ty-S(17):.1f} L{tx-tw/2+S(4):.1f} {ty-S(17):.1f} L{tx-tw/2+S(4):.1f} {ty-S(9):.1f} L{tx-S(4):.1f} {ty-S(9):.1f} L{tx-S(4):.1f} {ty-S(17):.1f} L{tx+S(4):.1f} {ty-S(17):.1f} L{tx+S(4):.1f} {ty-S(9):.1f} L{tx+tw/2-S(4):.1f} {ty-S(9):.1f} L{tx+tw/2-S(4):.1f} {ty-S(17):.1f} L{tx+tw/2+S(4):.1f} {ty-S(17):.1f} L{tx+tw/2+S(4):.1f} {ty:.1f} L{tx+tw/2:.1f} {ty:.1f} L{tx+tw/2:.1f} {base:.1f} Z")
        # roof spire
        parts.append(f"M{tx-tw/2-S(6):.1f} {ty-S(17):.1f} L{tx:.1f} {ty-S(62):.1f} L{tx+tw/2+S(6):.1f} {ty-S(17):.1f} Z")
    # mid towers
    for sx in (-1, 1):
        tx = cx + sx * S(46); tw = S(26); ty = base - S(128)
        parts.append(f"M{tx-tw/2:.1f} {base:.1f} L{tx-tw/2:.1f} {ty:.1f} L{tx+tw/2:.1f} {ty:.1f} L{tx+tw/2:.1f} {base:.1f} Z")
        parts.append(f"M{tx-tw/2-S(5):.1f} {ty+S(2):.1f} L{tx:.1f} {ty-S(48):.1f} L{tx+tw/2+S(5):.1f} {ty+S(2):.1f} Z")
    # keep (central)
    kw = S(48); ky = base - S(150)
    parts.append(f"M{cx-kw/2:.1f} {base:.1f} L{cx-kw/2:.1f} {ky:.1f} L{cx-kw/2-S(5):.1f} {ky:.1f} L{cx-kw/2-S(5):.1f} {ky-S(10):.1f} L{cx+kw/2+S(5):.1f} {ky-S(10):.1f} L{cx+kw/2+S(5):.1f} {ky:.1f} L{cx+kw/2:.1f} {ky:.1f} L{cx+kw/2:.1f} {base:.1f} Z")
    parts.append(f"M{cx-kw/2-S(9):.1f} {ky-S(8):.1f} L{cx:.1f} {ky-S(82):.1f} L{cx+kw/2+S(9):.1f} {ky-S(8):.1f} Z")
    # flag pole
    parts.append(f"M{cx-S(1.2):.1f} {ky-S(80):.1f} L{cx+S(1.2):.1f} {ky-S(80):.1f} L{cx+S(1.2):.1f} {ky-S(100):.1f} L{cx-S(1.2):.1f} {ky-S(100):.1f} Z")
    d = ' '.join(parts)
    flag = f"M{cx+S(1.2):.1f} {ky-S(100):.1f} Q{cx+S(12):.1f} {ky-S(104):.1f} {cx+S(22):.1f} {ky-S(97):.1f} Q{cx+S(12):.1f} {ky-S(94):.1f} {cx+S(1.2):.1f} {ky-S(90):.1f} Z"
    # windows (glowing)
    win = []
    def w(x, y, ww=5, hh=11):
        win.append(f"M{x-S(ww)/2:.1f} {y:.1f} L{x-S(ww)/2:.1f} {y-S(hh)+S(ww)/2:.1f} A{S(ww)/2:.1f} {S(ww)/2:.1f} 0 0 1 {x+S(ww)/2:.1f} {y-S(hh)+S(ww)/2:.1f} L{x+S(ww)/2:.1f} {y:.1f} Z")
    w(cx, ky + S(30), 9, 20); w(cx - S(12), ky + S(70), 6, 13); w(cx + S(12), ky + S(70), 6, 13)
    for sx in (-1, 1):
        w(cx + sx * S(46), base - S(95), 6, 14); w(cx + sx * S(46), base - S(60), 5, 11)
        w(cx + sx * S(92), base - S(80), 6, 14); w(cx + sx * S(92), base - S(48), 5, 10)
    gate = f"M{cx-S(14):.1f} {base:.1f} L{cx-S(14):.1f} {base-S(22):.1f} A{S(14):.1f} {S(14):.1f} 0 0 1 {cx+S(14):.1f} {base-S(22):.1f} L{cx+S(14):.1f} {base:.1f} Z"
    return d, ' '.join(win), gate, flag

FONTS = '''<style>@font-face{font-family:Cinzel;font-weight:800;src:url(assets/fonts/Cinzel-800.woff2)}@font-face{font-family:'Cinzel Decorative';font-weight:700;src:url(assets/fonts/CinzelDecorative-700.woff2)}</style>'''

GRADS = '''
<linearGradient id="fl-o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a12"/><stop offset=".55" stop-color="#d8250e"/><stop offset="1" stop-color="#7a0a12" stop-opacity=".0"/></linearGradient>
<linearGradient id="fl-m" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffc02e"/><stop offset=".6" stop-color="#ff7a18"/><stop offset="1" stop-color="#ff4a10" stop-opacity=".2"/></linearGradient>
<linearGradient id="fl-i" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffb02e" stop-opacity=".3"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2c36"/><stop offset=".6" stop-color="#1b1219"/><stop offset="1" stop-color="#0a060a"/></linearGradient>
<linearGradient id="rim" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".0"/><stop offset="1" stop-color="#ffb347"/></linearGradient>
<linearGradient id="txt-fire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffc23a"/><stop offset=".7" stop-color="#f06414"/><stop offset="1" stop-color="#a8160c"/></linearGradient>
<linearGradient id="txt-iron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2eef4"/><stop offset=".5" stop-color="#a7a0b0"/><stop offset=".52" stop-color="#6d6577"/><stop offset="1" stop-color="#cfc8d6"/></linearGradient>
<radialGradient id="glow" cx=".5" cy=".7" r=".55"><stop offset="0" stop-color="#ff8a1f" stop-opacity=".75"/><stop offset=".5" stop-color="#c2240f" stop-opacity=".35"/><stop offset="1" stop-color="#400" stop-opacity="0"/></radialGradient>
<radialGradient id="win" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#fff2b0"/><stop offset=".5" stop-color="#ffb030"/><stop offset="1" stop-color="#e2580f"/></radialGradient>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="wglow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="tsh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity=".85"/><feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#ff5a10" flood-opacity=".55"/></filter>
'''

def variant_a():
    d, win, gate, flag = castle(200, 178, 0.8)
    fire = fire_wall(200, 180, 330, 230, 15, 3)
    emb = embers(200, 120, 170, 90, 28, 4)
    return f'''<svg viewBox="0 0 400 290" role="img" aria-label="RajkoTowers"><defs>{GRADS}</defs>
<ellipse cx="200" cy="140" rx="200" ry="120" fill="url(#glow)"/>
<g filter="url(#soft)" opacity=".9">{fire}</g>
<g>{fire_wall(200, 178, 290, 175, 11, 11)}</g>{emb}
<path d="{d}" fill="url(#stone)" stroke="#0a0508" stroke-width="2" stroke-linejoin="round"/>
<path d="{d}" fill="none" stroke="url(#rim)" stroke-width="1.4" opacity=".75"/>
<path d="{flag}" fill="#c2182a"/>
<g filter="url(#wglow)"><path d="{win}" fill="url(#win)"/><path d="{gate}" fill="url(#win)" opacity=".9"/></g>
<path d="M60 176 Q200 192 340 176 L346 184 Q200 204 54 184Z" fill="#0b0608"/>
<g filter="url(#tsh)">
<text x="200" y="222" text-anchor="middle" font-family="Cinzel, serif" font-weight="800" font-size="30" letter-spacing="16" fill="url(#txt-iron)" stroke="#120a0e" stroke-width="5" paint-order="stroke">RAJKO</text>
<text x="200" y="280" text-anchor="middle" font-family="'Cinzel Decorative', serif" font-weight="700" font-size="60" fill="url(#txt-fire)" stroke="#1a0806" stroke-width="7" paint-order="stroke" stroke-linejoin="round">Towers</text>
</g></svg>'''

def variant_b():
    d, win, gate, flag = castle(200, 176, 0.66)
    return f'''<svg viewBox="0 0 400 290" role="img" aria-label="RajkoTowers"><defs>{GRADS}
<radialGradient id="moon" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#ffd2a8"/><stop offset=".55" stop-color="#e0502a"/><stop offset="1" stop-color="#7a0e1e"/></radialGradient>
<radialGradient id="mglow"><stop offset=".4" stop-color="#ff4a2a" stop-opacity=".5"/><stop offset="1" stop-color="#3a0420" stop-opacity="0"/></radialGradient>
<linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241521"/><stop offset="1" stop-color="#05030a"/></linearGradient></defs>
<circle cx="200" cy="90" r="130" fill="url(#mglow)"/>
<circle cx="200" cy="90" r="84" fill="url(#moon)"/>
<path d="M150 70 q10 -6 22 -2 M226 112 q12 -4 20 4 M190 120 q6 -3 12 0" stroke="#9a2424" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
<path d="M30 200 Q80 186 110 178 L140 170 L170 174 L200 168 L240 172 L268 168 Q300 176 330 186 Q360 194 370 200 Z" fill="url(#rock)"/>
<path d="{d}" fill="#0c0710" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>
<path d="{flag}" fill="#ff5a2a"/>
<g filter="url(#wglow)"><path d="{win}" fill="url(#win)"/></g>
{''.join(f'<path d="{flame(x, y, 26, 10)}" fill="url(#fl-m)" filter="url(#wglow)"/><path d="{flame(x, y, 15, 6)}" fill="url(#fl-i)"/>' for x, y in [(139, 98), (261, 98)])}
<path d="M82 46 q6 -6 12 0 q6 -6 12 0 q-6 -2 -12 4 q-6 -6 -12 -4Z M300 34 q5 -5 10 0 q5 -5 10 0 q-5 -1 -10 3 q-5 -4 -10 -3Z" fill="#0c0710"/>
<g filter="url(#tsh)">
<text x="200" y="230" text-anchor="middle" font-family="Cinzel, serif" font-weight="800" font-size="30" letter-spacing="16" fill="url(#txt-iron)" stroke="#120a0e" stroke-width="5" paint-order="stroke">RAJKO</text>
<text x="200" y="284" text-anchor="middle" font-family="'Cinzel Decorative', serif" font-weight="700" font-size="58" fill="url(#txt-fire)" stroke="#1a0806" stroke-width="7" paint-order="stroke" stroke-linejoin="round">Towers</text>
</g></svg>'''

def variant_c():
    d, win, gate, flag = castle(200, 168, 0.6)
    fire = fire_wall(200, 196, 230, 130, 11, 5)
    shield = "M200 22 L300 46 Q306 120 270 162 Q240 194 200 208 Q160 194 130 162 Q94 120 100 46 Z"
    return f'''<svg viewBox="0 0 400 300" role="img" aria-label="RajkoTowers"><defs>{GRADS}
<linearGradient id="shf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1420"/><stop offset="1" stop-color="#14060c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#c9871f"/><stop offset="1" stop-color="#6e3d0a"/></linearGradient>
<clipPath id="shc"><path d="{shield}"/></clipPath></defs>
<ellipse cx="200" cy="130" rx="190" ry="120" fill="url(#glow)"/>
<g filter="url(#soft)">{fire}</g><g>{fire_wall(200, 196, 200, 110, 9, 9)}</g>
<path d="{shield}" fill="url(#shf)" stroke="url(#gold)" stroke-width="7" stroke-linejoin="round"/>
<g clip-path="url(#shc)"><ellipse cx="200" cy="150" rx="90" ry="60" fill="url(#glow)"/>
<path d="{d}" fill="url(#stone)" stroke="#000" stroke-width="1.5"/><path d="{flag}" fill="#ffb030"/>
<g filter="url(#wglow)"><path d="{win}" fill="url(#win)"/><path d="{gate}" fill="url(#win)"/></g>
<path d="M90 160 L310 160 L310 220 L90 220Z" fill="#0b0608"/></g>
<path d="{shield}" fill="none" stroke="#2a1404" stroke-width="1.5"/>
<path d="M60 206 L90 196 L310 196 L340 206 L320 232 L340 258 L300 250 L100 250 L60 258 L80 232 Z" fill="#5a0d16" stroke="url(#gold)" stroke-width="3" stroke-linejoin="round"/>
<g filter="url(#tsh)"><text x="200" y="235" text-anchor="middle" font-family="Cinzel, serif" font-weight="800" font-size="24" letter-spacing="12" fill="url(#txt-iron)" stroke="#120a0e" stroke-width="4" paint-order="stroke">RAJKO</text>
<text x="200" y="294" text-anchor="middle" font-family="'Cinzel Decorative', serif" font-weight="700" font-size="56" fill="url(#txt-fire)" stroke="#1a0806" stroke-width="7" paint-order="stroke" stroke-linejoin="round">Towers</text></g></svg>'''

if __name__ == '__main__':
    vs = {'a': variant_a(), 'b': variant_b(), 'c': variant_c()}
    json.dump(vs, open('/tmp/logos.json', 'w'))
    names = {'a': 'A · Feuerburg', 'b': 'B · Blutmond', 'c': 'C · Flammenwappen'}
    html = '<!doctype html><meta charset=utf-8>' + FONTS + '<body style="margin:0;background:#0d0710;display:flex;gap:30px;padding:30px;font-family:Cinzel;color:#ccc">' + ''.join(
        f'<div style="width:420px;text-align:center"><div style="height:330px;background:radial-gradient(#2a1424,#09050a);border-radius:18px;padding:14px">{v}</div><h2>{names[k]}</h2></div>' for k, v in vs.items()) + '</body>'
    open('/home/user/rajkotowers/logo-preview.html', 'w').write(html)
