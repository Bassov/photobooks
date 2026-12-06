import type { SnapEdge } from "./snap"
import type { DesignFrame, DesignGuide } from "./spreads"
import type { TurnCorner } from "./turn"

/* Design's demo state (Designer spec rd-design 2): the spread on the table, the bar's view switches and the
   selection (D3). Kit only: the product keeps its own. Later items add the tool and the frames' other changes. */

/** The bar's view switches (`SpreadBar` keys). */
export type DesignView = "grid" | "guides" | "snap" | "rulers"

/** A scenario's start: which spread (index in the sample book: 3 is pages 7–8) and which switches are on. */
export interface DesignStart {
  spread: number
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
}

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
