import { act, cleanup, render, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { end, start } from '../editor/state/carry'
import {
  coverSentence,
  OUT_MS,
  OVER_ENDPAPER,
  OVER_FRONT,
  TYPE_ONLY,
  useCarryLine,
} from './carryStatus'
import { CarryStatus } from './CarryStatus'

// The kit's own words (uikit `cover/demo/CoverDemo.tsx`): read through a glob so the demo module stays out of the
// product's import graph (check-polka-tree: no `demo/` in a closure).
const kit = Object.values(
  import.meta.glob<{
    OVER_FRONT: string
    OVER_ENDPAPER: string
    TYPE_ONLY: string
  }>('../../../uikit/src/cover/demo/CoverDemo.tsx', { eager: true }),
)[0]

const line = () => document.querySelector<HTMLElement>('.pk-status')
const lift = () => {
  act(() => {
    start({ kind: 'photos', assetIds: ['a1'] })
  })
}
const drop = () => {
  act(() => {
    end()
  })
}

/** `prefers-reduced-motion: reduce` answered `still`. */
function motion(still: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: still && q.includes('reduce'),
  }))
}

describe('carry status words', () => {
  it('are the kit’s own', () => {
    expect(kit).toBeDefined()
    expect(OVER_FRONT).toBe(kit?.OVER_FRONT)
    expect(OVER_ENDPAPER).toBe(kit?.OVER_ENDPAPER)
    expect(TYPE_ONLY).toBe(kit?.TYPE_ONLY)
  })

  it('the Cover says the front takes the photo, or that Type only takes none', () => {
    expect(coverSentence(false)).toBe(
      'Drop on the front to make it the cover’s photo',
    )
    expect(coverSentence(true)).toBe(
      'Type only has no photo. Pick another design to add one',
    )
    expect(OVER_ENDPAPER).toBe(
      'Drop on the endpaper to lay the photo across it',
    )
  })
})

describe('CarryStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    motion(false)
  })
  afterEach(() => {
    drop()
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('stands while photos are carried, fades out over OUT_MS when the carry ends, then is gone', () => {
    render(<CarryStatus sentence={OVER_FRONT} />)
    expect(line()).toBeNull()
    lift()
    const shown = line()
    expect(shown?.textContent).toBe(OVER_FRONT)
    expect(shown?.getAttribute('role')).toBe('status')
    expect(shown?.className).toBe('pk-status pk-table-status')
    expect(
      shown?.parentElement?.style.getPropertyValue('--pk-status-top'),
    ).toBe('12px')
    // another change of the same carry keeps the line as it is
    act(() => {
      start({ kind: 'photos', assetIds: ['b2'] })
    })
    expect(line()).toBe(shown)
    drop()
    expect(line()?.classList.contains('is-out')).toBe(true)
    act(() => {
      vi.advanceTimersByTime(OUT_MS - 1)
    })
    expect(line()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(line()).toBeNull()
  })

  it('a new carry while the old line fades is a new line, which stays', () => {
    render(<CarryStatus sentence={OVER_ENDPAPER} />)
    lift()
    const first = line()
    drop()
    lift()
    const second = line()
    expect(second).not.toBe(first)
    expect(second?.classList.contains('is-out')).toBe(false)
    act(() => {
      vi.advanceTimersByTime(OUT_MS)
    })
    expect(line()).toBe(second)
  })

  it('a spread carried says nothing; with reduced motion the line goes at once', () => {
    motion(true)
    render(<CarryStatus sentence={OVER_FRONT} />)
    act(() => {
      start({ kind: 'spread', spreadId: 's1' })
    })
    expect(line()).toBeNull()
    drop()
    lift()
    drop()
    act(() => {
      vi.advanceTimersByTime(0)
    })
    expect(line()).toBeNull()
  })

  it('a carry already under way when the screen opens shows at once; unmounted, no timer is left', () => {
    lift()
    const { unmount } = render(<CarryStatus sentence={OVER_FRONT} />)
    expect(line()?.textContent).toBe(OVER_FRONT)
    drop()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a carry lifted and dropped again while the line fades fades over a full OUT_MS from the last drop', () => {
    render(<CarryStatus sentence={OVER_FRONT} />)
    lift()
    drop()
    act(() => {
      vi.advanceTimersByTime(OUT_MS / 2)
    })
    lift()
    drop()
    act(() => {
      vi.advanceTimersByTime(OUT_MS / 2 + 1)
    })
    expect(line()?.textContent).toBe(OVER_FRONT)
    act(() => {
      vi.advanceTimersByTime(OUT_MS / 2)
    })
    expect(line()).toBeNull()
  })

  it('each lift is a line with the next id; the end of a carry keeps the id and fades it out', () => {
    const { result } = renderHook(() => useCarryLine())
    expect(result.current).toBeNull()
    lift()
    const first = result.current
    expect(first?.out).toBe(false)
    drop()
    expect(result.current).toEqual({ id: first?.id, out: true })
    lift()
    expect(result.current).toEqual({ id: (first?.id ?? 0) + 1, out: false })
  })
})
