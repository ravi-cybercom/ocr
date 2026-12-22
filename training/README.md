# Training the reading models

The site reads with [Tesseract](https://github.com/tesseract-ocr/tesseract). Its stock Gujarati model has never seen
ઋ, ઐ, ઑ, ઙ, ઍ, ૐ, ઽ or ઁ, and was not trained on the fonts Gujarati books are set in. These scripts start from the stock
models and train them further on drawn lines of text.

| Model | Starts from | Reads |
|---|---|---|
| `models/gu.traineddata.gz` | `tessdata_best/guj` | Gujarati, and Sanskrit or Hindi printed in Gujarati letters |
| `models/dv.traineddata.gz` | `tessdata_best/hin` | Hindi and Sanskrit |

## What the practice lines look like

`make_lines.py` draws lines of words from Tesseract's own training texts with the fonts in `fonts.py`:

- Unicode fonts, and the old Sulekh, Bharati and Gopika fonts, typed through the tables of the `font-converter` repository.
- An imitation of old metal type: dots and the reph stand to the right, and the o sign is set in two pieces.
- Clean pages, good scans and poor scans: blur, grey paper, noise, thick or thin ink, black and white scanners,
  small tilt, print showing through, pieces of the line above or below.

`mozhi_lines.py` rebuilds real printed lines from the word pictures of the Mozhi-Gujarati dataset, which you download yourself:
it works out each word's size on the page, sets the words back on one line, and gives quote marks their printed shape.
Three of the 22 books are kept out of training to test on unseen books. Real and drawn lines are mixed about half and half.

Some fonts are kept out of training (`GU_HELD`, `DV_HELD`) to test how the models do on fonts they have not seen.

## Steps

You need Tesseract 5 with its training tools, Node, and Python with `pillow`, `numpy`, `fonttools` and `rapidfuzz`.

1. Draw lines: `python3 make_lines.py OUT gu 32000 300 TEXTS` (`dv` for Hindi and Sanskrit).
2. Turn each `.tif` into `.lstmf`: `tesseract X.tif X -l guj --psm 13 lstm.train`.
3. Make the letter set and starting model with `unicharset_extractor --norm_mode 2` and
   `combine_lang_model --pass_through_recoder`. Without that last flag the stock model's blank symbol is lost
   and training starts from a far worse place.
4. Train: `lstmtraining --continue_from guj.lstm --old_traineddata guj.traineddata --traineddata start/gu.traineddata
   --reset_learning_rate --learning_rate 0.0001 ...`. Higher rates made the model worse.
   Finish with a short round at 0.00002.
5. For Hindi and Sanskrit, add `dv.config` with `combine_tessdata -o`. Without it Tesseract skips lines where the top bar joins very long words.
6. Pack: `lstmtraining --stop_training --convert_to_int ...`, then `gzip` the result into `models/`.

## Measuring

- `make_test.py` draws the test pages; its text never appears in training.
- `evaluate.py` scores them, `diffs.py` lists the letters that get mixed up, `real_eval.py` scores photographed or scanned pages.
