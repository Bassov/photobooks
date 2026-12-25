import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp, type Spread } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from '../../../editor/bookStore'
import { clearToasts, editorToasts, say } from '../state/toasts'
import { masterOf } from './mastersModel'
import { applyMaster, copiesOf } from './useApplyMaster'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book
const spread = (id: string) => {
  const found = book().spreads.find((s) => s.id === id)
  if (found === undefined) throw new Error(`no spread ${id}`)
  return found
}
const letterOf = (id: string) => masterOf(book(), spread(id))
const toasts = () => editorToasts.visible.map((t) => t.text)

/** Two changed frames, one changed guide and one hidden item of master A. */
const CHANGED: Spread['parentOverrides'] = {
  frames: [
    { ...makeFrame({ id: 'c1' }), overridesId: 'm1' },
    { ...makeFrame({ id: 'c2' }), overridesId: 'm2' },
  ],
  guides: [
    { id: 'g1', orientation: 'vertical', offsetMm: 30, overridesId: 'mg1' },
  ],
  hiddenIds: ['m3'],
}

/** Masters A (default) and B; spreads 1–4, spread 3 (pages 4–5) with copies of A's items. */
function seed(): void {
  const masters = run(
    makeBook({
      spreads: ['s1', 's2', 's3', 's3'].map((id) =>
        makeSpread({ id, frames: [] }),
      ),
    }),
    { type: 'addParent', id: 'parent-1', letter: true },
    { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
    { type: 'setDefaultParent', parentId: 'parent-1' },
  )
  resetBookStore({
    // the copies come after the default: a new default keeps a spread's earlier copies as its own
    book: {
      ...masters,
      spreads: masters.spreads.map((s) =>
        s.id === 's3' ? { ...s, parentOverrides: CHANGED } : s,
      ),
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  seed()
})

afterEach(() => {
  clearToasts()
})

describe('copiesOf', () => {
  it('counts changed frames and guides, not hidden items', () => {
    expect(copiesOf(book(), spread('s1'))).toBe(0)
    expect(copiesOf(book(), spread('s3'))).toBe(3)
  })
})

describe('applyMaster', () => {
  it('says nothing when the spread had nothing changed', () => {
    applyMaster('s2', 'B')
    expect(letterOf('s2')).toBe('B')
    expect(toasts()).toEqual([])
    applyMaster('s2', null)
    expect(letterOf('s2')).toBeNull()
    expect(toasts()).toEqual([])
  })

  it('keeps the changed items as the spread’s own, says so, and Undo brings the master back', () => {
    applyMaster('s3', 'B')
    expect(letterOf('s3')).toBe('B')
    const own = spread('s3')
    expect(own.parentOverrides).toBeUndefined()
    expect(own.frames.map((f) => f.id)).toEqual(['c1', 'c2'])
    const toast = editorToasts.visible[0]
    expect(toast?.text).toBe(
      'Pages 4–5 use master B. 3 changed items stay as the spread’s own',
    )
    expect(toast?.action?.label).toBe('Undo')
    toast?.action?.onAction?.()
    expect(letterOf('s3')).toBe('A')
    expect(copiesOf(book(), spread('s3'))).toBe(3)
  })

  it('says `use no master` for None', () => {
    applyMaster('s3', null)
    expect(toasts()).toEqual([
      'Pages 4–5 use no master. 3 changed items stay as the spread’s own',
    ])
  })

  it('changes nothing for the master the spread has, an unknown master or spread', () => {
    const before = book()
    applyMaster('s3', 'A')
    applyMaster('s3', 'Q')
    applyMaster('nope', 'B')
    expect(book()).toBe(before)
    expect(toasts()).toEqual([])
  })

  it('takes the spread’s standing toast away at its next change that keeps nothing', () => {
    applyMaster('s3', 'B')
    expect(toasts()).toHaveLength(1)
    applyMaster('s3', 'A')
    expect(toasts()).toEqual([])
  })

  it('still takes the spread’s toast away after another spread changed in between', () => {
    applyMaster('s3', 'B')
    expect(toasts()).toHaveLength(1)
    // another step came after the toast's: its Undo would no longer take back what it tells of
    applyMaster('s2', 'B')
    expect(toasts()).toEqual([])
    applyMaster('s3', 'A')
    expect(toasts()).toEqual([])
  })

  it('leaves another spread’s toast and any other toast standing', () => {
    applyMaster('s3', 'B')
    expect(toasts()).toHaveLength(1)
    say({ key: 'other', text: 'Something else', undo: () => undefined })
    applyMaster('s3', 'A')
    expect(toasts()).toEqual(['Something else'])
  })
})
