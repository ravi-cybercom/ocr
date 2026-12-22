const test = require('node:test'), assert = require('node:assert');
const T = require('../js/text.js');

test('joins signs that old type sets as two pieces', () => {
  assert.equal(T.tidy('તેા હતેા એા'), 'તો હતો ઓ');
  assert.equal(T.tidy('અાજ'), 'આજ');
});
test('puts dots after the vowel sign', () => assert.equal(T.tidy('હતંુ'), 'હતું'));
test('writes verse marks one way', () => {
  assert.equal(T.tidy('।।૪૨।।'), '॥૪૨॥');
  assert.equal(T.tidy('||૪૨।।'), '॥૪૨॥');
});
test('keeps digits in one script', () => {
  assert.equal(T.tidy('૧8૫2'), '૧૮૫૨');
  assert.equal(T.tidy('२0२6'), '२०२६');
  assert.equal(T.tidy('2026'), '2026');
});
test('tells look-alikes apart by where they stand', () => {
  assert.equal(T.tidy('પ૪.'), '૫૪.'); assert.equal(T.tidy('૧પ'), '૧૫');
  assert.equal(T.tidy('પાંચ'), 'પાંચ'); assert.equal(T.tidy('૫ાંચ'), 'પાંચ'); assert.equal(T.tidy('ક૫ડું'), 'કપડું');
  assert.equal(T.tidy('अधिकृतो५स्ति।'), 'अधिकृतोऽस्ति।'); assert.equal(T.tidy('ः'), ':');
  assert.equal(T.tidy('सर्वेःपि सर्वतोञपि'), 'सर्वेऽपि सर्वतोऽपि'); assert.equal(T.tidy('दुःख रामः'), 'दुःख रामः');
  assert.equal(T.tidy('૨૫મી'), '૨૫મી');
});
test('puts verse ends together', () => {
  const v = s => T.verseEnd(s.split(' ').map(text => ({ text: T.tidy(text) }))).map(w => w.text).join(' ');
  assert.equal(v('ही सोउ । ४८ ॥।'), 'ही सोउ ॥ ४८ ॥');
  assert.equal(v('न माना ।॥॥५०॥।'), 'न माना ॥५०॥');
  assert.equal(v('ही सोई ।४७॥।'), 'ही सोई ॥४७॥');
  assert.equal(v('सब लूखा ॥।'), 'सब लूखा ॥');
  assert.equal(v('सततं मे ।'), 'सततं मे ।');
  assert.equal(v('પ્રકરણ ૪૭'), 'પ્રકરણ ૪૭');
});
test('drops invisible marks', () => assert.equal(T.tidy('યંત્રવત્\u200C'), 'યંત્રવત્'));
test('leaves correct text alone', () => {
  for (const s of ['શ્રીજીમહારાજની મૂર્તિ, સોળે કળાના શરદ પૂનમના ચંદ્ર તુલ્ય શોભતી હતી.', 'દુઃખ અને અંતઃકરણ', 'सर्वतोऽपि द्रवन्नाशु भीत्या गुहाः ॥ ५ ॥', 'ज़िंदगी में हँसी'])
    assert.equal(T.tidy(s), s.normalize('NFC'));
});

const good = 'ત્યારે તો સોભાનસિંઘે મહારાજને પૂછ્યું, તુમકું સત્સંગી ક્યા કહતે હે';
test('trusts text stored in a PDF only when it matches the picture', () => {
  assert.equal(T.trustStored(good, good), true);
  assert.equal(T.trustStored(good, good.replace('મહારાજને', 'મહારાજત')), true);          // one misread letter in the picture
  assert.equal(T.trustStored('jYU rƒ uLLzoMh«ku {kwLk {k {nkhks', good), false);            // old font codes
  const verse = 'વિદ્યાર્થીઓ નિશ્ચય કરીને મંદિરમાં બિરાજમાન થયા';
  assert.equal(T.trustStored(verse, verse), true);
  assert.equal(T.trustStored(verse.replace(/(.)િ/g, 'િ$1'), verse), false);                  // signs in the wrong order
  assert.equal(T.trustStored(good.replace(/ત્/g, 'ત').replace(/્/g, ''), good), false);     // lost joined letters
  assert.equal(T.trustStored('', good), false);
});

test('English words replace unsure readings only', () => {
  const W = (text, sure, x0, x1) => ({ text, sure, box: [x0, 0, x1, 20], doubt: sure < 90 });
  const gu = [{ words: [W('ફાયદો,', 95, 0, 60), W('ઉ૭ઃ', 30, 70, 120), W('ડ્ઃ', 40, 130, 170), W('લાભ', 96, 180, 220)] }];
  const en = [{ words: [W('sieil,', 88, 0, 60), W('Profit,', 95, 70, 120), W('gain', 90, 130, 170), W('cue', 90, 180, 220)] }];
  assert.equal(T.mergeEnglish(gu, en)[0].words.map(w => w.text).join(' '), 'ફાયદો, Profit, gain લાભ');
  // One stray word is left out.
  assert.equal(T.mergeEnglish(gu, [{ words: [en[0].words[1]] }]), gu);
  assert.equal(T.mergeEnglish(gu, [{ words: [] }]), gu);
  assert.equal(T.maybeEnglish(gu), true);
});
