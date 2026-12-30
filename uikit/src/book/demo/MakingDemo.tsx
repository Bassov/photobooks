import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { flushSync } from "react-dom"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { FrameToasts, useToastBottom } from "../../frame/demo/toasts"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { back, type FrameStart, withMode } from "../../frame/demo/state"
import { Table } from "../../frame/Table/Table"
import { SPREAD_INSETS, viewTable } from "../../frame/demo/viewTable"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { toneOf } from "../../cover/photoTone"
import { Flatplan } from "../Flatplan/Flatplan"
import type { BookStart } from "./BookDemo"
import { BOOK, type SampleBook, trayPhotoId } from "./book"
import { bookFill, bookFillOff } from "./bookFill"
import { bookId } from "./missing"
import {
  cellsOf,
  dateOrder,
  FLY,
  flightPlan,
  flyStep,
  flyTotal,
  isHeld,
  LAND,
  landedBy,
  layingOut,
  type MakingPhase,
  nextPhase,
  readMs,
  SORT,
  SORT_HALF,
  SORTED_BY_DATE,
  sortTotal,
  STILL_MS,
} from "./making"
import { Making, type MakingFly, type MakingPhoto } from "../Making/Making"

/** Where a scenario of the making opens (spec 4.1): reading with `read` of the 38 on the table (BM01: 23), sorting
 *  with each photo half-way to its new cell (BM02), or in the flight into the book (BM03: 900 ms in; BM04: reduced
 *  motion whatever the system says, on the sorted sheet before it fades). */
export type MakingStart = { phase: "read"; read: number } | { phase: "sort" } | { phase: "fly"; reduced?: boolean }

/** The sample's photos with the tone their places show while the pictures are on their way (as `toneOf` reads it). */
const PHOTOS: MakingPhoto[] = SAMPLE_PHOTOS.map((p) => {
  const tone = toneOf(p.src)
  return { id: p.id, src: p.src, ratio: p.ratio, ...(tone === undefined ? {} : { tone }) }
})
const ALL = PHOTOS.length
/** One photo read every `clamp(25, 3000 / photos, 200)` ms (hand-off C6). */
const READ_MS = readMs(ALL)
/** The sort: into the order the photos were taken (the tray's "Date taken"). */
const BY_DATE = dateOrder(SAMPLE_PHOTOS.map((p) => p.taken))
const SORT_STATUS = { text: SORTED_BY_DATE, id: 1 }
/** Into the book (Studio `02f`): the sort's sentence stays, the plan's follows in 600 ink. */
const LAYING_OUT = {
  text: (
    <>
      {SORTED_BY_DATE}. <b>{layingOut(BOOK.pages)}</b>
    </>
  ),
  id: 2,
}

/** The flights: the book's frames hold the sheet's photos (the sample book's ids carry the series' folder). */
const FLIGHTS = flightPlan(
  BOOK.spreads.map((s) => s.layout.frames.map((_, i) => (s.photos[i] ? trayPhotoId(s.photos[i].id) : null))),
  SAMPLE_PHOTOS.filter((p) => p.placed).map((p) => p.id),
)
const FLOWN = new Set(FLIGHTS.map((f) => f.photo))
/** The tray's unplaced photos fly back to it; the cover's photo (placed, on no page) stays with the sheet. */
const UNUSED = SAMPLE_PHOTOS.filter((p) => !p.placed && !FLOWN.has(p.id)).map((p) => p.id)
const CELLS = cellsOf(BOOK.spreads.length)
/** The unused photos are in the tray: 480 ms after the last cell. */
const UNUSED_IN = CELLS * flyStep(CELLS) + FLY.toTray
/** Each moment the tray changes while the photos fly. */
const TRAY_TIMES = [...new Set([...FLIGHTS.map((f) => f.lands), UNUSED_IN])].sort((a, b) => a - b)

const trayTile = (id: string) =>
  document.querySelector(`.pk-frame-tray .pk-tray-strip [data-photo="${CSS.escape(id)}"]`)

const systemReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Whether the sheet still stands: the flight's end takes it away on its own, before the making's next render. */
function sheetSwitch() {
  let standing = true
  const calls = new Set<() => void>()
  return {
    up: () => standing,
    subscribe: (call: () => void) => {
      calls.add(call)
      return () => {
        calls.delete(call)
      }
    },
    down: () => {
      standing = false
      for (const call of calls) call()
    },
  }
}

/** The making's timeline: a scenario's still held 1.2 s (for ever under `?hold=1`; none from the first photo), then one photo read every `READ_MS`, the
 *  last landed, the sort, the flight into the book, the book. `skip` ends it at once. */
function useMaking(at: MakingStart) {
  const [phase, setPhase] = useState<MakingPhase>(at.phase)
  const [read, setRead] = useState(at.phase === "read" ? at.read : ALL)
  const [held] = useState(isHeld)
  // a scenario holds its still; a making from its first photo (the demo's new book) has no still to hold and reads
  // at once (hand-off C6: the whole making ≈ 8 s)
  const [still, setStill] = useState(() => held || !(at.phase === "read" && at.read === 0))
  const [fromStill] = useState(at.phase === "sort")
  const [reduced] = useState(() => (at.phase === "fly" && at.reduced === true) || systemReduced())
  // how far into the flight it opens: BM03's still, else its start
  const [flyAt] = useState(at.phase === "fly" && !reduced ? FLY.still : 0)
  // how far into the flight the tray stands
  const [flyT, setFlyT] = useState(flyAt)
  const [sheet] = useState(sheetSwitch)

  useEffect(() => {
    if (held || !still) return
    const t = window.setTimeout(() => {
      setStill(false)
    }, STILL_MS)
    return () => {
      window.clearTimeout(t)
    }
  }, [held, still])

  const next = useCallback(() => {
    setPhase(nextPhase)
  }, [])

  // when the reading began, as if it had read `read` photos by then
  const readFrom = useRef<number | null>(null)
  useEffect(() => {
    if (still || phase === "book" || phase === "fly") return
    let t: number
    if (phase === "read" && read < ALL) {
      // drift-free: the n-th photo is due n × READ_MS after the reading began, however long each render takes (a late
      // render reads the photos it is behind by at once)
      const from = (readFrom.current ??= performance.now() - read * READ_MS)
      t = window.setTimeout(
        () => {
          setRead((r) => Math.min(ALL, Math.max(r + 1, Math.floor((performance.now() - from) / READ_MS))))
        },
        Math.max(0, from + (read + 1) * READ_MS - performance.now()),
      )
    } else if (phase === "read") {
      // the last photo lands
      t = window.setTimeout(next, LAND.ms)
    } else {
      // the sort from its still has the rest of each photo's way to go
      t = window.setTimeout(next, fromStill ? SORT.ms * (1 - SORT_HALF) + SORT.after : sortTotal(ALL))
    }
    return () => {
      window.clearTimeout(t)
    }
  }, [still, phase, read, fromStill, next])

  // the flight: the tray follows the photos as they land, then the book. Timed from the end of the flight's commit,
  // when its sheet and whole book stand in the DOM (the book's mount lays it out once more after this effect); at the
  // end the sheet alone goes in the timer's own task, and the bar, the tray and the toast follow in the next render,
  // so the sheet leaves on its time however busy the page is (BM02)
  useLayoutEffect(() => {
    if (still || phase !== "fly") return
    const end = reduced ? FLY.fade : flyTotal(CELLS)
    const times = reduced ? [FLY.fade] : TRAY_TIMES.filter((t) => t > flyAt)
    let timers: number[] = []
    let gone = false
    queueMicrotask(() => {
      if (gone) return
      timers = times.map((t) =>
        window.setTimeout(() => {
          setFlyT(t)
        }, t - flyAt),
      )
      timers.push(
        window.setTimeout(() => {
          flushSync(sheet.down)
          next()
        }, end - flyAt),
      )
    })
    return () => {
      gone = true
      for (const t of timers) window.clearTimeout(t)
    }
  }, [still, phase, reduced, flyAt, next, sheet])

  const skip = useCallback(() => {
    setRead(ALL)
    setPhase("book")
  }, [])

  // a key or a click anywhere does what Skip does (hand-off 4.1)
  const making = phase !== "book"
  useEffect(() => {
    if (!making) return
    window.addEventListener("keydown", skip)
    window.addEventListener("pointerdown", skip)
    return () => {
      window.removeEventListener("keydown", skip)
      window.removeEventListener("pointerdown", skip)
    }
  }, [making, skip])

  const fly = useMemo<MakingFly | null>(
    () => (phase === "fly" ? { plan: FLIGHTS, unused: UNUSED, tile: trayTile, at: flyAt, reduced } : null),
    [phase, flyAt, reduced],
  )
  const done = reduced ? flyT >= FLY.fade : false
  const placing =
    phase === "fly"
      ? {
          landed: done ? [...FLOWN] : landedBy(FLIGHTS, flyT),
          unplacedIn: done || (!reduced && flyT >= UNUSED_IN),
        }
      : null

  return { phase, read, still: at.phase === "read" ? at.read : ALL, held: still, making, skip, fly, placing, sheet }
}

const NO_OPEN = () => undefined

/** The table while the book is made, and the whole book once it is: one `Table` and one `Flatplan` from the flight
 *  on, so the flight's end only takes the sheet away and comes on its time (BM02), not a whole book's mount later. */
function BookTable({ m, book }: { m: ReturnType<typeof useMaking>; book: SampleBook }) {
  const status = m.phase === "sort" ? SORT_STATUS : m.phase === "fly" ? LAYING_OUT : null
  // the same element while the book stays: the flight's end does not draw the whole book again
  const plan = useMemo(() => <Flatplan book={book} onOpen={NO_OPEN} />, [book])
  const up = useSyncExternalStore(m.sheet.subscribe, m.sheet.up)
  return (
    <Table insets={SPREAD_INSETS} camera={false} status={status}>
      {m.making && !m.fly ? null : plan}
      {m.making && up ? (
        <Making
          photos={PHOTOS}
          read={m.read}
          still={m.still}
          sorted={m.phase === "read" ? null : BY_DATE}
          held={m.held}
          fly={m.fly}
        />
      ) : null}
    </Table>
  )
}

/** The demo of a making scenario (rd-book B17, B18): rd-frame's frame with the bar in its making state and `Skip`,
 *  the tray's reading row, the contact sheet on the table, `Sorted by date taken` on the status line while it sorts;
 *  then the photos fly into the whole book under the sheet with `Laying out 26 pages`, the tray counting them; then
 *  the whole book, the bar awake and rd-frame's toast. */
export function makingDemo(at: MakingStart) {
  /** `onMade`: the making is over (by itself, `Skip`, a key or a press); the demo's walk opens the book on it. */
  return function MakingDemo({ start, onMade }: { start: BookStart; onMade?: () => void }) {
    const [s, setS] = useState<FrameStart>(start)
    const m = useMaking(at)
    // the bar's closing toast goes on the frame's region, above the tray (rd-frame M188, M316): 26 px over it on
    // the whole book, as the product puts it
    const [toasts] = useState(() => new ToastQueue())
    const toastBottom = useToastBottom(s.mode, s.view)
    const title = start.book?.title ?? BOOK.title
    const wasMaking = useRef(m.making)
    useEffect(() => {
      if (wasMaking.current && !m.making) onMade?.()
      wasMaking.current = m.making
    }, [m.making, onMade])
    const run = m.making && m.phase !== "fly" ? { kind: "read" as const, done: m.read, all: ALL, step: READ_MS } : null
    // the book made: the tray's `Fill empty frames` fills its empty frames (`bookFill.ts`); while it is made the
    // tray's button stays off as before
    const [made, setMade] = useState<SampleBook>(BOOK)
    const photos = useMemo(() => {
      if (made === BOOK) return SAMPLE_PHOTOS
      const ids = new Set(made.spreads.flatMap((x) => x.photos.flatMap((p) => (p ? [p.id] : []))))
      return SAMPLE_PHOTOS.map((p) => (ids.has(bookId(p.id)) ? { ...p, placed: true } : p))
    }, [made])
    const fill = m.making
      ? undefined
      : {
          off: bookFillOff(made, photos),
          onFill: () => {
            const done = bookFill(made, photos)
            setMade((b) => ({ ...b, spreads: b.spreads.map((x, i) => ({ ...x, photos: done.spreads[i] ?? x.photos })) }))
          },
        }
    return (
      <FrameToasts.Provider value={toasts}>
      <EditorFrame
        mode={s.mode}
        view={s.view}
        bar={
          <TopBar
            view={s.view}
            mode={s.mode}
            title={title}
            size={BOOK.size}
            pages={BOOK.pages}
            onBack={() => setS(back)}
            onMode={(mode) => setS((x) => withMode(x, mode))}
            making={{ on: m.making, onSkip: m.skip, planned: m.phase === "fly" || m.phase === "book" }}
          />
        }
        table={
          m.making || s.view === "book" ? <BookTable m={m} book={made} /> : viewTable(s.view, s.mode, { book: made })
        }
        tray={
          s.mode === "arrange" ? (
            <Tray photos={photos} folder={SAMPLE_BOOK.folder} run={run} placing={m.placing} fill={fill} />
          ) : (
            <TrayLine photos={photos} run={run} onShow={() => setS((x) => withMode(x, "arrange"))} />
          )
        }
      />
      <ToastRegion queue={toasts} style={{ "--pk-toast-bottom": `${String(toastBottom)}px` } as CSSProperties} />
      </FrameToasts.Provider>
    )
  }
}
