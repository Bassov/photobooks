import { type ReactNode, useEffect, useRef, useState } from "react"
import type { Key } from "react-aria-components"
import { DesignSurface, DesignTable } from "../../design/DesignSurface/DesignSurface"
import { type DesignSpread, HEAD, SPREAD_MM } from "../../design/demo/spreads"
import { DEFAULT_VIEWS, viewsFrom } from "../../design/demo/state"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { EditBand } from "../EditBand/EditBand"
import { TITLE_TOP } from "../MasterPaper/MasterPaper"
import { gridOfMaster, type Master, numbersOn } from "../demo/masters"
import { MasterBar } from "./MasterBar"
import "./MasterSurface.css"

/** Room the Fit keeps clear under the band (Studio kit.js `canvas` with a band: the canvas 40 px down, the spread
 *  centred above the bar's 76): at 1440 × 900 the spread is 1056 × 396 at 42, 262 of the window, the table 1140 ×
 *  844 with no photos line. The top is the band's 40 and the 18 that centring in the Studio's shorter canvas leaves. */
export const MASTER_INSETS = { top: 58, right: 42, bottom: 94, left: 42 } as const
/** The status line stands 12 px under the band (Spec 4.4; rd-frame `Table` `statusTop`). */
const STATUS_TOP = 52

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
/** Where A's running heads stand (Studio screen `10`: `GY`), its one guide on it. */
const HEAD_Y = MY * 0.52 + 0.0077 * (SPREAD_MM.w / SPREAD_MM.h)
const NUMBER_Y = 1 - MY * 0.52
const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** The master as a spread Design can show (rd-design `DesignSurface`, as it is): its grid as it stands, A's guide,
 *  no frames. */
export function masterSpread(master: Master): DesignSpread {
  return {
    index: -1,
    pages: `Master ${master.letter}`,
    frames: [],
    master: null,
    items: [],
    grid: gridOfMaster(master),
    guides: master.letter === "A" ? [{ id: "head", axis: "h", at: HEAD_Y }] : [],
  }
}

export interface MasterSurfaceProps {
  /** The book's masters in the row's order; the pager pages through them. */
  masters: readonly Master[]
  /** The master being edited (its letter). */
  master: string
  /** How many spreads take it (the band's second sentence). */
  used: number
  /** The pager: another master. */
  onMaster: (letter: string) => void
  /** `Done` and Esc: back to where it was opened from. */
  onDone: () => void
  /** The top bar's `Whole book`. */
  onWholeBook: () => void
  /** The panel in the inspector's slot (rd-masters M9 `MasterInspector`). */
  inspector?: ReactNode
  /** The off Frame tool's tooltip standing as the scenario opens (ME03). */
  frameTip?: boolean
}

/** A master being edited (rd-masters Spec 3 `MasterSurface`, 4.4; Studio `10`, `10b`): rd-frame's frame in Design
 *  with no photos line, the band over the table, the master's spread on rd-design's surface at Fit with its grid,
 *  texts and page numbers' `#` chips (an inert layer: M11 makes them frames), the Design bar whose pager reads
 *  `Master A` and pages through the masters; the master's panel in the inspector's slot. The grid and the chips are
 *  drawn from the master as it stands, so a change in its panel shows at once. */
export function MasterSurface({
  masters,
  master,
  used,
  onMaster,
  onDone,
  onWholeBook,
  inspector,
  frameTip,
}: MasterSurfaceProps) {
  const [views, setViews] = useState<Iterable<Key>>(() => new Set<Key>(DEFAULT_VIEWS))
  const root = useRef<HTMLDivElement>(null)
  const at = masters.findIndex((m) => m.letter === master)
  const book = SAMPLE_BOOK

  // the table takes the keyboard on entering (the opener is gone), and again on another master; a master just made
  // leaves it to its picked name (Spec 4.1: it opens with the name picked; the panel's effect ran first)
  useEffect(() => {
    const typing = document.activeElement instanceof HTMLInputElement && root.current?.contains(document.activeElement)
    if (!typing) root.current?.querySelector<HTMLElement>('[role="application"]')?.focus()
  }, [master])

  // Esc leaves (Spec 4.4: it first ends typing and lets go of a selection, which M8's master has none of); what
  // handles Esc itself (a menu, the zoom's list) keeps it
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (e.target instanceof Element && e.target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return
      onDone()
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [onDone])

  const page = (step: number) => {
    const next = masters[at + step]
    if (next) onMaster(next.letter)
  }
  const a = master === "A"
  const b = master === "B"
  const it = masters[at] ?? { letter: master, name: "" }
  return (
    <div ref={root} className="pk-master-edit" data-master={master}>
      <EditorFrame
        mode="design"
        view="spread"
        inspector={inspector}
        bar={
          <TopBar
            view="spread"
            mode="design"
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={onWholeBook}
          />
        }
        table={
          <DesignTable pages={`Master ${master}`}>
            <Table
              insets={MASTER_INSETS}
              statusTop={STATUS_TOP}
              bars={
                <>
                  <EditBand master={master} used={used} onDone={onDone} />
                  <MasterBar
                    pager={`Master ${master}`}
                    onPrevious={() => {
                      page(-1)
                    }}
                    onNext={() => {
                      page(1)
                    }}
                    isFirst={at <= 0}
                    isLast={at >= masters.length - 1}
                    views={views}
                    onViews={setViews}
                    frameTip={frameTip}
                  />
                </>
              }
            >
              <div className="pk-master-stage">
                <DesignSurface spread={masterSpread(it)} view={viewsFrom(views)} />
                <div className="pk-master-own" aria-hidden="true">
                  {a ? (
                    <>
                      <span className="pk-mo-head" style={{ left: pct(MX), top: pct(HEAD_Y) }}>
                        {HEAD}
                      </span>
                      <span className="pk-mo-head" data-side="r" style={{ left: pct(1 - MX), top: pct(HEAD_Y) }}>
                        {HEAD}
                      </span>
                    </>
                  ) : null}
                  {b ? (
                    <span className="pk-mo-title" style={{ left: pct(MX), top: pct(TITLE_TOP) }}>
                      Chapter title
                    </span>
                  ) : null}
                  {numbersOn(it) ? (
                    <>
                      <span className="pk-mo-chip" style={{ left: pct(MX), top: pct(NUMBER_Y) }}>
                        #
                      </span>
                      <span
                        className="pk-mo-chip"
                        data-side="r"
                        style={{ left: pct(1 - MX), top: pct(NUMBER_Y) }}
                      >
                        #
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            </Table>
          </DesignTable>
        }
      />
    </div>
  )
}
