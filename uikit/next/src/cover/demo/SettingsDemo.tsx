import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { BookDemo } from "../../book/demo/BookDemo"
import { addAfter, bookFrom, cellsOf, removeAt } from "../../book/demo/bookOps"
import { bookOf, FOCUS, type SampleBook } from "../../book/demo/book"
import { type CellsBefore, cellsAfter, cellsBefore, EndpapersContext } from "../../book/FlatplanCell/endpapers"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { SizePopoverContext } from "../../frame/SizeButton/sizePopover"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { isStill } from "../../start/demo/state"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { BookSettings, focusInside } from "../BookSettings/BookSettings"
import type { WrongSides } from "../BookSettings/SizeGroup"
import { endpaperPhotoOf } from "../EndpaperPhoto/useEndpaperPhoto"
import { type BookSettingsValue, REST, sizeWords, takenText } from "./settings"

/** A Book settings scenario (feature `book-settings`): the values the popover starts with (the sample book at
 *  rest when not given; the shop's warnings follow from them), whether it starts open, with `Page size`'s or
 *  `Print shop`'s list open, or with a wrong number in W or H; `from` the pages the book had before the start's
 *  (fewer took the last spreads as the scenario opened: the toast stands, BS06); `endpaperPhoto` both endpapers
 *  carry the sample's photo, kept while they are off (BS05). */
export interface SettingsStart {
  value?: Partial<BookSettingsValue>
  open?: boolean
  sizeListOpen?: boolean
  shopListOpen?: boolean
  wrong?: WrongSides
  from?: number
  endpaperPhoto?: boolean
}

/** The photo both endpapers carry in BS05 (the endpapers feature's, 88). */
const END_TILE = SAMPLE_PHOTOS.find((p) => p.id === "88")
const END_PHOTOS = END_TILE ? { front: endpaperPhotoOf(END_TILE), back: endpaperPhotoOf(END_TILE) } : undefined

const photosOn = (spreads: SampleBook["spreads"]) => spreads.reduce((n, s) => n + s.photos.filter(Boolean).length, 0)

/** The book with `pages`: more add empty spreads at the end (rd-book's `addAfter`), fewer take the last ones. */
function withPages(book: SampleBook, pages: number): SampleBook {
  let state = cellsOf(book)
  while (state.cells.length * 2 < pages) {
    const r = addAfter(state, state.cells.length - 1)
    if (!r.ok) break
    state = r.state
  }
  while (state.cells.length * 2 > pages) {
    const r = removeAt(state, state.cells.length - 1)
    if (!r.ok) break
    state = r.state
  }
  return bookFrom(book, state)
}

interface Drawn {
  /** How many times the book was drawn again: rd-book's frame's key. */
  n: number
  /** The popover was open and in use. */
  open: boolean
}

/** The book drawn again: the popover stands again if it was in use, the focus on the Pages field. */
function redraw(setDrawn: (f: (d: Drawn) => Drawn) => void) {
  const open = focusInside()
  setDrawn((d) => ({ n: d.n + 1, open }))
}

/** rd-book's whole book in Arrange (Studio `12`) with Book settings as the size button's popover; the values are
 *  the demo's and stay while the popover closes and opens again. The top bar's size follows W × H (in cm). More
 *  pages add empty spreads at the end, fewer take the last ones with the toast and its `Undo` (spec 4.7); the
 *  whole book is drawn again for them, the popover standing as it was. `Endpapers` off: the two endpaper cells
 *  leave and the others close up in 240 ms; on again they come back with their photos (spec 4.6). */
export function SettingsDemo({ start }: { start: SettingsStart }) {
  const [value, setValue] = useState<BookSettingsValue>(() => ({ ...REST, ...start.value }))
  // the book before the start's pages (BS06: `from`), and with them
  const [first] = useState(() => bookOf(start.from ?? value.pages))
  const [book, setBook] = useState<SampleBook>(() => withPages(first, value.pages))
  // rd-book's frame keeps its spreads from its start: a change of pages starts it again on the new book
  const [drawn, setDrawn] = useState<Drawn>({ n: 0, open: false })
  const [queue] = useState(() => new ToastQueue(isStill() ? { timeout: Infinity } : {}))
  usePhotoTrouble(queue)
  const trayH = useTrayHeight("arrange")
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.book)}px` } as CSSProperties
  const flip = useRef<CellsBefore | null>(null)

  // fewer pages took the last spreads: the toast, whose `Undo` puts the book back as it was
  const told = useRef<(was: SampleBook, now: SampleBook) => void>(null)
  told.current = (was, now) => {
    const taken = was.spreads.slice(now.spreads.length)
    if (taken.length === 0) return
    queue.add({
      text: takenText(taken.length, photosOn(taken)),
      action: {
        label: "Undo",
        onAction: () => {
          setValue((v) => ({ ...v, pages: was.pages }))
          setBook(was)
          redraw(setDrawn)
        },
      },
    })
  }

  // the scenario's start: fewer pages took the last spreads as it opened (BS06)
  const startBook = useRef(book)
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    told.current?.(first, startBook.current)
  }, [first])

  const onChange = (next: BookSettingsValue) => {
    if (next.pages !== value.pages) {
      const now = withPages(book, next.pages)
      setValue(next)
      setBook(now)
      redraw(setDrawn)
      told.current?.(book, now)
      return
    }
    if (next.endpapers !== value.endpapers) flip.current = cellsBefore(!next.endpapers)
    setValue(next)
  }

  useLayoutEffect(() => {
    const before = flip.current
    flip.current = null
    if (before) cellsAfter(before)
  }, [value.endpapers])

  const size = sizeWords(value.w, value.h)
  const shown = useMemo(() => ({ ...book, size }), [book, size])
  const again = drawn.n > 0 && drawn.open
  const pop = {
    popover: (
      <BookSettings
        value={value}
        onChange={onChange}
        sizeListOpen={drawn.n === 0 ? start.sizeListOpen : undefined}
        shopListOpen={drawn.n === 0 ? start.shopListOpen : undefined}
        wrong={drawn.n === 0 ? start.wrong : undefined}
        again={again}
      />
    ),
    defaultOpen: drawn.n === 0 ? start.open : drawn.open,
  }
  const ends = useMemo(
    () => ({ shown: value.endpapers, photos: start.endpaperPhoto ? END_PHOTOS : undefined }),
    [value.endpapers, start.endpaperPhoto],
  )
  return (
    <EndpapersContext.Provider value={ends}>
      <SizePopoverContext.Provider value={pop}>
        <BookDemo key={drawn.n} start={{ mode: "arrange", view: "book", spread: FOCUS, book: shown }} />
      </SizePopoverContext.Provider>
      <ToastRegion queue={queue} style={region} />
    </EndpapersContext.Provider>
  )
}
