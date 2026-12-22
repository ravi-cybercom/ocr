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

  return { tidy: tidy, verseEnd: verseEnd, faults: faults, letters: letters, distance: distance, trustStored: trustStored };
});
