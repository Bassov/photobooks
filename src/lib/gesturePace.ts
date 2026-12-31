/**
 * A background read keeps still while the person works: a wheel or a scroll marks a gesture, and the read
 * waits at its next step until none came for {@link GESTURE_QUIET_MS}. A press, a key or an edit holds it
 * longer ({@link INPUT_HOLD_MS}): an edit goes before the read. One wait never holds it longer than
 * {@link GESTURE_HOLD_MAX_MS}, so a long scroll slows the read but never stops it. When a hold ends, the
 * page's steps that waited for it go one at a time, {@link RELEASE_STEP_MS} apart, not in one burst.
 */

/** How long after the last wheel or scroll the read keeps still, ms. */
export const GESTURE_QUIET_MS = 100

/** How long after a press, a key or an edit the read keeps still, ms. */
export const INPUT_HOLD_MS = 500

/** The longest one wait holds the read, ms. */
export const GESTURE_HOLD_MAX_MS = 1000

/** After a hold, the page's steps that waited for it start this far apart, ms (a frame). */
export const RELEASE_STEP_MS = 16

/** What a read asks at its steps. */
export interface ReadPace {
  /** True while a gesture's hold is not over. */
  held: () => boolean
  /**
   * Settles once the holds are over, or the longest hold after the call; the steps that waited settle one
   * at a time, the release step apart.
   */
  calm: () => Promise<void>
}

export interface GesturePace extends ReadPace {
  /** A gesture now: the read keeps still `holdMs` (the quiet time by default) from now. */
  mark: (holdMs?: number) => void
  /** `listener` hears every mark with its hold; the returned function stops it. */
  onMark: (listener: (holdMs: number) => void) => () => void
}

interface PaceOptions {
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  quietMs?: number
  maxMs?: number
  releaseStepMs?: number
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
  // a pace of its own (a worker's, 16 walk lanes) lets its steps go together unless told otherwise
  const step = options.releaseStepMs ?? 0
  let holdUntil = Number.NEGATIVE_INFINITY
  /** The earliest a step held by the last hold may start. */
  let nextRelease = Number.NEGATIVE_INFINITY
  const listeners = new Set<(holdMs: number) => void>()
  const held = (): boolean => now() < holdUntil
  return {
    held,
    calm: async () => {
      const until = now() + max
      for (;;) {
        const left = Math.min(holdUntil, until) - now()
        if (left <= 0) {
          break
        }
        await sleep(left)
      }
      // the held steps leave one by one: the first at once, each next a step after the one before
      const t = now()
      const slot = Math.max(t, nextRelease)
      nextRelease = slot + step
      if (slot > t) {
        await sleep(slot - t)
      }
    },
    mark: (holdMs = quiet) => {
      holdUntil = Math.max(holdUntil, now() + holdMs)
      for (const listener of listeners) {
        listener(holdMs)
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
 * The page's gestures: every wheel and every scroll (of any scroller: captured on the window) marks one,
 * every press and key a longer one. Listened from the first call on.
 */
export function pageGesturePace(): GesturePace {
  if (pageGestures !== undefined) {
    return pageGestures
  }
  const pace = createGesturePace({ releaseStepMs: RELEASE_STEP_MS })
  pageGestures = pace
  if (typeof window !== 'undefined') {
    const listen = { capture: true, passive: true } as const
    const gesture = (): void => {
      pace.mark()
    }
    const input = (): void => {
      pace.mark(INPUT_HOLD_MS)
    }
    window.addEventListener('wheel', gesture, listen)
    window.addEventListener('scroll', gesture, listen)
    window.addEventListener('pointerdown', input, listen)
    window.addEventListener('keydown', input, listen)
  }
  return pace
}

/** An edit of the book: the read keeps still the input hold, so the edit's own work goes first. */
export function markEdit(): void {
  pageGesturePace().mark(INPUT_HOLD_MS)
}
