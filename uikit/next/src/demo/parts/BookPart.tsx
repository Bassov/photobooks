import { BOOK, FOCUS, type SampleBook } from "../../book/demo/book"
import { CoverDemo, type CoverDemoFinish, type CoverDemoStart } from "../../cover/demo/CoverDemo"
import { DesignDemo } from "../../design/demo/DesignDemo"
import { DEFAULT_VIEWS } from "../../design/demo/state"
import { ROWS_13 } from "../../finish/demo/check"
import { FinishDemo } from "../../finish/demo/FinishDemo"
import type { FinishStart } from "../../finish/demo/state"
import { UploadsHost } from "../../finish/demo/UploadsHost"
import type { Uploads } from "../../finish/demo/uploads"
import { tagsOf } from "../../masters/demo/state"
import { tagDemo } from "../../masters/demo/TagDemo"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { makingDemo } from "../../book/Making/MakingDemo"
import { isStill } from "../../start/demo/state"
import { checkOf, factsOf } from "../book"
import { useGather } from "../Gather"
import { getSession, type Session } from "../session"
import { useWalk, WalkContext } from "../walk"

/** rd-masters' Masters row above the whole book in Design (what `#/screen/masters` opens first). */
const MastersRow = tagDemo({ row: true })

/** The open book as rd-book's demos take it. */
const bookOf = (s: Session): SampleBook =>
  s.open ? { title: s.open.title, size: s.open.size, pages: s.open.pages, spreads: s.open.spreads } : BOOK

/** The Finish sheet from the session's cards and book (X9): the check rows, the title and the facts are the open
 *  book's (`checkOf`, `factsOf`); with no open book screen 13's. */
function finishOf(s: Session): FinishStart {
  const { open: sheet, options, pdf, uploads } = s.finish
  const start: FinishStart = { open: sheet, check: ROWS_13, options, pdf, ...uploads }
  const open = s.open
  if (!open) return start
  return { ...start, check: checkOf(open), shop: open.shop, title: open.title, facts: factsOf(open) }
}

/** Where rd-cover's demo around rd-book's frame starts from the session: the Cover or an Endpaper screen, a spread
 *  in Arrange (its Back the whole book of the session's book, not rd-frame's stand-in), else the whole book. */
function frameStart(s: Session): CoverDemoStart {
  const book = bookOf(s)
  const at = s.at
  if (at.view === "cover") return { view: "cover", pages: book.pages }
  if (at.view === "endpaper") return { view: "endpaper", side: at.side }
  return at.view === "spread" && at.mode === "arrange"
    ? { mode: "arrange", view: "spread", spread: at.spread, book, wholeBook: true }
    : { mode: "arrange", view: "book", spread: FOCUS, book }
}

/** rd-book's frame of the session's book with the Finish sheet over it (X9, spec rd-demo 4.5): the bar's Finish
 *  opens the sheet, closing it leaves the frame where it was. The sheet's rows, title and facts follow the session;
 *  its cards are kept (`keepFinish`); `Show` starts the frame again where the session now stands. */
function BookUnderFinish({ s }: { s: Session }) {
  const walk = useWalk()
  // the session the frame last started from: the part's, then the one each `Show` left
  const [from, setFrom] = useState({ s, n: 0 })
  const start = useMemo(() => frameStart(from.s), [from])
  const onShown = useCallback(() => {
    setFrom((f) => ({ s: getSession(), n: f.n + 1 }))
  }, [])
  const onUploads = useCallback(
    (uploads: Uploads) => {
      walk?.keepFinish({ uploads })
    },
    [walk],
  )
  // the bar's Finish on the whole book gathers the spreads into the book first (X12)
  const onFinish = useGather()
  return (
    <UploadsHost
      start={finishOf(walk?.session ?? s)}
      onUploads={onUploads}
      render={(sheet) => (
        <FinishDemo
          start={sheet}
          onShown={onShown}
          onFinish={onFinish}
          under={({ finish, toasts }) => <InBook key={from.n} start={start} finish={finish} toasts={toasts} />}
        />
      )}
    />
  )
}

/** rd-book's making of a new book, from its first photo read (the demo's `makeBook`). */
const NewBookMaking = makingDemo({ phase: "read", read: 0 })

/** The open book (Designer spec rd-demo 4.1): where the session stands in it, each place mounting its stage's demo
 *  from a start made of the session. X6: a new book is made first (with `still=1` it lands at once), then rd-book's
 *  frame keeps the book and where it stands through the walk (`at`, `keepBook`, `toBooks`, `made`); X7: rd-cover's demo
 *  holds that frame, the cover and the endpapers (`at`, `keepBook` of the cover); X9: the Finish sheet stands over
 *  it. Design and Masters keep their own until X8. */
export function BookPart({ s }: { s: Session }) {
  // one book per mount: the part's session is the one it mounted with, and a new object on every session change
  // would start the book's frame again and keep it again, over and over
  const book = useMemo(() => bookOf(s), [s])
  const walk = useWalk()
  // this part's own making: a session change while it fades out does not start or end it again
  const [making, setMaking] = useState(s.making !== null && !isStill())
  const landed = useRef(false)
  useEffect(() => {
    // with `still=1` the making lands at once (spec 4.2), once, as the part mounts
    if (landed.current || s.making === null || !isStill()) return
    landed.current = true
    walk?.made()
  }, [s.making, walk])
  const onMade = useCallback(() => {
    setMaking(false)
    walk?.made()
  }, [walk])
  if (making)
    return <NewBookMaking start={{ mode: "arrange", view: "book", spread: FOCUS, book }} onMade={onMade} />
  const at = s.at
  // the whole book, a spread in Arrange, the Cover and the Endpapers stand under the Finish sheet (one element type:
  // a move between them keeps the frame mounted); the sheet opened elsewhere stands over the whole book
  if (
    s.finish.open ||
    at.view === "book" ||
    at.view === "cover" ||
    at.view === "endpaper" ||
    (at.view === "spread" && at.mode === "arrange")
  )
    return <BookUnderFinish s={s} />
  switch (at.view) {
    case "spread":
      return (
        <Own>
          <DesignDemo start={{ spread: at.spread, views: DEFAULT_VIEWS }} />
        </Own>
      )
    case "masters":
    case "master":
      return (
        <Own>
          <MastersRow
            start={{ mode: "design", view: "book", spread: FOCUS, tags: s.open ? tagsOf(s.open.masters) : tagsOf() }}
          />
        </Own>
      )
  }
}

/** The whole book, a spread in Arrange, the Cover and the Endpaper screens (X7): rd-cover's demo around rd-book's
 *  frame, so the Cover and Endpaper cells open their screens and draw the session's cover, and every move between
 *  them is the walk's `at`; the Finish sheet's state of the bar and its toasts reach rd-book's frame (X9). */
function InBook({ start, finish, toasts }: { start: CoverDemoStart } & CoverDemoFinish) {
  return <CoverDemo start={start} finish={finish} toasts={toasts} />
}

/** A place whose joins are not made yet (Design, Masters X8): no walk, so the
 *  rd-book frame some of them hold (rd-masters' whole book in Design) keeps its own state as on its page. */
function Own({ children }: { children: ReactNode }) {
  return <WalkContext.Provider value={null}>{children}</WalkContext.Provider>
}
