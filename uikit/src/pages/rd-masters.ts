import { hasScenarios, mastersDemo, scenariosOf } from "../masters/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-masters (Designer spec rd-masters 2, 5; Studio hand-off rd-masters). Written once by M1: the screen and
   its four features with all their scenario names; a feature is built once an item brings its scenario file
   (`masters/scenarios/<slug>/`), and the screen once any feature is. */

const tag: KitNotes = {
  what: "Each spread's master shows as a small tag at the right end of its label in Design: the master's letter, or None.",
  where: "The whole book in Design. Arrange shows no tag; the Cover, the endpapers and the back have none.",
  why: "Which spreads take which master is read at a glance, and the tag is where a spread's master is changed.",
  keys: [
    [["Tab"], "From the focused spread to its tag; Shift Tab back"],
    [["Enter"], "Open the tag's menu (also Space, ↓, a click)"],
    [["Esc"], "Close the menu, focus back on the tag"],
  ],
  edges: [
    "A spread with no master reads None, 38 wide, in --ink-2 with a hairline edge.",
    "On a spread with no master the menu ticks None and has no Edit master row.",
    "A spread with changed items keeps them as its own frames; the toast counts them, with Undo.",
    "Under the pointer Shuffle and the menu come before the tag; a long warning folds to its triangle.",
  ],
}

function feature(
  slug: string,
  name: string,
  milestone: string | null,
  planned: readonly string[],
  notes?: KitNotes,
): KitFeature {
  const built = hasScenarios(slug)
  return {
    slug,
    name,
    kind: "interactive",
    milestone,
    scenarios: built ? scenariosOf(slug).map((s) => s.name) : planned,
    built,
    ...(notes ? { notes } : {}),
    ...(built ? { demo: mastersDemo(slug) } : {}),
  }
}

const features: readonly KitFeature[] = [
  feature("masters-row", "Masters row", null, [
    "Masters row",
    "Under the pointer",
    "Master menu",
    "The default master: Delete off",
    "Rename",
    "Default moved to B",
    "Master deleted, with Undo",
    "Master carried",
    "Row folded",
    "Three masters, one in focus",
    "Five masters, a long name",
    "880 wide",
  ]),
  feature("parent-spreads", "Editing a master", "M4.5", [
    "Master A",
    "Master B",
    "Frame tool under the pointer",
    "Item selected",
    "New master",
    "Chapter title typed in",
    "A text drawn on a master",
    "Item selected at Fit",
    "Page numbers switched off",
    "Item selected at 260 %",
  ]),
  feature(
    "master-tag",
    "A spread's master",
    null,
    [
      "Tags in the whole book",
      "Tag under the pointer and in focus",
      "Tag menu",
      "A spread with no master",
      "Another master, nothing changed",
      "Another master, changed items kept",
      "Pages 7–8 under the pointer",
    ],
    tag,
  ),
  feature("master-items", "A master's items on a spread", null, [
    "At rest",
    "Under the pointer",
    "A click says",
    "Item menu",
    "Changed on this spread",
    "Changed item's menu",
    "Changed item at rest",
    "Hidden, with Undo",
    "The list, a row under the pointer",
    "One item reset",
    "Reset to master, with Undo",
    "Master changed from the inspector",
    "A master's guide",
    "A master's guide's menu",
    "A master's guide moved",
    "A master's guide hidden",
    "Master opened from a spread",
  ]),
]

export const screens: readonly KitScreen[] = [
  {
    id: "masters",
    title: "Masters",
    stage: "rd-masters",
    shot: "./shots/masters.webp",
    built: features.some((f) => f.built),
    features,
  },
]
