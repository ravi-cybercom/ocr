"""Draws Gujarati and Devanagari text as clean or scan-like images."""
import io, os, random, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
_cmap = {}

def cmap(path):
    if path not in _cmap:
        c = set()
        for t in TTFont(path, fontNumber=0, lazy=True)['cmap'].tables:
            c |= set(t.cmap)
        _cmap[path] = c | {x - 0xF000 for x in c if 0xF000 <= x <= 0xF0FF}
    return _cmap[path]

def covers(path, text):
    c = cmap(path)
    return all(ord(ch) in c or ch in '\n\u200c\u200d' for ch in text)

def to_legacy(lines, font_id, repo):
    r = subprocess.run(['node', os.path.join(HERE, 'legacy.js'), repo, font_id],
                       input='\n'.join(lines).encode(), capture_output=True, check=True)
    return r.stdout.decode().split('\n')

_fonts = {}
def load(path, size, wght=None):
    k = (path, size, wght)
    if k not in _fonts:
        f = ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)
        if wght:
            try:
                axes = f.get_variation_axes()
                f.set_variation_by_axes([wght if b'eight' in a['name'] else a['default'] for a in axes])
            except OSError:
                pass
        _fonts[k] = f
    return _fonts[k]

def line_image(text, font, pad=(12, 12), ink=0, paper=255):
    l, t, r, b = font.getbbox(text)
    w, h = max(8, r - l), max(8, b - t)
    im = Image.new('L', (int(w + 2 * pad[0]), int(h + 2 * pad[1])), paper)
    ImageDraw.Draw(im).text((pad[0] - l, pad[1] - t), text, font=font, fill=ink)
    return im

def page_image(lines, font, spacing=1.7, margin=90, ink=0, paper=255):
    size = font.size
    w = int(max(font.getlength(x) for x in lines)) + 2 * margin
    h = int(len(lines) * size * spacing) + 2 * margin
    im = Image.new('L', (w, h), paper)
    d = ImageDraw.Draw(im)
    for i, x in enumerate(lines):
        d.text((margin, margin + int(i * size * spacing)), x, font=font, fill=ink)
    return im

def wrap(words, font_len, width):
    lines, cur = [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if cur and font_len(t) > width:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur: lines.append(cur)
    return lines

def degrade(im, rng, level):
    """level 0 clean, 1 good scan, 2 poor scan or photo-like."""
    if level == 0:
        return im
    a = im
    bg = 255
    if level == 2:
        a = a.rotate(rng.uniform(-0.5, 0.5), resample=Image.BICUBIC, expand=False, fillcolor=bg)
    ink = (np.asarray(im) < 128).mean()
    r = rng.random()
    if r < .25:                                                 # heavier ink
        a = a.filter(ImageFilter.MinFilter(3)); ink *= 1.35
    elif r < .4 and level == 2:                                 # paler, thinner ink
        a = Image.blend(a, a.filter(ImageFilter.MaxFilter(3)), .4); ink *= .9
    a = a.filter(ImageFilter.GaussianBlur(rng.uniform(.4, 1.0 if level == 1 else 1.5)))
    s = rng.uniform(.75, 1) if level == 1 else rng.uniform(.55, .85)
    W, H = a.size
    a = a.resize((max(8, int(W * s)), max(8, int(H * s))), Image.BILINEAR)
    x = np.asarray(a, np.float32)
    nr = np.random.default_rng(rng.getrandbits(32))
    lo, hi = rng.uniform(0, 70), rng.uniform(205, 255)
    x = lo + x / 255 * (hi - lo)
    if level == 2:
        gx = np.linspace(0, rng.uniform(-25, 25), x.shape[1])[None]
        gy = np.linspace(0, rng.uniform(-15, 15), x.shape[0])[:, None]
        x = x + gx + gy
    x = x + nr.normal(0, rng.uniform(2, 7 if level == 1 else 14), x.shape)
    if rng.random() < (.15 if level == 1 else .3):              # black and white scanner
        x = np.where(x > np.quantile(x, min(.6, ink * rng.uniform(.95, 1.3))), 255, 0)
    a = Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))
    if rng.random() < .5:
        b = io.BytesIO(); a.save(b, 'JPEG', quality=rng.randint(35, 85)); b.seek(0); a = Image.open(b).convert('L')
    return a
