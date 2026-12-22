"""usage: evaluate.py TESTDIR gu|hi|sa TESSDATA MODEL [-v] [--psm N]"""
import sys, json, subprocess, os, collections
from concurrent.futures import ThreadPoolExecutor
from metrics import errors, norm
d, lang, td, model = sys.argv[1:5]
psm = sys.argv[sys.argv.index('--psm') + 1] if '--psm' in sys.argv else '3'
meta = json.load(open(f'{d}/{lang}.json'))
env = dict(os.environ, OMP_THREAD_LIMIT='1')
def run(m):
    return subprocess.run(['tesseract', f'{d}/{m["file"]}.png', '-', '--tessdata-dir', td, '-l', model, '--psm', psm, '--dpi', '300'],
                          capture_output=True, env=env).stdout.decode()
with ThreadPoolExecutor(int(os.environ.get('JOBS', 4))) as ex: outs = list(ex.map(run, meta))
g = collections.OrderedDict()
def add(k, e):
    s = g.setdefault(k, [0, 0, 0, 0])
    for i in range(4): s[i] += e[i]
for m, o in zip(meta, outs):
    e = errors(open(f'{d}/{m["file"]}.txt').read(), o)
    add('all', e); add(f'level {m["level"]}', e); add('held-out fonts' if m['held_out'] else ('old fonts' if m['old_font'] else 'other training fonts'), e)
    if '-v' in sys.argv: add('font ' + m['font'], e)
for k, (a, b, c, w) in g.items(): print(f'{model:12} {k:32} letters {100-100*a/b:7.3f}%  words {100-100*c/w:6.2f}%  ({a}/{b})')
