import { describe, expect, it, vi } from 'vitest'

import { createFlagStore } from './flagStore'

describe('createFlagStore', () => {
  it('starts at the initial value', () => {
    expect(createFlagStore(true).get()).toBe(true)
    expect(createFlagStore<string | null>(null).get()).toBeNull()
  })

  it('set stores the value and notifies every subscriber', () => {
    const store = createFlagStore(false)
    const a = vi.fn()
    const b = vi.fn()
    store.subscribe(a)
    store.subscribe(b)

    store.set(true)

    expect(store.get()).toBe(true)
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it('set with an equal value stays silent', () => {
    const store = createFlagStore('a')
    const listener = vi.fn()
    store.subscribe(listener)

    store.set('a')

    expect(listener).not.toHaveBeenCalled()
  })

  it('unsubscribe stops notifications for that listener only', () => {
    const store = createFlagStore(0)
    const gone = vi.fn()
    const kept = vi.fn()
    const off = store.subscribe(gone)
    store.subscribe(kept)

    off()
    store.set(1)

    expect(gone).not.toHaveBeenCalled()
    expect(kept).toHaveBeenCalledTimes(1)
  })

  it('uses the given equality to decide whether a set is a change', () => {
    const store = createFlagStore(
      { id: 1, label: 'x' },
      (a, b) => a.id === b.id,
    )
    const listener = vi.fn()
    store.subscribe(listener)

    store.set({ id: 1, label: 'y' })
    expect(listener).not.toHaveBeenCalled()
    expect(store.get().label).toBe('x')

    store.set({ id: 2, label: 'y' })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.get()).toEqual({ id: 2, label: 'y' })
  })

  it('reset restores the initial value and notifies', () => {
    const store = createFlagStore(false)
    store.set(true)
    const listener = vi.fn()
    store.subscribe(listener)

    store.reset()

    expect(store.get()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('reset at the initial value stays silent', () => {
    const store = createFlagStore(false)
    const listener = vi.fn()
    store.subscribe(listener)

    store.reset()

    expect(listener).not.toHaveBeenCalled()
  })
})
