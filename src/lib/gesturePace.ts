/**
 * A background read keeps still while the person scrolls: a wheel or a scroll marks a gesture, and the read
 * waits at its next step until none came for {@link GESTURE_QUIET_MS}. One wait never holds it longer than
 * {@link GESTURE_HOLD_MAX_MS}, so a long scroll slows the read but never stops it.
 */

/** How long after the last wheel or scroll the read keeps still, ms. */
export const GESTURE_QUIET_MS = 150

/** The longest one wait holds the read, ms. */
export const GESTURE_HOLD_MAX_MS = 1000

/** What a read asks at its steps. */
export interface ReadPace {
  /** True while a gesture came less than the quiet time ago. */
  held: () => boolean
  /** Settles once no gesture came for the quiet time, or the longest hold after the call. */
  calm: () => Promise<void>
}

export interface GesturePace extends ReadPace {
  /** A gesture now. */
  mark: () => void
  /** `listener` hears every mark; the returned function stops it. */
  onMark: (listener: () => void) => () => void
}

interface PaceOptions {
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  quietMs?: number
  maxMs?: number
}

const sleepFor = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

export function createGesturePace(options: PaceOptions = {}): GesturePace {
  const now = options.now ?? (() => performance.now())
  const sleep = options.sleep ?? sleepFor
  const quiet = options.quietMs ?? GESTURE_QUIET_MS
  const max = options.maxMs ?? GESTURE_HOLD_MAX_MS
  let last = Number.NEGATIVE_INFINITY
  const listeners = new Set<() => void>()
  const held = (): boolean => now() - last < quiet
  return {
    held,
    calm: async () => {
      const until = now() + max
      for (;;) {
        const t = now()
        const left = Math.min(last + quiet, until) - t
        if (left <= 0) {
          return
        }
        await sleep(left)
      }
    },
    mark: () => {
      last = now()
      for (const listener of listeners) {
        listener()
      }
    },
    onMark: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

let pageGestures: GesturePace | undefined

/**
 * The page's gestures: every wheel and every scroll (of any scroller: captured on the window) marks one.
 * Listened from the first call on.
 */
export function pageGesturePace(): GesturePace {
  if (pageGestures !== undefined) {
    return pageGestures
  }
  const pace = createGesturePace()
  pageGestures = pace
  if (typeof window !== 'undefined') {
    const listen = { capture: true, passive: true } as const
    window.addEventListener('wheel', pace.mark, listen)
    window.addEventListener('scroll', pace.mark, listen)
  }
  return pace
}
