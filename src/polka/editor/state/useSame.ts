import { useState } from 'react'

/**
 * `value`, or the one kept from an earlier render while `same` says the two read the same: a value a render
 * rebuilds with equal contents keeps its identity, so what is drawn from it (a memo, a memoised element) stays.
 */
export function useSame<T>(value: T, same: (kept: T, next: T) => boolean): T {
  const [kept, setKept] = useState(value)
  if (same(kept, value)) return kept
  setKept(value)
  return value
}

/** Two lists of the same length whose items have the same own fields, each the same value (`Object.is`). The same
 *  list or the same item reads the same unread: a list of thousands whose entries are kept costs no key lists
 *  (tray-derives-changed-photos). */
export function sameItems<T extends object>(
  a: readonly T[],
  b: readonly T[],
): boolean {
  // the lengths match: `b[i]` is there
  return (
    a === b ||
    (a.length === b.length &&
      a.every((item, i) => item === b[i] || sameFields(item, b[i] ?? item)))
  )
}

function sameFields(a: object, b: object): boolean {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) =>
      Object.is(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      ),
    )
  )
}
