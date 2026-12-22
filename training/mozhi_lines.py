"""Rebuilds printed lines from the word pictures of the Mozhi dataset.
usage: mozhi_lines.py RAW SPLIT OUT [--books a,b | --not-books a,b] [--even SHARE] [--seed N] [--skip FILE] [--png]
A seed above 0 also wears the print a little, so that each copy of the set differs.
--skip lists lines to leave out, such as those whose pictures are cut through the letters.
Every word picture was stretched to 48 px high, whatever its letters. The size a word had on
the page is worked out from how tall the same text is in a normal font, so that the words of a
line share one size and one baseline again. Files are named book-page_block_line_word.jpeg.
Dataset: ilocr.iiit.ac.in, CC BY 4.0. It is not part of this repository."""
import sys, os, re, random, collections, unicodedata
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageOps
from render import load, degrade
from fonts import G

EM = 40                                     # letter size of the rebuilt line, in pixels
REF = f'{G}/NotoSansGujarati.ttf'
OK = set(' .,;:!?\'"()[]-–/*%+=“”‘’॥।₹0123456789') | {chr(c) for c in range(0x0A80, 0x0B00)}

def fix(t):
    t = unicodedata.normalize('NFC', re.sub('[\u200b-\u200f\ufeff]', '', t)).replace('`', "'")
    return t.replace('||', '॥').replace('।।', '॥').replace('|', '।').replace("''", '"')

def curl(texts):
    """The dataset types straight quotes for the curly ones in print. Which way each one curls follows from its place."""
    out = []
    for i, t in enumerate(texts):
        if t in '\'"':
            closing = i > 0 and (i == len(texts) - 1 or re.search('[.,?!।]$', texts[i - 1]))
            out.append({"'": '‘’', '"': '“”'}[t][bool(closing)]); continue
        t = re.sub(r'^([(\[]?)"', r'\1“', re.sub(r"^([(\[]?)'", r'\1‘', t))
        out.append(t.replace('"', '”').replace("'", '’'))
    return out

def rows(raw, split):
    lines = collections.defaultdict(dict)
    for r in open(f'{raw}/{split}/{split}_gt.txt', encoding='utf-8-sig'):
        name, text = r.rstrip('\n').split('\t')
        name = os.path.basename(name)
        m = re.fullmatch(r'(\d+)-(\d+)_(\d+)_(\d+)_(\d+)\.jpe?g', name)
        lines[m.groups()[:4]][int(m[5])] = (f'{raw}/{split}/images/{name}', fix(text))
    for k, v in sorted(lines.items()):
        if sorted(v) == list(range(1, len(v) + 1)): yield k, [v[i] for i in sorted(v)]

def ink(a):
    """Top, bottom, left and right of the print, leaving out specks."""
    h = np.bincount(a.ravel(), minlength=256).astype(float); c = np.arange(256)
    w0, m0 = np.cumsum(h), np.cumsum(h * c); mt = m0[-1] / w0[-1]; w0 = w0 / w0[-1]
    with np.errstate(all='ignore'): s = np.nan_to_num((mt * w0 - m0 / a.size) ** 2 / (w0 * (1 - w0)))
    b = a <= s.argmax()
    y = np.flatnonzero(b.sum(1) >= 2); x = np.flatnonzero(b.sum(0) >= 1)
    return (y[0], y[-1] + 1, x[0], x[-1] + 1) if len(y) and len(x) else None

def build(words, rng, even):
    font = load(REF, 100, 400); base = font.getmetrics()[0]
    parts = []
    for path, text in words:
        a = np.asarray(Image.open(path).convert('L')); b = ink(a)
        if b is None: return None
        l, t, r, d = font.getbbox(text)
        if b[1] - b[0] < 3 or d - t < 3: return None
        parts.append((a, b, (d - t) / 100 * EM / (b[1] - b[0]), (t - base) / 100 * EM))
    gap = EM * rng.choice([.22, .28, .28, .34, .45])
    x, placed = EM * .4, []
    for a, b, s, top in parts:
        im = Image.fromarray(a)
        if even:                            # what the site does to the paper before reading
            p = max(60, np.quantile(a, .8)); im = im.point(lambda v: min(255, int(v * 250 / p)))
        im = im.resize((max(1, round(a.shape[1] * s)), max(1, round(a.shape[0] * s))), Image.LANCZOS)
        placed.append((round(x - b[2] * s), round(top - b[0] * s), im)); x += (b[3] - b[2]) * s + gap
    y0 = min(p[1] for p in placed); y1 = max(p[1] + p[2].height for p in placed)
    if y1 - y0 > EM * 3: return None
    paper = int(np.median([np.quantile(np.asarray(p[2]), .8) for p in placed]))
    out = Image.new('L', (int(x + EM * .4), y1 - y0), paper); arr = np.asarray(out).copy()
    for px, py, im in placed:               # darker pixel wins, so neighbours do not cut each other
        w = np.asarray(im); yy = py - y0; xa = max(0, px); w = w[:, xa - px:]
        w = w[:, :max(0, arr.shape[1] - xa)]; s = arr[yy:yy + w.shape[0], xa:xa + w.shape[1]]
        lone = s == paper
        s[...] = np.where(lone, w, np.minimum(s, w))
    return Image.fromarray(arr)

def job(a):
    out, i, items, even, png, seed, skip = a
    rng = random.Random(seed * 100000 + i); ims, box, gt = [], [], []
    for key, words in items:
        if '-'.join(key) in skip: continue
        text = ' '.join(curl([t for _, t in words]))
        if not set(text) <= OK: continue
        im = build(words, rng, rng.random() < even)
        if im is None or im.width > 3200: continue
        if seed: im = degrade(im, rng, rng.choice([0, 1, 1]))
        W, H, p = im.width, im.height, len(ims)
        box.append(f'WordStr 0 0 {W} {H} {p} #{text}\n\t {W} 0 {W + 1} {H} {p}\n'); ims.append(im)
        gt.append(text)
        if png: im.save(f'{out}/{"-".join(key)}.png'); open(f'{out}/{"-".join(key)}.txt', 'w').write(text)
    if ims and not png:
        b = f'{out}/mz{seed}_{i:04d}'
        ims[0].save(b + '.tif', save_all=True, append_images=ims[1:], compression='tiff_lzw')
        open(b + '.box', 'w').write(''.join(box)); open(b + '.gt.txt', 'w').write('\n'.join(gt))
    return len(ims)

if __name__ == '__main__':
    raw, split, out = sys.argv[1:4]; opt = sys.argv[4:]
    arg = lambda n, d=None: opt[opt.index(n) + 1] if n in opt else d
    items = list(rows(raw, split))
    if arg('--books'): items = [x for x in items if x[0][0] in arg('--books').split(',')]
    if arg('--not-books'): items = [x for x in items if x[0][0] not in arg('--not-books').split(',')]
    skip = set(open(arg('--skip')).read().split()) if arg('--skip') else set()
    random.Random(0).shuffle(items); os.makedirs(out, exist_ok=True)
    B = 60
    with Pool(os.cpu_count()) as p:
        n = p.map(job, [(out, i // B, items[i:i + B], float(arg('--even', .6)), '--png' in opt, int(arg('--seed', 0)), skip) for i in range(0, len(items), B)])
    print(sum(n), 'lines of', len(items))
