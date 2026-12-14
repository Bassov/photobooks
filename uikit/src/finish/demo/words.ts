import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import {
  address,
  answered,
  books,
  cannotWrite,
  COPIED,
  counts,
  denied,
  foreign,
  goesTo,
  into,
  noBucket,
  online,
  PDF_WORDS,
  PUBLISH_WORDS,
  saved,
  savedTo,
  serveCommand,
  serveFrom,
  SHEET_WORDS,
  SITE_WORDS,
  wentUp,
  wrote,
} from "../words"

/* The Finish sheet's words for the sample book (Studio `screens/_finish.js` WORDS, `13-finish.js`; hand-off
   rd-finish 4.6, 4.7): `finish/words.ts` filled with the sample's title, address, folders and counts. N1 holds what
   the three cards say at rest, N5 the PDF's run, results and failure, N6 Publish's and the website's. */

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
/** The sample's bucket on its hosting. */
const BUCKET = "thailand-books"

export const WORDS = {
  sheet: SHEET_WORDS,
  pdf: {
    ...PDF_WORDS,
    why: { access: cannotWrite(LIB), ...PDF_WORDS.why },
    saved: saved(LIB),
  },
  publish: {
    ...PUBLISH_WORDS,
    line: goesTo(TITLE, SITE),
    online: online(TITLE, SITE),
    address: address(SITE, FILE),
    counts: counts(14, "3.2 MB", 186),
    why: {
      ...PUBLISH_WORDS.why,
      timeout: wentUp(12, 40),
      other: answered(503, "SlowDown"),
      denied: denied(BUCKET),
      bucket: noBucket(BUCKET),
    },
  },
  site: {
    ...SITE_WORDS,
    into: into(DIST),
    books: books(TITLE, ["Ruby", "The garden year"]),
    status: { ...SITE_WORDS.status, done: savedTo(DIST) },
    done: wrote(3, 214, "48.2 MB", DIST),
    serve: serveFrom("Sites"),
    command: serveCommand("dist"),
    why: { access: cannotWrite("Sites"), ...SITE_WORDS.why, foreign: foreign("dist", "Family") },
  },
  copied: COPIED,
} as const
