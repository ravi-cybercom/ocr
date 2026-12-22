/* Runs the recogniser in the browser. Nothing is sent anywhere: the engine, the
 * reading models and the pictures all stay on this page. */
(function (root) {
  'use strict';

  var BASE = new URL('.', document.baseURI).href;
  var MODELS = { gu: 'gu', hi: 'dv', sa: 'dv', mix: 'gu+dv' };
  // Below this confidence a word is marked for a second look.
  var DOUBT = { gu: 90, other: 88 }; // the Gujarati model is surer of itself, so its bar is higher
  // Print whose lines are shorter than this many pixels is enlarged before reading.
  var SMALL_LINE = 34, GOOD_LINE = 64;

  var pool = null; // { lang, workers, idle, waiting }

  function makeWorker(models, onLoad) {
    return root.Tesseract.createWorker(models.split('+'), 1, {
      workerPath: BASE + 'vendor/tesseract/worker.min.js',
      corePath: BASE + 'vendor/tesseract',
      langPath: BASE + 'models',
      workerBlobURL: false,
      gzip: true,
      cacheMethod: 'none', // the browser's own cache keeps the files; an old model is never reused after an update
      logger: function (m) { if (onLoad) onLoad(m); }
    }).then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '300', preserve_interword_spaces: '0' })
        .then(function () { return w; });
    });
  }

  function open(lang, count, onLoad) {
    var models = MODELS[lang];
    if (pool && pool.models === models && pool.workers.length >= count) return Promise.resolve(pool);
    var had = pool && pool.models === models ? pool.workers : [];
    var old = pool && pool.models !== models ? pool.workers : [];
    old.forEach(function (w) { w.terminate(); });
    var need = [];
    for (var i = had.length; i < count; i++) need.push(makeWorker(models, i === had.length ? onLoad : null));
    return Promise.all(need).then(function (ws) {
      var all = had.concat(ws);
      pool = { models: models, workers: all, idle: all.slice(), waiting: [] };
      return pool;
    });
  }

  // The English model is fetched only when a page seems to hold English, and reads one page at a time.
  var english = null; // { worker: promise, last: promise }
  function readEnglish(canvas) {
    if (!english) { var w = makeWorker('eng'); english = { worker: w, last: w }; }
    var mine = english;
    return (mine.last = mine.last.catch(function () {}).then(function () { return mine.worker; }).then(function (w) {
      return w.recognize(canvas, { rotateAuto: true }, { text: false, blocks: true });
    }));
  }

  function close() {
    if (pool) pool.workers.forEach(function (w) { w.terminate(); });
    pool = null;
    if (english) { english.worker.then(function (w) { w.terminate(); }, function () {}); english = null; }
  }

  function borrow() {
    if (pool.idle.length) return Promise.resolve(pool.idle.pop());
    return new Promise(function (ok) { pool.waiting.push(ok); });
  }
  function giveBack(w) {
    if (!pool) return;
    if (pool.waiting.length) pool.waiting.shift()(w);
    else pool.idle.push(w);
  }

  function median(a) {
    if (!a.length) return 0;
    a = a.slice().sort(function (x, y) { return x - y; });
    return a[a.length >> 1];
  }

  // Grey picture with uneven paper colour evened out. Returns a new canvas.
  // Short runs are left alone: in a picture of one line, the upright strokes of letters are that tall.
  // Rules and frames down the side of a page confuse the first letter of each line, so they are
  // painted out. Strokes that cross them are kept.
  function dropFrames(g, w, h) {
    var DARK = 140, x, y, start, i;
    for (x = 0; x < w; x++) {
      for (y = 0, start = -1; y <= h; y++) {
        if (y < h && g[y * w + x] < DARK) { if (start < 0) start = y; continue; }
        if (start >= 0 && y - start > Math.max(h * 0.4, 160)) {
          for (i = start; i < y; i++) {
            var l = x >= 5 && g[i * w + x - 5] < DARK, r = x < w - 5 && g[i * w + x + 5] < DARK;
            if (!(l && r)) for (var k = Math.max(0, x - 1); k <= Math.min(w - 1, x + 1); k++) if (k === x || g[i * w + k] < 230) g[i * w + k] = 255;
          }
        }
        start = -1;
      }
    }
  }

  // A white rim keeps letters that touch the edge of the picture from being cut.
  var RIM = 24;
  function prepare(source, scale) {
    var w = Math.round(source.width * scale), h = Math.round(source.height * scale);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.imageSmoothingQuality = 'high';
    x.drawImage(source, 0, 0, w, h);
    var img = x.getImageData(0, 0, w, h), d = img.data, n = w * h;
    var g = new Uint8Array(n), i, j;
    for (i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    // Light text on a dark page: turn it round.
    var hist = new Uint32Array(256), dark = 0;
    for (i = 0; i < n; i += 7) { hist[g[i]]++; if (g[i] < 110) dark++; }
    if (dark > (n / 7) * 0.6) for (i = 0; i < n; i++) g[i] = 255 - g[i];
    // Paper colour per block, then divide it out.
    var B = Math.max(32, Math.round(Math.min(w, h) / 24)), bw = Math.ceil(w / B), bh = Math.ceil(h / B);
    var paper = new Float32Array(bw * bh), lo = 255, hi = 0;
    for (var by = 0; by < bh; by++) for (var bx = 0; bx < bw; bx++) {
      var hh = new Uint32Array(256), cnt = 0;
      for (var yy = by * B; yy < Math.min(h, by * B + B); yy += 2)
        for (var xx = bx * B; xx < Math.min(w, bx * B + B); xx += 2) { hh[g[yy * w + xx]]++; cnt++; }
      var need = cnt * 0.2, v = 255;
      for (var seen = 0; v > 0; v--) { seen += hh[v]; if (seen >= need) break; }
      paper[by * bw + bx] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    if (hi - lo > 12 || hi < 235) {
      for (var y = 0; y < h; y++) {
        var fy = Math.min(bh - 1, Math.max(0, y / B - 0.5)), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
        for (var px = 0; px < w; px++) {
          var fx = Math.min(bw - 1, Math.max(0, px / B - 0.5)), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
          var p = (paper[y0 * bw + x0] * (1 - tx) + paper[y0 * bw + x1] * tx) * (1 - ty) +
                  (paper[y1 * bw + x0] * (1 - tx) + paper[y1 * bw + x1] * tx) * ty;
          var q = g[y * w + px] * 250 / Math.max(p, 60);
          g[y * w + px] = q > 255 ? 255 : q;
        }
      }
    }
    dropFrames(g, w, h);
    for (i = 0, j = 0; i < n; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = g[i]; d[j + 3] = 255; }
    var out = document.createElement('canvas'); out.width = w + 2 * RIM; out.height = h + 2 * RIM;
    var o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
    o.putImageData(img, RIM, RIM);
    return out;
  }

  function linesOf(data) {
    var out = [];
    (data.blocks || []).forEach(function (b, bi) {
      (b.paragraphs || []).forEach(function (p, pi) {
        (p.lines || []).forEach(function (l, li) {
          var words = (l.words || []).filter(function (w) { return w.text.trim(); });
          if (words.length) out.push({ start: li === 0 && (bi + pi) > 0, bbox: l.bbox, words: words });
        });
      });
    });
    return out;
  }

  function score(lines) {
    var s = 0, n = 0;
    lines.forEach(function (l) { l.words.forEach(function (w) { s += w.confidence * w.text.length; n += w.text.length; }); });
    return n ? { mean: s / n, n: n } : { mean: 0, n: 0 };
  }

  // source: a canvas. Resolves to { lines: [{ start, words: [{ text, doubt, box }] }], sure }.
  function read(source) {
    var worker, doubtAt = pool && String(pool.models) === 'gu' ? DOUBT.gu : DOUBT.other;
    return borrow().then(function (w) {
      worker = w;
      var max = Math.sqrt(16e6 / (source.width * source.height));
      var scale = Math.min(1, max);
      function pass(sc) {
        return worker.recognize(prepare(source, sc), { rotateAuto: true }, { text: false, blocks: true }).then(function (r) {
          return { lines: linesOf(r.data), scale: sc };
        });
      }
      return pass(scale).then(function (first) {
        var h = median(first.lines.map(function (l) { return l.bbox.y1 - l.bbox.y0; }));
        if (first.lines.length && h >= SMALL_LINE) return first;
        var up = Math.min(max, scale * (h ? Math.min(5, GOOD_LINE / h) : 2));
        if (up < scale * 1.15) return first;
        return pass(up).then(function (second) {
          var a = score(first.lines), b = score(second.lines);
          return b.n >= a.n * 0.9 && b.mean >= a.mean - 0.5 ? second : first;
        });
      });
    }).then(function (r) {
      giveBack(worker); worker = null;
      function simple(lines) {
        return lines.map(function (l) {
          return { start: l.start, words: root.OcrText.verseEnd(l.words.map(function (w) {
            var b = w.bbox;
            return { text: root.OcrText.tidy(w.text), sure: w.confidence, doubt: w.confidence < doubtAt, box: [(b.x0 - RIM) / r.scale, (b.y0 - RIM) / r.scale, (b.x1 - RIM) / r.scale, (b.y1 - RIM) / r.scale] };
          })) };
        });
      }
      var lines = simple(r.lines);
      if (!root.OcrText.maybeEnglish(lines)) return lines;
      // Without the English model the page is still read, only without its English words.
      return readEnglish(prepare(source, r.scale)).then(function (e) {
        return root.OcrText.mergeEnglish(lines, simple(linesOf(e.data)));
      }, function () { return lines; });
    }).then(function (lines) {
      var all = 0, doubt = 0;
      lines.forEach(function (l) { l.words.forEach(function (w) { all++; if (w.doubt) doubt++; }); });
      return { lines: lines, words: all, doubts: doubt };
    }, function (e) { if (worker) giveBack(worker); throw e; });
  }

  root.Ocr = { open: open, close: close, read: read };
})(window);
