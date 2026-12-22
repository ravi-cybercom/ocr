"""Builds the drawn test pages. usage: make_test.py OUT gu|hi|sa TEXT..."""
import sys, os, random, json
from render import *
from fonts import *
out, lang, *texts = sys.argv[1:]
os.makedirs(out, exist_ok=True)
paras = [p for t in texts for p in open(t, encoding='utf8').read().split('\n') if len(p) > 40]
rng = random.Random(2026); rng.shuffle(paras)
train, held = (GU_TRAIN, GU_HELD) if lang == 'gu' else (DV_TRAIN, DV_HELD)
meta, k = [], 0
for held_out, fs in ((False, train), (True, held)):
    for name, path, legacy, w in fs:
        for level in (0, 1, 2):
            f = load(path, rng.choice([38, 42, 46, 50]), w)
            words = []
            while len(words) < 95:
                words += paras[k % len(paras)].split(); k += 1
            words = [x for x in words if legacy or covers(path, x)][:110]
            if legacy: words = [x for x in words if not any(c in x for c in '॥।–—•')] 
            leg = dict(zip(words, to_legacy(words, legacy, C))) if legacy else None
            show = (lambda s: ' '.join(leg[x] for x in s.split())) if legacy else (lambda s: s)
            lines = wrap(words, lambda s: f.getlength(show(s)), 1700)
            im = page_image([show(x) for x in lines], f)
            im = degrade(im, rng, level)
            fn = f'{lang}_{len(meta):03d}'
            im.save(f'{out}/{fn}.png'); open(f'{out}/{fn}.txt', 'w').write('\n'.join(lines))
            meta.append(dict(file=fn, lang=lang, font=name, held_out=held_out, level=level, old_font=bool(legacy)))
json.dump(meta, open(f'{out}/{lang}.json', 'w'), ensure_ascii=False, indent=0)
print(lang, len(meta), 'pages')
