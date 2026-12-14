import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  beginMaking,
  clearMaking,
  enterMakingPlacing,
  enterMakingSorting,
  finishMaking,
  getMakingSnapshot,
  reportMakingRead,
  skipMaking,
  subscribeMaking,
} from './makingStore'

afterEach(() => {
  clearMaking()
})

describe('makingStore', () => {
  it('is null with no making', () => {
    expect(getMakingSnapshot()).toBeNull()
  })

  it('goes reading → sorting → placing → done with read reaching total', () => {
    beginMaking(3)
    expect(getMakingSnapshot()).toEqual({
      phase: 'reading',
      read: 0,
      total: 3,
      ids: [],
      skipped: false,
    })

    reportMakingRead(1, 4)
    expect(getMakingSnapshot()).toMatchObject({ read: 1, total: 4 })

    enterMakingSorting()
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'sorting',
      read: 4,
      total: 4,
    })

    enterMakingPlacing(['b', 'a'])
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'placing',
      ids: ['b', 'a'],
    })

    finishMaking()
    expect(getMakingSnapshot()).toEqual({
      phase: 'done',
      read: 4,
      total: 4,
      ids: ['b', 'a'],
      skipped: false,
    })
  })

  it('reads only count while reading, and an unchanged count is not published', () => {
    beginMaking(2)
    const listener = vi.fn()
    const stop = subscribeMaking(listener)

    reportMakingRead(0, 2)
    expect(listener).not.toHaveBeenCalled()
    reportMakingRead(0, 5)
    reportMakingRead(2, 5)
    expect(listener).toHaveBeenCalledTimes(2)
    enterMakingSorting()
    reportMakingRead(1, 5)

    stop()
    expect(getMakingSnapshot()).toMatchObject({ phase: 'sorting', read: 5 })
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('Skip marks the show skipped once and the reading goes on', () => {
    beginMaking(2)
    const listener = vi.fn()
    const stop = subscribeMaking(listener)

    skipMaking()
    skipMaking()
    reportMakingRead(1, 2)

    stop()
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'reading',
      read: 1,
      skipped: true,
    })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('every step and clear do nothing with no making', () => {
    const listener = vi.fn()
    const stop = subscribeMaking(listener)

    reportMakingRead(1, 1)
    enterMakingSorting()
    enterMakingPlacing(['a'])
    finishMaking()
    skipMaking()
    clearMaking()

    stop()
    expect(getMakingSnapshot()).toBeNull()
    expect(listener).not.toHaveBeenCalled()
  })

  it('clear forgets the making and tells subscribers', () => {
    beginMaking(1)
    const listener = vi.fn()
    const stop = subscribeMaking(listener)

    clearMaking()
    stop()
    beginMaking(2)

    expect(listener).toHaveBeenCalledOnce()
    expect(getMakingSnapshot()).toMatchObject({ total: 2 })
  })
})
