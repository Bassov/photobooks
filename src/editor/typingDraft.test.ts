import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
} from './bookStore'
import {
  flushTyping,
  isTypingWaiting,
  openTypingDraft,
  resetTypingForTests,
  subscribeTyping,
  takeBackTyping,
  TYPING_IDLE_MS,
  useTypingDraft,
} from './typingDraft'

const title = () => getBookStoreSnapshot().book.title

/** A typing's write: the book's title under one history key. */
const titled = (text: string) => () => {
  dispatchBookOp({ type: 'setTitle', title: text }, 'typing')
}

describe('typingDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetBookStore({
      book: { ...makeBook(), title: 'Old' },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  afterEach(() => {
    resetTypingForTests()
    resetBookStore()
    vi.useRealTimers()
  })

  it('writes the newest text a moment after the last key, once', () => {
    const draft = openTypingDraft()
    const write = vi.fn()
    draft.type(write)
    vi.advanceTimersByTime(TYPING_IDLE_MS - 1)
    draft.type(titled('Sun'))
    vi.advanceTimersByTime(TYPING_IDLE_MS - 1)
    expect(title()).toBe('Old')
    expect(isTypingWaiting()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(write).not.toHaveBeenCalled()
    expect(title()).toBe('Sun')
    expect(isTypingWaiting()).toBe(false)
    vi.advanceTimersByTime(TYPING_IDLE_MS * 4)
    expect(getHistorySnapshot().undoLabel).toBe('Rename book')
  })

  it('tells its listeners only when waiting starts and ends', () => {
    const listener = vi.fn()
    const off = subscribeTyping(listener)
    const draft = openTypingDraft()
    draft.type(titled('S'))
    draft.type(titled('Su'))
    expect(listener).toHaveBeenCalledTimes(1)
    draft.flush()
    expect(listener).toHaveBeenCalledTimes(2)
    draft.flush()
    expect(listener).toHaveBeenCalledTimes(2)
    off()
    draft.type(titled('Sun'))
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('leaving the page writes every field’s waiting text at once', () => {
    const a = openTypingDraft()
    const b = openTypingDraft()
    const other = vi.fn()
    a.type(titled('Sea'))
    b.type(other)
    flushTyping()
    expect(title()).toBe('Sea')
    expect(other).toHaveBeenCalledTimes(1)
    expect(isTypingWaiting()).toBe(false)
    vi.advanceTimersByTime(TYPING_IDLE_MS)
    expect(other).toHaveBeenCalledTimes(1)
  })

  it('drop writes nothing and says whether a write had landed', () => {
    const draft = openTypingDraft()
    draft.type(titled('Lost'))
    expect(draft.drop()).toBe(false)
    vi.advanceTimersByTime(TYPING_IDLE_MS)
    expect(title()).toBe('Old')
    expect(isTypingWaiting()).toBe(false)
    draft.type(titled('Kept'))
    draft.flush()
    expect(draft.drop()).toBe(true)
    // the next typing starts over
    expect(draft.drop()).toBe(false)
  })

  it('Esc after a write takes the typing’s step back; before one, nothing is recorded', () => {
    const draft = openTypingDraft()
    draft.type(titled('Su'))
    draft.flush()
    draft.type(titled('Sun'))
    vi.advanceTimersByTime(TYPING_IDLE_MS)
    expect(title()).toBe('Sun')
    takeBackTyping(draft, 'typing')
    expect(title()).toBe('Old')
    expect(getHistorySnapshot().undoLabel).toBeNull()
    expect(getHistorySnapshot().redoLabel).toBeNull()

    draft.type(titled('Never'))
    takeBackTyping(draft, 'typing')
    vi.advanceTimersByTime(TYPING_IDLE_MS)
    expect(title()).toBe('Old')
  })

  it('the hook writes what is waiting when its field goes away', () => {
    const { result, unmount } = renderHook(() => useTypingDraft())
    const first = result.current
    act(() => {
      result.current.type(titled('Gone'))
    })
    expect(result.current).toBe(first)
    unmount()
    expect(title()).toBe('Gone')
    expect(isTypingWaiting()).toBe(false)
  })
})
