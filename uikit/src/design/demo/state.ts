import type { Photo } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import type { Crop } from "../../book/SpreadPaper/SpreadPaper"
import type { SnapEdge } from "./snap"
import type { DesignFrame, DesignGuide, DesignSpread } from "./spreads"
import type { FrameStyle } from "./styles"
import type { TurnCorner } from "./turn"
import type { Typing } from "./typing"

/* Design's demo state (Designer spec rd-design 2): the spread on the table, the bar's view switches and the
   selection (D3), the tool (D7). Kit only: the product keeps its own. */

/** The bar's view switches (`SpreadBar` keys). */
export type DesignView = "grid" | "guides" | "snap" | "rulers"

/** A scenario's start: which spread (index in the sample book: 3 is pages 7–8) and which switches are on. */
/** A camera a scenario opens at: the zoom (1 is 100 %) and the paper's top left corner on the table, in px. */
export interface StartZoom {
  zoom: number
  x: number
  y: number
}

export interface DesignStart {
  spread: number
  /** Pages 7–8 as Arrange shows them on this book (`spreads.ts` `ARRANGED_7_8`: six frames, none over another), for
   *  a scenario that needs more than the book's two frames, a text frame or an empty frame; else the book's own
   *  (hand-off switch-accept C2). */
  arranged?: boolean
  views: readonly DesignView[]
  /** The frames selected at the start (ids of `demo/spreads.ts`). */
  selected?: readonly string[]
  /** The frame under the pointer at the start (a still: it goes at the first pointer move). */
  hover?: string
  /** Frames the scenario adds to the spread (the smallest frame of addendum rd-design-1 4.1). */
  extra?: readonly DesignFrame[]
  /** A frame the scenario shows moved from its place, by millimetres (FH04's travelling frame). */
  moved?: { id: string; by: readonly [number, number] }
  /** A frame's edge caught by the snap line, a still of a drag (FH03, FH04, GR03): it goes at the first press. */
  caught?: { id: string; edge: SnapEdge }
  /** A frame held at equal gaps across, a still of a drag (GR05): it goes at the first press. */
  gaps?: string
  /** Guides the scenario adds to the spread's own (a master's guide, GR08). */
  guides?: readonly DesignGuide[]
  /** The frames locked at the start (D6). */
  locked?: readonly string[]
  /** The frames turned at the start, in degrees clockwise by id (D6; 0 when not named). */
  angles?: Readonly<Record<string, number>>
  /** The locked frame's sentence on the status line, a still (FH05, `05d`): it goes at the first press or key. */
  lockNote?: boolean
  /** Pictures of the pointer beside a frame's corner, a still (D23: FH12, FH15, FH16): they go at the first pointer
   *  move over the table. */
  pointers?: readonly TurnPointer[]
  /** A turn held, a still (D23: FH13, FH14): the frame stands at its angle of `angles`, the status line tells it and
   *  the pointer's picture stands beside `corner`. It ends at the first press or key: the frame keeps the angle and
   *  the line leaves; Esc gives back `from`. */
  turning?: TurnPointer & { from: number }
  /** The bar's tool at the start (D7); `select` when not named. */
  tool?: DesignTool
  /** A frame being drawn, a still (D7: FH08, `05f`): its box (fractions of the spread), the edge that caught a snap
   *  line, and `New frame …` on the status line. It goes at the first press or key. */
  drawing?: { box: Frame; edge?: SnapEdge }
  /** A copy carried with Alt, a still (D7: FH07, `37` 1.5): the frame (its id) stays, its copy stands moved by
   *  millimetres. It goes at the first press or key. */
  carrying?: { id: string; by: readonly [number, number] }
  /** A marquee being drawn, a still (D8: FH09, `08b`): its box (fractions of the spread; it may reach onto the
   *  table) over the frames `selected` names, which show their lines and no group box. It goes at the first press
   *  or key. */
  marquee?: Frame
  /** A text frame typed in at the start (D16: TX01, TX02): its id (selected with it) and the caret's place in its
   *  text (lines joined by line breaks). */
  typing?: Typing
  /** The camera at the start, a still of a zoom (M213: TX01, TX02 as `07`, `07b` stand at 160 %): the zoom and the
   *  paper's top left corner on the table (px from the table's top left). Ctrl 0 fits again. */
  zoom?: StartZoom
  /** The frame menu open at the start for the selection (D14: FM01–FM06): `beside` its top left corner (`05c`),
   *  `beside-low` with its foot by the selection's bottom (`08`), or at its lower left corner as `Shift F10` puts it.
   *  It is a live menu: Esc or a press elsewhere closes it. */
  menu?: "beside" | "beside-low" | "corner"
  /** A photo frame in crop at the start (D20: PD10), selected with it, its photo zoomed and moved (rd-book's crop). */
  crop?: { id: string; zoom: number; x: number; y: number }
  /** A clipboard command done on `selected` as the scenario opens (D15: FM07–FM10), through the demo's own code:
   *  `copy` (its sentence stands until the first press or key), `paste` (a copy, then a paste on the same spread),
   *  `delete` (its toast). */
  did?: "copy" | "paste" | "delete"
  /** The photos shown at the start (D18: PD02–PD05): rd-frame's tray with `Hide photos`; else the one line. The
   *  choice is kept for the scenario (`memo`) while the tab lives. */
  photos?: boolean
  /** Picking a photo for the one frame `selected` names, as `Place photo…` (an empty frame) or `Replace photo…`
   *  starts it (D18: PD03): the photos shown, rd-book's sentence on the status line; a click on a tile puts it in. */
  picking?: boolean
  /** A tray photo (its id) whose tooltip stands from the start (D18: PD04), until the pointer comes onto the strip. */
  tipped?: string
  /** A tray photo (its id) clicked as the scenario opens (D18: PD05), through the demo's own code: the table shows
   *  its place, the frame selected. */
  go?: string
  /** The spread's frames as they were left (D18: back on a spread after a placed photo's click); else its own. */
  frames?: readonly DesignFrame[]
  /** Frames of Design's drawn spreads (pages 7–8, 11–12) that open empty (D19: PD07, frames left over), by id. */
  emptied?: readonly string[]
  /** `Fill empty frames` done as the scenario opens (D19: PD06, PD07), through the demo's own code: its toast
   *  stands until `Undo` or its close. */
  fill?: boolean
  /** `Fill empty frames`'s tooltip shown from the start (D19: PD08, off), until the pointer moves onto it and away. */
  fillTip?: boolean
  /** The layout pages 7–8 open on (D19: PD09; an id of `demo/layouts.ts`); `Hero + grid` when not named. */
  layout?: string
  /** A layout key pressed as the scenario opens (D19: PD09; `1` is `Shift ]`), through the demo's own code: its
   *  sentence is a still until the first press or key. */
  stepped?: 1 | -1
  /** The Cover or an endpaper shown in Design at the start (D21: DV01, DV02): rd-cover's screen, no inspector. */
  on?: "cover" | "front" | "back"
  /** The inspector hidden with `I` at the start (D21: IN12). */
  inspectorHidden?: boolean
  /** A window of this size on the stage (D21: DV04, DV05, IN13). */
  window?: { width: number; height: number }
  /** The frames' styles at the start, by id (the paper's, rd-demo-1 4.7); none when not named. */
  frameStyles?: Styles
  /** The photos' crops at the start, by frame id (the paper's, rd-demo-1 4.7); none when not named. */
  crops?: Crops
  /** The photos shown whole (`Fit`) at the start, by frame id (rd-design-3 PD12); `Fill` when not named. */
  fits?: Readonly<Record<string, PhotoFit>>
  /** The spread's stack at the start, the back first (the paper's layer order); `demo/order.ts`'s when not named. */
  stack?: readonly string[]
}

/** How a photo sits in its frame (the Photo section's `Fill` / `Fit`, rd-design 4.7): it covers the frame, or the
 *  whole photo shows inside it. */
export type PhotoFit = "fill" | "fit"

/** What the Photo and Caption sections put on the page, by frame id (rd-design 4.7): a photo shown whole (`Fit`;
 *  `Fill` when not named) and the caption printed under it (none when empty). */
export interface PhotoLooks {
  fits: Readonly<Record<string, PhotoFit>>
  captions: Readonly<Record<string, string>>
}

/** No photo shown whole, no caption. */
export const NO_LOOKS: PhotoLooks = { fits: {}, captions: {} }

/** A frame's photo put in (`Undo` of `Remove from frame`) or taken out (`undefined`: the frame left empty). */
export function withPhoto(frames: readonly DesignFrame[], id: string, photo: Photo | undefined): DesignFrame[] {
  return frames.map((f) => {
    if (f.id !== id) return f
    const { photo: _was, ...rest } = f
    return photo ? { ...rest, kind: "photo", photo } : { ...rest, kind: "empty" }
  })
}

/** Frames' styles, by id (the inspector's Frame section). */
export type Styles = Readonly<Record<string, FrameStyle>>

/** Photos' crops, by frame id (pan / focus, zoom, Straighten, turn, flips, Adjust; a frame not named: as placed). */
export type Crops = Readonly<Record<string, Crop>>

/** A spread as Design opens it from a book (Designer spec rd-demo 4.5 `designSpreadOf`): its drawing, its frames
 *  in the paper's layer order (the back first), their turns, styles and photos' crops. */
export interface DesignOpen {
  spread: DesignSpread
  angles: Angles
  styles: Styles
  crops?: Crops
}

/** What Design gives back as it is left (rd-demo 4.5, rd-demo-1 4.7): the spread on the table, and each spread it
 *  holds, by index: its frames in the stack's order (the back first), their turns, styles and photos' crops. */
export interface DesignLeft {
  spread: number
  frames: Readonly<Record<number, readonly DesignFrame[]>>
  angles: Readonly<Record<number, Angles>>
  styles: Readonly<Record<number, Styles>>
  crops?: Readonly<Record<number, Crops>>
}

/** The bar's tools (Designer spec rd-design 4.0): `Select` `V`, `Frame` `F`, `Text` `T`. */
export type DesignTool = "select" | "frame" | "text"

/** A tool's key, lower case (the bar's tooltips). */
export const TOOL_KEYS: Readonly<Record<string, DesignTool>> = { v: "select", f: "frame", t: "text" }

/** Whether a key of the bar is a tool (`SpreadBar`'s `Tools` group). */
export const isTool = (k: unknown): k is DesignTool => k === "select" || k === "frame" || k === "text"

/** The pointer's picture beside a corner of a frame (its id). */
export interface TurnPointer {
  id: string
  corner: TurnCorner
}

/** Frames turned, by id: degrees clockwise about the frame's middle. */
export type Angles = Readonly<Record<string, number>>

/** A frame's angle; 0 when it is not turned. */
export const angleOf = (angles: Angles, id: string) => angles[id] ?? 0

/** `Ctrl L` (Designer spec rd-design 4.1): the selection locked, or unlocked when every frame of it is locked. */
export function lockToggled(locked: ReadonlySet<string>, selected: readonly string[]): ReadonlySet<string> {
  const all = selected.length > 0 && selected.every((id) => locked.has(id))
  const next = new Set(locked)
  for (const id of selected) {
    if (all) next.delete(id)
    else next.add(id)
  }
  return next
}

/** The selection a move takes: its frames that are not locked. */
export const movable = (selected: readonly string[], locked: ReadonlySet<string>) =>
  selected.filter((id) => !locked.has(id))

/** The switches as the bar starts them: everything but `Rulers` (rd-frame's default). */
export const DEFAULT_VIEWS: readonly DesignView[] = ["grid", "guides", "snap"]

/** Everything on, rulers too (`05`: GR01, GR07, GR08). */
export const ALL_VIEWS: readonly DesignView[] = [...DEFAULT_VIEWS, "rulers"]

const KEYS: readonly string[] = ["grid", "guides", "snap", "rulers"]

/** The switches that are on, from the bar's selection (keys it does not know are dropped). */
export function viewsFrom(keys: Iterable<unknown>): ReadonlySet<DesignView> {
  return new Set([...keys].filter((k): k is DesignView => typeof k === "string" && KEYS.includes(k)))
}
