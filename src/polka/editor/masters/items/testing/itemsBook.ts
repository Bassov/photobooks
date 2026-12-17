import { applyBookOp, type Book, type BookOp } from '../../../../../core'
import { makeBook, makeSpread } from '../../../../../core/testing/fixtures'

export const run = (book: Book, ...ops: BookOp[]): Book =>
  ops.reduce(applyBookOp, book)

/** The running head's box, spread mm (the right page). */
export const HEAD = { x: 220, y: 10, width: 60, height: 8 }
/** The note's box, spread mm (the left page). */
export const NOTE = { x: 20, y: 100, width: 50, height: 10 }

/** Four spreads 400 × 150 (`s1` … `s4`); master A (`parent-1`, the default) with a running head (`head`, the live
 *  part `Title` alone) on the right page, a note (`note`) on the left and page numbers outside. */
export function masterBook(): Book {
  const book = run(
    makeBook({
      spreads: ['s1', 's2', 's3', 's4'].map((id) =>
        makeSpread({ id, frames: [] }),
      ),
      settings: { trim: { widthMm: 200, heightMm: 150 } },
    }),
    { type: 'addParent', id: 'parent-1' },
    { type: 'setDefaultParent', parentId: 'parent-1' },
    { type: 'addTextFrame', spreadId: 'parent-1', rect: HEAD, id: 'head' },
    { type: 'addTextFrame', spreadId: 'parent-1', rect: NOTE, id: 'note' },
    { type: 'editText', spreadId: 'parent-1', frameId: 'note', text: 'Notes' },
    { type: 'setParentPageNumbers', parentId: 'parent-1', position: 'outer' },
  )
  // the head's words are the live part `Title` alone (no op makes a master's text live today)
  return {
    ...book,
    parents: (book.parents ?? []).map((p) => ({
      ...p,
      frames: p.frames.map((f) =>
        f.id === 'head'
          ? { ...f, content: { type: 'template', template: ' {title} ' } }
          : f,
      ),
    })),
  }
}
