import { type ComponentType, type CSSProperties, useCallback, useEffect, useRef, useState } from "react"
import { FOCUS } from "../../book/demo/book"
import type { BookStart } from "../../book/demo/BookDemo"
import { editDemo, MasterEditor, type Open } from "./EditDemo"
import { FIRST, type MastersBook } from "./masterOps"
import { tagsOf } from "./state"

/* A master opened from a spread (rd-masters M236; Spec 4.4, hand-off 4.4): the Spread panel's `Edit master` opens
   the spread's master on the table (`MasterEditor`: the band, the master's panel). `Done` and Esc go back to this
   spread as it was left (the spread stays mounted, out of sight, so its pager, inspector and changes stand) with
   `Edit master` focused again; the top bar's `Whole book` goes to the whole book in Design (the live tags and row
   of `editDemo`). The book's masters (a rename, a grid) go along from one opening to the next. Kit only. */

/** What the host gives the spread's demo: `Edit master` pressed with the spread's master. */
export interface SpreadHostProps {
  onEdit: (letter: string) => void
}

/** The whole book `Whole book` goes to: Design, the live row and tags (rd-masters M2, M6). */
const WHOLE: BookStart = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() }
const WholeBook = editDemo()

/** The spread out of sight while its master is open: it keeps its state and its DOM (first in the page, so its own
 *  look-ups find it), the master's surface stands alone. */
const AWAY: CSSProperties = { display: "none" }

/** The `Edit master` button of the spread's inspector, to give it the keyboard back. */
function editButton(root: HTMLElement | null): HTMLElement | undefined {
  const buttons = root?.querySelectorAll<HTMLElement>(".pk-frame-insp button") ?? []
  return [...buttons].find((b) => b.textContent === "Edit master")
}

/** `opened`: the master open as the scenario starts, as if `Edit master` had been pressed (MI17). */
export function openFromSpread(
  Spread: ComponentType<SpreadHostProps>,
  opened?: string,
): ComponentType<{ start: BookStart }> {
  return function OpenFromSpread() {
    const [book, setBook] = useState<MastersBook>(FIRST)
    const [open, setOpen] = useState<Open | null>(() =>
      opened ? { letter: opened, book: FIRST, from: { row: opened } } : null,
    )
    const [whole, setWhole] = useState(false)
    const [returns, setReturns] = useState(0)
    const root = useRef<HTMLDivElement>(null)

    useEffect(() => {
      if (returns > 0) editButton(root.current)?.focus()
    }, [returns])

    const onEdit = useCallback(
      (letter: string) => {
        setOpen({ letter, book, from: { row: letter } })
      },
      [book],
    )
    const leave = (toBook: boolean) => {
      if (!open) return
      setBook(open.book)
      setOpen(null)
      if (toBook) setWhole(true)
      else setReturns((n) => n + 1)
    }

    if (whole) return <WholeBook start={WHOLE} />
    const used = open ? open.book.of.filter((l) => l === open.letter).length : 0
    return (
      <>
        <div ref={root} className="pk-master-book" style={open ? AWAY : undefined}>
          <Spread onEdit={onEdit} />
        </div>
        {open ? (
          <MasterEditor
            open={open}
            setOpen={setOpen}
            used={used}
            onDone={() => {
              leave(false)
            }}
            onWholeBook={() => {
              leave(true)
            }}
          />
        ) : null}
      </>
    )
  }
}
