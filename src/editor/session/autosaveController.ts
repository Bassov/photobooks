import type { ProjectSessionTimers } from './browserProjectSessionPlatform'

export type SavePhase = 'idle' | 'pending' | 'saving' | 'error'

export interface AutosaveControllerDeps {
  timers: ProjectSessionTimers
  debounceMs: number
  isGestureActive: () => boolean
  awaitPendingHashes: () => Promise<void>
  /**
   * The longest a pending save is put off by changes that keep coming (the
   * portions of a folder read): from its first pending moment, never later.
   */
  maxWaitMs?: number
  now?: () => number
}

/** An edit during a folder read reaches the disk within a few seconds. */
export const DEFAULT_AUTOSAVE_MAX_WAIT_MS = 3000

export interface AutosaveController {
  getSavePhase: () => SavePhase
  setDebounceMs: (ms: number) => void
  setTimers: (next: ProjectSessionTimers) => void
  cancel: () => void
  /**
   * When `canArm` is true and phase is not `saving`/`error`, set `pending`,
   * (re)schedule debounce, and call `onFire` when still pending, dirty, and
   * not gesturing.
   */
  arm: (canArm: boolean, isDirty: () => boolean, onFire: () => void) => boolean
  /**
   * After gesture ends: re-arm when still pending and dirty, using the same
   * `canArm` gate as `arm` (library-backed book present).
   */
  onGestureIdle: (
    canArm: boolean,
    isDirty: () => boolean,
    onFire: () => void,
  ) => boolean
  markPendingFromError: () => void
  /** Enter `saving` and cancel timer. Returns false if already saving. */
  beginSaving: () => boolean
  /** Cancel timer and set `saving` even if already saving (flush path). */
  ensureSaving: () => void
  /** If currently `saving`, move to `pending` or `idle`. */
  completeSavingIfSaving: (stillDirty: boolean) => void
  /** Unconditional post-persist settle (matches prior direct phase writes). */
  settleAfterPersist: (stillDirty: boolean) => void
  failSaving: () => void
  /** Cancel timer and set `idle`. */
  reset: () => void
  /** Single pending-hash wait seam before session persist body. */
  waitForPendingHashes: () => Promise<void>
}

export function createAutosaveController(
  deps: AutosaveControllerDeps,
): AutosaveController {
  let timers = deps.timers
  let debounceMs = deps.debounceMs
  let savePhase: SavePhase = 'idle'
  let timer: ReturnType<typeof setTimeout> | null = null
  const maxWaitMs = deps.maxWaitMs ?? DEFAULT_AUTOSAVE_MAX_WAIT_MS
  const now = deps.now ?? (() => Date.now())
  /** When the pending save was first armed; null while not pending. */
  let pendingSince: number | null = null

  function cancel(): void {
    if (timer !== null) {
      timers.clearTimeout(timer)
      timer = null
    }
  }

  function arm(
    canArm: boolean,
    isDirty: () => boolean,
    onFire: () => void,
  ): boolean {
    if (!canArm || savePhase === 'error' || savePhase === 'saving') {
      return false
    }
    if (savePhase !== 'pending' || pendingSince === null) {
      pendingSince = now()
    }
    savePhase = 'pending'
    cancel()
    const delay = Math.max(
      0,
      Math.min(debounceMs, pendingSince + maxWaitMs - now()),
    )
    timer = timers.setTimeout(() => {
      timer = null
      if (savePhase !== 'pending' || !isDirty() || deps.isGestureActive()) {
        return
      }
      onFire()
    }, delay)
    return true
  }

  /** Leave `pending`: the next arm starts a new wait. */
  function setPhase(next: SavePhase): void {
    if (next !== 'pending') {
      pendingSince = null
    } else if (savePhase !== 'pending') {
      pendingSince = now()
    }
    savePhase = next
  }

  return {
    getSavePhase: () => savePhase,
    setDebounceMs(ms: number): void {
      debounceMs = ms
    },
    setTimers(next: ProjectSessionTimers): void {
      timers = next
    },
    cancel,
    arm,
    onGestureIdle(
      canArm: boolean,
      isDirty: () => boolean,
      onFire: () => void,
    ): boolean {
      if (savePhase === 'pending' && isDirty()) {
        return arm(canArm, isDirty, onFire)
      }
      return false
    },
    markPendingFromError(): void {
      if (savePhase === 'error') {
        setPhase('pending')
      }
    },
    beginSaving(): boolean {
      if (savePhase === 'saving') {
        return false
      }
      cancel()
      setPhase('saving')
      return true
    },
    ensureSaving(): void {
      cancel()
      setPhase('saving')
    },
    completeSavingIfSaving(stillDirty: boolean): void {
      if (savePhase !== 'saving') {
        return
      }
      setPhase(stillDirty ? 'pending' : 'idle')
    },
    settleAfterPersist(stillDirty: boolean): void {
      setPhase(stillDirty ? 'pending' : 'idle')
    },
    failSaving(): void {
      setPhase('error')
    },
    reset(): void {
      cancel()
      setPhase('idle')
    },
    waitForPendingHashes(): Promise<void> {
      return deps.awaitPendingHashes()
    },
  }
}
