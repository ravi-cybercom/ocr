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
    s = s.replace(/[।|]{2}/g, '॥').replace(/।॥|॥।|॥\|/g, '॥');
    s = localDigits(s);
    return s.normalize('NFC');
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

  return { tidy: tidy, faults: faults, letters: letters, distance: distance, trustStored: trustStored };
});
