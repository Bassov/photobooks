import type { CSSProperties, PointerEvent, ReactNode } from "react"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { useTableCamera } from "../../frame/Table/Table"
import { place } from "../demo/place"
import { HANDLES, type HandleId, type HandleMode, type Selection } from "../demo/selection"
import type { Caught } from "../demo/snap"
import type { DesignFrame, DesignGuide, DesignSpread } from "../demo/spreads"
import type { DesignView } from "../demo/state"
import type { Grab } from "../demo/useDrag"
import type { GuideGrab } from "../demo/useGuides"
import { FrameOutline } from "../FrameOutline/FrameOutline"
import { GridUnder } from "../GridUnder/GridUnder"
import { GuideLine } from "../GuideLine/GuideLine"
import { Handles } from "../Handles/Handles"
import { MasterItem } from "../MasterItem/MasterItem"
import { SnapLabel } from "../SnapLabel/SnapLabel"
import { SnapLine } from "../SnapLine/SnapLine"
import "./DesignSurface.css"

/** The spread's size at 100 %: Studio kit.js `FINE_W` (1056) is Fit and reads 86 % (1056 / 1224 = 0.8627); the
 *  height is the 560 × 210 mm spread's, a whole pixel so the camera's fit places it exactly. */
export const DESIGN_SIZE = { w: 1224, h: 459 } as const
/** Room the Fit keeps clear (Studio kit.js `place`, `BAR_ZONE`): at 1440 × 900 the spread is 1056 × 396 at
 *  42, 223 of the window, the mock-up's place. */
export const DESIGN_INSETS = { top: 20, right: 42, bottom: 94, left: 42 } as const
/** The same room with the rulers on (Studio kit.css `.k-area.has-rulers`, kit.js `place`): the spread is centred in
 *  the table less the 22 px rulers, then set a pixel over so the two guides fall on even pixels; at 1440 × 900 it is
 *  1056 × 396 at 54, 233 of the window (Designer spec rd-design 3, 6 D2). The zoom stays 86 %. */
export const RULER_INSETS = { top: 40, right: 30, bottom: 94, left: 54 } as const

export interface DesignSurfaceProps {
  spread: DesignSpread
  /** The bar's view switches that are on: `grid` shows the grid under the photographs. */
  view: ReadonlySet<DesignView>
  /** The spread's frames as they stand now (moved by the arrows); the spread's own when not given. */
  frames?: readonly DesignFrame[]
  /** The selected frames' ids. */
  selected?: Selection
  /** The frame under the pointer. */
  hover?: string | null
  /** The pointer came onto a frame (its id) or left it (null). */
  onHover?: (id: string | null) => void
  /** The snap line a moved or sized frame's edge holds to (D4); the frame's line is left open on that edge. */
  snap?: Caught | null
  /** The spread's guides as they stand now (D2); drawn with the `guides` switch on. */
  guides?: readonly DesignGuide[]
  /** The handle set held by a sizing drag (D4, addendum rd-masters-1 4.1); the box's own set when null. */
  handles?: HandleMode | null
}

/** A spread in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`, `.k-cv .pb-slot.is-empty`): the paper
 *  under the table's camera, with the grid and what the master adds behind the photographs, and over it the
 *  selection's layer (D3): a box a frame for the press and the pointer, the line of the frame under the pointer,
 *  the 2 px line of each selected frame and the handles of one, the snap line and its label (D4). The layer stands
 *  outside the paper, which clips: a line or a handle on the paper's edge shows whole. Lines and words that are not
 *  the book's stay screen pixels at any zoom: `--pk-zoom` is the camera's. */
export function DesignSurface({
  spread,
  view,
  frames = spread.frames,
  selected = [],
  hover = null,
  onHover,
  snap = null,
  guides = spread.guides,
  handles = null,
}: DesignSurfaceProps) {
  const cam = useTableCamera()
  const zoom = cam?.zoom ?? 1
  const style = { width: DESIGN_SIZE.w, "--pk-zoom": String(zoom) } as CSSProperties
  const chosen = frames.filter((f) => selected.includes(f.id))
  const one = chosen.length === 1 ? chosen[0] : undefined
  const under = cam?.hand ? undefined : frames.find((f) => f.id === hover && !selected.includes(f.id))
  return (
    <div className="pk-design-stage" style={style}>
      <div className="pk-spread pk-design-paper" role="group" aria-label={`Pages ${spread.pages}`}>
        {view.has("grid") ? <GridUnder grid={spread.grid} /> : null}
        {spread.items.map((item) => (
          <MasterItem key={item.id} item={item} />
        ))}
        {frames.map((f): ReactNode => {
          if (f.kind === "text")
            return (
              <div key={f.id} className="pk-design-text" style={place(f)}>
                <div>
                  {f.lines?.map((line, i) => (
                    <span key={i}>
                      {i > 0 ? <br /> : null}
                      {line}
                    </span>
                  ))}
                </div>
              </div>
            )
          return <Slot key={f.id} frame={f} photo={f.photo ?? null} />
        })}
        <div className="pk-spread-gutter" />
      </div>
      <div className="pk-design-over">
        {frames.map((f) => (
          <div
            key={f.id}
            className="pk-design-frame"
            data-frame={f.id}
            data-selected={selected.includes(f.id) ? "" : undefined}
            style={place(f)}
            onPointerEnter={() => onHover?.(f.id)}
            onPointerLeave={() => onHover?.(null)}
          />
        ))}
        {view.has("guides")
          ? guides.map((g) => <GuideLine key={g.id} id={g.id} axis={g.axis} at={g.at} locked={g.locked} />)
          : null}
        {under ? <FrameOutline frame={under} state="hover" /> : null}
        {chosen.map((f) => (
          <FrameOutline
            key={f.id}
            frame={f}
            state="selected"
            open={snap?.frame === f.id && snap.edge !== "m" ? [snap.edge] : undefined}
          />
        ))}
        {one ? (
          <Handles
            frame={one}
            screen={{ w: one.w * DESIGN_SIZE.w * zoom, h: one.h * DESIGN_SIZE.h * zoom }}
            set={handles ?? undefined}
          />
        ) : null}
        {snap ? <SnapLine x={snap.x} y0={snap.y0} y1={snap.y1} /> : null}
        {snap ? <SnapLabel text={snap.label} x={snap.x} y={snap.y1} /> : null}
      </div>
    </div>
  )
}

/** What a press on the Design table means: a frame's id, `null` for the paper or the table (let go), `undefined`
 *  for what keeps its own press (a handle, the bar, the hand while it pans). */
export function pressedFrame(target: EventTarget): string | null | undefined {
  if (!(target instanceof Element)) return undefined
  if (target.closest("[data-hit], [data-guide], .pk-table-view[data-hand]")) return undefined
  const frame = target.closest<HTMLElement>("[data-frame]")
  if (frame) return frame.dataset.frame ?? null
  return target.closest(".pk-table-view") ? null : undefined
}

/** The handle a press on the Design table took (its hit square), or null; none while the hand pans. */
export function pressedHandle(target: EventTarget): HandleId | null {
  if (!(target instanceof Element) || target.closest(".pk-table-view[data-hand]")) return null
  const hit = target.closest<HTMLElement>("[data-hit]")?.dataset.hit
  return HANDLES.find((h) => h.id === hit)?.id ?? null
}

export interface DesignTableProps {
  pages: string
  children: ReactNode
  /** A press with the first button: on a frame (its id, Shift held or not) or on the paper or the table (null). */
  onPress?: (id: string | null, shift: boolean) => void
  /** A press that may become a drag (D4): on a frame (after `onPress`) or a handle, where (client px), and the
   *  paper's box on the screen. */
  onGrab?: (what: Grab, x: number, y: number, paper: DOMRect) => void
  /** A press on a guide or a ruler (D2), where (client px), the paper's box on the screen and the table itself. */
  onGuide?: (what: GuideGrab, x: number, y: number, paper: DOMRect, root: HTMLElement) => void
  /** A guide in hand: its axis gives the table the resize cursor everywhere until it is let go. */
  hand?: "v" | "h" | null
}

/** What a press on a guide's strip or a ruler took; none while the hand pans. */
export function pressedGuide(target: EventTarget): GuideGrab | null {
  if (!(target instanceof Element) || target.closest(".pk-table-view[data-hand]")) return null
  const guide = target.closest<HTMLElement>("[data-guide]")?.dataset.guide
  if (guide !== undefined) return { guide }
  const ruler = target.closest<HTMLElement>("[data-ruler]")?.dataset.ruler
  return ruler === "v" || ruler === "h" ? { ruler } : null
}

/** The Design table (Studio kit.css `.k-cv.is-fine`): its lighter ground, one Tab stop for the spread on it. */
export function DesignTable({ pages, children, onPress, onGrab, onGuide, hand = null }: DesignTableProps) {
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const paper = e.currentTarget.querySelector(".pk-design-paper")?.getBoundingClientRect()
    const guide = pressedGuide(e.target)
    if (guide) {
      if (paper) onGuide?.(guide, e.clientX, e.clientY, paper, e.currentTarget)
      return
    }
    const handle = pressedHandle(e.target)
    if (handle) {
      if (paper) onGrab?.({ handle }, e.clientX, e.clientY, paper)
      return
    }
    const id = pressedFrame(e.target)
    if (id === undefined) return
    onPress?.(id, e.shiftKey)
    if (id !== null && paper) onGrab?.({ frame: id, shift: e.shiftKey }, e.clientX, e.clientY, paper)
  }
  return (
    <div
      className="pk-design-table"
      role="application"
      aria-label={`Spread, pages ${pages}`}
      tabIndex={0}
      data-guide-hand={hand ?? undefined}
      onPointerDown={down}
    >
      {children}
    </div>
  )
}
