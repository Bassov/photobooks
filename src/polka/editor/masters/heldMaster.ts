/** A master in the hand while it is carried (not on its way back): its letter and the spread under the pointer that
 *  takes it (by index among the spreads; null: none). `CarryHost` writes it, `TakeProvider` reads it above `Plan`. */
export interface HeldMaster {
  letter: string
  over: number | null
}

let held: HeldMaster | null = null
const listeners = new Set<() => void>()

export function getHeldMaster(): HeldMaster | null {
  return held
}

export function subscribeHeldMaster(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** Sets the hand; the same letter over the same spread changes nothing. */
export function setHeldMaster(next: HeldMaster | null): void {
  if (next?.letter === held?.letter && next?.over === held?.over) return
  held = next
  for (const fn of listeners) fn()
}
