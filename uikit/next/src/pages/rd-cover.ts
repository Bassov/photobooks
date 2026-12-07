import { coverDemo, hasScenarios, scenariosOf } from "../cover/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-cover (Designer spec rd-cover 2 and 5; Studio hand-off rd-cover 4). Written once, by C1: the stage's
   items bring scenario files under `src/cover/scenarios/<slug>/` and leave this manifest alone (the addenda's
   scenarios CV22–CV50, EP09–EP11 come with their items). A feature is built when it has a scenario file; until then
   it lists the scenarios spec 5 names. */

const coverNotes: KitNotes = {
  what: "The cover as three faces on the table: back, spine and front, each at the size the print shop's rule gives, with the title, the spine's text, the back's text and the cover's photo.",
  where: "The editor: the Cover cell or the Back cover cell of the whole book opens it; Whole book returns.",
  why: "The cover is one piece of cloth or paper: its design, colour, title font and photo are set where they are seen.",
  keys: [
    [["Tab"], "Back text, spine text, front title, the cover's photo, then the bar"],
    [["Enter"], "Start typing in a text place"],
    [["F2"], "Start typing in a text place"],
    [["←", "→"], "Move through the designs or the colours"],
    [["Del"], "Remove the selected photo"],
    [["Esc"], "Let the photo go, or bring the old text back"],
  ],
  edges: [
    "No photo: the photo's place is the empty frame at the cover's size; the title turns to ink. Type only never says Drop a photo.",
    "A missing file: the same ground with the triangle in the middle; the cell says missing.",
    "Empty text places say what goes there at 55 %, in the Cover screen only.",
    "The spine's type is 55 % of its width, never under 11 px and never over the title's size.",
  ],
}

const endpaperNotes: KitNotes = {
  what: "An endpaper as one sheet on the table: plain in the book's tint, or under a photo laid across it.",
  where: "The editor: an Endpaper cell of the whole book opens it; the pager runs Cover, Front endpaper, the spreads, Back endpaper.",
  why: "Endpapers are part of the book: their photo and whether the back one repeats the front are set on the sheet.",
  keys: [
    [["Tab"], "The sheet, then the bar"],
    [["Enter"], "Open the endpaper from its cell"],
    [["Del"], "Remove the selected photo"],
  ],
  edges: [
    "Same on back endpaper: on, a photo dropped on either lands on both; off, the back keeps its own.",
    "Endpapers off in Book settings: the two cells leave, their photos are kept.",
    "A dark book: the plain sheet's words go to full strength, in ink or in light, whichever reads on the tint.",
  ],
}

const settingsNotes: KitNotes = {
  what: "Book settings: size, pages, page numbers and the print shop in one popover from the top bar's size button.",
  where: "The editor's top bar, the size button.",
  why: "Everything that changes the whole book's form in one place; each change applies at once and is one step of Undo.",
  keys: [
    [["Tab"], "Top to bottom"],
    [["Esc"], "Close; focus returns to the size button"],
  ],
  edges: [
    "A print shop the book does not fit: one warning for each thing, under the shop; nothing is blocked.",
    "A page side outside 50 to 500 mm keeps the last good size.",
    "Pages run 20 to 120; fewer take the last spreads, with Undo.",
    "Endpapers off: their two cells leave the whole book.",
    "A short window: the popover scrolls inside.",
  ],
}

function feature(
  slug: string,
  name: string,
  milestone: string | null,
  planned: readonly string[],
  notes: KitNotes,
): KitFeature {
  const built = hasScenarios(slug)
  return {
    slug,
    name,
    kind: "interactive",
    milestone,
    scenarios: built ? scenariosOf(slug).map((s) => s.name) : planned,
    built,
    notes,
    ...(built ? { demo: coverDemo(slug) } : {}),
  }
}

const features: readonly KitFeature[] = [
  feature(
    "cover-editor",
    "Cover and spine",
    "M6",
    [
      "Cover",
      "Title font list",
      "No photo",
      "120 pages",
      "Photo selected",
      "Replace",
      "Photo removed",
      "Photo carried to the front",
      "File missing",
      "Cloth with a photo, no photo",
      "Title band, no photo",
      "Type only",
      "Text under the pointer",
      "Title typed",
      "Back text typed",
      "Empty text places",
      "Spine typed",
      "Whole book: cover with no photo",
      "Whole book: back cover",
      "Window 1024",
      "Short window",
    ],
    coverNotes,
  ),
  feature(
    "endpapers",
    "Endpapers",
    null,
    [
      "Plain",
      "With a photo, selected",
      "With a photo",
      "Back endpaper",
      "Photo carried over the sheet",
      "Photo removed",
      "Switch off: the back differs",
      "Whole book: endpaper cells",
    ],
    endpaperNotes,
  ),
  feature(
    "book-settings",
    "Book settings",
    null,
    [
      "Book settings",
      "A shop the book does not fit",
      "Page size list",
      "A wrong number",
      "120 pages, endpapers off",
      "Pages taken away",
      "Page numbers off",
      "Two warnings",
      "Print shop list",
      "Shop not in this library",
      "Short window",
    ],
    settingsNotes,
  ),
]

export const screens: readonly KitScreen[] = [
  {
    id: "cover",
    title: "Cover and Book settings",
    stage: "rd-cover",
    shot: "./shots/cover.webp",
    // C15, the stage's last item: the three pages fit every width (`e2e/kit-next-widths.spec.ts`)
    built: true,
    features,
  },
]
