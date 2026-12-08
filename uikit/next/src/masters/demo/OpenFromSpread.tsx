import {
  type ComponentType,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import { FOCUS } from "../../book/demo/book"
import type { BookStart } from "../../book/demo/BookDemo"
import { editDemo, MasterEditor, type Open } from "./EditDemo"
import type { Master } from "./masters"
import { FIRST, type MastersBook } from "./masterOps"
import { tagsOf } from "./state"

/* A master opened from a spread (rd-masters M236; Spec 4.4, hand-off 4.4): the Spread panel's `Edit master` opens
   the spread's master on the table (`MasterEditor`: the band, the master's panel). `Done` and Esc go back to this
   spread as it was left (the spread stays mounted, out of sight, so its pager, inspector and changes stand) with
   `Edit master` focused again; the top bar's `Whole book` goes to the whole book in Design (the live tags and row
   of `editDemo`). One book holds the masters (M238): what the master's panel changes (a name, a grid, its page
   numbers) shows at once in the spread's Master select and, after `Whole book`, in the row and the tags; the
   spread's own pick of a master is the book's too, so the band counts the spreads that take it. Kit only. */

/** What the host gives the spread's demo: the book's masters, the spread's master picked, `Edit master` pressed. */
export interface SpreadHostProps {
  masters: readonly Master[]
  /** The spread took another master (or None): the book's too. */
  onMaster: (letter: string | null) => void
  onEdit: (letter: string) => void
}

/** The whole book `Whole book` goes to: Design, the live row and tags (rd-masters M2, M6). */
const WHOLE: BookStart = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() }
const WholeBook = editDemo()
/** The spread the demo shows (pages 7–8), by its index in the book. */
const AT = FOCUS

/** The spread out of sight while its master is open: it keeps its state and its DOM (first in the page, so its own
 *  look-ups find it), the master's surface stands alone. */
const AWAY: CSSProperties = { display: "none" }

/** The `Edit master` button of the spread's inspector, to give it the keyboard back. */
function editButton(root: HTMLElement | null): HTMLElement | undefined {
  const buttons = root?.querySelectorAll<HTMLElement>(".pk-frame-insp button") ?? []
  return [...buttons].find((b) => b.textContent === "Edit master")
}

/** The book and the master open on it: one state, so the master's changes are the book's (M238). */
interface Held {
  book: MastersBook
  open: Omit<Open, "book"> | null
}

/** `opened`: the master open as the scenario starts, as if `Edit master` had been pressed (MI17). */
export function openFromSpread(
  Spread: ComponentType<SpreadHostProps>,
  opened?: string,
): ComponentType<{ start: BookStart }> {
  return function OpenFromSpread() {
    const [held, setHeld] = useState<Held>(() => ({
      book: FIRST,
      open: opened ? { letter: opened, from: { row: opened } } : null,
    }))
    const [whole, setWhole] = useState(false)
    const [returns, setReturns] = useState(0)
    const root = useRef<HTMLDivElement>(null)
    const { book } = held
    const open: Open | null = held.open ? { ...held.open, book } : null

    useEffect(() => {
      if (returns > 0) editButton(root.current)?.focus()
    }, [returns])

    // the master editor's setter: its book is this one
    const setOpen = useCallback<Dispatch<SetStateAction<Open | null>>>((next) => {
      setHeld((h) => {
        const was = h.open ? { ...h.open, book: h.book } : null
        const v = typeof next === "function" ? next(was) : next
        if (!v) return { ...h, open: null }
        const { book: b, ...rest } = v
        return { book: b, open: rest }
      })
    }, [])
    const onEdit = useCallback((letter: string) => {
      setHeld((h) => ({ ...h, open: { letter, from: { row: letter } } }))
    }, [])
    const onMaster = useCallback((letter: string | null) => {
      setHeld((h) =>
        h.book.of[AT] === letter ? h : { ...h, book: { ...h.book, of: h.book.of.map((l, i) => (i === AT ? letter : l)) } },
      )
    }, [])
    const leave = (toBook: boolean) => {
      if (!open) return
      setOpen(null)
      if (toBook) setWhole(true)
      else setReturns((n) => n + 1)
    }

    if (whole) return <WholeBook start={WHOLE} book={book} />
    const used = open ? book.of.filter((l) => l === open.letter).length : 0
    return (
      <>
        <div ref={root} className="pk-master-book" style={open ? AWAY : undefined}>
          <Spread masters={book.list} onMaster={onMaster} onEdit={onEdit} />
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
