import { KitSampleDemo } from "./kit-sample-demo"
import type { KitNotes, KitScreen } from "./types"

/* A sample page for the checks (spec 6.7): built features on their own hidden screen, reachable by
   address only. `kit-sample-long` has 16 scenarios, so the checks reach the scenario select at 1440
   (rd-foundation-1 1.3). The first stage that lands a real page deletes this file and moves the
   checks to that page. */

/* all five parts; the copy is the Studio's feature page (16) */
const notes: KitNotes = {
  what: "The books kept in the library folder, last edited first. A click opens a book. A new one starts from New book… or from a folder of photos dropped anywhere in the window.",
  where: "Start, on every visit after the first.",
  why: "With books on it, the screen is the books. The invitation fills the screen on the first run only.",
  keys: [
    [["/"], "Search books"],
    [["Enter"], "Open the book in focus"],
    [["Esc"], "Clear the search"],
  ],
  edges: [
    "No book matches the search: one line says so, with Clear search.",
    "The library folder is not allowed on this visit: Allow access stands in place of the books.",
    "A title longer than its tile ends in an ellipsis; the tooltip has all of it.",
  ],
}

const SIXTEEN = [
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
] as const

export const screens: readonly KitScreen[] = [
  {
    id: "kit-sample",
    title: "Kit sample",
    stage: "rd-foundation",
    shot: "",
    built: true,
    hidden: true,
    lead: "A screen for the kit's own checks: two sample features, reachable by address only.",
    notes: { what: "The sample screen: it holds the sample features the checks open." },
    features: [
      {
        slug: "kit-sample",
        name: "Kit sample",
        kind: "interactive",
        milestone: null,
        scenarios: ["One", "Two"],
        built: true,
        notes,
        demo: KitSampleDemo,
      },
      {
        slug: "kit-sample-long",
        name: "Kit sample, many scenarios",
        kind: "interactive",
        milestone: null,
        scenarios: SIXTEEN,
        built: true,
        hidden: true,
        notes: { what: "The sample page with sixteen scenarios: too many for the segmented control at any width." },
        demo: KitSampleDemo,
      },
      {
        // the not-built page (spec 6.3) for the checks: every stage item builds real pages, so no
        // real feature stays not built for long
        slug: "kit-sample-unbuilt",
        name: "Kit sample, not built",
        kind: "interactive",
        milestone: null,
        scenarios: ["One"],
        built: false,
        hidden: true,
        notes: { what: "A sample page whose stage has not come: the head, then Not built yet; its notes are not shown." },
      },
    ],
  },
]
