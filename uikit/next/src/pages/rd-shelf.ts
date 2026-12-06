import { demoOf, scenariosOf } from "../shelf/scenarios"
import type { KitFeature, KitScreen } from "./types"

/* Stage rd-shelf (spec `rd-shelf` 5): screen `shelf` "Shelf", three features. Written once by item H1: the scenario
   names are the spec's; a scenario's demo is its file in `src/shelf/scenarios/<slug>/<nn>-<name>.tsx`, which the
   items that build it (H2–H10) add, and each flips its feature's `built` once the feature's demo stands. */

function feature(slug: string, name: string, scenarios: readonly string[]): KitFeature {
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
  "Before the shelf is whole", // SH20
  "Photo credits", // SH21
])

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
])

const preview = feature("site-preview-mode", "Preview from the editor", [
  "Preview", // PV01
  "In the hand", // PV02
  "Spread 2", // PV03
  "Full screen", // PV04
  "End card", // PV05
])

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
    built: false,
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
