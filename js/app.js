import { openPdf, drawPage } from './pdf.js';

const $ = id => document.getElementById(id);
const Ocr = window.Ocr, OcrText = window.OcrText;

let lang = 'gu';
let pages = [];    // { load, canvas, stored, state: 'wait'|'busy'|'done'|'bad', lines, words, doubts, exact, edited }
let at = 0;        // page on show
let run = 0;       // number of the current reading; a new one makes older ones stop
let name = 'text';
let sources = null; // files behind the pages, so a language change can read them again

/* ---------- status ---------- */
function say(msg, bad) { $('status').textContent = msg; $('bar').classList.toggle('bad', !!bad); }
function bar(v) { $('progress').hidden = v == null; if (v != null) $('progress').value = v; }
const NAMES = { gu: 'Gujarati', hi: 'Hindi', sa: 'Sanskrit', mix: 'Mixed' };
const idle = () => say(NAMES[lang] === 'Mixed' ? 'Ready to read pages that mix Gujarati with Hindi or Sanskrit.' : `Ready to read ${NAMES[lang]}.`);

/* ---------- language ---------- */
const tabs = [...document.querySelectorAll('.tabs button')];
function setLang(l) {
  if (l === lang) return;
  lang = l;
  tabs.forEach(b => { const on = b.dataset.lang === l; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  try { localStorage.setItem('ocr-lang', l); } catch { /* private window */ }
  if (sources) {
    if (pages.some(p => p.edited) && !confirm('Read the pages again in this language? Your edits will be replaced.')) { idle(); return; }
    start(sources);
  } else idle();
}
tabs.forEach((b, i) => {
  b.addEventListener('click', () => setLang(b.dataset.lang));
  b.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); setLang(n.dataset.lang);
  });
});

/* ---------- opening files ---------- */
async function pictureCanvas(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error(`“${file.name}” could not be opened as a picture.`); }
  const s = Math.min(1, Math.sqrt(16e6 / (bmp.width * bmp.height)));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}

async function pagesOf(file) {
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!pdf) return [{ state: 'wait', load: async () => ({ canvas: await pictureCanvas(file), stored: [] }) }];
  const bytes = new Uint8Array(await file.arrayBuffer());
  let doc, password;
  for (;;) {
    try { doc = await openPdf(bytes.slice(), password); break; }
    catch (e) {
      if (e && e.name === 'PasswordException') {
        password = prompt(password ? 'That password did not work. Try again:' : `“${file.name}” is locked. Its password:`);
        if (password === null) throw new Error(`“${file.name}” is locked, so it was not opened.`);
      } else throw new Error(`“${file.name}” could not be opened as a PDF.`);
    }
  }
  return Array.from({ length: doc.numPages }, (_, i) => ({ state: 'wait', load: () => drawPage(doc, i + 1) }));
}

async function start(files) {
  const me = ++run;
  files = [...files].filter(f => f.size);
  if (!files.length) return;
  sources = files;
  name = files[0].name.replace(/\.[^.]+$/, '') || 'text';
  say('Opening…'); bar(0);
  $('stop').hidden = false;
  try {
    const lists = [];
    for (const f of files) lists.push(await pagesOf(f));
    if (me !== run) return;
    pages = lists.flat(); at = 0;
    $('empty').hidden = true; $('work').hidden = false;
    show();
    const count = Math.max(1, Math.min(4, pages.length, (navigator.hardwareConcurrency || 2) - 1));
    say('Getting the reading model ready…');
    await Ocr.open(lang, count, m => { if (me === run && /loading/.test(m.status)) bar(m.progress || 0); });
    if (me !== run) return;
    let next = 0, done = 0;
    const tell = () => { say(pages.length > 1 ? `Reading: ${done} of ${pages.length} pages done.` : 'Reading the page…'); bar(done / pages.length); };
    tell();
    const lane = async () => {
      while (me === run) {
        // The page on show goes first.
        const i = pages[at] && pages[at].state === 'wait' ? at : (() => { while (next < pages.length && pages[next].state !== 'wait') next++; return next; })();
        if (i >= pages.length) return;
        await readPage(i, me);
        if (me !== run) return;
        done++; tell();
      }
    };
    await Promise.all(Array.from({ length: count }, lane));
    if (me === run) finish();
  } catch (e) {
    if (me !== run) return;
    console.error(e); bar(null); $('stop').hidden = true;
    say(e && e.message && /^“/.test(e.message) ? e.message : 'Something went wrong while reading. Reload the page and try again.', true);
  }
}

async function readPage(i, me) {
  const p = pages[i];
  p.state = 'busy'; if (i === at) show();
  try {
    const { canvas, stored } = await p.load();
    if (me !== run) return;
    if (i === at) { p.canvas = canvas; show(); }
    const r = await Ocr.read(canvas);
    if (me !== run) return;
    const picture = r.lines.map(l => l.words.map(w => w.text).join(' ')).join('\n');
    if (stored.length && OcrText.trustStored(stored.join('\n'), picture)) {
      // Exact text from the PDF; words the picture does not back up are still marked.
      const seen = new Set(picture.split(/\s+/)); p.doubts = 0; p.exact = true;
      p.lines = stored.map(t => ({ words: OcrText.tidy(t).split(' ').map(text => { const doubt = !seen.has(text); if (doubt) p.doubts++; return { text, doubt }; }) }));
    } else { p.lines = r.lines; p.doubts = r.doubts; }
    p.state = 'done';
  } catch (e) { console.error(e); p.state = 'bad'; }
  if (i !== at) p.canvas = null; // drawn again when shown, so long PDFs do not fill the memory
  if (i === at) show();
}

function finish() {
  bar(null); $('stop').hidden = true;
  const bad = pages.filter(p => p.state === 'bad').length, d = pages.reduce((s, p) => s + (p.doubts || 0), 0);
  if (bad === pages.length) { say(bad === 1 ? 'This file could not be read. Try a JPG, PNG or PDF.' : 'None of the pages could be read.', true); return; }
  const n = pages.length === 1 ? 'Done.' : `Done: ${pages.length - bad} pages read.`;
  say(n + (bad ? ` ${bad} could not be read.` : '') + (d ? ` ${d} ${d === 1 ? 'word is' : 'words are'} marked to check.` : ''), bad > 0);
}

/* ---------- showing a page ---------- */
let zoom = 1;
async function show() {
  const i = at, p = pages[i]; if (!p) return;
  $('pageNo').value = i + 1; $('pageNo').max = pages.length; $('pageCount').textContent = `of ${pages.length}`;
  $('prev').disabled = i === 0; $('next').disabled = i === pages.length - 1;
  $('spot').hidden = true;
  drawText(p);
  if (!p.canvas && p.state !== 'busy' && p.state !== 'wait') { try { p.canvas = (await p.load()).canvas; } catch { return; } }
  if (i !== at) { if (pages[i]) pages[i].canvas = null; return; }
  const v = $('view');
  if (p.canvas) { v.width = p.canvas.width; v.height = p.canvas.height; v.getContext('2d').drawImage(p.canvas, 0, 0); }
  else { v.width = 1; v.height = 1; }
}

function drawText(p) {
  const box = $('text'); box.textContent = '';
  box.contentEditable = p.state === 'done' ? 'plaintext-only' : 'false';
  if (p.state === 'done' && box.contentEditable !== 'plaintext-only') box.contentEditable = 'true';
  if (p.state !== 'done') {
    const d = document.createElement('div'); d.className = 'wait';
    d.textContent = { wait: 'This page is waiting its turn.', busy: 'Reading this page…', bad: 'This page could not be read.' }[p.state];
    box.append(d); $('note').textContent = ''; return;
  }
  if (p.edited != null) { box.textContent = p.edited; }
  else {
    p.lines.forEach((l, k) => {
      const d = document.createElement('div'); if (l.start && k) d.className = 'gap';
      l.words.forEach((w, j) => {
        if (j) d.append(' ');
        if (w.doubt) { const m = document.createElement('mark'); m.textContent = w.text; m._box = w.box; m.title = 'Check this word'; d.append(m); }
        else d.append(w.text);
      });
      box.append(d);
    });
    if (!p.lines.length) { const d = document.createElement('div'); d.className = 'wait'; d.textContent = 'No text was found on this page.'; box.append(d); }
  }
  $('note').textContent = p.exact ? 'Taken from the text stored in the PDF' + (p.doubts ? `, ${p.doubts} to check` : '') : p.doubts ? `${p.doubts} marked to check` : '';
}

$('text').addEventListener('click', e => {
  const m = e.target.closest('mark'); if (!m || !m._box) { $('spot').hidden = true; return; }
  const v = $('view'), k = v.clientWidth / v.width, [a, b, c, d] = m._box, s = $('spot'), pad = 4;
  Object.assign(s.style, { left: a * k - pad + 'px', top: b * k - pad + 'px', width: (c - a) * k + 2 * pad + 'px', height: (d - b) * k + 2 * pad + 'px' });
  s.hidden = false; s.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
});
$('text').addEventListener('input', () => { const p = pages[at]; if (p && p.state === 'done') p.edited = $('text').innerText.replace(/\n\n(?=\S)/g, '\n').replace(/\u00A0/g, ' '); });

function go(i) {
  i = Math.max(0, Math.min(pages.length - 1, i)); if (i === at || !pages.length) { $('pageNo').value = at + 1; return; }
  if (pages[at].state !== 'busy') pages[at].canvas = null;
  at = i; show(); $('sheet').scrollTop = 0; $('text').scrollTop = 0;
}
$('prev').onclick = () => go(at - 1);
$('next').onclick = () => go(at + 1);
$('pageNo').onchange = () => go((+$('pageNo').value || 1) - 1);

/* ---------- text out ---------- */
function pageText(p) {
  if (p.state !== 'done') return '';
  let t = p.edited != null ? p.edited : p.lines.map((l, k) => (l.start && k ? '\n' : '') + l.words.map(w => w.text).join(' ')).join('\n');
  if ($('join').checked) {
    // A line that ends a sentence, a verse or a paragraph keeps its break.
    t = t.split('\n').reduce((s, l) => {
      if (!s) return l;
      if (!l.trim() || /\n$/.test(s) || /[.!?।॥:;”"'’]\s*$|[૦-૯०-९0-9]\s*$/.test(s)) return s + '\n' + l;
      return /[^\s\-–]-$/.test(s) ? s.slice(0, -1) + l : s + ' ' + l;
    }, '');
  }
  return t.trim();
}
const allText = () => pages.map(pageText).filter(Boolean).join('\n\n');
async function copy(t, btn) {
  if (!t) return;
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(t); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy was blocked'; }
  setTimeout(() => { btn.textContent = was; }, 1400);
}
$('copyPage').onclick = e => copy(pages[at] ? pageText(pages[at]) : '', e.currentTarget);
$('copyAll').onclick = e => copy(allText(), e.currentTarget);
$('save').onclick = () => {
  const t = allText(); if (!t) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }));
  a.download = name + '.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('stop').onclick = () => {
  run++; Ocr.close(); bar(null); $('stop').hidden = true;
  pages.forEach(p => { if (p.state === 'busy') p.state = 'wait'; });
  say(`Stopped. ${pages.filter(p => p.state === 'done').length} of ${pages.length} pages were read.`); show();
};

/* ---------- choose, drop, paste ---------- */
$('file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; start(f); });
let depth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; $('drop').hidden = false; } });
addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; $('drop').hidden = true; start(e.dataTransfer.files); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].filter(x => /^image\/|pdf$/.test(x.type)); if (f.length) { e.preventDefault(); start(f); } });

let saved = null; try { saved = localStorage.getItem('ocr-lang'); } catch { /* private window */ }
if (saved && NAMES[saved] && saved !== 'gu') setLang(saved); else idle();
