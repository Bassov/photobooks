import type { CSSProperties, ReactNode } from "react"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { useTableCamera } from "../../frame/Table/Table"
import type { DesignSpread } from "../demo/spreads"
import type { DesignView } from "../demo/state"
import { GridUnder } from "../GridUnder/GridUnder"
import { MasterItem } from "../MasterItem/MasterItem"
import "./DesignSurface.css"

/** The spread's size at 100 %: Studio kit.js `FINE_W` (1056) is Fit and reads 86 % (1056 / 1224 = 0.8627); the
 *  height is the 560 × 210 mm spread's, a whole pixel so the camera's fit places it exactly. */
export const DESIGN_SIZE = { w: 1224, h: 459 } as const
/** Room the Fit keeps clear (Studio kit.js `place`, `BAR_ZONE`): at 1440 × 900 the spread is 1056 × 396 at
 *  42, 223 of the window, the mock-up's place. */
export const DESIGN_INSETS = { top: 20, right: 42, bottom: 94, left: 42 } as const

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

export interface DesignSurfaceProps {
  spread: DesignSpread
  /** The bar's view switches that are on: `grid` shows the grid under the photographs. */
  view: ReadonlySet<DesignView>
}

/** A spread in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`, `.k-cv .pb-slot.is-empty`): the paper
 *  under the table's camera, with the grid and what the master adds behind the photographs. Lines and words that
 *  are not the book's stay screen pixels at any zoom: `--pk-zoom` is the camera's. */
export function DesignSurface({ spread, view }: DesignSurfaceProps) {
  const zoom = useTableCamera()?.zoom ?? 1
  const style = { width: DESIGN_SIZE.w, "--pk-zoom": String(zoom) } as CSSProperties
  return (
    <div className="pk-spread pk-design-paper" role="group" aria-label={`Pages ${spread.pages}`} style={style}>
      {view.has("grid") ? <GridUnder grid={spread.grid} /> : null}
      {spread.items.map((item) => (
        <MasterItem key={item.id} item={item} />
      ))}
      {spread.frames.map((f): ReactNode => {
        if (f.kind === "text")
          return (
            <div
              key={f.id}
              className="pk-design-text"
              style={{ left: pct(f.x), top: pct(f.y), width: pct(f.w), height: pct(f.h) }}
            >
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
  )
}

/** The Design table (Studio kit.css `.k-cv.is-fine`): its lighter ground, one Tab stop for the spread on it. */
export function DesignTable({ pages, children }: { pages: string; children: ReactNode }) {
  return (
    <div className="pk-design-table" role="application" aria-label={`Spread, pages ${pages}`} tabIndex={0}>
      {children}
    </div>
  )
}
