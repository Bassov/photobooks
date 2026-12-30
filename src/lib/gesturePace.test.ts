import { describe, expect, it, vi } from 'vitest'
import {
  GESTURE_HOLD_MAX_MS,
  GESTURE_QUIET_MS,
  INPUT_HOLD_MS,
  RELEASE_STEP_MS,
  createGesturePace,
  markEdit,
  pageGesturePace,
} from './gesturePace'

/** A pace on a hand-moved clock; its sleeps move the clock and are logged. */
function clocked(options: { quietMs?: number; maxMs?: number } = {}) {
  let t = 1000
  const slept: number[] = []
  const pace = createGesturePace({
    ...options,
    now: () => t,
    sleep: (ms) => {
      slept.push(ms)
      t += ms
      return Promise.resolve()
    },
  })
  return {
    pace,
    slept,
    at: (ms: number) => {
      t = ms
    },
  }
}

describe('gesturePace', () => {
  it('a read never held by a gesture goes on at once', async () => {
    const { pace, slept } = clocked()
    expect(pace.held()).toBe(false)
    await pace.calm()
    expect(slept).toEqual([])
  })

  it('a gesture holds the read for the quiet time after it, then lets it go', async () => {
    const { pace, slept, at } = clocked({ quietMs: 150 })
    pace.mark()
    expect(pace.held()).toBe(true)
    at(1100)
    expect(pace.held()).toBe(true)
    await pace.calm()
    expect(slept).toEqual([50])
    expect(pace.held()).toBe(false)
    at(1149)
    pace.mark()
    at(1149 + 150)
    expect(pace.held()).toBe(false)
  })

  it('a gesture during the wait holds the read on until it is quiet', async () => {
    let t = 0
    const slept: number[] = []
    const pace = createGesturePace({
      quietMs: 100,
      maxMs: 10_000,
      now: () => t,
      sleep: (ms) => {
        slept.push(ms)
        t += ms
        // a wheel 60 ms into the first wait
        if (slept.length === 1) {
          t -= ms - 60
          pace.mark()
          t += ms - 60
        }
        return Promise.resolve()
      },
    })
    pace.mark()
    await pace.calm()
    // first 100 ms, then up to 60 + 100 = 160
    expect(slept).toEqual([100, 60])
    expect(t).toBe(160)
  })

  it('one wait never holds the read longer than its longest hold, however long the scroll', async () => {
    let t = 0
    const slept: number[] = []
    const pace = createGesturePace({
      quietMs: 100,
      maxMs: 250,
      now: () => t,
      sleep: (ms) => {
        slept.push(ms)
        t += ms
        pace.mark()
        return Promise.resolve()
      },
    })
    pace.mark()
    await pace.calm()
    expect(slept).toEqual([100, 100, 50])
    expect(t).toBe(250)
  })

  it('every mark is heard until its listener stops', () => {
    const { pace } = clocked()
    const heard = vi.fn()
    const stop = pace.onMark(heard)
    pace.mark()
    pace.mark()
    stop()
    pace.mark()
    expect(heard).toHaveBeenCalledTimes(2)
  })

  it('the defaults: 100 ms quiet, a second at most', async () => {
    expect([GESTURE_QUIET_MS, GESTURE_HOLD_MAX_MS]).toEqual([100, 1000])
    const { pace, slept, at } = clocked()
    pace.mark()
    await pace.calm()
    expect(slept).toEqual([100])
    at(5000)
    pace.mark()
    at(5099)
    expect(pace.held()).toBe(true)
    at(5100)
    expect(pace.held()).toBe(false)
  })

  it('the page pace is one, marked by a wheel and by a scroll of any scroller', () => {
    const pace = pageGesturePace()
    expect(pageGesturePace()).toBe(pace)
    const heard = vi.fn()
    const stop = pace.onMark(heard)
    window.dispatchEvent(new WheelEvent('wheel'))
    const scroller = document.createElement('div')
    document.body.append(scroller)
    scroller.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new PointerEvent('pointermove'))
    stop()
    scroller.remove()
    expect(heard).toHaveBeenCalledTimes(2)
    expect(pace.held()).toBe(true)
  })

  it('a longer hold is kept whole: a wheel inside it does not shorten it', async () => {
    const { pace, slept, at } = clocked({ quietMs: 100 })
    const heard = vi.fn()
    pace.onMark(heard)
    pace.mark(INPUT_HOLD_MS)
    at(1000 + 300)
    pace.mark()
    expect(heard.mock.calls).toEqual([[INPUT_HOLD_MS], [100]])
    at(1000 + INPUT_HOLD_MS - 1)
    expect(pace.held()).toBe(true)
    await pace.calm()
    expect(slept).toEqual([1])
    expect(pace.held()).toBe(false)
  })

  it('after a hold the steps that waited start one at a time, a release step apart', async () => {
    let t = 0
    const pace = createGesturePace({
      quietMs: 100,
      releaseStepMs: 16,
      now: () => t,
      sleep: (ms) =>
        new Promise((resolve) => {
          timers.push({ at: t + ms, resolve })
        }),
    })
    const timers: { at: number; resolve: () => void }[] = []
    const started: number[] = []
    const tick = async (to: number) => {
      t = to
      for (const timer of timers.filter((x) => x.at <= to)) {
        timers.splice(timers.indexOf(timer), 1)
        timer.resolve()
      }
      // the settled waits run on
      for (let i = 0; i < 10; i += 1) await Promise.resolve()
    }
    pace.mark()
    for (const step of [0, 1, 2]) {
      void pace.calm().then(() => {
        started.push(step)
      })
    }
    await tick(100)
    expect(started).toEqual([0])
    await tick(115)
    expect(started).toEqual([0])
    await tick(116)
    expect(started).toEqual([0, 1])
    await tick(132)
    expect(started).toEqual([0, 1, 2])
    // long after: the next hold's first step starts at once again
    pace.mark()
    void pace.calm().then(() => {
      started.push(3)
    })
    await tick(1000)
    expect(started).toEqual([0, 1, 2, 3])
  })

  it('a pace of its own lets the waiting steps go together; the page spaces them by a frame', async () => {
    expect(RELEASE_STEP_MS).toBe(16)
    const { pace, slept } = clocked()
    pace.mark()
    await Promise.all([pace.calm(), pace.calm()])
    // the first wait moved the clock past the hold: the second goes at once, no release step after the first
    expect(slept).toEqual([100])
  })

  it('a press, a key and an edit hold the page for the input hold', () => {
    expect(INPUT_HOLD_MS).toBe(500)
    const pace = pageGesturePace()
    const heard = vi.fn()
    const stop = pace.onMark(heard)
    window.dispatchEvent(new PointerEvent('pointerdown'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z' }))
    markEdit()
    window.dispatchEvent(new PointerEvent('pointerup'))
    stop()
    expect(heard.mock.calls).toEqual([
      [INPUT_HOLD_MS],
      [INPUT_HOLD_MS],
      [INPUT_HOLD_MS],
    ])
  })

  it('the real sleep waits on a timer', async () => {
    vi.useFakeTimers()
    try {
      const pace = createGesturePace({ quietMs: 40 })
      pace.mark()
      let done = false
      const waiting = pace.calm().then(() => {
        done = true
      })
      await vi.advanceTimersByTimeAsync(39)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      await waiting
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
