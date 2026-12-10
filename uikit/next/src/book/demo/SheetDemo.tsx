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
import { LayoutsSheet } from "../LayoutsSheet/LayoutsSheet"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import { BOOK, type SampleBook, type Spread } from "./book"
import { BookDemo, type BookStart } from "./BookDemo"
import { goneWords } from "./custom"
import type { Layout } from "./layouts"
import { clearOfText } from "./paper"
import { BACKGROUNDS, type SheetHeld, type SheetStart, useSheet } from "./useSheet"

/* rd-book B11: the stage's demo with the Layouts sheet (hand-off 4.6, `04`). The sheet stands in the frame's body
   at the table's right, so the table narrows to 1084 and the spread to 1028 beside it; `All layouts` in the bar
   opens and closes it and is pressed while it is open; Close closes it. The spread shows the sheet's layout: the
   tile under the pointer, the tile kept, or `Contact sheet`; Background is the pages' ground.
   This demo finds the frame's body, the paper and `All layouts` in what BookDemo drew and stands the sheet and the
   sheet's layout there, as the scenarios open it (`sheetStart`); BookDemo's own sheet (the walk's, `#/demo`) is
   left off here (`sheetBeside`). */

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

const LAYOUT_GONE = "layout-gone"

/** `base` with spread `i` on `layout` (rd-book-1 2.4, a layout taken in place of the spread's own arrangement):
 *  its photos fill the frames in order and Design's frames go; its text and the master's items stay. */
export function takenBook(base: SampleBook, i: number, layout: Layout): SampleBook {
  return {
    ...base,
    spreads: base.spreads.map((x, k) => {
      if (k !== i) return x
      const photos = x.photos.filter((p) => p !== null)
      const made = x.made && { ...x.made, layers: x.made.layers.filter((l) => l.kind !== "frame") }
      return { ...x, layout, photos: layout.frames.map((_, n) => photos[n] ?? null), made }
    }),
  }
}

/** The demo of a scenario that opens with the sheet as `sheetStart` says. */
export function sheetDemo(sheetStart: SheetStart) {
  return function LayoutsSheetDemo({ start }: { start: BookStart }) {
    const opened = start.book ?? BOOK
    const spread = spreadAt(opened, start.spread)
    // the sheet's toasts (`Delete`'s, with `Undo`) where BookDemo's stand: above the tray
    const [queue] = useState(() => new ToastQueue())
    const trayH = useTrayHeight(start.mode)
    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[start.view])}px` } as CSSProperties
    // a spread with an arrangement of its own (rd-book-1 2.5): the sheet's layouts are held here, as BookDemo
    // holds them on `#/demo`. A layout taken in its place says it is gone, with Undo (hand-off 4.3); saved as a
    // template, the arrangement is kept: no toast
    const own = sheetStart.custom ?? null
    const [taken, setTaken] = useState<readonly Layout[]>([])
    const [tie, setTie] = useState<string | null>(null)
    const kept = taken.at(-1) ?? spread.layout
    const ownNow = own !== null && taken.length === 0
    const undo = () => setTaken((t) => t.slice(0, -1))
    const take = (l: Layout) => {
      if (l.id === kept.id) return
      queue.close(LAYOUT_GONE)
      setTaken((t) => [...t, l])
      if (ownNow && tie === null)
        queue.add({ key: LAYOUT_GONE, text: goneWords(spread.pages, l), action: { label: "Undo", onAction: undo } })
    }
    useEffect(() => {
      if (ownNow) queue.close(LAYOUT_GONE)
    }, [ownNow, queue])
    const held: SheetHeld | undefined = own
      ? {
          layout: kept,
          keep: take,
          custom: ownNow && tie === null ? own : null,
          tied: ownNow ? tie : null,
          own: (t) => setTie(t.id),
        }
      : undefined
    const sheet = useSheet(
      spread.layout,
      sheetStart,
      (toast) => {
        queue.add({
          text: toast.text,
          action: toast.undo ? { label: "Undo", onAction: toast.undo } : undefined,
        })
      },
      held,
    )
    // the layout taken is the spread's in the frame too: its paper and the bar under it (that layout pressed)
    const base = useMemo(
      () => (kept.id === spread.layout.id ? opened : takenBook(opened, start.spread, kept)),
      [opened, spread.layout.id, kept, start.spread],
    )
    const onTable = spreadAt(base, start.spread)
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
        ...base,
        spreads: base.spreads.map((x, i) =>
          i === start.spread
            ? { ...x, layout: clearOfText(shown, x.made), photos: shown.frames.map((_, k) => photos[k] ?? null) }
            : x,
        ),
      }
    }, [base, onTable, shown, start.spread])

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
        <BookDemo
          start={{ ...start, sheetBeside: true, ownName: sheet.tied?.name, ...(base === opened ? {} : { book: base }) }}
        />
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
