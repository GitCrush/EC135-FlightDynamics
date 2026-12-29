#!/usr/bin/env python3
"""Builds assets/ for the high-quality build (index-hq.html) from hq/assets.json.

    python3 tools/hq_assets.py            # 1K textures: what the repository holds (some 7 MB)
    python3 tools/hq_assets.py --size 2K  # 2K textures (some 30 MB), for a graphics card; not for the repository

The folder assets/ is in the repository, ready to use: nobody needs to run this to fly. It is run when the
contents change. Fetches each source's archive once into .hq-cache/, takes the colour and the normal map out of
it, makes them JPEG with sides a power of two (WebGL 1 repeats and mipmaps nothing else) and notes each colour
map's mean, by which the shader divides it: the texture then adds its detail and leaves the ground's own colour
alone. Draws the foliage maps itself. Each picture is written as a script, assets/<name>.js, that hands the
picture to the page: a page opened from the disk may load a script from beside it and nothing else, so this is
what lets index-hq.html be opened with a double click, with no server and nothing to pick. assets/manifest.js
names the files. Needs Python 3 and Pillow (Fedora: python3-pillow)."""
import argparse, base64, io, json, math, os, random, sys, urllib.request, zipfile
try:
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit('Pillow is missing: sudo dnf install python3-pillow   (or: pip install --user pillow)')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
ap.add_argument('--size', default='1K', choices=['1K', '2K', '4K'])
ap.add_argument('--out', default=os.path.join(root, 'assets'))
ap.add_argument('--cache', default=os.path.join(root, '.hq-cache'))
a = ap.parse_args()
spec = json.load(open(os.path.join(root, 'hq', 'assets.json'), encoding='utf8'))
side = {'1K': 1024, '2K': 2048, '4K': 4096}[a.size]
os.makedirs(a.cache, exist_ok=True); os.makedirs(os.path.join(a.out, 'ground'), exist_ok=True); os.makedirs(os.path.join(a.out, 'veg'), exist_ok=True); os.makedirs(os.path.join(a.out, 'build'), exist_ok=True)

def archive(src, ident):
    """the source's archive, from the cache or fetched into it"""
    path = os.path.join(a.cache, f'{src}-{ident}-{a.size}.zip')
    if not (os.path.exists(path) and os.path.getsize(path) > 10000):
        url = spec['sources'][src]['url'].format(id=ident, size=a.size)
        print(f'  fetching {url}')
        req = urllib.request.Request(url, headers={'User-Agent': 'ec135-flightdynamics hq_assets.py'})
        with urllib.request.urlopen(req, timeout=120) as r, open(path + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(path + '.part', path)
    return zipfile.ZipFile(path)

def member(z, suffix):
    n = [m for m in z.namelist() if m.endswith(suffix) and '/' not in m]
    if len(n) != 1: sys.exit(f'{z.filename}: expected one *{suffix}, found {n}')
    return Image.open(io.BytesIO(z.read(n[0]))).convert('RGB')   # read from the archive, nothing unpacked to disk

def foliage(kind, seed, side):
    """A foliage map that repeats, drawn here (no photograph): leaves or needled twigs laid over each other from
    the inside of the crown outwards, in clumps. Red: how bright (deep ones dark, each leaf a little its own);
    green: how far out the topmost leaf lies, 0 where there is none (the shader thins the crown's outline by it);
    blue: each leaf's own tint, yellow to blue."""
    rnd = random.Random(seed); W = side * 2   # drawn at twice the size and reduced: smooth edges
    waves = [(rnd.randint(2, 5) * rnd.choice((-1, 1)), rnd.randint(2, 5), rnd.random() * math.tau, 0.6 + 0.4 * rnd.random()) for _ in range(5)]
    clump = lambda x, y: 0.5 + 0.5 * sum(k * math.cos(math.tau * (fx * x + fy * y) / W + ph) for fx, fy, ph, k in waves) / sum(w[3] for w in waves)
    n = 6400 if kind == 'leaf' else 2100
    items = []
    for _ in range(n):
        x, y = rnd.random() * W, rnd.random() * W
        items.append((min(1.0, 0.55 * rnd.random() + 0.75 * clump(x, y) ** 1.6), x, y, rnd.random() * math.tau, rnd.random(), rnd.random(), rnd.random()))
    items.sort()
    im = Image.new('RGB', (W, W), (22, 0, 128)); d = ImageDraw.Draw(im)
    px = lambda dep, own, tint, k=1.0: (int(255 * min(1.0, k * (0.16 + 0.84 * dep ** 1.25) * (0.80 + 0.40 * own))), int(255 * dep), int(255 * (0.5 + (tint - 0.5) * 0.9)))
    for dep, x, y, ang, own, tint, sz in items:
        ca, sa = math.cos(ang), math.sin(ang)
        for ox in (-W, 0, W):
            for oy in (-W, 0, W):
                cx, cy = x + ox, y + oy
                if not (-0.06 * W < cx < 1.06 * W and -0.06 * W < cy < 1.06 * W): continue
                if kind == 'leaf':
                    L = W * (0.011 + 0.011 * sz); B = L * (0.40 + 0.22 * own)
                    pts = []
                    for i in range(12):
                        t = math.tau * i / 12; u = L * math.cos(t); v = B * math.sin(t) * abs(math.sin(t)) ** 0.35
                        pts.append((cx + u * ca - v * sa, cy + u * sa + v * ca))
                    d.polygon(pts, fill=px(dep, own, tint))
                    d.line([(cx - L * ca, cy - L * sa), (cx + L * ca, cy + L * sa)], fill=px(dep, own, tint, 0.78), width=2)   # the midrib
                else:
                    L = W * (0.030 + 0.022 * sz); nl = W * 0.0085
                    d.line([(cx - L * ca, cy - L * sa), (cx + L * ca, cy + L * sa)], fill=px(dep, own, tint, 0.55), width=3)   # the twig
                    for i in range(-11, 12):
                        bx, by = cx + L * ca * i / 11, cy + L * sa * i / 11
                        for sgn in (-1, 1):
                            aa = ang + sgn * 1.0
                            d.line([(bx, by), (bx + nl * math.cos(aa), by + nl * math.sin(aa))], fill=px(dep, own, tint, 0.9 + 0.2 * ((i * 7) % 3) / 2), width=2)
    return im.resize((side, side), Image.LANCZOS)

def put(name, im, quality):
    """assets/<name>.js: the picture as JPEG, handed to the page; returns the bytes written"""
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=quality, optimize=True)
    text = 'HQ_ASSETS.file(' + json.dumps(name) + ',"data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode('ascii') + '");\n'
    open(os.path.join(a.out, name + '.js'), 'w', encoding='ascii').write(text)
    return len(text)

man = {'v': 4, 'size': a.size, 'ground': {}, 'veg': {}, 'build': {}}
total = 0
for name, g in spec['ground'].items():
    z = archive(g['src'], g['id'])
    col = member(z, '_Color.jpg').resize((side, side), Image.LANCZOS)
    nrm = member(z, '_NormalGL.jpg').resize((side, side), Image.LANCZOS)
    mean = [round(v / 255, 4) for v in col.resize((1, 1), Image.BOX).getpixel((0, 0))]   # the colour map's mean, what the shader divides by
    e = {'c': f'ground/{name}_c', 'n': f'ground/{name}_n', 'mean': mean, 'from': f"{g['src']} {g['id']}", 'licence': spec['sources'][g['src']]['licence']}
    total += put(e['c'], col, 88) + put(e['n'], nrm, 90)
    man['ground'][name] = e
    print(f"  {name:7s} {g['id']:11s} mean {mean}")
for name, g in spec.get('build', {}).items():   # what buildings are made of: the colour map only
    col = member(archive(g['src'], g['id']), '_Color.jpg').resize((side, side), Image.LANCZOS)
    mean = [round(v / 255, 4) for v in col.resize((1, 1), Image.BOX).getpixel((0, 0))]
    e = {'c': f'build/{name}_c', 'mean': mean, 'from': f"{g['src']} {g['id']}", 'licence': spec['sources'][g['src']]['licence']}
    total += put(e['c'], col, 88)
    man['build'][name] = e
    print(f"  {name:7s} {g['id']:15s} mean {mean}")
for name, g in spec.get('veg', {}).items():
    im = foliage(g['kind'], g['seed'], min(side, 2048))
    mean = [round(v / 255, 4) for v in im.resize((1, 1), Image.BOX).getpixel((0, 0))]
    e = {'c': f'veg/{name}', 'mean': mean, 'from': f"drawn by tools/hq_assets.py (seed {g['seed']})", 'licence': 'CC0 1.0'}
    total += put(e['c'], im, 90)
    man['veg'][name] = e
    print(f"  {name:7s} drawn       mean {mean}")
open(os.path.join(a.out, 'manifest.js'), 'w', encoding='utf8').write('HQ_ASSETS.manifest(' + json.dumps(man, indent=1) + ');\n')
print(f"assets/: {len(man['ground'])} ground materials, {len(man['build'])} building materials and {len(man['veg'])} foliage maps at {a.size}, {total / 1e6:.1f} MB")
