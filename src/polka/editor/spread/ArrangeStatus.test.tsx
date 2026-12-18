import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OUT_MS } from '../../cover/carryStatus'
import { MOVING, setPhotoMoving } from '../state/photoMoving'
import { ArrangeStatus } from './ArrangeStatus'

/** `prefers-reduced-motion: reduce` answered `still`. */
function motion(still: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: still && q.includes('reduce'),
  }))
}

const moving = (on: boolean) => {
  act(() => {
    setPhotoMoving(on)
  })
}
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}
const line = () => document.querySelector<HTMLElement>('p.pk-status')

beforeEach(() => {
  setPhotoMoving(false)
  vi.useFakeTimers()
  motion(false)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Designer parity rd-prod-w2 M314: Arrange's status line stands only while the picked photo moves in its frame;
// M325: let go, it fades out over the kit's OUT_MS (240 ms), as the carry line does
describe('ArrangeStatus', () => {
  it('says nothing at the start; MOVING while the photo moves; fades out over OUT_MS once it ends', () => {
    expect(OUT_MS).toBe(240)
    render(<ArrangeStatus />)
    expect(line()).toBeNull()
    moving(true)
    const shown = line()
    expect(shown?.textContent).toBe(MOVING)
    expect(shown?.className).toBe('pk-status pk-table-status')
    moving(false)
    expect(line()).toBe(shown)
    expect(line()?.className).toBe('pk-status pk-table-status is-out')
    wait(OUT_MS - 1)
    expect(line()).not.toBeNull()
    wait(1)
    expect(line()).toBeNull()
  })

  it("times the fade from the let go: the line's opacity transition starts then", () => {
    const fade = {
      transitionProperty: 'opacity',
      startTime: null as number | null,
    }
    const seen: Element[] = []
    vi.spyOn(document, 'timeline', 'get').mockReturnValue({
      currentTime: 1234,
    } as DocumentTimeline)
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value(this: Element) {
        seen.push(this)
        return [fade]
      },
    })
    try {
      render(<ArrangeStatus />)
      moving(true)
      expect(fade.startTime).toBeNull()
      moving(false)
      expect(fade.startTime).toBe(1234)
      expect(seen).toEqual([line()])
    } finally {
      Reflect.deleteProperty(Element.prototype, 'getAnimations')
      vi.restoreAllMocks()
    }
  })

  it('a new gesture while the old line fades is a new line, which stays', () => {
    render(<ArrangeStatus />)
    moving(true)
    const first = line()
    moving(false)
    moving(true)
    const second = line()
    expect(second).not.toBe(first)
    expect(second?.className).toBe('pk-status pk-table-status')
    wait(OUT_MS)
    expect(line()).toBe(second)
  })

  it('with reduced motion the line goes at once', () => {
    motion(true)
    render(<ArrangeStatus />)
    moving(true)
    moving(false)
    wait(0)
    expect(line()).toBeNull()
  })

  it('mounted while the photo moves, it shows the line at once', () => {
    moving(true)
    render(<ArrangeStatus />)
    expect(line()?.textContent).toBe(MOVING)
  })
})
