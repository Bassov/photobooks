import { type ReactNode, useEffect, useRef, useState } from "react"
import type { BookStart } from "../../book/demo/BookDemo"
import { FOCUS } from "../../book/demo/book"
import { masterAt } from "../../book/demo/paper"
import { type DesignBook, DesignDemo } from "../../design/demo/DesignDemo"
import { DEFAULT_VIEWS, type DesignLeft } from "../../design/demo/state"
import { editDemo, type MastersWalk } from "../../masters/demo/EditDemo"
import { FIRST } from "../../masters/demo/masterOps"
import { DEFAULT_MASTER } from "../../masters/demo/masters"
import { tagsOf } from "../../masters/demo/state"
import { designSpreadOf, madeSpreadOf, type OpenBook, paperBookOf } from "../book"
import { getSession, type Session } from "../session"
import { type Walk, useWalk, WalkContext } from "../walk"

/* Design and Masters in the demo's walk (Designer spec rd-demo 4.1, 4.5, X8; rd-demo-1 4.7): both open on the
   session's book and give it back through the walk's `keepBook` and `at`. Their own stage demos run under no walk,
   so the rd-book frame rd-masters' whole book holds keeps its own state as on its page. */

/** The walk as it now stands (a new one comes with every change of the session; the parts' callbacks are made once). */
function useWalkRef() {
  const walk = useWalk()
  const ref = useRef<Walk | null>(walk)
  useEffect(() => {
    ref.current = walk
  }, [walk])
  return ref
}

/** The open book's spreads as Design gives them back: each spread it holds written back (`madeSpreadOf`). */
function written(open: OpenBook, left: DesignLeft): OpenBook["spreads"] {
  return open.spreads.map((spread, i) => {
    const frames = left.frames[i]
    return frames ? madeSpreadOf(spread, i, frames, left.angles[i] ?? {}, left.styles[i] ?? {}) : spread
  })
}

/** Design of a spread of the session's book (`{ view: "spread", mode: "design" }`): any spread opens with its frames,
 *  photographs, turns, styles and text from its paper (`designSpreadOf`); the bar's Back gives the book back and
 *  goes to Masters (the whole book in Design), `Arrange` to the spread in Arrange; the pager keeps `at` on the spread
 *  it shows. With no open book, Design's own sample. */
export function DesignPart({ s, spread }: { s: Session; spread: number }) {
  const walk = useWalkRef()
  const [book] = useState<DesignBook | undefined>(() => {
    const open = s.open
    if (!open) return undefined
    const paper = paperBookOf(open)
    return {
      title: open.title,
      size: open.size,
      pages: open.pages,
      spreads: open.spreads.map((_, i) => designSpreadOf(paper, i, masterAt(paper, i, DEFAULT_MASTER))),
      onLeave: (to, left) => {
        const now = getSession().open
        if (now) walk.current?.keepBook({ spreads: written(now, left) })
        walk.current?.at(to === "book" ? { view: "masters" } : { view: "spread", mode: "arrange", spread: left.spread })
      },
      onPage: (i) => {
        walk.current?.at({ view: "spread", mode: "design", spread: i })
      },
    }
  })
  return (
    <Own>
      <DesignDemo start={{ spread, views: DEFAULT_VIEWS }} book={book} />
    </Own>
  )
}

/** rd-masters' whole book in Design with the Masters row, where a master opens on the table. */
const MastersEdit = editDemo()

/** Masters (`{ view: "masters" }`) and a master open (`{ view: "master" }`) on the session's book: the whole book in
 *  Design draws the session's spreads, a master opened is `at` the master, `Done` (or Esc, `Whole book`) gives the
 *  masters back (`keepBook`: each spread's master, the masters as edited) and `at` Masters; a spread pressed opens it
 *  in Design. */
export function MastersPart({ s }: { s: Session }) {
  const walk = useWalkRef()
  const [first] = useState(() => {
    const open = s.open
    const start: BookStart = {
      mode: "design",
      view: "book",
      spread: FOCUS,
      ...(open ? { book: paperBookOf(open) } : {}),
      tags: tagsOf(open?.masters),
    }
    const masters: MastersWalk | undefined = open
      ? {
          book: { ...FIRST, list: open.masterList, of: open.masters },
          letter: s.at.view === "master" ? s.at.letter : undefined,
          onChange: (book, letter) => {
            walk.current?.keepBook({ masters: book.of, masterList: book.list })
            walk.current?.at(letter ? { view: "master", letter } : { view: "masters" })
          },
          onSpread: (i) => {
            walk.current?.at({ view: "spread", mode: "design", spread: i })
          },
        }
      : undefined
    return { start, masters }
  })
  return (
    <Own>
      <MastersEdit start={first.start} walk={first.masters} />
    </Own>
  )
}

/** Under no walk: the stage demos inside keep their own state as on their pages. */
function Own({ children }: { children: ReactNode }) {
  return <WalkContext.Provider value={null}>{children}</WalkContext.Provider>
}
