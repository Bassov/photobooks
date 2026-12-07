import { type ComponentType, createElement, useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { BOOK } from "../../book/demo/book"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { TagMenu } from "../TagMenu/TagMenu"
import { MASTERS, masterOf } from "./masters"
import { type MasterState, START, rowOf } from "./state"

/* The whole book with live tags (rd-masters M6, Spec 4.2): a spread's master changes from its tag's menu; a spread
   with changed items keeps them as its own frames, and the toast counts them with `Undo`. Kit only: the product
   keeps its own (`setSpreadParent` with `keepOverridesAsOwn`). */

/** The index of a spread of the sample book by its pages (`7–8`). */
export const spreadAt = (pages: string) => BOOK.spreads.findIndex((s) => s.pages === pages)

/** The sample's changed items: pages 7–8 have two of master A's items changed (rd-design's sample panel). */
const CHANGED_ON: Readonly<Record<string, number>> = { "7–8": 2 }

/** Hand-off 4.2 with the Spec's Designer decision on the words: the work is kept. */
export function keptSentence(pages: string, letter: string | null, n: number): string {
  const uses = letter ? `use master ${letter}` : "use no master"
  const stays = n === 1 ? "1 changed item stays" : `${String(n)} changed items stay`
  return `Pages ${pages} ${uses}. ${stays} as the spread’s own`
}

interface Book {
  masters: MasterState
  changed: readonly number[]
  own: readonly number[]
}

const FIRST: Book = {
  masters: START,
  changed: BOOK.spreads.map((s) => CHANGED_ON[s.pages] ?? 0),
  own: BOOK.spreads.map(() => 0),
}

export interface TagDemoStart {
  /** The spread whose tag menu is open as the scenario opens (TG03, TG04). */
  open?: number
  /** A master chosen on a spread as the scenario opens, as from its menu (TG05, TG06). */
  pick?: { at: number; master: string | null }
  /** Tags drawn in a state as the scenario opens (TG02). */
  looks?: readonly { at: number; look: "hover" | "focus" }[]
  /** The Masters row above the grid (M2), its counts from this book's state. */
  row?: boolean
}

function at<T>(list: readonly T[], i: number, v: T): T[] {
  return list.map((x, j) => (j === i ? v : x))
}

/** A scenario's demo: rd-book's `BookDemo` with the tags and the row from this book's state. */
export function tagDemo({ open, pick, looks = [], row = false }: TagDemoStart = {}): ComponentType<{ start: BookStart }> {
  return function TagDemo({ start }: { start: BookStart }) {
    const [book, setBook] = useState<Book>(FIRST)
    const [openAt, setOpenAt] = useState(open)
    const [queue] = useState(() => new ToastQueue())
    const trayH = useTrayHeight("design")

    const choose = useCallback(
      (i: number, letter: string | null) => {
        const was = book
        const n = was.changed[i] ?? 0
        setBook({
          masters: at(was.masters, i, letter),
          changed: at(was.changed, i, 0),
          own: at(was.own, i, (was.own[i] ?? 0) + n),
        })
        // a choice says nothing when nothing is lost (hand-off 4.2)
        if (n > 0) {
          queue.add({
            text: keptSentence(BOOK.spreads[i]?.pages ?? "", letter, n),
            action: { label: "Undo", onAction: () => setBook(was) },
          })
        }
      },
      [book, queue],
    )

    // a scenario's choice, once (StrictMode runs effects twice)
    const picked = useRef(false)
    useEffect(() => {
      if (!pick || picked.current) return
      picked.current = true
      choose(pick.at, pick.master)
    }, [choose])

    const tags = useCallback(
      (i: number, pages: string) =>
        createElement(TagMenu, {
          masters: MASTERS,
          master: masterOf(book.masters[i] ?? null),
          pages,
          look: looks.find((l) => l.at === i)?.look,
          changed: book.changed[i],
          own: book.own[i],
          menuOpen: openAt === i,
          onMenuClose: () => setOpenAt(undefined),
          onPick: (letter: string | null) => choose(i, letter),
          // `Edit master A` opens the master: M8 (`MasterSurface`)
        }),
      [book, openAt, choose],
    )
    const above = useMemo(() => (row ? rowOf(book.masters) : start.above), [book.masters, start.above])
    const frame = useMemo(() => ({ ...start, tags, above }), [start, tags, above])
    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.book)}px` } as CSSProperties
    return (
      <>
        <BookDemo start={frame} />
        <ToastRegion queue={queue} style={region} />
      </>
    )
  }
}
