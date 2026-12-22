"""Lists the most common letter mix-ups. usage: diffs.py TESTDIR gu|hi|sa TESSDATA MODEL PSM [levels]"""
import sys, json, subprocess, os, collections, difflib
from concurrent.futures import ThreadPoolExecutor
from metrics import errors, norm
d, lang, td, model, psm = sys.argv[1:6]; lv = [int(x) for x in (sys.argv[6] if len(sys.argv) > 6 else '012')]
meta = [m for m in json.load(open(f'{d}/{lang}.json')) if m['level'] in lv]
env = dict(os.environ, OMP_THREAD_LIMIT='1')
run = lambda m: subprocess.run(['tesseract', f'{d}/{m["file"]}.png', '-', '--tessdata-dir', td, '-l', model, '--psm', psm, '--dpi', '300'], capture_output=True, env=env).stdout.decode()
with ThreadPoolExecutor(4) as ex: outs = list(ex.map(run, meta))
c = collections.Counter()
for m, o in zip(meta, outs):
    t = open(f'{d}/{m["file"]}.txt').read(); e = errors(t, o)
    if e[0] / e[1] > .03: print('BAD', m['file'], m['font'], m['level'], f'{e[0]}/{e[1]}', 'got lines', len([x for x in o.split(chr(10)) if x.strip()]), 'of', len(t.split('\n')))
    a, b = norm(t).split(), norm(o).split()
    for op, i, j, x, y in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op != 'equal' and j - i < 4 and y - x < 4: c[' '.join(a[i:j]) + ' → ' + ' '.join(b[x:y])] += 1
for k, v in c.most_common(60): print(v, k)
