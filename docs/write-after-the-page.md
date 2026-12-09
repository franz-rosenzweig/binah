<sub>[Binah docs](README.md) › Writing</sub>

# After the page

**Done** saves the page into the folder I chose and opens the page after it: what I wrote, how it did against the exercise's rules, and the author's notes again, now that I've written it.

![After the page: the typed page on the left, and Read aloud, the checks, the book's notes, the file, Revise in a week and Up next on the right](images/write-after.png)
*After the page, for an exercise in the sample workbook.*

## What's on it

- **My page:** the text I typed, or the picture of my handwriting, with how many words (or "By hand") and how many minutes at the top.
- **Read aloud** (typed pages): the page read back to me paragraph by paragraph, in a Kokoro voice from the server. Hearing it is the quickest way to find the sentences that don't work. If the server has no voice, it uses the device's own voice.
- **The checks:** the word count and every rule, with a ✓ or a ✗ and the words that broke it, like "Adverbs: slowly, quietly".
- **From the book:** the author's notes after the exercise, the same as the After tab in the library.
- **The file** it was saved to, under Practice, with the Moshe tag, since it's a Moshe sheet.
- **Revise in a week,** which is on by default. See Revisit below.
- **Again** starts the same exercise over on a new page, and **Up next** is the next exercise in the book.

## Where the page goes

Every finished page is a Markdown file in the folder set as `write_pages_dir` (see [Your own server](server.md#writes-library)), in a folder for the book, named with the date and the exercise's title, like `A Sample Workbook/2026-12-09 Plain Things.md`. Its front matter says which exercise it was, the book, when it was written, how many minutes and words, and when it's due back.

It's a Moshe sheet, so if the folder is in an Obsidian vault, it opens in Moshe and Obsidian like anything else I write. A handwritten page also gets its ink, in `_media/` next to it: a drawing file and an SVG picture of it, which the page shows. The drawing is written by Moshe's own engine, so Moshe opens it as handwriting and I can keep writing on it there, with the same pens.

Until `write_pages_dir` is set, I can read the library and write, but **Done** can't save the page, and says "Not saved".

## Revisit

"Revise in a week" puts a date a week out on the page. When the date comes, the page shows up under **Revisit** in the library, and in **Revise** on the Desk. Unticking it takes the date off. The idea is to come back to a page once it's cold and see what it looks like.

**My Pages** in the library has every page, newest first, and an exercise's **My Pages** tab has the ones for that exercise.

<sub>Next: [The drills](write-drills.md) →</sub>
