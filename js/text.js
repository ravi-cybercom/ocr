/* Tidies recognised text and checks whether text stored in a PDF can be trusted.
 * Plain functions, no page access, so the tests run them in Node. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.OcrText = factory();
})(this, function () {
  'use strict';

  var GU_DIGITS = '૦૧૨૩૪૫૬૭૮૯', DV_DIGITS = '०१२३४५६७८९';

  function localDigits(s) {
    // A plain digit that touches a Gujarati or Devanagari digit is a misread of the same script.
    var prev;
    do {
      prev = s;
      s = s.replace(/([૦-૯])([0-9])/g, function (_, a, b) { return a + GU_DIGITS[b]; })
        .replace(/([0-9])([૦-૯])/g, function (_, a, b) { return GU_DIGITS[a] + b; })
        .replace(/([०-९])([0-9])/g, function (_, a, b) { return a + DV_DIGITS[b]; })
        .replace(/([0-9])([०-९])/g, function (_, a, b) { return DV_DIGITS[a] + b; });
    } while (s !== prev);
    return s;
  }

  function tidy(s) {
    s = s.replace(/[\u200B-\u200F\uFEFF\u00AD]/g, '');
    // Signs that old type sets as two pieces.
    s = s.replace(/ેા|ાે/g, 'ો').replace(/ૈા|ાૈ/g, 'ૌ').replace(/ૅા|ાૅ/g, 'ૉ')
      .replace(/અા/g, 'આ').replace(/અો|એા/g, 'ઓ').replace(/અૌ|ઐા/g, 'ઔ')
      .replace(/ेा|ाे/g, 'ो').replace(/ैा|ाै/g, 'ौ').replace(/अा/g, 'आ').replace(/अो/g, 'ओ').replace(/अौ/g, 'औ');
    // Dots typed before a vowel sign belong after it.
    s = s.replace(/([ઁં])([ા-ૌ]+)/g, '$2$1').replace(/([ँं])([ा-ौ]+)/g, '$2$1');
    // The same sign read twice.
    s = s.replace(/([ઁ-ઃા-ૌ્ँ-ःा-ौ्])\1+/g, '$1');
    // Verse marks.
    s = s.replace(/[।|]{2}/g, '॥').replace(/[।॥|]*॥[।॥|]*/g, '॥');
    s = localDigits(s);
    s = lookAlikes(s);
    return s.normalize('NFC');
  }

  var GU = '\u0A85-\u0AB9\u0ABC\u0ABE-\u0ACD\u0A81-\u0A83', DV = '\u0905-\u0939\u093C\u093E-\u094D\u0901-\u0903';
  var FIVE_IN_WORD = new RegExp('([' + GU + '])૫(?=[' + GU + '])', 'g'), FIVE_FIRST = new RegExp('(^|[^૦-૯' + GU + '])૫(?=[\u0ABE-\u0ACD\u0A81-\u0A83])', 'g');
  // After ो or े inside a word, a five, a four, a visarga or a bare ञ is a misread ऽ.
  var AVAGRAHA = new RegExp('([ो\u0947])(?:[45४५ः]|ञ(?=[पस]))(?=[' + DV + '])', 'g');
  // Shapes that differ only by where they stand: ૫ (five) and પ (pa); ऽ and a five inside a word.
  function lookAlikes(s) {
    return s.replace(/([૦-૯])પ(?=[૦-૯]|[.)\]\/-]|$)/g, '$1૫').replace(/પ(?=[૦-૯])/g, '૫')
      .replace(FIVE_IN_WORD, '$1પ').replace(FIVE_FIRST, '$1પ')
      .replace(AVAGRAHA, '$1ऽ')
      .replace(/^[ઃः]$/, ':');
  }

  // Verse ends are printed as two bars, a number and two bars, often with gaps, so the reader sees
  // them as several pieces. words: [{ text, ... }] of one line; returns the line with the end put right.
  function verseEnd(words) {
    var i = words.length, joined = '';
    while (i > 0 && /^[।॥|૦-૯०-९0-9]+$/.test(words[i - 1].text)) { i--; joined = words[i].text + joined; }
    if (i === words.length) return words;
    var m = joined.match(/^[।॥|]*[।॥|]([૦-૯०-९0-9]+)[।॥|]+$/), t = null;
    if (m && /॥|।।/.test(joined)) {
      // Keep the gaps round the number when the page has them.
      var gap = words.slice(i).some(function (x) { return /^[૦-૯०-९0-9]+$/.test(x.text); }) ? ' ' : '';
      t = '॥' + gap + m[1] + gap + '॥';
    }
    else if (/^[।॥|]{2,}$/.test(joined)) t = '॥';
    if (t === null) return words;
    var tail = words.slice(i), out = words.slice(0, i), w = {}, k;
    for (k in tail[0]) w[k] = tail[0][k];
    w.text = t; w.doubt = tail.some(function (x) { return x.doubt; });
    if (w.box) tail.forEach(function (x) {
      w.box = [Math.min(w.box[0], x.box[0]), Math.min(w.box[1], x.box[1]), Math.max(w.box[2], x.box[2]), Math.max(w.box[3], x.box[3])];
    });
    out.push(w);
    return out;
  }

  // Puts English words into a page read with an Indian-script model. lines and english are both lists of
  // { words: [{ text, sure, box }] } from the same picture. An English word goes in only where the first
  // reading was unsure of itself, because the English model also sees "words" in Gujarati letters.
  var LATIN = /^[("'“‘\[{]*[A-Za-z][A-Za-z'’.-]*[)"'”’\]},.;:!?]*$/;
  function mergeEnglish(lines, english) {
    var O = { sure: 85, near: 45, main: 85, cover: 0.5, share: 0.12 };
    var cand = [];
    english.forEach(function (l) { l.words.forEach(function (w) {
      var plain = /^[A-Za-z0-9 .,;:!?()\[\]'"“”‘’+&\/-]+$/.test(w.text);
      if (plain) cand.push({ w: w, latin: LATIN.test(w.text), n: (w.text.match(/[A-Za-z]/g) || []).length, line: l });
    }); });
    // One stray word proves nothing: Gujarati letters now and then look like a short English word. So English
    // goes in only as a run of words, or on a page where a good share of the words is English.
    var all = 0; lines.forEach(function (l) { all += l.words.length; });
    cand.forEach(function (c) { c.strong = c.latin && c.n >= 3 && c.w.sure >= O.sure; });
    var rich = cand.filter(function (c) { return c.strong; }).length >= Math.max(2, all * O.share);
    function at(i, c) { var d = cand[i]; return d && d.line === c.line ? d : null; }
    cand.forEach(function (c, i) {
      var a = at(i - 1, c), b = at(i + 1, c);
      c.run = c.strong && (rich || !!(a && a.strong) || !!(b && b.strong));
    });
    cand.forEach(function (c, i) {
      function by(k) { var d = at(i + k, c); return d && d.run; }
      c.ok = c.run || (c.w.sure >= O.near && (by(-1) || by(1) || (by(-2) && by(2))));
    });
    cand = cand.filter(function (c) { return c.ok; });
    if (!cand.length) return lines;
    return lines.map(function (l) {
      var y0 = Math.min.apply(null, l.words.map(function (w) { return w.box[1]; })), y1 = Math.max.apply(null, l.words.map(function (w) { return w.box[3]; }));
      var here = cand.filter(function (c) {
        var b = c.w.box, m = (b[1] + b[3]) / 2; return m > y0 && m < y1 && Math.min(b[3], y1) - Math.max(b[1], y0) > 0.6 * (b[3] - b[1]);
      });
      if (!here.length) return l;
      var used = [], out = [];
      l.words.forEach(function (w) {
        var width = w.box[2] - w.box[0], cov = 0, over = [];
        here.forEach(function (c) {
          var o = Math.min(w.box[2], c.w.box[2]) - Math.max(w.box[0], c.w.box[0]), my = (c.w.box[1] + c.w.box[3]) / 2;
          if (o > 0 && my > w.box[1] - 4 && my < w.box[3] + 4) { cov += o; if (o > 0.5 * (c.w.box[2] - c.w.box[0]) || o > 0.5 * width) over.push(c); }
        });
        if (over.length && cov >= O.cover * width && w.sure < O.main) { over.forEach(function (c) { if (used.indexOf(c) < 0) used.push(c); }); return; }
        out.push(w);
      });
      if (!used.length) return l;
      // Drop English words that sit on a word that was kept.
      used = used.filter(function (c) { return !out.some(function (w) { return Math.min(w.box[2], c.w.box[2]) - Math.max(w.box[0], c.w.box[0]) > 0.4 * (c.w.box[2] - c.w.box[0]); }); });
      out = out.concat(used.map(function (c) { return { text: c.w.text, sure: c.w.sure, doubt: c.w.sure < 80, box: c.w.box }; }));
      out.sort(function (a, b) { return a.box[0] - b.box[0]; });
      var r = {}; for (var k in l) r[k] = l[k]; r.words = out; return r;
    });
  }

  // Whether enough of a page was read unsurely for a look with the English model to be worth the time.
  function maybeEnglish(lines) {
    var n = 0, low = 0;
    lines.forEach(function (l) { l.words.forEach(function (w) { n++; if (w.sure < 85) low++; }); });
    return low >= 2 && low >= n * 0.08;
  }

  var LETTER = /[\u0905-\u0939\u0958-\u0961\u0A85-\u0AB9\u0AE0\u0AE1]/g;

  // How many things in the text cannot occur in correctly typed Gujarati or Devanagari.
  function faults(u) {
    function n(re) { return (u.match(re) || []).length; }
    return n(/(^|[\s(\[“"'‘])[\u0900-\u0903\u093A-\u094D\u0A81-\u0A83\u0ABC\u0ABE-\u0ACD]/g) +
      n(/[\u093E-\u094C\u0ABE-\u0ACC][\u093E-\u094C\u0ABE-\u0ACC]/g) +
      n(/[\u094D\u0ACD][\u093E-\u094D\u0ABE-\u0ACD\u0901-\u0903\u0A81-\u0A83]/g) +
      n(/[\u0901-\u0903\u0A81-\u0A83][\u093E-\u094D\u0ABE-\u0ACD]/g) +
      n(/[\uE000-\uF8FF\uFFFD\u25CC]/g);
  }

  function letters(u) { return (u.match(LETTER) || []).length; }

  function distance(a, b) {
    if (a === b) return 0;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function bare(s) { return tidy(s).replace(/[\s।॥|.,'"“”‘’-]/g, ''); }

  // Text stored in a PDF is exact when it is real Unicode, and nonsense when it is an old font or a
  // broken export. Use it only when it has no faults and agrees with what the picture says.
  function trustStored(stored, read) {
    var s = bare(stored), r = bare(read);
    if (letters(s) < 20 || faults(stored) > 0) return false;
    if (Math.abs(s.length - r.length) > 0.05 * r.length + 3) return false;
    var cap = 6000;
    s = s.slice(0, cap); r = r.slice(0, cap);
    return distance(s, r) <= 0.02 * s.length + 1;
  }

  return { tidy: tidy, verseEnd: verseEnd, mergeEnglish: mergeEnglish, maybeEnglish: maybeEnglish, faults: faults, letters: letters, distance: distance, trustStored: trustStored };
});
