import type { CSSProperties, PointerEvent, ReactNode } from "react"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { useTableCamera } from "../../frame/Table/Table"
import { place } from "../demo/place"
import type { Selection } from "../demo/selection"
import type { DesignFrame, DesignSpread } from "../demo/spreads"
import type { DesignView } from "../demo/state"
import { FrameOutline } from "../FrameOutline/FrameOutline"
import { GridUnder } from "../GridUnder/GridUnder"
import { Handles } from "../Handles/Handles"
import { MasterItem } from "../MasterItem/MasterItem"
import "./DesignSurface.css"

/** The spread's size at 100 %: Studio kit.js `FINE_W` (1056) is Fit and reads 86 % (1056 / 1224 = 0.8627); the
 *  height is the 560 × 210 mm spread's, a whole pixel so the camera's fit places it exactly. */
export const DESIGN_SIZE = { w: 1224, h: 459 } as const
/** Room the Fit keeps clear (Studio kit.js `place`, `BAR_ZONE`): at 1440 × 900 the spread is 1056 × 396 at
 *  42, 223 of the window, the mock-up's place. */
export const DESIGN_INSETS = { top: 20, right: 42, bottom: 94, left: 42 } as const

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
}

/** A spread in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`, `.k-cv .pb-slot.is-empty`): the paper
 *  under the table's camera, with the grid and what the master adds behind the photographs, and over it the
 *  selection's layer (D3): a box a frame for the press and the pointer, the line of the frame under the pointer,
 *  the 2 px line of each selected frame and the handles of one. The layer stands outside the paper, which clips:
 *  a line or a handle on the paper's edge shows whole. Lines and words that are not the book's stay screen pixels
 *  at any zoom: `--pk-zoom` is the camera's. */
export function DesignSurface({ spread, view, frames = spread.frames, selected = [], hover = null, onHover }: DesignSurfaceProps) {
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
        {under ? <FrameOutline frame={under} state="hover" /> : null}
        {chosen.map((f) => (
          <FrameOutline key={f.id} frame={f} state="selected" />
        ))}
        {one ? <Handles frame={one} screen={{ w: one.w * DESIGN_SIZE.w * zoom, h: one.h * DESIGN_SIZE.h * zoom }} /> : null}
      </div>
    </div>
  )
}

/** What a press on the Design table means: a frame's id, `null` for the paper or the table (let go), `undefined`
 *  for what keeps its own press (a handle, the bar, the hand while it pans). */
export function pressedFrame(target: EventTarget): string | null | undefined {
  if (!(target instanceof Element)) return undefined
  if (target.closest("[data-hit], .pk-table-view[data-hand]")) return undefined
  const frame = target.closest<HTMLElement>("[data-frame]")
  if (frame) return frame.dataset.frame ?? null
  return target.closest(".pk-table-view") ? null : undefined
}

export interface DesignTableProps {
  pages: string
  children: ReactNode
  /** A press with the first button: on a frame (its id, Shift held or not) or on the paper or the table (null). */
  onPress?: (id: string | null, shift: boolean) => void
}

/** The Design table (Studio kit.css `.k-cv.is-fine`): its lighter ground, one Tab stop for the spread on it. */
export function DesignTable({ pages, children, onPress }: DesignTableProps) {
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !onPress) return
    const id = pressedFrame(e.target)
    if (id !== undefined) onPress(id, e.shiftKey)
  }
  return (
    <div
      className="pk-design-table"
      role="application"
      aria-label={`Spread, pages ${pages}`}
      tabIndex={0}
      onPointerDown={down}
    >
      {children}
    </div>
  )
}
