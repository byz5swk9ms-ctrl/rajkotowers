# Generates background SVGs, tower tops and app icons. Run: python3 tools/make_assets.py
import random, os, subprocess, shutil
R = os.path.join(os.path.dirname(__file__), '..')
IMG = os.path.join(R, 'assets/img')

def stars(rnd, n, w, ymax):
    return ''.join(f'<circle cx="{rnd.uniform(0,w):.0f}" cy="{rnd.uniform(0,ymax):.0f}" r="{rnd.uniform(.4,1.8):.1f}" fill="#fff" opacity="{rnd.uniform(.25,1):.2f}"/>' for _ in range(n))

def bg_night():
    r = random.Random(1)
    s = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0820"/><stop offset=".55" stop-color="#2a1250"/><stop offset="1" stop-color="#4a1d5e"/></linearGradient>
<radialGradient id="moon"><stop offset="0" stop-color="#fff8e6"/><stop offset=".7" stop-color="#f3e2b8"/><stop offset="1" stop-color="#f3e2b8" stop-opacity="0"/></radialGradient>
<radialGradient id="mg"><stop offset="0" stop-color="#c9a8ff" stop-opacity=".4"/><stop offset="1" stop-color="#c9a8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="neb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7b3fd1" stop-opacity=".35"/><stop offset="1" stop-color="#7b3fd1" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="1200" fill="url(#sky)"/><ellipse cx="300" cy="380" rx="420" ry="200" fill="url(#neb)"/>'''
    s += stars(r, 320, 1200, 820)
    s += '<circle cx="820" cy="230" r="230" fill="url(#mg)"/><circle cx="820" cy="230" r="72" fill="url(#moon)"/>'
    s += '<path d="M0 900 L120 820 L240 870 L380 780 L520 860 L700 800 L860 870 L1020 790 L1200 850 L1200 1200 L0 1200Z" fill="#1c0f36"/>'
    s += '<path d="M0 990 L200 930 L420 970 L640 920 L900 980 L1200 930 L1200 1200 L0 1200Z" fill="#120a24"/></svg>'
    return s

def bg_ember():
    r = random.Random(2)
    s = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0503"/><stop offset=".5" stop-color="#4a0f06"/><stop offset="1" stop-color="#8a2a08"/></linearGradient>
<radialGradient id="heat" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".7"/><stop offset="1" stop-color="#ff3d00" stop-opacity="0"/></radialGradient>
<linearGradient id="lava" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb020"/><stop offset="1" stop-color="#ff3d00" stop-opacity=".2"/></linearGradient></defs>
<rect width="1200" height="1200" fill="url(#sky)"/><rect width="1200" height="1200" fill="url(#heat)"/>'''
    for _ in range(90):
        s += f'<circle cx="{r.uniform(0,1200):.0f}" cy="{r.uniform(0,1100):.0f}" r="{r.uniform(.8,2.6):.1f}" fill="#ffb347" opacity="{r.uniform(.2,.8):.2f}"/>'
    s += '<path d="M0 930 L160 830 L300 890 L470 790 L640 880 L820 810 L980 890 L1200 820 L1200 1200 L0 1200Z" fill="#200805"/>'
    s += '<path d="M0 1050 L1200 1030 L1200 1200 L0 1200Z" fill="#120403"/>'
    s += '<ellipse cx="600" cy="1200" rx="700" ry="160" fill="url(#heat)" opacity=".9"/>'
    for _ in range(9):
        x = r.uniform(0, 1200); y = r.uniform(1060, 1180)
        s += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r.uniform(30,90):.0f}" ry="{r.uniform(3,7):.0f}" fill="#ff7a1a" opacity="{r.uniform(.35,.7):.2f}"/>'
    return s + '</svg>'

def top_night():
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"><defs>
<radialGradient id="o"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#d9b3ff"/><stop offset=".6" stop-color="#9b4dff" stop-opacity=".45"/><stop offset="1" stop-color="#9b4dff" stop-opacity="0"/></radialGradient>
<linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#2b2050"/><stop offset=".5" stop-color="#3a2c66"/><stop offset="1" stop-color="#1d1538"/></linearGradient></defs>
<circle cx="100" cy="62" r="62" fill="url(#o)"/><path d="M100 40 L114 62 L100 84 L86 62Z" fill="#f1e2ff"/>
<path d="M14 220 L100 100 L186 220Z" fill="url(#r)"/><path d="M100 100 L186 220 L150 220Z" fill="#000" opacity=".2"/></svg>'''

def top_ember():
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"><defs>
<radialGradient id="f" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fff4b0"/><stop offset=".35" stop-color="#ffb020"/><stop offset=".7" stop-color="#ff4a00" stop-opacity=".55"/><stop offset="1" stop-color="#ff2a00" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="100" cy="110" rx="95" ry="110" fill="url(#f)"/>
<path d="M30 175 L170 175 L160 220 L40 220Z" fill="#1a0b08" stroke="#ff7a1a" stroke-opacity=".6" stroke-width="3"/>
<path d="M60 175 Q70 120 100 95 Q92 140 120 130 Q125 155 140 175Z" fill="#ffcf40" opacity=".85"/></svg>'''

def icon(pad):
    # original emblem: three spires with a star, gold on purple
    s = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1250"/><stop offset="1" stop-color="#6b1d2e"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d49a2a"/></linearGradient>
<radialGradient id="o"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ff8a00" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="512" rx="{0 if pad else 110}" fill="url(#b)"/>
<g transform="translate(256 270) scale({0.78 if pad else 1}) translate(-256 -270)">
<circle cx="256" cy="120" r="90" fill="url(#o)"/>
<path d="M256 70 L272 112 L314 120 L272 128 L256 170 L240 128 L198 120 L240 112Z" fill="#fff6d8"/>
<g fill="url(#g)"><path d="M216 430 L226 230 L256 180 L286 230 L296 430Z"/><path d="M110 430 L118 290 L142 250 L166 290 L174 430Z"/><path d="M338 430 L346 290 L370 250 L394 290 L402 430Z"/></g>
<g fill="#2a1250" opacity=".55"><rect x="250" y="260" width="12" height="26" rx="6"/><rect x="250" y="320" width="12" height="26" rx="6"/><rect x="136" y="320" width="12" height="24" rx="6"/><rect x="364" y="320" width="12" height="24" rx="6"/></g>
<rect x="90" y="428" width="332" height="16" rx="8" fill="url(#g)"/></g></svg>'''
    return s

os.makedirs(IMG, exist_ok=True)
for name, fn in [('bg-night.svg', bg_night), ('bg-ember.svg', bg_ember), ('top-night.svg', top_night), ('top-ember.svg', top_ember)]:
    open(os.path.join(IMG, name), 'w').write(fn())
open(os.path.join(IMG, 'icon.svg'), 'w').write(icon(False))
open('/tmp/icon-mask.svg', 'w').write(icon(True))
open('/tmp/icon-any.svg', 'w').write(icon(False).replace('rx="110"', 'rx="0"'))
for src, out, size in [('/tmp/icon-any.svg', 'icon-192.png', 192), ('/tmp/icon-any.svg', 'icon-512.png', 512),
                       ('/tmp/icon-mask.svg', 'icon-maskable-512.png', 512), ('/tmp/icon-any.svg', 'apple-touch-icon.png', 180)]:
    html = f'<html><body style="margin:0"><img src="file://{src}" width="{size}" height="{size}"></body></html>'
    open('/tmp/ic.html', 'w').write(html)
    subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--hide-scrollbars', f'--window-size={size},{size}',
                    f'--screenshot={os.path.join(IMG, out)}', 'file:///tmp/ic.html'], capture_output=True)
print('ok')
