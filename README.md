# Gujarati, Hindi and Sanskrit OCR

A website that turns pictures and PDFs into text. Everything runs in the browser: files are never uploaded.

- **Languages:** Gujarati first, then Hindi and Sanskrit, and pages that mix them.
- **Files:** JPG, PNG, WebP and other pictures the browser can open, and PDFs, scanned or typed, old fonts included.
- **Words to check:** words the reader is unsure of are marked yellow. Click one to see it on the page, and type over it to fix it.
- **Text out:** show one page or the whole PDF, then copy it or download it as a text file. Text is shown in the Bhujmandir Hari font.

## Run it

Any static web server works, for example:

    python3 -m http.server 8000

Then open `http://localhost:8000`. It does not run from a double-clicked file, because browsers block that.

To put it online with GitHub Pages: Settings > Pages > Deploy from a branch, choose this branch and `/ (root)`.

## Accuracy

See [docs/ACCURACY.md](docs/ACCURACY.md) for what was measured, on which pages, and what still goes wrong.

## How it is put together

| Part | What it does |
|---|---|
| `js/app.js` | the page: files, progress, page view, editing, copy and download |
| `js/pdf.js` | draws PDF pages and reads text stored in them |
| `js/ocr.js` | evens out the paper, enlarges small print, runs the recogniser on several pages at once |
| `js/text.js` | tidies the text; decides when stored PDF text can be trusted |
| `models/` | the reading models trained for this site |
| `fonts/` | Bhujmandir Hari, by Bhuj Mandir, for showing the text |
| `vendor/` | Tesseract.js and PDF.js, both Apache 2.0 |
| `training/` | the scripts that made and tested the models |

Tests: `node --test tests/text.test.js`

## Credits

Tesseract and its Gujarati, Hindi and English models (Apache 2.0), Tesseract.js (Apache 2.0), PDF.js (Apache 2.0).

The Gujarati model was also trained on [Mozhi-Gujarati](https://ilocr.iiit.ac.in/dataset/5/), printed words from scanned
books, by CVIT, IIIT Hyderabad ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The words were joined back into
lines, and worn copies were made. The pictures themselves are not in this repository.
