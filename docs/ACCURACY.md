# Accuracy

Measured on 22 December 2026, after the Gujarati model was trained on real book print, by reading pages through the finished site in Chromium.
"Letters" counts wrong, missing and extra characters, signs, spaces and punctuation included. "Words" counts a word
as wrong if anything in it is wrong.

**The aim is 99.99%. No test here reaches it.** At 99.99%, a page of 1,500 characters would have a mistake about once every
seven pages. The best result below, on a clean Gujarati book page, is three mistakes on one page.

## Real Gujarati book print

[Mozhi-Gujarati](https://ilocr.iiit.ac.in/dataset/5/) (IIIT Hyderabad) holds 100,016 words cut from about 1,000 scanned pages of 22
books, old metal type and modern print, each typed out by hand. The words were joined back into lines and the lines stacked into
pages. 7,374 lines were used for training. These were not:

| Lines never trained on | Characters | Letters, stock | Letters, before | Letters, now | Words, before | Words, now |
|---|---|---|---|---|---|---|
| Test lines from books that other training lines came from | 52,000 | 95.28% | 97.02% | **98.54%** | 87.25% | **93.67%** |
| All lines of three books kept out completely | 61,438 | 92.23% | 94.74% | **97.09%** | 77.52% | **85.74%** |

The second row is the fair guess for a book the site has never seen. The three books score 95.82% (old metal type), 97.23% and 99.36%.
Some mistakes are the dataset's own: a few pictures are cut through the letters, and some typed text is wrong.
Makers of the dataset report 98.0% of letters on its test words for their own model and 95.2% on its test pages for Google's reader
([paper](https://arxiv.org/abs/2205.06740)). Their pages and way of counting differ, so those figures only show the range.

## Drawn pages, where the right text is known exactly

177 pages in 40 font styles: clean, like a good scan, and like a poor scan. The test text was never used in training.
Gujarati is from a religious history and the Universal Declaration of Human Rights; Hindi and Sanskrit are from the Declaration.

| Language | Characters | Letters, stock Tesseract | Letters, this site | Words, stock | Words, this site |
|---|---|---|---|---|---|
| Gujarati | 40,888 | 98.38% | **99.46%** | 93.18% | **97.28%** |
| Hindi | 31,916 | 99.07% | **99.24%** | 95.71% | 95.61% |
| Sanskrit | 59,407 | 96.74% | **98.91%** | 78.30% | **90.15%** |

| Letters, this site | Clean | Good scan | Poor scan | Old Sulekh, Bharati and Gopika fonts | Fonts left out of training |
|---|---|---|---|---|---|
| Gujarati | 99.54% | 99.62% | 99.22% | 99.77% | 99.46% |
| Hindi | 99.46% | 99.44% | 98.82% | 99.25% | 99.07% |
| Sanskrit | 99.06% | 99.02% | 98.64% | 99.04% | 98.80% |

## Real pages

Typed out by hand from the picture and used only for testing, never for training. They are few, so read them as examples, not as averages.
The way the site handles page frames and verse numbers was improved after looking at the Hindi and Sanskrit pages.

| Page | Characters | Letters, stock | Letters, this site | Words, this site |
|---|---|---|---|---|
| Gujarati book page, computer-set, screenshot | 1,259 | 99.52% | **99.76%** | 99.53% |
| Hindi verse page, computer-set, picture | 787 | 97.08% | **99.75%** | 98.80% |
| Sanskrit verse page, computer-set, screenshot | 905 | 92.38% | **97.02%** | 87.00% |
| Gujarati, old metal type, scan (*Pankaj*, page 40 of the file on Gujarati Wikisource) | 1,192 | 88.09% | **96.31%** (was 91.78%) | 83.94% |
| Gujarati, old metal type, brown paper (*Swami Vivekanand*, page 100 of the file on Gujarati Wikisource) | 1,460 | 88.49% | **95.34%** (was 92.40%) | 83.06% |

## Words marked to check

The site marks words it is unsure of. Share of Gujarati words marked, and share of all wrong words that were among them:

| Pages | Marked | Wrong words caught |
|---|---|---|
| Drawn pages | 12.9% | 82% |
| Mozhi test lines | 11.3% | 68% |
| Mozhi, three unseen books | 21.9% | 75% |
| Two old metal-type scans | 31.5% | 84% |

So a mistake can still sit in an unmarked word.

## What still goes wrong

- **Old metal type.** Much better since real book print was trained in, but still the weakest: about one letter in 25 on books it has not seen.
- **Sanskrit joined letters**, such as ङ्ग, श्व and ह्य, and the dot over a letter that also carries a reph (र्थं).
- **Look-alikes:** ૫ and પ, ૬ and દ, ઃ and a colon, ઇ and ઈ.
- **Decorative fonts:** Farsan is far worse than the rest.
- **English** words are not read. Neither is handwriting.
- **Mixed** mode reads each word with both models. It was tried on one page only, where it read the Hindi phrase but got some Gujarati words worse than Gujarati mode does.
- **Tables and complicated columns** were not tested.
- Only Chromium was tested. Firefox and Safari were not.

## What would help most

- Pages with correct text from the very books this will be used on.
- The same kind of real print for Hindi ([Mozhi-Hindi](https://ilocr.iiit.ac.in/dataset/7/)). Hindi and Sanskrit have only drawn practice so far.
