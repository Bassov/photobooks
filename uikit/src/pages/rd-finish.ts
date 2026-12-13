import { finishDemo, hasScenarios, scenariosOf } from "../finish/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-finish (Designer spec rd-finish 2 and 5; Studio hand-off rd-finish 4). Written once, by N1: the stage's
   items bring scenario files under `src/finish/scenarios/<slug>/` and leave this manifest alone. A page is built
   when it has a scenario file; until then it lists the scenarios spec 5 names. Every scenario is the live frame
   (whole book, Arrange) with the sheet open unless its name says closed. What belongs to the sheet and the Finish
   button, not to one outcome, is the page `finish-sheet` (D10.8: the hidden run is drawn once). */

const sheet: KitNotes = {
  what: "One Finish button and one sheet: the book at the left, three outcomes at the right, each at rest, running, done or failed.",
  where: "The editor's top bar, Finish; the sheet over the editor.",
  why: "Everything that makes something of the book stands in one place, and a run goes on with the sheet closed.",
  keys: [[["Esc"], "Close the sheet; a run goes on"]],
  edges: [
    "The sheet is 620 tall at least and grows down with its content; past the window less 16 px its right side scrolls.",
    "Under 1072 px the book's side narrows; under 912 px (or 400 px tall) it is not shown.",
    "A run hidden: the Finish button shows its number; done or failed, a toast says so.",
  ],
}

const pdf: KitNotes = {
  what: "The print-ready PDF: the check list of the book, Options (booklet, bleed and crop marks), Save PDF.",
  where: "The Finish sheet, the first card.",
  why: "The check says what a print shop may refuse, and never blocks the PDF.",
  keys: [[["Esc"], "Close the sheet; the PDF goes on saving"]],
  edges: [
    "Rows a print shop may refuse are bold, with one line under the list; the list has no scroll of its own.",
    "A booklet has no cover file: the cover's rows leave the list.",
    "The sheet has one yellow button: Save PDF, Saving PDF…, or the PDF's Try again.",
  ],
}

const publish: KitNotes = {
  what: "Publish online: the book goes to the reader's own hosting.",
  where: "The Finish sheet, the second card.",
  why: "One button sends what changed; the address is there to copy when it is done.",
  keys: [[["Esc"], "Close the sheet; publishing goes on"]],
  edges: [
    "Only changed files upload.",
    "Try again sends only the rest.",
    "Publishing waits while the website is being saved.",
  ],
}

const site: KitNotes = {
  what: "Save website to a folder: the book as a website in a folder of the reader's choice.",
  where: "The Finish sheet, the third card.",
  why: "Nothing is uploaded; the folder is remembered and opens with the next save.",
  keys: [[["Esc"], "Close the sheet; saving goes on"]],
  edges: [
    "A folder that is not a Polka website is left as it is.",
    "Saving the website waits while the book is being published.",
  ],
}

const CREDIT = "The cover: the sample series' photograph, listed in Credits."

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
    ...(built ? { demo: finishDemo(slug), credit: CREDIT } : {}),
  }
}

const features: readonly KitFeature[] = [
  feature(
    "finish-sheet",
    "The Finish sheet",
    null,
    [
      "At rest",
      "Grows down",
      "Short window",
      "Window 1024",
      "No book's side",
      "Two runs",
      "Hidden",
      "Hidden, two runs",
      "Done while hidden",
      "Failed while hidden",
    ],
    sheet,
  ),
  feature(
    "pdf-export",
    "Print-ready PDF",
    "M6",
    [
      "Checking",
      "No problems",
      "To look at",
      "May refuse",
      "Long list",
      "Options open",
      "No bleed",
      "Booklet, 2 a side",
      "Booklet, 4 a side, no bleed",
      "Saving",
      "Imposing",
      "PDF ready",
      "Booklet ready",
      "Ready, photos not read",
      "Failed",
    ],
    pdf,
  ),
  feature(
    "in-app-publish",
    "Publish online",
    "M7",
    [
      "No hosting",
      "At rest",
      "Already online",
      "Publishing",
      "Published",
      "Failed, no answer",
      "Failed, the key",
      "Waiting",
    ],
    publish,
  ),
  feature(
    "static-export",
    "Save website to a folder",
    "M7",
    ["No folder", "Folder chosen", "Saving", "Saved", "Failed, another folder", "Failed, no access", "Waiting"],
    site,
  ),
]

export const screens: readonly KitScreen[] = [
  {
    id: "finish",
    title: "Finish",
    stage: "rd-finish",
    shot: "./shots/finish.webp",
    built: features.some((f) => f.built),
    features,
  },
]
