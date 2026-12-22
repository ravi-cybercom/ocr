"""Scores real pages. usage: real_eval.py DIR TESSDATA GU_MODEL HI_MODEL SA_MODEL [scale]"""
import sys, glob, os, subprocess, tempfile
from PIL import Image
from metrics import errors
d, td, gu, hi, sa = sys.argv[1:6]; sc = float(sys.argv[6]) if len(sys.argv) > 6 else 0
for f in sorted(glob.glob(d + '/*.txt')):
    b = os.path.basename(f)[:-4]; m = {'gu': gu, 'hi': hi, 'sa': sa}[b[:2]]; p = f[:-4] + '.png'
    if sc:
        im = Image.open(p).convert('L'); im = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS); p = tempfile.mktemp('.png'); im.save(p)
    o = subprocess.run(['tesseract', p, '-', '--tessdata-dir', td, '-l', m, '--dpi', '300'], capture_output=True, env=dict(os.environ, OMP_THREAD_LIMIT='1')).stdout.decode()
    e = errors(open(f).read(), o); print(f'{b:8} {m:8} letters {100-100*e[0]/e[1]:7.3f}% ({e[0]}/{e[1]})  words {100-100*e[2]/e[3]:6.2f}% ({e[2]}/{e[3]})')
