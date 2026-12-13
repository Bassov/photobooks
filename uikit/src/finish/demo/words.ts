import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"

/* The Finish sheet's words (Studio `screens/_finish.js` WORDS, `13-finish.js`; hand-off rd-finish 4.6, 4.7).
   N1 holds what the three cards say at rest, N5 the PDF's run, results and failure, N6 Publish's and the
   website's. */

export const TITLE = SAMPLE_BOOK.title
/** The address of screen 13. */
export const SITE = "photos.example.com"

/** The book's three facts under its cover (screen 13). */
export const FACTS = [SAMPLE_BOOK.size, `${String(SAMPLE_BOOK.pages)} pages`, "Generic print shop"] as const

/** The book's name in file names and in its address. */
export const FILE = "thailand-summer-2026"
/** The library folder (Pictures / Polka on screen 01). */
export const LIB = "Polka"
/** The website's sample folder: `Choose folder…` puts it at once (no picker in the kit). */
export const DIST = "Sites/dist"

export const WORDS = {
  sheet: { title: "Finish", close: "Close" },
  pdf: {
    title: "Print-ready PDF",
    go: "Save PDF",
    busy: "Saving PDF…",
    again: "Try again",
    note: "You can close this and keep editing. Changes from now on are not in this PDF.",
    /** The card's hidden status line: what it says once on each state. */
    status: { run: "Saving the PDF", done: "The PDF is ready" },
    failed: "The PDF was not saved",
    why: {
      access: `Polka cannot write to “${LIB}”. Allow access to the folder and try again.`,
      full: "The disk is full.",
      other: "Something went wrong while the PDF was made.",
    },
    /** The result rows' list name. */
    files: "Files",
    saved: `Saved in ${LIB}/exports.`,
    /** How to print and fold a booklet, after `saved`. */
    fold: {
      "2 pages a side":
        "Print on both sides and flip on the short edge. Stack the sheets in order, fold them in half and staple on the fold.",
      "4 pages a side":
        "Print on both sides and flip on the long edge. Cut each sheet across, put the top half on the bottom half, fold and staple.",
    },
    open: { pages: "Open pages", cover: "Open cover", pdf: "Open PDF" },
  },
  publish: {
    title: "Publish online",
    go: "Publish",
    busy: "Publishing…",
    again: "Try again",
    line: `“${TITLE}” goes to ${SITE}`,
    /** At rest after a publish has been shown (hand-off 4.7): where the book already is. */
    online: `“${TITLE}” is at ${SITE}. Publishing again sends what changed.`,
    /** No hosting yet (hand-off 4.7). */
    none: "Publishing sends the book to your own hosting. Connect it once in Settings.",
    connect: "Connect hosting",
    settings: "Open Hosting settings",
    /** The button off while the website is being saved (hand-off 4.4). */
    waits: "Publishing waits until the website is saved",
    note: "You can close this and keep editing. Changes from now on go into the next publish.",
    status: { run: "Publishing", done: "The book is online" },
    result: "Result",
    done: "Published. Anyone with the link can open the book.",
    address: `${SITE}/books/${FILE}/`,
    copy: "Copy link",
    counts: "14 changed files uploaded, 3.2 MB. 186 were already up to date.",
    open: "Open site",
    failed: "Publishing did not finish",
    why: {
      timeout: "Cloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.",
      offline: "This computer is offline. Connect to the internet and try again.",
      other: "Cloudflare answered 503 SlowDown.",
      build: "Something went wrong while the site was prepared.",
      key: "Cloudflare does not recognise the key. It may have been deleted or replaced.",
      denied: "The key cannot write to “thailand-books”. Give it Object Read and Write on this bucket.",
      bucket: "There is no bucket “thailand-books” in this account.",
      cors: "Cloudflare blocked the upload from this page. Check the CORS policy of the bucket.",
    },
  },
  site: {
    title: "Save website to a folder",
    pick: "Choose folder…",
    change: "Change folder…",
    go: "Save website",
    busy: "Saving website…",
    again: "Try again",
    line: "Nothing is uploaded.",
    /** A folder chosen (hand-off 4.7, `13g`): where the website goes and which books it holds. */
    into: `Goes into ${DIST} and replaces the website saved there.`,
    books: `“${TITLE}” as it is now, with 2 books saved there before: Ruby, The garden year.`,
    /** The button off while the book is being published (hand-off 4.4). */
    waits: "Saving the website waits until the book is published",
    note: "You can close this and keep editing. Changes from now on go into the next save.",
    status: { run: "Saving the website", done: `The website is in ${DIST}` },
    result: "Result",
    done: `3 books, 214 files, 48.2 MB in ${DIST}`,
    serve: "A browser opens it from a web server. On this computer, in the folder Sites, for example:",
    command: "npx serve dist",
    copy: "Copy",
    failed: "The website was not saved",
    why: {
      access: "Polka cannot write to “Sites”. Allow access to the folder and try again.",
      full: "The disk is full.",
      other: "Something went wrong while the website was written.",
      foreign: "The folder dist in “Family” is not a Polka website, so it was left as it is. Choose another folder.",
    },
  },
  /** A line to copy, after its link is pressed (Designer spec rd-finish 4.4). */
  copied: "Copied",
} as const
