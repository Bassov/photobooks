import { SampleShelf } from "../shelf/Site/SampleShelf"
import { demoOf, scenariosOf } from "../shelf/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-shelf (spec `rd-shelf` 5): screen `shelf` "Shelf", three features. Written once by item H1: the scenario
   names are the spec's; a scenario's demo is its file in `src/shelf/scenarios/<slug>/<nn>-<name>.tsx`, which the
   items that build it (H2–H10) add, and each flips its feature's `built` once the feature's demo stands. The notes
   and the screen's `built` are the closing item's (H11), from hand-off `rd-shelf` 3 and 4. */

const siteNotes: KitNotes = {
  what: "The personal site: the reader's books standing on one shelf, the newest in hand; a book opens into the reader.",
  where: "The published site, Open site on Finish; Settings › Site gives the header and the tab's title.",
  why: "A row of real spines reads as a library at a glance; picking one up is the way in.",
  keys: [
    [["←", "→"], "The next or the previous book comes to hand; a long row follows"],
    [["↑", "↓"], "The same on a tablet's upright pile"],
    [["Home", "End"], "The first or the last book; a long row goes to that end"],
    [["Enter"], "Open the book in hand, or bring the spine in focus to hand"],
    [["Esc"], "Close the photo credits"],
  ],
  edges: [
    "Every book is made smaller until the row fits, down to 75 % of the room's size; past that the row runs off the window and a map under the count shows where the window stands. A year label the name of a book would cover is not shown while the name is there.",
    "The page no longer scrolls down a case: the row runs sideways, under the wheel, a swipe or the keys; no scrollbar, no arrow buttons.",
    "An upright phone: a strip of spines under the thumb; an upright tablet: a pile; one book stands alone.",
    "No books: the line No books on this shelf yet. A link to a book taken off: the newest in hand and a message.",
  ],
}

const readerNotes: KitNotes = {
  what: "The reader: the open book on a dark room, a strip of spreads, Play, All pages, Copy link and Full screen; zoom up to 300 %.",
  where: "The personal site, after Open on the book in hand, or a link to the book.",
  why: "The book is read as printed, a spread at a time, and shown hands-free with Play or full screen.",
  keys: [
    [["←", "→"], "The previous or the next spread"],
    [["Page Up", "Page Down"], "The same"],
    [["Space"], "The next spread"],
    [["Home", "End"], "The cover or the end card"],
    [["G"], "All pages, and back"],
    [["+", "−"], "Zoom in or out, steps of 1.5"],
    [["0"], "Back to the whole spread"],
    [["Esc"], "One layer a press: All pages, full screen, zoom, then the book"],
  ],
  edges: [
    "No carousel: a phone reads one page at a time.",
    "No arrow buttons: the halves of the spread, the keys and a dragged page turn it.",
    "No double click or double tap: a click turns the page; zoom is a pinch, Ctrl with the wheel, or + and −.",
    "Full screen is the browser's own; where it has none the command is not there. Play has no key and stops on any other.",
  ],
}

const previewNotes: KitNotes = {
  what: "The editor's Preview: the book closed, in the hand, then open in the site's reader.",
  where: "The editor's top bar, Preview (under 900 px, the first row of the “…” menu).",
  why: "The book is seen as the site will show it before it is published.",
  keys: [
    [["←", "→"], "The previous or the next spread"],
    [["G"], "All pages, and back"],
    [["+", "−"], "Zoom in or out"],
    [["Esc"], "One layer a press: All pages, full screen, zoom, the reader, then the Preview"],
  ],
  edges: [
    "It opens at the cover; the way back reads Close the book; no Copy link; the end card has Close the book only.",
    "The shelf with the other books is not previewed; the editor is as it was after Esc.",
  ],
}

function feature(slug: string, name: string, scenarios: readonly string[], notes: KitNotes): KitFeature {
  // a scenario stands once its file does: the page lists those, in the spec's order, and is built from the first
  const made = new Set(scenariosOf(slug).map((s) => s.name))
  const built = scenarios.filter((s) => made.has(s))
  return {
    slug,
    name,
    kind: "interactive",
    milestone: "M5",
    scenarios: built.length ? built : scenarios,
    built: built.length > 0,
    notes,
    demo: demoOf(slug),
    ...(built.length ? { credit: "Sample photographs, used under their licences: Photo credits in the site's footer." } : null),
  }
}

const site = feature("personal-site", "The shelf", [
  "8 books", // SH01
  "1 book", // SH02
  "3 books", // SH03
  "6 books", // SH04
  "12 books", // SH05
  "30 books", // SH06
  "100 books", // SH07
  "100 books, along the row", // SH08
  "Phone, 1 book", // SH09
  "Phone, 8 books", // SH10
  "Phone, 100 books", // SH11
  "Phone on its side", // SH12
  "Tablet upright, 8 books", // SH13
  "Tablet upright, 100 books", // SH14
  "Keyboard", // SH15
  "Link to a book", // SH16
  "Book not on the shelf", // SH17
  "No books", // SH18
  "No script", // SH19
  "No script, phone", // SH22
  "No script, 1 book", // SH23
  "No script, 100 books", // SH24
  "No script, no books", // SH25
  "No script, a book’s address", // SH26
  "No script, a book’s address, phone", // SH27
  "No script, long titles", // SH28
  "No script, a book’s address, long title", // SH29
  "Before the shelf is whole", // SH20
    "Photo credits", // SH21
  ],
  siteNotes,
)

const lightbox = feature("site-lightbox", "Reader, full screen and zoom", [
  "Spread", // RD01
  "Playing", // RD02
  "Full screen", // RD03
  "Full screen, at rest", // RD04
  "Zoomed 2×", // RD05
  "All pages", // RD06
  "End card", // RD07
  "End card, the only book", // RD08
  "Link copied", // RD09
  "No full screen", // RD10
  "Window 1024", // RD11
  "Phone", // RD12
  "Phone, playing", // RD13
  "Phone, zoomed", // RD14
    "A photo that did not load", // RD15
    "A spread made in Design", // RD16 (Designer spec rd-demo-1 4.6)
    "A photo arriving", // Designer Spec rd-demo-book-1 5, 7
  ],
  readerNotes,
)

const preview = feature("site-preview-mode", "Preview from the editor", [
  "Preview", // PV01
  "In the hand", // PV02
  "Spread 2", // PV03
  "Full screen", // PV04
    "End card", // PV05
    "A spread made in Design", // PV06 (Designer spec rd-demo-1 4.6)
  ],
  previewNotes,
)

/* Hidden (item H1, spec rd-shelf 6 "Book"): one book in each pose, the object the stage's pages are made of.
   Reachable by address only, `#/full/shelf-book?scenario=Facing`; not on the index, not in the pager. */
const bookScenarios = scenariosOf("shelf-book").map((s) => s.name)
const book: KitFeature = {
  slug: "shelf-book",
  name: "The book object",
  kind: "interactive",
  milestone: null,
  scenarios: bookScenarios,
  built: bookScenarios.length > 0,
  hidden: true,
  notes: { what: "One sample book, Ruby, at the poses spine, facing and ajar, where the shelf of eight holds it." },
  demo: demoOf("shelf-book"),
}

/* Hidden (item H6, spec rd-shelf 4.2): the 75 % rule's limit at 1440 × 900 from `out/limit.json`, 19 books fit and
   20 are long. Reachable by address only, `#/full/shelf-limit?scenario=20%20books`. */
const limitScenarios = scenariosOf("shelf-limit").map((s) => s.name)
const limit: KitFeature = {
  slug: "shelf-limit",
  name: "The long row's limit",
  kind: "interactive",
  milestone: null,
  scenarios: limitScenarios,
  built: limitScenarios.length > 0,
  hidden: true,
  notes: { what: "The first 19 and 20 of the hundred: at 1440 × 900 the row is long from 20 books." },
  demo: demoOf("shelf-limit"),
}

export const screens: readonly KitScreen[] = [
  {
    id: "shelf",
    title: "Shelf",
    stage: "rd-shelf",
    shot: "./shots/shelf.webp",
    built: true,
    // the whole screen live: the sample book in hand among the eight (Designer Spec rd-demo-book 6, B11)
    demo: SampleShelf,
    features: [site, lightbox, preview],
  },
  {
    id: "shelf-parts",
    title: "Shelf parts",
    stage: "rd-shelf",
    shot: "",
    built: true,
    hidden: true,
    lead: "The site's parts the stage's pages are made of, reachable by address only.",
    features: [book, limit],
  },
]
