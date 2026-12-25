import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { isTypingWaiting, TYPING_IDLE_MS } from '../../editor/typingDraft'
import type { Cover } from '../kitCover'
import { coverOf } from './coverModel'
import { lightText, textOf, useCoverText, withText } from './useCoverText'

const NO_PICTURE = { src: undefined, missing: false }

function seed(edit: (book: Book) => Book = (b) => b): void {
  let book = makeBook()
  book = applyBookOp(book, {
    type: 'setCoverText',
    panel: 'front',
    text: 'Islands',
  })
  book = applyBookOp(book, {
    type: 'setCoverText',
    panel: 'back',
    text: 'Ten days',
  })
  resetBookStore({
    book: edit(book),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const book = () => getBookStoreSnapshot().book
const texts = () => {
  const { front, back, spine } = book().cover
  return { front: front.text, back: back.text, spine: spine.text }
}

/** The hook on the store's book, drawn again whenever the test re-renders it. */
function mount() {
  return renderHook(() => useCoverText(coverOf(book(), NO_PICTURE)))
}

describe('useCoverText', () => {
  beforeEach(() => {
    seed()
  })
  afterEach(() => {
    resetBookStore()
  })

  it('at rest: no place typed, the cover as the book has it', () => {
    const { result } = mount()
    expect(result.current.typing).toBeNull()
    expect(result.current.shown.title).toBe('Islands')
    for (const place of ['title', 'back', 'spine'] as const) {
      expect(result.current.stateOf(place).typing).toBe(false)
    }
  })

  it('typed: the draft drawn in its place on one line; leaving keeps it trimmed as one Edit cover text step', () => {
    const { result, rerender } = mount()
    act(() => {
      result.current.stateOf('title').onBegin()
    })
    expect(result.current.typing).toBe('title')
    expect(result.current.stateOf('title').typing).toBe(true)
    expect(result.current.stateOf('back').typing).toBe(false)
    act(() => {
      result.current.stateOf('title').onDraft('Isla')
    })
    act(() => {
      result.current.stateOf('title').onDraft('Island\nhops ')
    })
    expect(result.current.shown.title).toBe('Island hops ')
    // nothing reaches the book while typing
    expect(texts().front).toBe('Islands')
    expect(getHistorySnapshot().canUndo).toBe(false)
    act(() => {
      result.current.keep()
    })
    rerender()
    expect(result.current.typing).toBeNull()
    expect(texts().front).toBe('Island hops')
    expect(getHistorySnapshot().undoLabel).toBe('Edit cover text')
    act(() => {
      undoBook()
    })
    expect(texts().front).toBe('Islands')
    expect(getHistorySnapshot().canUndo).toBe(false)
  })

  it('a draft reaches the book a moment after the last key, in the step the keep closes; Esc after it takes it back', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const { result, rerender } = mount()
      act(() => {
        result.current.stateOf('title').onBegin()
      })
      act(() => {
        result.current.stateOf('title').onDraft('Sea ')
      })
      expect(texts().front).toBe('Islands')
      expect(isTypingWaiting()).toBe(true)
      act(() => {
        vi.advanceTimersByTime(TYPING_IDLE_MS)
      })
      expect(texts().front).toBe('Sea')
      expect(isTypingWaiting()).toBe(false)
      // the drawn draft keeps its letters
      expect(result.current.shown.title).toBe('Sea ')
      act(() => {
        result.current.stateOf('title').onDraft('Sea days')
      })
      act(() => {
        result.current.keep()
      })
      rerender()
      expect(texts().front).toBe('Sea days')
      act(() => {
        undoBook()
      })
      expect(texts().front).toBe('Islands')
      expect(getHistorySnapshot().canUndo).toBe(false)

      act(() => {
        result.current.stateOf('back').onBegin()
      })
      act(() => {
        result.current.stateOf('back').onDraft('Gone')
      })
      act(() => {
        vi.advanceTimersByTime(TYPING_IDLE_MS)
      })
      expect(texts().back).toBe('Gone')
      act(() => {
        result.current.restore()
      })
      expect(texts().back).toBe('Ten days')
      expect(getHistorySnapshot().redoLabel).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('leaving the screen while typing keeps the draft', () => {
    const { result, unmount } = mount()
    act(() => {
      result.current.stateOf('back').onBegin()
    })
    act(() => {
      result.current.stateOf('back').onDraft('Kept on leave')
    })
    unmount()
    expect(texts().back).toBe('Kept on leave')
  })

  it('two sessions on one place are two steps', () => {
    const { result, rerender } = mount()
    for (const words of ['Ten days north', 'Ten days south']) {
      act(() => {
        result.current.stateOf('back').onBegin()
      })
      act(() => {
        result.current.stateOf('back').onDraft(words)
      })
      act(() => {
        result.current.keep()
      })
      rerender()
    }
    expect(texts().back).toBe('Ten days south')
    act(() => {
      undoBook()
    })
    expect(texts().back).toBe('Ten days north')
    act(() => {
      undoBook()
    })
    expect(texts().back).toBe('Ten days')
  })

  it('Esc brings the old words back and records nothing; an unchanged text records nothing', () => {
    const { result } = mount()
    act(() => {
      result.current.stateOf('back').onBegin()
    })
    act(() => {
      result.current.stateOf('back').onDraft('Gone')
    })
    act(() => {
      result.current.restore()
    })
    expect(result.current.typing).toBeNull()
    expect(result.current.shown.back).toBe('Ten days')
    act(() => {
      result.current.stateOf('back').onBegin()
    })
    act(() => {
      result.current.keep(' Ten days ')
    })
    expect(texts().back).toBe('Ten days')
    expect(getHistorySnapshot().canUndo).toBe(false)
    // a keep with no place typed does nothing
    act(() => {
      result.current.keep('Other')
    })
    expect(texts().back).toBe('Ten days')
  })

  it('the spine starts from its own text and keeps the field text into the spine panel', () => {
    seed((b) =>
      applyBookOp(b, { type: 'setCoverText', panel: 'spine', text: 'Isl' }),
    )
    const { result } = mount()
    act(() => {
      result.current.stateOf('spine').onBegin()
    })
    expect(result.current.shown.spine).toBe('Isl')
    act(() => {
      result.current.stateOf('spine').onDraft('Isles')
    })
    expect(result.current.shown.spine).toBe('Isles')
    act(() => {
      result.current.keep('Islands 2024')
    })
    expect(texts()).toEqual({
      front: 'Islands',
      back: 'Ten days',
      spine: 'Islands 2024',
    })
  })
})

describe('the text places, pure', () => {
  const cover = (patch: Partial<Cover>): Cover => ({
    ...coverOf(makeBook(), NO_PICTURE),
    ...patch,
  })

  it('textOf: the spine follows the title until it has its own', () => {
    const { spine, ...follows } = cover({ title: 'T', spine: 'own' })
    expect(spine).toBe('own')
    expect(textOf(follows, 'spine')).toBe('T')
    expect(textOf(cover({ spine: 'S' }), 'spine')).toBe('S')
    expect(textOf(cover({ back: 'B' }), 'back')).toBe('B')
  })

  it('withText sets one place', () => {
    const c = cover({ title: 'T', back: 'B', spine: 'S' })
    expect(withText(c, 'title', 'x')).toMatchObject({
      title: 'x',
      back: 'B',
      spine: 'S',
    })
    expect(withText(c, 'back', 'x')).toMatchObject({
      title: 'T',
      back: 'x',
      spine: 'S',
    })
    expect(withText(c, 'spine', 'x')).toMatchObject({
      title: 'T',
      back: 'B',
      spine: 'x',
    })
  })

  it('lightText: the back and the spine by the cloth; the title on cloth by the cloth, on the band never, on a photo by its tone', () => {
    const dark = '#1d1d1f'
    const pale = '#eee6df'
    expect(lightText(cover({ colour: dark }), 'back')).toBe(true)
    expect(lightText(cover({ colour: dark }), 'spine')).toBe(true)
    expect(lightText(cover({ colour: pale }), 'back')).toBe(false)
    expect(lightText(cover({ design: 'B', colour: dark }), 'title')).toBe(true)
    expect(lightText(cover({ design: 'C', colour: pale }), 'title')).toBe(false)
    expect(lightText(cover({ design: 'D', colour: dark }), 'title')).toBe(false)
    // a bare place's title is ink; a photo's white title is light
    const { photoState, ...photo } = cover({ design: 'A', colour: pale })
    expect(photoState).toBe('none')
    expect(lightText({ ...photo, photoState: 'none' }, 'title')).toBe(false)
    expect(lightText(photo, 'title')).toBe(true)
    // the back follows the cloth on every design; a cloth title too; the band's title never, even over a photo
    expect(lightText({ ...photo, colour: dark }, 'back')).toBe(true)
    expect(lightText({ ...photo, design: 'C', colour: dark }, 'title')).toBe(
      true,
    )
    expect(lightText({ ...photo, design: 'D' }, 'title')).toBe(false)
    expect(
      lightText(
        { ...photo, photo: { ...photo.photo, onPhoto: 'ink' } },
        'title',
      ),
    ).toBe(false)
  })
})
