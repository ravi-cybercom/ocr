"""Letter and word error rates. Text is NFC, zero-width marks dropped, spaces collapsed."""
import re, unicodedata
def norm(s):
    s = unicodedata.normalize('NFC', s)
    s = re.sub('[\u200b-\u200d\ufeff\u00ad]', '', s)
    s = s.replace("''", '"').replace('।।', '॥').replace('“', '"').replace('”', '"').replace('‘', "'").replace('’', "'").replace("''", '"').replace('–', '-').replace('—', '-')
    return re.sub(r'\s+', ' ', s).strip()
def dist(a, b):
    try:
        from rapidfuzz.distance import Levenshtein
        return Levenshtein.distance(a, b)
    except ImportError:
        p = list(range(len(b) + 1))
        for i, x in enumerate(a, 1):
            q = [i]
            for j, y in enumerate(b, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (x != y)))
            p = q
        return p[-1]
def errors(truth, got):
    t, g = norm(truth), norm(got)
    return dist(t, g), len(t), dist(t.split(), g.split()), len(t.split())
