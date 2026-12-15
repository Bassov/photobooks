import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { LayoutsSheet } from "../LayoutsSheet/LayoutsSheet"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import { BOOK, type SampleBook, type Spread } from "./book"
import { BookDemo, type BookStart } from "./BookDemo"
import { clearOfText } from "./paper"
import { sideOf } from "./singleBook"
import { BACKGROUNDS, type SheetStart, useSheet } from "./useSheet"

/* rd-book B11: the stage's demo with the Layouts sheet (hand-off 4.6, `04`). The sheet stands in the frame's body
   at the table's right, so the table narrows to 1084 and the spread to 1028 beside it; `All layouts` in the bar
   opens and closes it and is pressed while it is open; Close closes it. The spread shows the sheet's layout: the
   tile under the pointer, the tile kept, or `Contact sheet`; Background is the pages' ground.
   This demo finds the frame's body, the paper and `All layouts` in what BookDemo drew and stands the sheet and the
   sheet's layout there, as the scenarios open it (`sheetStart`); BookDemo's own sheet (the walk's, `#/demo`) is
   left off here (`sheetBeside`). A spread with an arrangement of its own (`Layouts sheet, custom`) opens
   BookDemo's own sheet instead: a layout taken there is Arrange's, so the bar, Ctrl Z, the top bar's Undo and the
   toast's Undo hold it as `#/demo` does (rd-book-1 4.3, M260/M261). */

interface Targets {
  body: Element | null
  paper: HTMLElement | null
  all: HTMLElement | null
}

const NONE: Targets = { body: null, paper: null, all: null }

/** The frame's parts the sheet works with, while the frame shows a spread in Arrange. */
function find(root: Element): Targets {
  const frame = root.querySelector<HTMLElement>(".pk-frame")
  if (frame?.dataset.mode !== "arrange" || frame.dataset.view !== "spread") return NONE
  const all = [...frame.querySelectorAll<HTMLElement>(".pk-spreadbar .pk-btn")].find(
    (b) => b.textContent.trim() === "All layouts",
  )
  return {
    body: frame.querySelector(".pk-frame-body"),
    paper: frame.querySelector<HTMLElement>(".pk-ontable-paper"),
    all: all ?? null,
  }
}

function spreadAt(book: SampleBook, i: number): Spread {
  const s = book.spreads[i]
  if (!s) throw new Error(`no spread ${String(i)}`)
  return s
}

const same = (a: Targets, b: Targets) => a.body === b.body && a.paper === b.paper && a.all === b.all

/** The demo of a scenario that opens with the sheet as `sheetStart` says. */
export function sheetDemo(sheetStart: SheetStart) {
  // the spread's own arrangement (rd-book-1 2.5): BookDemo's sheet, whose layouts are steps of Arrange's Undo
  if (sheetStart.custom)
    return function CustomSheetDemo({ start }: { start: BookStart }) {
      return <BookDemo start={{ ...start, sheet: sheetStart }} />
    }
  return function LayoutsSheetDemo({ start }: { start: BookStart }) {
    const opened = start.book ?? BOOK
    const onTable = spreadAt(opened, start.spread)
    // the sheet's toasts (`Delete`'s, with `Undo`) where BookDemo's stand: above the tray
    const [queue] = useState(() => new ToastQueue())
    usePhotoTrouble(queue)
    const trayH = useTrayHeight(start.mode)
    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[start.view])}px` } as CSSProperties
    // a single page on the table: the page's tiles (rd-prod-w2-2 §4)
    const sheet = useSheet(
      onTable.layout,
      sheetStart,
      (toast) => {
        queue.add({
          text: toast.text,
          action: toast.undo ? { label: "Undo", onAction: toast.undo } : undefined,
        })
      },
      undefined,
      sideOf(opened, start.spread),
    )
    const root = useRef<HTMLDivElement>(null)
    const [t, setT] = useState<Targets>(NONE)

    useLayoutEffect(() => {
      const el = root.current
      if (!el) return
      const look = () => {
        const next = find(el)
        setT((cur) => (same(cur, next) ? cur : next))
      }
      look()
      const mo = new MutationObserver(look)
      mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-mode", "data-view"] })
      return () => mo.disconnect()
    }, [])

    useEffect(() => {
      t.all?.setAttribute("aria-pressed", String(sheet.open))
    }, [t.all, sheet.open])

    useEffect(() => {
      const p = t.paper
      if (!p) return
      if (sheet.background === BACKGROUNDS[0]) p.style.removeProperty("--page")
      else p.style.setProperty("--page", sheet.background)
    }, [t.paper, sheet.background])

    // the sheet's layout on the spread: the photos fill its frames in order, as Shuffle fills them
    const shown = sheet.shown
    const over = useMemo<SampleBook | null>(() => {
      if (shown.id === onTable.layout.id) return null
      const photos = onTable.photos.filter((p) => p !== null)
      return {
        ...opened,
        spreads: opened.spreads.map((x, i) =>
          i === start.spread
            ? { ...x, layout: clearOfText(shown, x.made), photos: shown.frames.map((_, k) => photos[k] ?? null) }
            : x,
        ),
      }
    }, [opened, onTable, shown, start.spread])

    // `All layouts` is pressed by a click, or by Enter or Space (React Aria fires no click for a key)
    const onAll = (target: EventTarget) => t.all !== null && target instanceof Node && t.all.contains(target)
    const onClick = (e: MouseEvent) => {
      if (onAll(e.target)) sheet.toggle()
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && onAll(e.target)) sheet.toggle()
    }

    return (
      <div
        ref={root}
        className="pk-lsheet-demo"
        style={{ display: "contents" }}
        onClickCapture={onClick}
        onKeyUpCapture={onKeyUp}
      >
        <BookDemo start={{ ...start, sheetBeside: true }} />
        {t.body && sheet.open ? createPortal(<LayoutsSheet sheet={sheet} />, t.body) : null}
        <ToastRegion queue={queue} style={region} />
        {t.paper && over
          ? createPortal(
              <div className="pk-lsheet-over" data-layout={shown.id} aria-hidden="true">
                <SpreadPaper book={over} index={start.spread} />
              </div>,
              t.paper,
            )
          : null}
      </div>
    )
  }
}
