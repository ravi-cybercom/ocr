/* Opens PDFs in the browser: draws each page and reads any text stored in it. */
let lib = null;
const BASE = new URL('.', document.baseURI).href;

async function pdfjs() {
  if (!lib) {
    lib = await import(BASE + 'vendor/pdfjs/pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = BASE + 'vendor/pdfjs/pdf.worker.min.mjs';
  }
  return lib;
}

export async function openPdf(data, password) {
  const L = await pdfjs();
  const doc = await L.getDocument({
    data, password, cMapUrl: BASE + 'vendor/pdfjs/cmaps/', cMapPacked: true,
    standardFontDataUrl: BASE + 'vendor/pdfjs/standard_fonts/', wasmUrl: BASE + 'vendor/pdfjs/wasm/', iccUrl: BASE + 'vendor/pdfjs/iccs/'
  }).promise;
  return doc;
}

// 300 dots an inch, less for very large sheets.
export async function drawPage(doc, number) {
  const page = await doc.getPage(number);
  const one = page.getViewport({ scale: 1 });
  let scale = 300 / 72;
  scale = Math.min(scale, Math.sqrt(16e6 / (one.width * one.height)));
  const vp = page.getViewport({ scale });
  const c = document.createElement('canvas');
  c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
  await page.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: vp, background: '#fff' }).promise;
  const stored = await storedLines(page);
  page.cleanup();
  return { canvas: c, stored };
}

async function storedLines(page) {
  const { items } = await page.getTextContent();
  const lines = [];
  for (const it of items) {
    if (!it.str) continue;
    const x = it.transform[4], y = it.transform[5], size = Math.hypot(it.transform[2], it.transform[3]) || 10;
    let l = lines[lines.length - 1];
    if (!l || Math.abs(l.y - y) > size * 0.5) { l = { y, size, end: x, text: '' }; lines.push(l); }
    if (l.text && x - l.end > size * 0.15 && !/\s$/.test(l.text) && !/^\s/.test(it.str)) l.text += ' ';
    l.text += it.str; l.end = x + it.width;
  }
  return lines.map(l => l.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
