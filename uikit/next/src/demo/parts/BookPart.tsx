import { BOOK, FOCUS, type SampleBook } from "../../book/demo/book"
import { CoverDemo, type CoverDemoStart } from "../../cover/demo/CoverDemo"
import { DesignDemo } from "../../design/demo/DesignDemo"
import { DEFAULT_VIEWS } from "../../design/demo/state"
import { ROWS_13 } from "../../finish/demo/check"
import { FinishDemo } from "../../finish/demo/FinishDemo"
import type { FinishStart } from "../../finish/demo/state"
import { UploadsHost } from "../../finish/demo/UploadsHost"
import { tagsOf } from "../../masters/demo/state"
import { tagDemo } from "../../masters/demo/TagDemo"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { makingDemo } from "../../book/Making/MakingDemo"
import { isStill } from "../../start/demo/state"
import type { Session } from "../session"
import { useWalk, WalkContext } from "../walk"

/** rd-masters' Masters row above the whole book in Design (what `#/screen/masters` opens first). */
const MastersRow = tagDemo({ row: true })

/** The open book as rd-book's demos take it. */
const bookOf = (s: Session): SampleBook =>
  s.open ? { title: s.open.title, size: s.open.size, pages: s.open.pages, spreads: s.open.spreads } : BOOK

/** The Finish sheet from the session's cards (the check rows are screen 13's until X9 counts the book's). */
function finishOf(s: Session): FinishStart {
  const { options, pdf, uploads } = s.finish
  const start: FinishStart = {
    open: true,
    check: ROWS_13,
    options,
    pdf,
    publish: uploads.publish,
    site: uploads.site,
    hosting: uploads.hosting,
    online: uploads.online,
    folder: uploads.folder,
  }
  return s.open ? { ...start, shop: s.open.shop } : start
}

/** rd-book's making of a new book, from its first photo read (the demo's `makeBook`). */
const NewBookMaking = makingDemo({ phase: "read", read: 0 })

/** The open book (Designer spec rd-demo 4.1): where the session stands in it, each place mounting its stage's demo
 *  from a start made of the session. X6: a new book is made first (with `still=1` it lands at once), then rd-book's
 *  frame keeps the book and where it stands through the walk (`at`, `keepBook`, `toBooks`, `made`); X7: rd-cover's demo holds
 *  that frame, the cover and the endpapers (`at`, `keepBook` of the cover); Design, Masters and Finish keep their
 *  own until X8–X9. */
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
  if (s.finish.open)
    return (
      <Own>
        <UploadsHost start={finishOf(s)} render={(start) => <FinishDemo start={start} />} />
      </Own>
    )
  const at = s.at
  switch (at.view) {
    case "book":
      return <InBook start={{ mode: "arrange", view: "book", spread: FOCUS, book }} />
    case "spread":
      return at.mode === "design" ? (
        <Own>
          <DesignDemo start={{ spread: at.spread, views: DEFAULT_VIEWS }} />
        </Own>
      ) : (
        // its Back is the whole book of the session's book, not rd-frame's stand-in
        <InBook start={{ mode: "arrange", view: "spread", spread: at.spread, book, wholeBook: true }} />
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
    case "cover":
      return <InBook start={{ view: "cover", pages: book.pages }} />
    case "endpaper":
      return <InBook start={{ view: "endpaper", side: at.side }} />
  }
}

/** The whole book, a spread in Arrange, the Cover and the Endpaper screens (X7): rd-cover's demo around rd-book's
 *  frame, so the Cover and Endpaper cells open their screens and draw the session's cover, and every move between
 *  them is the walk's `at`. One element type for all four: a move keeps the frame mounted. */
function InBook({ start }: { start: CoverDemoStart }) {
  return <CoverDemo start={start} />
}

/** A place whose joins are not made yet (Design, Masters X8; Finish X9): no walk, so the
 *  rd-book frame some of them hold (rd-masters' whole book in Design) keeps its own state as on its page. */
function Own({ children }: { children: ReactNode }) {
  return <WalkContext.Provider value={null}>{children}</WalkContext.Provider>
}
