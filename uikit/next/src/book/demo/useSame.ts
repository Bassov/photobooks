import { useState } from "react"

/** `value`, or the one kept from an earlier render while `same` says they read the same: a memo's input that a
 *  render rebuilds with equal contents keeps its identity. */
export function useSame<T>(value: T, same: (kept: T, next: T) => boolean): T {
  const [kept, setKept] = useState(value)
  if (kept === value || same(kept, value)) return kept
  setKept(value)
  return value
}

/** Two objects with the same own fields, each the same value (`Object.is`). */
export function sameFields(a: object, b: object | undefined): boolean {
  if (b === undefined) return false
  const ka = Object.keys(a)
  return (
    ka.length === Object.keys(b).length &&
    ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  )
}
