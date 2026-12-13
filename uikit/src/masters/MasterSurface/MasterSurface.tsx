import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { Key } from "react-aria-components"
import type { Frame } from "../../book/demo/layouts"
import { DESIGN_SIZE, DesignSurface, DesignTable, sizeOnly } from "../../design/DesignSurface/DesignSurface"
import { reorder, withMm } from "../../design/demo/inspector"
import { ARROWS, nudge, pressGroup, type Selection, SHIFT_STEP } from "../../design/demo/selection"
import { type DesignFrame, type DesignSpread, SPREAD_MM } from "../../design/demo/spreads"
import { DEFAULT_VIEWS, type DesignStart, viewsFrom } from "../../design/demo/state"
import { RULER_PX } from "../../design/demo/guides"
import { Rulers } from "../../design/Rulers/Rulers"
import { clickedTextBox, liveValues, textOf } from "../../design/demo/typing"
import { useDrag } from "../../design/demo/useDrag"
import { NEW_FRAME_ID, useDraw } from "../../design/demo/useDraw"
import { onSpread } from "../../design/demo/useSelection"
import { useTyping } from "../../design/demo/useTyping"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import type { FrameMode } from "../../frame/demo/state"
import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import { Table, useTableCamera } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { EditBand } from "../EditBand/EditBand"
import { MasterTextPanel } from "../MasterInspector/MasterTextPanel"
import { gridOfMaster, type Master, numbersOn } from "../demo/masters"
import { MasterBar, type MasterTool } from "./MasterBar"
// the master's type for its texts (Caption, Title), shared with its picture in the row
import "../MasterPaper/MasterPaper.css"
import "./MasterSurface.css"

/** Room the Fit keeps clear under the band (Studio kit.js `canvas` with a band: the canvas 40 px down, the spread
 *  centred above the bar's 76): at 1440 × 900 the spread is 1056 × 396 at 42, 262 of the window, the table 1140 ×
 *  844 with no photos line. The top is the band's 40 and the 18 that centring in the Studio's shorter canvas leaves. */
export const MASTER_INSETS = { top: 58, right: 42, bottom: 94, left: 42 } as const
/** With `Rulers` on, the room their 22 px take along the top and the left, as Design's `RULER_INSETS` keeps it. */
export const MASTER_RULER_INSETS = {
  top: MASTER_INSETS.top + RULER_PX,
  right: 30,
  bottom: MASTER_INSETS.bottom,
  left: 54,
} as const
/** The status line stands 12 px under the band (Spec 4.4; rd-frame `Table` `statusTop`), under the top ruler with
 *  `Rulers` on. */
const STATUS_TOP = 52

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
/** A's one guide (Studio screens `10`, `10c`, `10e`: `GY`, a little under the running heads' middle line). */
const GUIDE_Y = MY * 0.52 + 0.0077 * (SPREAD_MM.w / SPREAD_MM.h)
const NUMBER_Y = 1 - MY * 0.52
const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** The master as a spread Design can show (rd-design `DesignSurface`, as it is): its grid as it stands, A's guide;
 *  its texts are the surface's frames. */
export function masterSpread(master: Master): DesignSpread {
  return {
    index: -1,
    pages: `Master ${master.letter}`,
    frames: [],
    master: null,
    items: [],
    grid: gridOfMaster(master),
    guides: master.letter === "A" ? [{ id: "head", axis: "h", at: GUIDE_Y }] : [],
  }
}

/** A scenario's still of a master's text (rd-masters M11: ME04, ME06–ME08, ME10). */
export interface MasterItemStart {
  /** The text selected as the scenario opens (its id). */
  selected?: string
  /** Typed in: the caret at the end of its text. */
  typing?: boolean
  /** Typed in with its whole text picked (addendum rd-design-2-1 2, `parent-spreads` nn 12). */
  picked?: boolean
  /** The camera's zoom (100 % is 1; Fit when not given), the selected text's left top standing at `at` of the
   *  window (ME04 at 160 %, ME10 at 260 %; addendum rd-masters-1 5). */
  zoom?: { zoom: number; at: { x: number; y: number } }
}

export interface MasterSurfaceProps {
  /** The book's masters in the row's order; the pager pages through them. */
  masters: readonly Master[]
  /** The master being edited (its letter). */
  master: string
  /** How many spreads take it (the band's second sentence). */
  used: number
  /** The pages its live part `Spread` reads (Spec 4.4: the first spread that takes it). */
  pages: string
  /** Its texts as they stand, and their change (the book keeps them: the row's picture follows). */
  texts: readonly DesignFrame[]
  setTexts: Dispatch<SetStateAction<DesignFrame[]>>
  /** The pager: another master. */
  onMaster: (letter: string) => void
  /** `Done` and Esc: back to where it was opened from. */
  onDone: () => void
  /** The top bar's `Whole book`. */
  onWholeBook: () => void
  /** The panel in the inspector's slot while no text is selected (rd-masters M9 `MasterInspector`). */
  inspector?: ReactNode
  /** The off Frame tool's tooltip standing as the scenario opens (ME03). */
  frameTip?: boolean
  /** A text selected, typed in or zoomed as the scenario opens. */
  item?: MasterItemStart
  /** The bar's mode switch in the demo's walk: Arrange, or a press on the standing Design, leaves the master for that
   *  mode of the book. None on the kit's pages (the switch only shows Design). */
  onMode?: (mode: FrameMode) => void
  /** The bar's Finish in the demo's walk. */
  finish?: FinishProps
}

const NO_LOCKS: ReadonlySet<string> = new Set()

/** The camera of a scenario's still (`MasterItemStart.zoom`): once the table has fitted the spread, one zoom step
 *  about the point that leaves the selected text's left top at `at` of the window. */
function StartZoom({ id, zoom }: { id: string; zoom: { zoom: number; at: { x: number; y: number } } }) {
  const cam = useTableCamera()
  const camRef = useRef(cam)
  camRef.current = cam
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    // the frame after the table's first: its first size report (which fits again) has come and gone
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        const c = camRef.current
        const view = document.querySelector(".pk-master-edit .pk-table-view")?.getBoundingClientRect()
        const box = document.querySelector(`.pk-master-edit [data-frame="${id}"]`)?.getBoundingClientRect()
        if (!c || !view || !box) return
        done.current = true
        const k = zoom.zoom / c.zoom
        const about = (to: number, now: number) => (to - now * k) / (1 - k)
        c.zoomBy(k, {
          x: about(zoom.at.x - view.left, box.left - view.left),
          y: about(zoom.at.y - view.top, box.top - view.top),
        })
      })
    })
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [id, zoom])
  return null
}

/** A master being edited (rd-masters Spec 3 `MasterSurface`, 4.4; Studio `10`, `10b`, `10c`, `10e`): rd-frame's
 *  frame in Design with no photos line, the band over the table, the master's spread on rd-design's surface at Fit
 *  with its grid, its texts and the page numbers' `#` chips, the Design bar whose pager reads `Master A` and pages
 *  through the masters; the master's panel in the inspector's slot.
 *
 *  A text on its own master is a text frame as on a spread (Spec 4.4, rd-design 4.6; M11): a press selects it (Shift
 *  adds), the 2 px line and the handles of its size on the screen (`handleSet`), moved and sized by a drag, nudged by
 *  the arrows, typed in with Enter or a double click; the Text tool (`T`) draws one with a click or a drag, Body,
 *  selected, the caret in it. Its panel is `MasterTextPanel`. The `#` chips are not frames: they take no pointer, a
 *  press on one is a press on the paper. Esc first ends typing, then lets go of the selection, then leaves. The
 *  frame menu of a text is not here (M12's menus come first). */
export function MasterSurface({
  masters,
  master,
  used,
  pages,
  texts,
  setTexts,
  onMaster,
  onDone,
  onWholeBook,
  inspector,
  frameTip,
  item,
  onMode,
  finish,
}: MasterSurfaceProps) {
  const [views, setViews] = useState<Iterable<Key>>(() => new Set<Key>(DEFAULT_VIEWS))
  const root = useRef<HTMLDivElement>(null)
  const at = masters.findIndex((m) => m.letter === master)
  const book = SAMPLE_BOOK
  const it = masters[at] ?? { letter: master, name: "" }
  const spread = masterSpread(it)
  const view = viewsFrom(views)
  const rulers = view.has("rulers")
  const [start] = useState<DesignStart>(() => {
    const id = item?.selected
    const f = texts.find((x) => x.id === id)
    return {
      spread: -1,
      views: DEFAULT_VIEWS,
      typing:
        item?.typing && f
          ? { id: f.id, caret: textOf(f.lines).length, ...(item.picked ? { from: 0 } : {}) }
          : undefined,
    }
  })
  const [tool, setTool] = useState<MasterTool>("select")
  const [picked, setSelected] = useState<Selection>(() => (item?.selected ? [item.selected] : []))
  const [hover, setHover] = useState<string | null>(null)
  const [angles, setAngles] = useState<Readonly<Record<string, number>>>({})
  const [locked, setLocked] = useState<ReadonlySet<string>>(NO_LOCKS)
  const made = useRef(0)
  // what is selected of this master's texts (another master's ids fall away)
  const selected = picked.filter((id) => texts.some((f) => f.id === id))

  const drag = useDrag({
    start,
    spread,
    views: view,
    frames: texts,
    setFrames: setTexts,
    selected,
    guides: spread.guides,
    locked,
    onSelect: setSelected,
    onCopied: (copies) => {
      setTexts((fs) => [...fs, ...copies.map((c) => c.copy)])
      setSelected(copies.map((c) => c.copy.id))
    },
  })
  const typing = useTyping({ start, frames: texts, setFrames: setTexts, selected, locked, held: drag.held !== null })
  const typed = typing.typing !== null
  /** A text the Text tool makes (rd-design D16): Body, on top, selected, the caret in it. */
  const addText = (box: Frame) => {
    made.current += 1
    let id = `text-${String(made.current)}`
    while (texts.some((f) => f.id === id)) id = `${id}-1`
    setTexts((fs) => [...fs, { id, kind: "text", textStyle: "body", lines: [], ...box }])
    setSelected([id])
    typing.setTyping({ id, caret: 0 })
    setTool("select")
  }
  const draw = useDraw({
    start,
    spread,
    views: view,
    frames: texts,
    guides: spread.guides,
    onDrawn: (box) => {
      if (tool === "text") addText(box)
    },
    onClick: (p) => {
      if (tool === "text") addText(clickedTextBox(p))
    },
  })

  // the table is named for the open master (Spec 4.4, M240): `Master A`, where rd-design's `DesignTable` names a
  // spread (`Spread, pages …`); set before the focus below, and again on another master
  useLayoutEffect(() => {
    root.current?.querySelector('[role="application"]')?.setAttribute("aria-label", `Master ${master}`)
  }, [master])

  // the table takes the keyboard on entering (the opener is gone), and again on another master; a master just made
  // leaves it to its picked name (Spec 4.1: it opens with the name picked; the panel's effect ran first)
  useEffect(() => {
    const naming = document.activeElement instanceof HTMLInputElement && root.current?.contains(document.activeElement)
    if (!naming) root.current?.querySelector<HTMLElement>('[role="application"]')?.focus()
  }, [master])

  // another master: nothing of the last one stays selected or typed in
  const { setTyping } = typing
  const shownMaster = useRef(master)
  useEffect(() => {
    if (shownMaster.current === master) return
    shownMaster.current = master
    setSelected([])
    setTool("select")
    setTyping(null)
  }, [master, setTyping])

  // Esc (Spec 4.4): typing ends first (`useTyping`), then the selection is let go, then the master is left; what
  // handles Esc itself (a menu, the zoom's list, a drag) keeps it. The arrows nudge the selection 1 mm (Shift 10);
  // V and T pick the tool (F does nothing on a master: M10).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (e.key === "Escape") {
        if (e.target instanceof Element && e.target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return
        if (selected.length > 0) setSelected([])
        else if (tool !== "select") setTool("select")
        else onDone()
        return
      }
      if (typed || e.ctrlKey || e.metaKey || e.altKey || !onSpread(e.target)) return
      const dir = ARROWS[e.key]
      if (dir && selected.length > 0) {
        e.preventDefault()
        const step = e.shiftKey ? SHIFT_STEP : 1
        setTexts((fs) => nudge(fs, selected, dir[0] * step, dir[1] * step))
        return
      }
      const k = e.shiftKey ? "" : e.key.toLowerCase()
      if (k === "v") setTool("select")
      else if (k === "t") setTool("text")
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [onDone, selected, tool, setTexts, typed])

  const page = (step: number) => {
    const next = masters[at + step]
    if (next) onMaster(next.letter)
  }
  const values = liveValues(undefined, book.title, pages)
  const shown = texts.map((f) => ({ ...f, values }))
  const one = selected.length === 1 ? texts.find((f) => f.id === selected[0]) : undefined
  const change = (id: string, fn: (f: DesignFrame) => DesignFrame) => {
    setTexts((fs) => fs.map((f) => (f.id === id ? fn(f) : f)))
  }
  const stack = texts.map((f) => f.id)
  return (
    <div
      ref={root}
      className="pk-master-edit"
      data-master={master}
      onClickCapture={(e) => {
        // the switch stands on Design (a master is designed): a press on it there picks nothing, so it is caught here
        if (onMode && e.target instanceof Element && e.target.closest('.pk-mode [role="radio"][aria-checked="true"]'))
          onMode("design")
      }}
    >
      <EditorFrame
        mode="design"
        view="spread"
        inspector={
          one ? (
            <MasterTextPanel
              master={master}
              frame={one}
              stack={stack}
              onFrame={(patch) => {
                change(one.id, (f) => ({ ...f, ...patch }))
              }}
              onMm={(k, v) => {
                change(one.id, (f) => withMm(f, k, v))
              }}
              onOrder={(move) => {
                const order = reorder(stack, one.id, move)
                setTexts((fs) => order.flatMap((id) => fs.filter((f) => f.id === id)))
              }}
              angle={angles[one.id] ?? 0}
              onAngle={(deg) => {
                setAngles((a) => ({ ...a, [one.id]: deg }))
              }}
              locked={locked.has(one.id)}
              onLocked={(on) => {
                setLocked((l) => {
                  const next = new Set(l)
                  if (on) next.add(one.id)
                  else next.delete(one.id)
                  return next
                })
              }}
              typing={typing.typing}
              setTyping={typing.setTyping}
            />
          ) : (
            inspector
          )
        }
        bar={
          <TopBar
            view="spread"
            mode="design"
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={onWholeBook}
            onMode={onMode}
            finish={finish}
          />
        }
        table={
          <DesignTable
            pages={`Master ${master}`}
            onPress={
              typing.typing
                ? typing.press
                : (id, shift) => {
                    setSelected((s) => pressGroup(s, id, shift))
                  }
            }
            onGrab={typing.typing ? sizeOnly(drag.grab) : drag.grab}
            typing={typing.typing?.id ?? null}
            onText={typing.click}
            tool={tool}
            onDraw={draw.press}
            onEdit={(id) => {
              if (typing.edit(id)) setSelected([id])
            }}
          >
            <Table
              insets={rulers ? MASTER_RULER_INSETS : MASTER_INSETS}
              statusTop={STATUS_TOP + (rulers ? RULER_PX : 0)}
              status={draw.status ?? undefined}
              bars={
                <>
                  {/* rd-design's rulers as Design shows them, under the band (MasterSurface.css) */}
                  {rulers ? <Rulers spreadW={DESIGN_SIZE.w} /> : null}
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
                    tool={tool}
                    onTool={setTool}
                  />
                </>
              }
            >
              <div className="pk-master-stage">
                <DesignSurface
                  spread={spread}
                  view={view}
                  frames={shown}
                  selected={selected}
                  hover={tool !== "select" || drag.dragging || typing.picking ? null : hover}
                  onHover={setHover}
                  snap={draw.drawn ? { lines: draw.drawn.lines, gaps: null } : drag.snap}
                  handles={drag.held}
                  guides={spread.guides}
                  locked={locked}
                  angles={angles}
                  drawn={draw.drawn ? { box: draw.drawn.box, id: NEW_FRAME_ID } : null}
                  carried={drag.carried}
                  marquee={drag.marquee}
                  typing={typing.typing}
                />
                {numbersOn(it) ? (
                  <div className="pk-master-own" aria-hidden="true">
                    <span className="pk-mo-chip" style={{ left: pct(MX), top: pct(NUMBER_Y) }}>
                      #
                    </span>
                    <span className="pk-mo-chip" data-side="r" style={{ left: pct(1 - MX), top: pct(NUMBER_Y) }}>
                      #
                    </span>
                  </div>
                ) : null}
                {item?.zoom && item.selected ? <StartZoom id={item.selected} zoom={item.zoom} /> : null}
              </div>
            </Table>
          </DesignTable>
        }
      />
    </div>
  )
}
