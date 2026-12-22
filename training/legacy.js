// Converts Unicode lines (stdin, one per line) to an old font's codes, using the font-converter repo.
// usage: node legacy.js <path to font-converter> <font id> < in.txt > out.txt
const path = require('path'), fs = require('fs');
const [repo, id] = process.argv.slice(2);
const root = path.resolve(repo);
globalThis.window = globalThis;
const conv = require(path.join(root, 'js/converter.js'));
const loaded = require(path.join(root, 'js/fonts', id + '.js'));
const reg = globalThis.GujFonts || {};
const font = loaded && (loaded.id || loaded.l2u || loaded.map) ? loaded : (reg[id] || Object.values(reg)[0]);
if (process.argv[4] === '--table') { process.stdout.write(JSON.stringify(font.l2u)); process.exit(0); }
const out = fs.readFileSync(0, 'utf8').split('\n').map(l => conv.toLegacy(l, font));
process.stdout.write(out.join('\n'));
