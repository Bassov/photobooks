import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react"
import type { BookStart } from "../../book/demo/BookDemo"
import { SessionPreview } from "../../book/demo/SessionPreview"
import { PreviewHost } from "../../frame/Preview/PreviewHost"
import { type BarJoins, BarJoinsContext } from "../../frame/TopBar/barJoins"
import type { PreviewBookHandle } from "../../shelf/PreviewBook/PreviewBook"
import { FOCUS } from "../../book/demo/book"
import { masterAt } from "../../book/demo/paper"
import { type DesignBook, DesignDemo } from "../../design/demo/DesignDemo"
import { EditMasterContext } from "../../design/demo/editMaster"
import { ALL_VIEWS, type DesignLeft } from "../../design/demo/state"
import { editDemo, type MastersWalk } from "../../masters/demo/EditDemo"
import { openFromSpread, type SpreadHostProps } from "../../masters/demo/OpenFromSpread"
import { FIRST } from "../../masters/demo/masterOps"
import { DEFAULT_MASTER } from "../../masters/demo/masters"
import { tagsOf } from "../../masters/demo/state"
import { designSpreadOf, madeSpreadOf, type OpenBook, paperBookOf } from "../book"
import { getSession, type Session } from "../session"
import { type Walk, useWalk, WalkContext } from "../walk"

/* Design and Masters in the demo's walk (Designer spec rd-demo 4.1, 4.5, X8; rd-demo-1 4.7): both open on the
   session's book and give it back through the walk's `keepBook` and `at`. Their own stage demos run under no walk,
   so the rd-book frame rd-masters' whole book holds keeps its own state as on its page; their top bar reaches the
   walk through its joins (`BarJoinsContext`: `‹ Books`, Settings, Finish, Preview, the mode switch; rd-demo 4.3, 4.5). */

type WalkRef = RefObject<Walk | null>

/** The walk as it now stands (a new one comes with every change of the session; the parts' callbacks are made once). */
function useWalkRef(): WalkRef {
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
    return frames
      ? madeSpreadOf(spread, i, frames, left.angles[i] ?? {}, left.styles[i] ?? {}, left.crops?.[i] ?? {})
      : spread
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
  // Preview shows the spreads as Design now has them: given back, Design stays on its spread
  const [joins] = useState<BarJoins>(() => ({
    ...joinsOf(walk),
    preview: (leave) => {
      stay(walk, leave)
    },
  }))
  // the demo's Design starts with Rulers on (demo-behaviour 3.4): a guide is pulled out of a ruler; the feature
  // pages, the stills and Masters keep DEFAULT_VIEWS. The Spread panel's `Edit master` opens the spread's master on
  // the table (`openFromSpread`: Design stays mounted out of sight, `Done` or Esc come back to it as it was left)
  const [Host] = useState(() =>
    openFromSpread(function DesignHost({ onEdit }: SpreadHostProps) {
      return (
        <EditMasterContext.Provider value={onEdit}>
          <DesignDemo start={{ spread, views: ALL_VIEWS }} book={book} />
        </EditMasterContext.Provider>
      )
    }),
  )
  return (
    <Own s={s} joins={joins}>
      <Host start={{ mode: "design", view: "spread", spread }} />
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
  // the mode switch of the whole book in Design: Arrange is the whole book in Arrange; of a master (kept by `leave`):
  // the first spread that takes it, in Arrange (the whole book when none does), as the master's own bar has it
  const [joins] = useState<BarJoins>(() => ({
    ...joinsOf(walk),
    mode: (m, leave) => {
      if (m !== "arrange") return
      const here = getSession().at
      leave()
      const spread = here.view === "master" ? (getSession().open?.masters.indexOf(here.letter) ?? -1) : -1
      walk.current?.at(spread >= 0 ? { view: "spread", mode: "arrange", spread } : { view: "book" })
    },
  }))
  return (
    <Own s={s} joins={joins}>
      <MastersEdit start={first.start} walk={first.masters} />
    </Own>
  )
}

/** Leave the place by the bar's own way back (its changes given to the book) and stand where it stood. */
const stay = (walk: WalkRef, leave: () => void) => {
  const here = getSession().at
  leave()
  walk.current?.at(here)
}

/** The top bar's joins of a place under no walk (rd-demo 4.3, 4.5): `‹ Books`, `…` › `Settings` and `Finish` give
 *  the place's changes back first; Settings' way back and the sheet's Close return to the place. */
const joinsOf = (walk: WalkRef): BarJoins => ({
  toBooks: (leave) => {
    leave()
    walk.current?.toBooks()
  },
  toSettings: (leave) => {
    stay(walk, leave)
    walk.current?.toSettings("Library", "book")
  },
  finish: (leave) => {
    stay(walk, leave)
    walk.current?.finish(true)
  },
})

/** Under no walk: the stage demos inside keep their own state as on their pages; the top bar's joins and Preview
 *  (the session's book, as `BookDemo` has it under a walk) are the walk's. */
function Own({ s, joins, children }: { s: Session; joins: BarJoins; children: ReactNode }) {
  const preview = useRef<PreviewBookHandle>(null)
  return (
    <BarJoinsContext.Provider value={joins}>
      <PreviewHost
        title={s.open?.title ?? ""}
        book={<SessionPreview open={s.open} ref={preview} />}
        onOpenBook={() => preview.current?.open()}
      >
        <WalkContext.Provider value={null}>{children}</WalkContext.Provider>
      </PreviewHost>
    </BarJoinsContext.Provider>
  )
}
