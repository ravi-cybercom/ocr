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
