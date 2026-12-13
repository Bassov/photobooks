import { inspectorDemo } from "../design/demo/InspectorDemo"
import { designDemo, hasScenarios, scenariosOf } from "../design/scenarios"
import type { KitDemo, KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-design (Designer spec rd-design 2 and 5, addendum rd-design-1 5; Studio hand-off rd-design 4). Written
   once, by D1: the stage's items bring scenario files under `src/design/scenarios/<slug>/` and leave this manifest
   alone. A feature is built when it has a scenario file; until then it lists the scenarios spec 5 names. The
   seeded `Book settings`, `Lulu picked`, `Endpaper` are rd-cover's and `Master grid` is rd-masters'. The index
   lists eight Design features today (`text-frames` came with D16, `frame-context-menu` with D14, `photos-in-design`
   with D20, whose scenarios need their pages, spec 5's last page `design-cover-narrow` with D21). */

const frames: KitNotes = {
  what: "A frame on the spread: under the pointer, selected with its handles, moved, sized, turned, locked, drawn.",
  where: "The spread in Design.",
  why: "The layout is fine-tuned by hand where Arrange's layouts are not enough.",
  keys: [
    [["V"], "Select"],
    [["F"], "Draw a frame"],
    [["←", "→", "↑", "↓"], "Move the frame 1 mm"],
    [["Shift", "←"], "Move it 10 mm"],
    [["Shift"], "With a handle: keep the proportion"],
    [["Shift"], "Beside a corner: turn in steps of 15°"],
    [["Ctrl", "L"], "Lock or unlock"],
    [["Esc"], "Let go; while dragging, give the frame back; while turning, give the angle back"],
  ],
  edges: [
    "A locked frame does not move; the status line says how to unlock it.",
    "The smallest frame is 5 × 5 mm.",
    "A side under 48 px on the screen is short: the frame shows four handles, outside its line. Zoom in for all eight.",
    "Beside a corner of one selected frame the pointer becomes the turn cursor; a click there acts on what lies under. The stills draw the pointer; a screen has one.",
  ],
}

const frameMenu: KitNotes = {
  what: "The menu of the selected frames: the photo's commands, the clipboard, the order, Lock, Delete.",
  where: "A right click on a frame in Design, or Shift F10 with frames selected.",
  why: "Every command of a frame in one place, by the frame.",
  keys: [
    [["Shift", "F10"], "Open it at the selection's lower left corner"],
    [["Esc"], "Close it"],
  ],
  edges: [
    "A row that never applies to the thing is left out; one that cannot act now is grey and does nothing.",
    "A right click on the paper opens nothing.",
  ],
}

const gridSettings: KitNotes = {
  what: "The spread's grid in the inspector: from its master, read only, or its own numbers.",
  where: "The inspector's Spread panel, nothing selected.",
  why: "Frames snap to the grid; a spread can leave its master's grid.",
  edges: ["A number outside its range becomes the nearest allowed one when the field is left."],
}

const gridRender: KitNotes = {
  what: "What lies behind the photographs: the grid's columns, row lines and margin boxes, and what the master adds, dashed with its tag.",
  where: "The spread in Design; the bar's Grid, Guides, Snap and Rulers switches.",
  why: "Frames line up with the grid and with each other; the switches change the view only, never the book.",
  keys: [
    [["Ctrl", "'"], "Grid"],
    [["Ctrl", ";"], "Guides"],
    [["Shift", "S"], "Snap"],
    [["Shift", "R"], "Rulers"],
  ],
  edges: [
    "With every switch off the page is the page; the master's items keep their dashed line and tag.",
    "An edge catches a margin, column, frame or page middle within 6 px; with Snap off nothing does.",
    "A guide comes out of a ruler; let go over its ruler or off the table, it is gone. A master's guide stays.",
  ],
}

const texts: KitNotes = {
  what: "A text frame on the page: its type at rest, its line under the pointer and selected, typed in on the page.",
  where: "The spread in Design; the bar's Text tool.",
  why: "Titles and words stand on the page beside the photographs.",
  keys: [
    [["T"], "Text tool: a click makes a 60 × 14 mm frame, a drag draws one"],
    [["Enter"], "Type in the selected text frame (or a double click)"],
    [["Esc"], "End typing; the frame stays selected"],
  ],
  edges: [
    "Only whole lines are drawn; text left out shows the + inside the lower right corner, over the corner handle when selected.",
    "An empty frame shows its edge and the word Text, on the table only.",
    "While typing the frame has no handles and no turn cursor beside its corners.",
  ],
}

const photos: KitNotes = {
  what: "Photos in Design: the tray, placing and filling frames from it, layouts by key, a photo moved in its frame.",
  where: "The tray under the spread in Design; a selected frame.",
  why: "Photos are placed and framed by hand without leaving Design for Arrange.",
  keys: [
    [["Enter"], "Move the photo in its frame (or a double click)"],
    [["←", "→", "↑", "↓"], "Move the photo 1 % of the frame"],
    [["Shift", "←"], "Move it 10 %"],
    [["Esc"], "End; the frame stays selected. While picking: leave the frame as it was"],
    [["Shift", "["], "The layout before; Shift ] the one after (named on the status line for 2.5 s)"],
  ],
  edges: [
    "Show photos raises the tray in 240 ms; the spread is fitted again if it no longer fits.",
    "A placed photo names its pages under the pointer; a click shows that spread with its frame selected.",
    "Fill empty frames is off with no empty frame or no unplaced photo; its tooltip says which. Undo takes it back.",
    "With one layout that fits the photos a layout key changes nothing and the line says so.",
    "The photos hide again after picking if they were hidden before.",
    "The photo never leaves its frame: it stops where paper would show, and nothing of it is drawn outside.",
    "While the photo moves the frame has no handles; a wheel over the photo zooms it, 100 % to 400 %.",
  ],
}

const inspector: KitNotes = {
  what: "The panel at the right in Design: one panel at a time by the selection, Spread, Photo, Empty frame, Text or several frames.",
  where: "The editor's right side, 300 wide, in Design only.",
  why: "Exact numbers for what the page shows.",
  keys: [[["I"], "Hide or show the inspector"]],
  edges: ["Its sections scroll inside when they are taller than the window; the header stays."],
}

const coverNarrow: KitNotes = {
  what: "Design on the Cover and the endpapers, which hold no frames, and in a narrow window.",
  where: "The Cover and the endpapers paged to in Design; a window down to 880 wide.",
  why: "The mode stays as it was set; nothing moves on a narrower screen.",
  keys: [[["I"], "Hide or show the inspector"]],
  edges: [
    "On the Cover and an endpaper: no inspector, no Design tools; the switch still reads Design.",
    "The inspector stays 300 wide down to 880; the spread is fitted to what is left.",
  ],
}

function feature(
  slug: string,
  name: string,
  planned: readonly string[],
  notes: KitNotes,
  demoOf: (slug: string) => KitDemo = designDemo,
): KitFeature {
  const built = hasScenarios(slug)
  return {
    slug,
    name,
    kind: "interactive",
    milestone: "M4",
    scenarios: built ? scenariosOf(slug).map((s) => s.name) : planned,
    built,
    notes,
    ...(built ? { demo: demoOf(slug) } : {}),
  }
}

const features: readonly KitFeature[] = [
  feature(
    "frame-selection-handles",
    "Frames and handles",
    [
      "Frame selected",
      "Under the pointer",
      "Sizing, caught by a column",
      "Moving a frame",
      "Locked",
      "Turned 4°",
      "A copy carried with Alt",
      "Drawing a frame",
      "Marquee",
      "Three frames",
      "Three frames, one locked",
      "Beside a corner",
      "Turning, 6°",
      "Turning with Shift, 15°",
      "The cursor at each corner",
    ],
    frames,
  ),
  feature(
    "frame-context-menu",
    "Frame menu, copy and delete",
    [
      "Photo frame",
      "Empty frame",
      "Text frame",
      "Locked frame",
      "Three frames",
      "From the keyboard",
      "Copied",
      "Pasted on the same spread",
      "Frame deleted",
      "Three frames deleted",
    ],
    frameMenu,
  ),
  feature(
    "layout-grids-settings",
    "Grid settings",
    ["Spread grid, Custom", "From master", "A spread with no master", "A number outside its range"],
    gridSettings,
  ),
  feature(
    "layout-grids-render-snap",
    "Grid, guides and snap",
    [
      "Grid on",
      "All switches off",
      "Snap to a column",
      "Snap on a guide",
      "Equal gaps",
      "Snap off",
      "A guide moved and taken away",
      "A master's guide",
    ],
    gridRender,
  ),
  feature(
    "text-frames",
    "Text frames",
    [
      "Typing",
      "New text frame",
      "At rest",
      "Under the pointer",
      "Selected",
      "Empty, at rest",
      "Body with live parts",
      "From photo, the list open",
    ],
    texts,
  ),
  feature(
    "inspector",
    "Inspector",
    [
      "Frame",
      "Spread",
      "Empty frame",
      "A small file",
      "A missing file",
      "Adjust opened",
      "A frame style, the list open",
      "The built-in styles on the page",
      "Save as a style",
      "Locked",
      "Several, one locked",
      "Hidden with I",
      "A short window",
    ],
    inspector,
    inspectorDemo,
  ),
  feature(
    "photos-in-design",
    "Photos in Design",
    [
      "One line",
      "Photos shown",
      "Place photo…",
      "A placed photo under the pointer",
      "Going to its place",
      "Fill empty frames, one photo",
      "Fill, frames left over",
      "Fill off",
      "A layout by key",
      "The photo moved in its frame",
      "The photo sized by a corner",
      "A fitted photo in crop",
      "A turned frame in crop",
    ],
    photos,
  ),
  feature(
    "design-cover-narrow",
    "Design on the cover and in a narrow window",
    ["The Cover in Design", "The Endpaper in Design", "On to a spread", "1024 wide", "880 wide"],
    coverNarrow,
  ),
]

export const screens: readonly KitScreen[] = [
  {
    id: "design",
    title: "Design",
    stage: "rd-design",
    shot: "./shots/design.webp",
    // D22, the stage's last item: the eight pages fit every width (`e2e/kit-next-widths.spec.ts`)
    built: true,
    features,
  },
]
