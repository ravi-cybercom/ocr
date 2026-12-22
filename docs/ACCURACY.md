# Accuracy

Measured on 22 December 2026 by reading pages through the finished site in Chromium.
"Letters" counts wrong, missing and extra characters, signs, spaces and punctuation included. "Words" counts a word
as wrong if anything in it is wrong.

**The aim is 99.99%. No test here reaches it.** At 99.99%, a page of 1,500 characters would have a mistake about once every
seven pages. The best result below, on a clean Gujarati book page, is two mistakes on one page.

## Drawn pages, where the right text is known exactly

177 pages in 40 font styles: clean, like a good scan, and like a poor scan. The test text was never used in training.
Gujarati is from a religious history and the Universal Declaration of Human Rights; Hindi and Sanskrit are from the Declaration.

| Language | Characters | Letters, stock Tesseract | Letters, this site | Words, stock | Words, this site |
|---|---|---|---|---|---|
| Gujarati | 40,888 | 98.38% | **99.44%** | 93.18% | **97.43%** |
| Hindi | 31,916 | 99.07% | **99.24%** | 95.71% | 95.61% |
| Sanskrit | 59,407 | 96.74% | **98.91%** | 78.30% | **90.15%** |

| Letters, this site | Clean | Good scan | Poor scan | Old Sulekh, Bharati and Gopika fonts | Fonts left out of training |
|---|---|---|---|---|---|
| Gujarati | 99.56% | 99.54% | 99.21% | 99.70% | 99.43% |
| Hindi | 99.46% | 99.44% | 98.82% | 99.25% | 99.07% |
| Sanskrit | 99.06% | 99.02% | 98.64% | 99.04% | 98.80% |

## Real pages

Typed out by hand from the picture and used only for testing, never for training. They are few, so read them as examples, not as averages.
The way the site handles page frames and verse numbers was improved after looking at the Hindi and Sanskrit pages.

| Page | Characters | Letters, stock | Letters, this site | Words, this site |
|---|---|---|---|---|
| Gujarati book page, computer-set, screenshot | 1,259 | 99.52% | **99.84%** | 99.53% |
| Hindi verse page, computer-set, picture | 787 | 97.08% | **99.75%** | 98.80% |
| Sanskrit verse page, computer-set, screenshot | 905 | 92.38% | **97.02%** | 87.00% |
| Gujarati, old metal type, scan (*Pankaj*, page 40 of the file on Gujarati Wikisource) | 1,192 | 88.09% | 91.78% | 68.81% |
| Gujarati, old metal type, brown paper (*Swami Vivekanand*, page 100 of the file on Gujarati Wikisource) | 1,460 | 88.49% | 92.40% | 69.42% |

## Words marked to check

The site marks words it is unsure of. On the drawn Gujarati pages it marked 11.5% of the words, and those held 79% of all the
wrong ones. On the old scans it marked half the words, and those held 90% of the wrong ones. A mistake can still sit in an unmarked word.

## What still goes wrong

- **Old metal type.** Letter shapes in books from the letterpress years differ from every font the models learned from.
- **Sanskrit joined letters**, such as ङ्ग, श्व and ह्य, and the dot over a letter that also carries a reph (र्थं).
- **Look-alikes:** ૫ and પ, ૬ and દ, ઃ and a colon, ઇ and ઈ.
- **Decorative fonts:** Farsan is far worse than the rest.
- **English** words are not read. Neither is handwriting.
- **Mixed** mode reads each word with both models. It was tried on one page only, where it read the Hindi phrase but got some Gujarati words worse than Gujarati mode does.
- **Tables and complicated columns** were not tested.
- Only Chromium was tested. Firefox and Safari were not.

## What would help most

Real scanned pages with correct text beside them, above all from the books this will be used on. A few hundred lines from one
book, trained in, usually helps more on that book than any amount of drawn text.
