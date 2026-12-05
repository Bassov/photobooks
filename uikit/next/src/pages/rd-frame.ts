import { demoOf, scenariosOf } from "../frame/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-frame (spec `rd-frame` 5): screen `frame` "Editor frame", three features. Written once by item R1:
   a feature's scenarios are the files in `src/frame/scenarios/<slug>/`, so the items that follow add files and
   leave this one alone. A feature with no scenario file yet is not built; the photo bar's page is new to the
   index and joins the registry once it has one (item R8). */

const toolbar: KitNotes = {
  what: "The editor's frame: the top bar, the table, the tray. The top bar holds the way back, the book's title and size, the saving word, the Arrange / Design switch in the middle, Undo, Redo, the \"…\" menu, Preview and Finish. One bar under the spread holds what the mode needs.",
  where: "The editor, on the whole book and on every spread.",
  why: "Four voices, each in one place: the saving word for the book, the tray's progress for photos being read, the status line for the gesture in hand, a toast for a change that can be taken back.",
  keys: [
    [["Ctrl", "Z"], "Undo"],
    [["Ctrl", "Shift", "Z"], "Redo"],
    [["?"], "Shortcuts"],
    [["Ctrl", "0"], "Fit the spread"],
    [["Space"], "Hold and drag to pan"],
  ],
  edges: [
    "While the folder is read and the book made: no saving word; both sides of the switch, Undo, Redo, Preview and Finish are off.",
    "A long title gives way first and ends in an ellipsis; the whole title is in its tooltip.",
    "Under 1100 the size button says the size alone; under 900 the way back is its arrow and Preview moves into the \"…\" menu.",
  ],
}

const tray: KitNotes = {
  what: "The book's photos: the counts, the filter and the sort, the strip of tiles, Fill empty frames and the folder button. One line in Design.",
  where: "Under the table, on the whole book, a spread and the cover.",
  why: "The photos stay in reach while the book is laid out; placed ones are dimmed, the unplaced come first.",
  keys: [
    [["←", "→"], "Move in the strip"],
    [["Shift", "←"], "Extend the pick"],
    [["Esc"], "Let the picked photos go"],
  ],
  edges: [
    "While the folder is read, a progress row stands in the second line and the places still to come are kept.",
    "Files the folder holds that Polka could not add are a link in the first line, with their list.",
    "Every photo placed and Unplaced on: one line stands in the strip's place.",
  ],
}

const photoBar: KitNotes = {
  what: "The dark bar on a selected photo: zoom, Rotate, Caption, Replace, Remove.",
  where: "Arrange, inside the photo's lower edge, 10 px up, centred.",
  why: "What a photo needs is beside it, not in a panel.",
  keys: [
    [["Tab"], "Walk the slider and the buttons"],
    [["Esc"], "Let the photo go"],
  ],
  edges: [
    "A photo narrower than the bar: the bar keeps its width and centre, never out of the table.",
    "The photo's lower edge out of sight or close to the bar under the spread: the bar stands inside the upper edge.",
  ],
}

function feature(slug: string, name: string, milestone: string | null, notes: KitNotes): KitFeature {
  const scenarios = scenariosOf(slug).map((s) => s.name)
  return { slug, name, kind: "interactive", milestone, scenarios, built: scenarios.length > 0, notes, demo: demoOf(slug) }
}

const bar = feature("photo-bar", "Photo bar", null, photoBar)
const features: readonly KitFeature[] = [
  feature("editor-chrome-toolbar", "Top bar and Preview", "M2.5", toolbar),
  feature("editor-shell-filmstrip", "Photo tray", "M1", tray),
  ...(bar.built ? [bar] : []),
]

export const screens: readonly KitScreen[] = [
  {
    id: "frame",
    title: "Editor frame",
    stage: "rd-frame",
    shot: "./shots/frame.webp",
    built: features.some((f) => f.built),
    features,
  },
]
