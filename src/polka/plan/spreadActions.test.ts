import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Spread } from '../../core/schema'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { getSpreadIdsSnapshot, resetBookStore } from '../../editor/bookStore'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { SPREAD_DELETED, spreadActions } from './spreadActions'

function seed(count: number): void {
  const spreads: Spread[] = Array.from({ length: count }, (_, i) =>
    makeSpread({ id: `s${String(i)}`, frames: [] }),
  )
  resetBookStore({
    book: makeBook({ spreads }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const ids = () => [...getSpreadIdsSnapshot()]
const toasts = () =>
  editorToasts.visible.map((t) => ({ text: t.text, act: t.action?.label }))

describe('spreadActions', () => {
  beforeEach(() => {
    seed(4)
  })
  afterEach(() => {
    clearToasts()
    resetBookStore()
  })

  it('Add spread after: a new spread right after the cell', () => {
    spreadActions.onAdd(1)
    const after = ids()
    expect(after).toHaveLength(5)
    expect(after.slice(0, 2)).toEqual(['s0', 's1'])
    expect(after.slice(3)).toEqual(['s2', 's3'])
    expect(after[2]).not.toMatch(/^s[0-3]$/)
  })

  it('Duplicate: the copy right after its spread; an unknown index does nothing', () => {
    spreadActions.onDuplicate(2)
    const after = ids()
    expect(after).toHaveLength(5)
    expect(after.slice(0, 3)).toEqual(['s0', 's1', 's2'])
    expect(after[4]).toBe('s3')
    spreadActions.onDuplicate(9)
    expect(ids()).toHaveLength(5)
  })

  it('Delete: the spread goes, the toast says its pages with Undo, which puts it back in place', () => {
    spreadActions.onDelete(1)
    expect(ids()).toEqual(['s0', 's2', 's3'])
    expect(toasts()).toEqual([{ text: 'Pages 2–3 deleted', act: 'Undo' }])
    editorToasts.visible[0]?.action?.onAction?.()
    expect(ids()).toEqual(['s0', 's1', 's2', 's3'])
  })

  it('Delete of a single page says Page', () => {
    spreadActions.onDelete(0)
    expect(toasts()).toEqual([{ text: 'Page 1 deleted', act: 'Undo' }])
  })

  it('the engine keeps the last spread: Delete there and out of range do nothing, no toast', () => {
    seed(1)
    spreadActions.onDelete(0)
    expect(ids()).toEqual(['s0'])
    seed(3)
    spreadActions.onDelete(5)
    expect(ids()).toHaveLength(3)
    expect(toasts()).toEqual([])
  })

  it('one delete toast at a time', () => {
    spreadActions.onDelete(3)
    spreadActions.onDelete(2)
    // three spreads left: the third is the single last page
    expect(editorToasts.visible.map((t) => t.text)).toEqual(['Page 4 deleted'])
    expect(SPREAD_DELETED).toBe('spread-deleted')
  })

  it('Shuffle does nothing yet; Alt arrows move', () => {
    spreadActions.onShuffle(1)
    expect(ids()).toEqual(['s0', 's1', 's2', 's3'])
    expect(spreadActions.onMove?.(1, 1)).toBe('Pages 2–3 moved after 4–5')
  })
})
