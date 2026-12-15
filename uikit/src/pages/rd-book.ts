import { createElement } from "react"
import { type BookScenario, bookDemo, hasScenarios, scenariosOf } from "../book/scenarios"
import { mastersDemo, scenariosOf as mastersScenariosOf } from "../masters/scenarios"
import type { KitDemo, KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-book (Designer spec rd-book 2 and 5; Studio hand-off rd-book 4). Written once, by B1: the stage's
   items bring scenario files under `src/book/scenarios/<slug>/` and leave this manifest alone. A feature is built
   when it has a scenario file; until then it lists the scenarios spec 5 names. */

const wholeBook: KitNotes = {
  what: "The whole book: the cover, the endpapers and every spread as paper in rows of five, each with its pages and what it still needs.",
  where: "The editor's whole book, in Arrange.",
  why: "The book's order and gaps read at a glance; a spread opens with a click.",
  keys: [
    [["←", "→"], "Walk the cells in reading order"],
    [["↑", "↓"], "Walk the column"],
    [["Home", "End"], "The first and last spread"],
    [["Enter"], "Open the spread"],
    [["S"], "Shuffle the spread"],
    [["Del"], "Delete the spread"],
    [["Alt", "↑"], "Move the spread one place earlier"],
    [["Alt", "↓"], "Move the spread one place later"],
  ],
  edges: [
    "A narrow window: fewer columns, the cells share the width; a long book scrolls inside the table.",
    "The cover, the endpapers and the back cover do not move.",
    "The last spread cannot be deleted.",
  ],
}

const making: KitNotes = {
  what: "The book is made from the folder: photos land on the table as they are read, sort into date order and fly into the whole book. The sample book, Thailand, summer 2026, was chosen and laid out by hand in the studio. The making is played over it.",
  where: "The editor, right after a folder is chosen.",
  why: "The first book is made without a question; what happens is shown, not described.",
  keys: [[["Esc"], "Skip to the finished book"]],
  edges: [
    "Reduced motion: nothing flies; the sheet cross-fades to the whole book.",
    "A folder with no photos makes no book: Start says so and offers another folder.",
  ],
}

const place: KitNotes = {
  what: "Photos carried from the tray or a frame to a frame, the white of a page or between two spreads.",
  where: "A spread on the table and the whole book, in Arrange.",
  why: "Places that take a photo light only under the pointer, with one yellow word.",
  keys: [[["Esc"], "Put back what is carried"]],
  edges: [
    "A spread holds 6 photos; a full one takes no more and a toast says so.",
    "A drop on nothing puts everything back.",
  ],
}

const crop: KitNotes = {
  what: "A selected photo is zoomed in its bar and moved inside its frame.",
  where: "A spread on the table, in Arrange.",
  why: "One way to crop: the frame stays, the photo moves under it.",
  keys: [[["Esc"], "Let the photo go"]],
  edges: ["Nothing of the photo shows outside the frame, and no paper shows inside it."],
}

const paper: KitNotes = {
  what: "One spread on the table: the paper, lifted, its frames and photos, the bar under it.",
  where: "The editor's spread view, in Arrange.",
  why: "The spread is as large as the table allows, so photos are judged at their size.",
  keys: [[["←", "→"], "Previous and next spread"]],
  edges: [
    "An empty frame says Drop a photo.",
    "The Layouts sheet open: the spread narrows beside it.",
  ],
}

const layouts: KitNotes = {
  what: "Layouts for the spread in the bar and in the Layouts sheet, Shuffle, and the book's own templates.",
  where: "The bar under a spread and the Layouts sheet, in Arrange.",
  why: "A layout is tried by pointing at it and kept by a click.",
  keys: [
    [["S"], "Shuffle"],
    [["Shift", "["], "The layout before"],
    [["Shift", "]"], "The layout after"],
  ],
  edges: ["One fitting layout: Shuffle is off and the bar holds that layout."],
}

const missing: KitNotes = {
  what: "Photos whose files left the folder: their frames, their count, and the review that finds them again.",
  where: "The whole book, a spread and the tray's link.",
  why: "Nothing blocks the book; the frames wait until the files are found.",
  keys: [[["Esc"], "Close the review"]],
  edges: ["More files than fit: the list scrolls inside."],
}

const trayPhotos: KitNotes = {
  what: "Removing photos from the book in the tray, and the tray when Chrome asks again for the folder.",
  where: "The tray, in Arrange.",
  why: "Removing a photo in a frame asks first; without the folder the pages show their saved previews.",
  keys: [[["Del"], "Remove the picked photos"]],
  edges: ["The line too long for the tray: the second sentence leaves first."],
}

const designed: KitNotes = {
  what: "A spread made in Design, as the whole book and Arrange draw it: frame styles, a turned frame, the Title and Body.",
  where: "The whole book's cell and the spread in Arrange.",
  why: "What Design made is part of the paper, so every view shows the same page.",
  keys: [[["S"], "Shuffle: the text stays, the frames come back level and unstyled"]],
  edges: [
    "A line is never under 1 px; on a paper under 560 px it is drawn at 40 %.",
    "An empty text frame, guides and the lock stay in Design.",
    "A turned frame: the ring and the drop line turn with it, the bar stays level, a drag follows the frame.",
  ],
}

const singlePages: KitNotes = {
  what: "The book as it prints: page 1 alone on the right, pairs, the last page alone on the left. A single page on the table is its spread's half.",
  where: "The whole book and a page on the table, in Arrange.",
  why: "The first and the last page keep their places, so the book reads as it will print.",
  keys: [[["←", "→"], "Previous and next page or spread; nothing past page 1 or the last page"]],
  edges: [
    "A page with no photo frame: no layouts in the bar, Shuffle off.",
    "The fold's shade stays on the page's bound edge; nothing is drawn in the other half.",
  ],
}

function feature(
  slug: string,
  name: string,
  milestone: string | null,
  planned: readonly string[],
  notes: KitNotes,
): KitFeature {
  // scenarios of the feature that rd-masters brings in its own tree (M7: MF09, MF10, a spread's label in Design)
  const more = mastersScenariosOf(slug)
  const built = hasScenarios(slug) || more.length > 0
  const list = [...scenariosOf(slug), ...more].sort((a, b) => a.nn - b.nn)
  return {
    slug,
    name,
    kind: "interactive",
    milestone,
    scenarios: built ? list.map((s) => s.name) : planned,
    built,
    notes,
    ...(built ? { demo: demoOf(slug, more) } : {}),
  }
}

/** The feature's demo: rd-book's, and rd-masters' for the scenarios it brings. */
function demoOf(slug: string, more: readonly BookScenario[]): KitDemo {
  const own = bookDemo(slug)
  if (more.length === 0) return own
  const theirs = mastersDemo(slug)
  return function JoinedDemo({ scenario }: { scenario: string }) {
    return createElement(more.some((s) => s.name === scenario) ? theirs : own, { scenario })
  }
}

const features: readonly KitFeature[] = [
  feature(
    "spread-list-panel",
    "Whole book",
    "M3",
    [
      "Book",
      "Spread under the pointer",
      "Spread menu",
      "Keyboard focus",
      "Spread added",
      "Spread carried",
      "Spread deleted",
      "Window 1024",
      "Book of 78 pages",
    ],
    wholeBook,
  ),
  feature(
    "book-making",
    "The book is made",
    null,
    [
      "Reading",
      "Sorting",
      "Into the book",
      "Reduced motion",
      "No photos",
      "No photos: empty folder",
      "Empty folder for a book with photos",
    ],
    making,
  ),
  feature(
    "drag-place-replace",
    "Place and replace photos",
    "M1",
    [
      "Empty frames",
      "Photos placed",
      "Photo carried to a frame",
      "Photo over a white page",
      "Three photos carried",
      "Photo taken from a frame",
      "Full spread",
      "Replace",
    ],
    place,
  ),
  feature("crop-in-frame", "Crop in the frame", "M3", ["Photo selected", "Photo moved"], crop),
  feature(
    "pasteboard-workspace",
    "Spread on the table",
    "M1",
    ["Spread", "Caption typed", "Caption at rest", "Layouts open"],
    paper,
  ),
  feature(
    "layouts-shuffle",
    "Layouts and Shuffle",
    null,
    [
      "Layout under the pointer",
      "One fitting layout",
      "All layouts",
      "Chip 2",
      "Contact sheet 3 × 2 applied",
      "My templates",
      "Template renamed",
      "No templates",
    ],
    layouts,
  ),
  feature(
    "missing-files",
    "Missing files",
    null,
    [
      "Book opens, two files gone",
      "Review",
      "Looking in another folder",
      "One found",
      "Relinked",
      "Missing photo on a spread, selected",
      "Spread with a missing and an empty frame",
      "The same under the pointer, narrow cell",
    ],
    missing,
  ),
  feature(
    "tray-photos",
    "Remove photos and folder access",
    null,
    [
      "Tile under the pointer",
      "Unplaced photos removed",
      "Three photos, two in frames",
      "One photo in a frame",
      "Chrome asks again",
      "Folder not found",
      "After Allow",
    ],
    trayPhotos,
  ),
  // rd-demo-1 P2: one page for hand-off 3's table, its rows states of one paper (Designer spec rd-demo-1 5)
  feature(
    "designed-spread",
    "A spread made in Design",
    null,
    [
      "Whole book",
      "Spread",
      "Turned photo selected",
      "The four styles",
      "Styled frame takes a photo",
      "Turned frame takes a photo",
      "Over the edge, across the fold",
      "Turned past 45°",
      "Design's own things",
      "Turned under two photos",
    ],
    designed,
  ),
]

export const screens: readonly KitScreen[] = [
  {
    id: "book",
    title: "Whole book and spreads",
    stage: "rd-book",
    shot: "./shots/book.webp",
    // B20, the stage's last item: the eight pages fit every width (`e2e/kit-next-widths.spec.ts`)
    built: true,
    features,
  },
  // rd-prod-w2-1 §2 (KS2): the single sample's page, by address only (`#/feature/single-pages`) until the index's
  // counts take it: the pair sample, its scenarios and every baseline stay as they are
  {
    id: "book-ends",
    title: "Single first and last page",
    stage: "rd-book",
    shot: "",
    built: true,
    hidden: true,
    lead: "The book with a single first and last page, reachable by address only.",
    features: [
      feature(
        "single-pages",
        "Single first and last page",
        null,
        [
          "Whole book: single pages",
          "Whole book: the last page, focus",
          "Single page, notes",
          "Single page, notes under the pointer",
          "Single page, narrow cell",
          "Page 1",
          "Last page, photo selected",
          "Spread carried to the start",
          "Page 1 does not move",
          "Endpapers off",
          "Page 1 deleted",
        ],
        singlePages,
      ),
    ],
  },
]
