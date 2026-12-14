/**
 * The book making's progress (P17a): a new book from a folder is read, its
 * photos sorted, then placed. No React here; the making screen (P17b) reads
 * it with `useSyncExternalStore`. `null`: no making is running or shown.
 */
type MakingPhase = 'reading' | 'sorting' | 'placing' | 'done'

export interface MakingState {
  readonly phase: MakingPhase
  /** Photos read so far; equals `total` once reading ends. */
  readonly read: number
  readonly total: number
  /** The book's photos in the order they land in the book (from `placing`). */
  readonly ids: readonly string[]
  /** `Skip` pressed: the show ends, the reading and the fill go on. */
  readonly skipped: boolean
}

type Listener = () => void

let state: MakingState | null = null
const listeners = new Set<Listener>()

function publish(next: MakingState | null): void {
  state = next
  for (const listener of listeners) {
    listener()
  }
}

/** @public P17b's making screen subscribes. */
export function subscribeMaking(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** @public P17b's making screen reads it. */
export function getMakingSnapshot(): MakingState | null {
  return state
}

/** A new making: reading, nothing read yet. */
export function beginMaking(total: number): void {
  publish({ phase: 'reading', read: 0, total, ids: [], skipped: false })
}

/** The import's progress while reading; ignored in any other phase. */
export function reportMakingRead(read: number, total: number): void {
  if (state?.phase !== 'reading') {
    return
  }
  if (state.read === read && state.total === total) {
    return
  }
  publish({ ...state, read, total })
}

/** Reading ended: every photo counts as read, the order is being found. */
export function enterMakingSorting(): void {
  if (state === null) {
    return
  }
  publish({ ...state, phase: 'sorting', read: state.total })
}

/** The order is known: `ids` land in the book in this order. */
export function enterMakingPlacing(ids: readonly string[]): void {
  if (state === null) {
    return
  }
  publish({ ...state, phase: 'placing', ids })
}

export function finishMaking(): void {
  if (state === null) {
    return
  }
  publish({ ...state, phase: 'done' })
}

/**
 * @public P17b's `Skip`: the show ends; the reading is never stopped for it
 * and the book is still filled when reading ends.
 */
export function skipMaking(): void {
  if (state === null || state.skipped) {
    return
  }
  publish({ ...state, skipped: true })
}

/** Forget the making (an import that threw; the screen closed; tests). */
export function clearMaking(): void {
  if (state === null) {
    return
  }
  publish(null)
}
