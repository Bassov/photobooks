import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { UNDO_KEY } from '../../kit'
import { clearToasts, editorToasts, say, take } from './toasts'

afterEach(() => {
  clearToasts()
  vi.useRealTimers()
})

const standing = () =>
  editorToasts.visible.map(({ key, text, more, mark, action }) => ({
    key,
    text,
    more,
    mark,
    action: action?.label,
  }))

describe('editor toasts', () => {
  it('a new toast replaces the standing one', () => {
    say({ key: 'a', text: 'One' })
    say({ key: 'b', text: 'Two' })
    expect(standing()).toEqual([
      {
        key: 'b',
        text: 'Two',
        more: undefined,
        mark: undefined,
        action: undefined,
      },
    ])
  })

  it('the same key updates its words', () => {
    say({ key: 'a', text: 'One' })
    say({ key: 'a', text: 'One again' })
    expect(standing().map((t) => t.text)).toEqual(['One again'])
  })

  it('an Undo toast takes the step back when used', () => {
    const undo = vi.fn()
    say({ key: 'placed', text: 'Placed 3 photos', undo })
    expect(standing()[0]?.action).toBe('Undo')
    editorToasts.act('undo')
    expect(undo).toHaveBeenCalledOnce()
    expect(standing()).toEqual([])
  })

  it('a second Undo toast takes the first one’s place, in the same row', () => {
    say({ key: 'placed', text: 'Placed 3 photos', undo: vi.fn() })
    const first = editorToasts.visible[0]?.id
    say({ key: 'removed', text: 'Removed 2 photos', undo: vi.fn() })
    expect(editorToasts.visible).toHaveLength(1)
    expect(editorToasts.visible[0]).toMatchObject({
      key: 'undo',
      text: 'Removed 2 photos',
      replaces: first,
    })
  })

  it('carries a mark, a second line and an action with its own word', () => {
    const show = vi.fn()
    say({
      key: 'check',
      text: '2 pages need a look',
      more: 'Low resolution',
      mark: 'triangle',
      action: { label: 'Show', onAction: show },
    })
    expect(standing()).toEqual([
      {
        key: 'check',
        text: '2 pages need a look',
        more: 'Low resolution',
        mark: 'triangle',
        action: 'Show',
      },
    ])
    editorToasts.act('check')
    expect(show).toHaveBeenCalledOnce()
  })

  it('a toast with an action stays until taken away; one without leaves', () => {
    vi.useFakeTimers()
    say({
      key: 'k',
      text: 'Kept',
      action: { label: 'Show', onAction: vi.fn() },
    })
    vi.advanceTimersByTime(60_000)
    expect(standing().map((t) => t.key)).toEqual(['k'])
    take('k')
    expect(standing()).toEqual([])

    say({ key: 'tick', text: 'Saved', mark: 'tick' })
    vi.advanceTimersByTime(editorToasts.timeout)
    expect(standing()).toEqual([])
  })
})

describe('a toast of a book step', () => {
  const ids = () => getBookStoreSnapshot().book.spreads.map((s) => s.id)

  beforeEach(() => {
    resetBookStore({
      book: makeBook({
        spreads: ['a', 'b', 'c'].map((id) => makeSpread({ id, frames: [] })),
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    // an earlier step the toast does not tell of
    dispatchBookOp({ type: 'moveSpread', spreadId: 'a', toIndex: 1 })
  })

  const deleteC = () => {
    dispatchBookOp({ type: 'removeSpread', spreadId: 'c' })
    say({ key: 'deleted', text: 'Spread deleted', undoStep: true })
  }

  it('takes back its own step', () => {
    deleteC()
    expect(standing()[0]?.action).toBe('Undo')
    editorToasts.act(UNDO_KEY)
    expect(ids()).toEqual(['b', 'a', 'c'])
    expect(standing()).toEqual([])
  })

  it('goes once its step is undone elsewhere, and leaves the earlier step alone', () => {
    deleteC()
    const action = editorToasts.visible[0]?.action
    undoBook()
    expect(ids()).toEqual(['b', 'a', 'c'])
    expect(standing()).toEqual([])
    // a stale button does nothing
    action?.onAction?.()
    expect(ids()).toEqual(['b', 'a', 'c'])
  })

  it('goes once another step comes after it', () => {
    deleteC()
    const action = editorToasts.visible[0]?.action
    dispatchBookOp({ type: 'moveSpread', spreadId: 'a', toIndex: 0 })
    expect(standing()).toEqual([])
    action?.onAction?.()
    expect(ids()).toEqual(['a', 'b'])
  })

  it('stays while later ops join its step', () => {
    dispatchBookOp({ type: 'setTitle', title: 'T' })
    say({ key: 'title', text: 'Renamed', undoStep: true })
    dispatchBookOp({ type: 'setTitle', title: 'Tr' })
    expect(standing()).toHaveLength(1)
    editorToasts.act(UNDO_KEY)
    expect(getBookStoreSnapshot().book.title).not.toBe('Tr')
  })

  it('has no Undo when there is no step to take back', () => {
    resetBookStore({
      book: makeBook({ spreads: [makeSpread({ id: 'a', frames: [] })] }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    say({ key: 'note', text: 'Nothing', undoStep: true })
    expect(standing()).toEqual([
      {
        key: 'note',
        text: 'Nothing',
        more: undefined,
        mark: undefined,
        action: undefined,
      },
    ])
  })

  it('a newer toast or leaving the editor ends the watch of the older one', () => {
    deleteC()
    say({ key: 'plain', text: 'Saved' })
    undoBook()
    expect(standing().map((t) => t.key)).toEqual(['plain'])
    deleteC()
    take(UNDO_KEY)
    expect(standing()).toEqual([])
    deleteC()
    clearToasts()
    undoBook()
    expect(standing()).toEqual([])
  })
})
