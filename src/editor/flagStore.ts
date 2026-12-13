/** A tiny observable value for editor-only flags: subscribe / get / set / reset. */

type Listener = () => void

export interface FlagStore<T> {
  subscribe: (listener: Listener) => () => void
  get: () => T
  /** Stores `next` and notifies listeners; an equal value is a no-op. */
  set: (next: T) => void
  /** Restores the initial value; listeners hear it when the value changes. */
  reset: () => void
}

export function createFlagStore<T>(
  initial: T,
  equals: (a: T, b: T) => boolean = Object.is,
): FlagStore<T> {
  let value = initial
  const listeners = new Set<Listener>()

  const subscribe = (listener: Listener): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const get = (): T => value
  const set = (next: T): void => {
    if (equals(next, value)) {
      return
    }
    value = next
    for (const listener of listeners) {
      listener()
    }
  }
  const reset = (): void => {
    set(initial)
  }

  return { subscribe, get, set, reset }
}
