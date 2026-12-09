<sub>[Binah docs](README.md) › Writing</sub>

# Write

Write is the part of Binah where I practise writing. It has the exercises from the writing books in my Calibre library, and every one comes with the book's own text around it: what the author wrote leading up to it, the exercise in their words, and their notes after it. I pick one, write the page by hand with a pen or on the keyboard, and when I tap **Done** it goes into a folder of Markdown files I choose.

The rest of Binah trains reading, reasoning and speaking with small games. Write is the slower part, where I sit down with a page for twenty minutes, so it has its own room with its own library, and Binah's Today points into it every day.

![The pen page: a handwritten paragraph in dark ink on lined paper, the exercise in a card at the top, and the pen rail on the right](images/write-pen.png)
*The pen page, with an exercise from the sample workbook these pictures use.*

## What's in it

- **The library:** the exercises from your writing books, each with the text before and after it, the passage it works on when there is one, and the rules the page can check. See [The library](write-library.md).
- **The Desk:** what I'd write if I sat down right now, a page from a different book every day, a warm-up, and a page that's due back.
- **The pen page:** pens that write like real ones, the round pen menu on the S Pen's button, and paper that never runs out. See [Writing by hand](write-by-hand.md).
- **The keyboard page:** a typewriter page with the exercise's own rules checked as I type. See [Writing on the keyboard](write-on-the-keyboard.md).
- **After the page:** what I wrote, how it did against the rules, the author's notes, reading it aloud, and coming back to it in a week. See [After the page](write-after-the-page.md).
- **The drills:** three exercises that are more like games than pages. See [The drills](write-drills.md).

The library is built from your own books, so what's in it depends on what's on your shelf. The extractor knows a handful of particular writing books, one function each, because every book sets out its exercises its own way. [Your own server](server.md#writes-library) explains how to build it.

## Where I open it

Write lives at `/write/` on your Binah's address, behind Binah's own sign-in, so there's no second password. On a computer it's the **Write** section in Binah's sidebar, with **Desk**, **All Exercises**, **My Pages**, **Revisit** and **Shelf**. On a phone it's the **Write** tab in the bottom bar.

Binah's **Today** has a **Write** card under the games with today's page, and it's the same page the Desk picks: from a different book each day, the first exercise in it I haven't written yet. Tapping it opens that exercise in Write. Once I've written a page today, the card says so, and tapping it opens My Pages.

![Three phones: Binah's Today with the Write card under the games, the Desk, and an exercise with Pen and Keys](images/write-phones.png)
*Binah's Today with its Write card, the Desk, and an exercise, on a phone.*

## The apps

Write is a web page, so the Mac and Android apps show that same page inside them, signed in with the app's own device token, and a change to Write shows up in them on the next load without a new version. What they add is the part a browser can't do.

- **Android, the Write tab.** The S Pen's side button works: press it with the pen just over the page and the round pen menu opens where the pen is, and press it again to close it. Hold it while writing and the pen erases. The screen stays on while a page is open, focus mode hides the status and navigation bars (a swipe from the edge brings them back for a moment), and the bottom bar steps aside while I'm writing. **Back** steps back inside Write first (out of focus mode, then off the page, then up the library) before it leaves for Today.
- **Mac, the Write room.** It's in the sidebar between Train and Measure, and **Go → Write** (⌘4) opens it. The display stays awake while a page is open, focus mode makes the window full screen, and a right-click on the page opens the round pen menu.

Both come with Binah's normal releases, through Obtainium on Android and the Homebrew cask on the Mac, so there's nothing extra to install. See [Install and devices](install.md#write-in-the-apps).

## What stays private

The books' text lives on the server, in Binah's state folder, and nowhere else. It isn't in this repository, and it isn't in any of the pictures in these docs: they come from a sandbox with a small sample library of made-up exercises and a public-domain style guide (see [the image credits](images/CREDITS.md#write)).

What I write is mine. The finished pages go into the folder I chose, and a page I'm still writing (the typed draft or the ink) is kept on the server too, so I can start it on the tablet and finish it on the Mac.

## Everything in one place

- **The library:** the Desk, All Exercises, My Pages, Revisit, the Shelf, the books, and an exercise's Before, Text and After. See [The library](write-library.md).
- **The pen page:** see [Writing by hand](write-by-hand.md).
- **The keyboard page:** see [Writing on the keyboard](write-on-the-keyboard.md).
- **After the page:** see [After the page](write-after-the-page.md).
- **The drills:** see [The drills](write-drills.md).
- **Setting it up on your own server:** see [Your own server](server.md#writes-library). The routes and the app bridge are in [API.md](API.md#write).

<sub>Next: [The library](write-library.md) →</sub>
