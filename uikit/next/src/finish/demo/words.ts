import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"

/* The Finish sheet's words (Studio `screens/_finish.js` WORDS, `13-finish.js`; hand-off rd-finish 4.6, 4.7).
   N1 holds what the three cards say at rest, N5 the PDF's run, results and failure; Publish's and the website's
   come with N6. */

export const TITLE = SAMPLE_BOOK.title
/** The address of screen 13. */
export const SITE = "photos.example.com"

/** The book's three facts under its cover (screen 13). */
export const FACTS = [SAMPLE_BOOK.size, `${String(SAMPLE_BOOK.pages)} pages`, "Generic print shop"] as const

/** The book's name in file names and in its address. */
export const FILE = "oahu-february-2026"
/** The library folder (Pictures / Polka on screen 01). */
export const LIB = "Polka"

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
  publish: { title: "Publish online", go: "Publish", line: `“${TITLE}” goes to ${SITE}` },
  site: { title: "Save website to a folder", pick: "Choose folder…", line: "Nothing is uploaded." },
} as const
