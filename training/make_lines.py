"""Draws training lines and turns them into Tesseract .lstmf files.
usage: make_lines.py OUT gu|dv LINES SEED TEXTDIR [hard]
hard: half of the words hold rare letters or joined forms."""
import sys, os, re, json, random, subprocess, unicodedata
from multiprocessing import Pool
from render import *
from fonts import *

PUNCT = set(' .,;:!?\'"()[]-–/*%+=“”‘’॥।₹')
GU = set(chr(c) for c in range(0x0A80, 0x0B00) if unicodedata.category(chr(c)) != 'Cn') - set('૱૰ૡૢૣઌ') - set(chr(c) for c in range(0x0AF9, 0x0B00))
DV = set('ँंःऄअआइईउऊऋॠऌएऐऑओऔऍऎऒ') - set('ऄऌऎऒ') | set(chr(c) for c in range(0x0915, 0x093A)) - set('ऩऱऴ') | set('़ऽािीुूृॄॅॉेैोौ्ॐ॒॑') | set('०१२३४५६७८९')
DIG = set('0123456789')
C_ = '(?:[ક-હ]઼?|[क-ह]़?)'; V_ = '[અ-ઔઍઑૠअ-औऍऑॠૐॐ]'; M_ = '[ા-ૅે-ૉોૌा-ॅे-ॉोौ]'
SYL = f'(?:{C_}(?:[્्]{C_})*(?:{M_}?[ઁંઃँंः॒॑]*|[્्])|{V_}[ઁંઃँंः॒॑]*|[ઽऽ])'
WORD = re.compile(f"^[(\\[\"'“‘]*(?:{SYL})+(?:-(?:{SYL})+)*[)\\]\"'”’.,;:!?।॥]*$")

def clean(w):
    return unicodedata.normalize('NFC', re.sub('[\u200b-\u200f\ufeff]', '', w)).replace('।।', '॥').replace('||', '॥').replace('|', '।')
def to_gu(w):
    return ''.join(chr(ord(c) + 0x180) if 0x900 <= ord(c) <= 0x97F and c not in '।॥॒॑' else c for c in w)

def words_from(path, conv=None):
    out = []
    for w in open(path, encoding='utf8').read().split():
        w = clean(w)
        if conv: w = conv(w)
        if WORD.match(w): out.append(w)
    return out

def number(rng, dg):
    d = lambda n: ''.join(rng.choice(dg) for _ in range(n))
    k = rng.random()
    if k < .3: return d(rng.randint(1, 4))
    if k < .42: return '॥ ' + d(rng.randint(1, 3)) + ' ॥'
    if k < .54: return '॥' + d(rng.randint(1, 3)) + '॥'
    if k < .62: return d(2) + '/' + d(2) + '/' + d(4)
    if k < .7: return '(' + d(rng.randint(1, 3)) + ')'
    if k < .78: return d(rng.randint(1, 2)) + '.'
    if k < .84: return '...' + d(rng.randint(1, 2))
    if k < .9: return d(rng.randint(1, 3)) + ',' + d(3)
    if k < .95: return d(4) + '-' + d(2)
    return d(rng.randint(1, 3)) + '.' + d(rng.randint(1, 2)) + rng.choice(['', '%'])

HARD = re.compile('[ऽઽऋઋऐઐङઙञઞૐॐऑઑળ]|[्્][^्્]{1,2}[्્]|[र][्].{1,3}ं|ર્.{1,3}ં|[दહદहગग][ृૃ]|[ँઁ]|[ૌૈौै]')

def text_line(rng, pools, script):
    r = rng.random(); acc = 0
    for share, ws in pools:
        acc += share
        if r <= acc: break
    n = rng.choice([1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 8, 9, 10])
    i = rng.randrange(len(ws) - n)
    out = ws[i:i + n]
    dg = ('૦૧૨૩૪૫૬૭૮૯' if script == 'gu' else '०१२३४५६७८९') if rng.random() < .8 else '0123456789'
    if rng.random() < .35: out.insert(rng.randint(0, len(out)), number(rng, dg))
    if rng.random() < .1: out.insert(rng.randint(0, len(out)), rng.choice(['-', '–', ':', '॥', '।', '=', '*', '/']))
    if rng.random() < .1:
        j = rng.randrange(len(out)); q = rng.choice(['“”', '‘’', '""', "''", '()', '[]']); out[j] = q[0] + out[j]; out[-1] += q[1]
    if rng.random() < .06 and script == 'gu': out.insert(0, rng.choice(['ૐ', 'ઋષિ', 'ઐશ્વર્ય', 'ઋતુ', 'ઋણ', 'ઐતિહાસિક', 'સોઽહમ્', 'વાઙ્મય', 'ઑફિસ', 'ઍપ', 'કૉલેજ', 'બૅંક', 'ઋગ્વેદ', 'ઐક્ય', 'દુઃખ', 'અંતઃકરણ', 'શ્રીજીમહારાજ', 'ડૉ.', 'રૂ.']))
    return re.sub(' +', ' ', ' '.join(out))

def draw(words, truth_words, font, rng):
    """Words are drawn one at a time so gaps vary like justified print."""
    sp = font.getlength(' ') or font.size * .28
    gap = sp * rng.choice([.8, 1, 1, 1, 1.3, 1.8, 2.6])
    x, xs = 0, []
    for w in words: xs.append(x); x += font.getlength(w) + gap
    asc, desc = font.getmetrics()
    H = asc + desc + font.size
    im = Image.new('L', (int(x + font.size), H), 255); d = ImageDraw.Draw(im)
    for px, w in zip(xs, words): d.text((font.size // 2 + px, font.size // 2), w, font=font, fill=0)
    bb = Image.eval(im, lambda v: 255 - v).getbbox()
    if not bb: return None
    p = [rng.randint(2, 14) for _ in range(4)]
    out = Image.new('L', (bb[2] - bb[0] + p[0] + p[2], bb[3] - bb[1] + p[1] + p[3]), 255)
    out.paste(im.crop(bb), (p[0], p[1]))
    return out

_tables = {}
def table(font_id):
    """code -> Unicode, and the codes of the marks that old metal type sets loosely."""
    if font_id not in _tables:
        t = json.loads(subprocess.run(['node', os.path.join(HERE, 'legacy.js'), C, font_id, '--table'], capture_output=True, check=True).stdout)
        one = lambda v: [c for c, u in t.items() if u == v]
        loose = {c for c, u in t.items() if u in ('ં', 'ઁ', '@REPH', '@REPH+ં')}
        _tables[font_id] = (loose, one('ો'), one('ે'), one('ા'))
    return _tables[font_id]

def draw_press(words, font, font_id, rng):
    """Old metal type: dots and the reph stand a little to the right, and the o sign is set as two pieces."""
    loose, o, e, aa = table(font_id)
    em, gap = font.size, (font.getlength(' ') or font.size * .28) * rng.choice([1, 1, 1.4, 2])
    dx, split = em * rng.uniform(.04, .26), bool(e and aa) and rng.random() < .8
    x, H = em, em * 4
    parts = []
    for w in words:
        for ch in w:
            for c in ((e[0], aa[0]) if split and ch in o else (ch,)):
                if c in loose: x += dx * rng.uniform(.8, 1.1)
                parts.append((x, c)); x += font.getlength(c)
        x += gap
    im = Image.new('L', (int(x + em), H), 255); d = ImageDraw.Draw(im)
    for px, c in parts: d.text((px, em + rng.choice([0, 0, 0, 1, -1])), c, font=font, fill=0)
    bb = Image.eval(im, lambda v: 255 - v).getbbox()
    if not bb: return None
    p = [rng.randint(2, 14) for _ in range(4)]
    out = Image.new('L', (bb[2] - bb[0] + p[0] + p[2], bb[3] - bb[1] + p[1] + p[3]), 255)
    out.paste(im.crop(bb), (p[0], p[1]))
    return out

def rough(im, rng):
    """Uneven ink edges, and the print of the other side of the sheet showing through."""
    x = np.asarray(im, np.float32); nr = np.random.default_rng(rng.getrandbits(32))
    n = np.asarray(Image.fromarray(nr.integers(0, 256, x.shape).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rng.uniform(1, 2))), np.float32)
    b = np.asarray(im.filter(ImageFilter.GaussianBlur(rng.uniform(.8, 1.4))), np.float32)
    x = np.where(b + (n - n.mean()) / (n.std() + 1e-3) * rng.uniform(10, 38) < rng.uniform(120, 175), 0., 255.)
    if (x < 128).sum() < .75 * (np.asarray(im) < 128).sum(): return im   # too broken to read
    if rng.random() < .5:
        x = np.minimum(x, 255 - np.roll(255 - np.asarray(im, np.float32)[:, ::-1], (rng.randint(-15, 15), rng.randint(0, 400)), (0, 1)) * rng.uniform(.05, .22))
    return Image.fromarray(x.astype(np.uint8))

def job(a):
    out, script, n, seed, texts, hard = a
    rng = random.Random(seed)
    if script == 'gu':
        pools = [(.72, words_from(f'{texts}/guj.training_text')), (.18, words_from(f'{texts}/san.training_text', to_gu)), (.10, words_from(f'{texts}/hin.training_text', to_gu))]
        fs, ok = GU_TRAIN, GU | PUNCT | DIG
    else:
        pools = [(.5, words_from(f'{texts}/hin.training_text')), (.5, words_from(f'{texts}/san.training_text'))]
        fs, ok = DV_TRAIN, DV | PUNCT | DIG
    if hard:
        # Runs of ordinary words with every other word swapped for a hard one.
        for i, (share, ws) in enumerate(pools):
            h = [w for w in ws if HARD.search(w)]
            av = [w for w in h if 'ऽ' in w or 'ઽ' in w]
            pools[i] = (share, [w if rng.random() < .5 else rng.choice(av if av and rng.random() < .3 else h) for w in ws[:200000]])
    old = [f for f in fs if f[2]] + [f for f in fs if f[0] == 'Bhujmandir Hari']
    # texts for all lines first, so old-font conversion runs in one batch per font
    items = []
    for _ in range(n):
        f = rng.choice(old) if rng.random() < .45 else rng.choice(fs)
        for _ in range(20):
            t = text_line(rng, pools, script)
            if len(t) >= 2 and set(t) <= ok and (f[2] or covers(f[1], t)) and len(t) < 90: items.append((f, t)); break
    shown = {}
    for f in fs:
        if f[2]:
            ts = sorted({w for g, t in items if g is f for w in t.split()})
            conv = to_legacy([w.replace('॥', '।।') for w in ts], f[2], C)
            shown[f[0]] = {w: c for w, c in zip(ts, conv)}
    B = 100
    names = []
    for b in range(0, len(items), B):
        ims, box = [], []
        for f, t in items[b:b + B]:
            tw = t.split(); sw = tw
            if f[2]:
                sw = [shown[f[0]][w] for w in tw]
                if not covers(f[1], ''.join(sw)): continue
            elif rng.random() < .4: sw = [w.replace('॥', '।।') for w in tw]
            if not f[2] and not covers(f[1], ''.join(sw)): continue
            font = load(f[1], rng.choice([30, 34, 38, 42, 46, 50, 56]), f[3])
            im = draw_press(sw, font, f[2], rng) if f[2] and rng.random() < .5 else draw(sw, tw, font, rng)
            if im is None or im.width > 3200: continue
            if rng.random() < .15:
                k = rng.randint(3, 7); y = 0 if rng.random() < .5 else im.height - k
                src = im.crop((0, im.height // 2, im.width, im.height // 2 + k)); im.paste(src, (rng.randint(-60, 60), y))
            if rng.random() < .25: im = rough(im, rng)
            im = degrade(im, rng, rng.choice([0, 0, 1, 1, 1, 2, 2]))
            if im.height < 14: continue
            W, H, p = im.width, im.height, len(ims)
            box.append(f'WordStr 0 0 {W} {H} {p} #{t}\n\t {W} 0 {W + 1} {H} {p}\n'); ims.append(im)
        base = f'{out}/{script}_{seed}_{b // B:04d}'
        ims[0].save(base + '.tif', save_all=True, append_images=ims[1:], compression='tiff_lzw')
        open(base + '.box', 'w').write(''.join(box)); open(base + '.gt.txt', 'w').write('\n'.join(t for _, t in items[b:b + B]))
        names.append(base)
    return names

if __name__ == '__main__':
    out, script, n, seed, texts = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    hard = 'hard' in sys.argv
    os.makedirs(out, exist_ok=True)
    k = os.cpu_count()
    with Pool(k) as p: r = p.map(job, [(out, script, n // k, seed + i, texts, hard) for i in range(k)])
    print(sum(map(len, r)), 'batches')
