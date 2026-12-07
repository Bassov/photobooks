import { type ComponentType, useCallback, useMemo, useState } from "react"
import type { BookStart } from "../../book/demo/BookDemo"
import { MasterSurface } from "../MasterSurface/MasterSurface"
import { FIRST, type MastersBook } from "./masterOps"
import { type Opener, tagDemo } from "./TagDemo"

/** The master open as the scenario starts (ME01 A, ME02 B), as if opened from the row. */
export interface EditDemoStart {
  edit?: string
}

interface Open {
  letter: string
  book: MastersBook
  from: Opener
}

/** A scenario's demo (rd-masters M8, Spec 4.4): the whole book in Design with the live Masters row and tags, where a
 *  master of the row (a click, Enter) or a tag's `Edit master A` opens that master on the table (`MasterSurface`);
 *  `Done` and Esc go back to the opener with the keyboard's focus on it, the top bar's `Whole book` to the whole
 *  book. The book's state (names, tags, the default) goes along both ways. */
export function editDemo({ edit }: EditDemoStart = {}): ComponentType<{ start: BookStart }> {
  const Book = tagDemo({ row: true })
  return function EditDemo({ start }: { start: BookStart }) {
    const [open, setOpen] = useState<Open | null>(() => (edit ? { letter: edit, book: FIRST, from: { row: edit } } : null))
    // the book and the opener the whole book comes back to (null: as the scenario opened it)
    const [back, setBack] = useState<{ book: MastersBook; from?: Opener } | undefined>(undefined)
    const [returns, setReturns] = useState(0)

    const onEdit = useCallback((letter: string, book: MastersBook, from: Opener) => {
      setOpen({ letter, book, from })
    }, [])
    /** Back to the whole book with the book as it stands; `Done` and Esc give the opener its focus again. */
    const leave = useCallback(
      (focus: boolean) => {
        if (!open) return
        setBack({ book: open.book, from: focus ? open.from : undefined })
        setOpen(null)
        setReturns((n) => n + 1)
      },
      [open],
    )
    const onDone = useCallback(() => {
      leave(true)
    }, [leave])
    const onWholeBook = useCallback(() => {
      leave(false)
    }, [leave])
    const used = useMemo(() => (open ? open.book.of.filter((l) => l === open.letter).length : 0), [open])

    if (!open) return <Book key={returns} start={start} onEdit={onEdit} back={back} />
    return (
      <MasterSurface
        masters={open.book.list}
        master={open.letter}
        used={used}
        onMaster={(letter) => {
          setOpen({ ...open, letter })
        }}
        onDone={onDone}
        onWholeBook={onWholeBook}
      />
    )
  }
}
