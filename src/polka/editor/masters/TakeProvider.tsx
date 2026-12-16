import { type ReactNode, useMemo, useSyncExternalStore } from 'react'
import { DropWord, type FlatplanTake, FlatplanTakeContext } from '../../kitBook'
import { getHeldMaster, subscribeHeldMaster } from './heldMaster'

/**
 * The master in the hand for the whole book (Spec rd-prod-w4 §6 P31b, Must T4; kit M5): the spread under the pointer
 * that takes it gets the kit's `is-take` line and its drop word `Use master B`. Above `Plan`, which reads the kit's
 * `FlatplanTakeContext` itself; `CarryHost` holds the hand (`heldMaster`).
 */
export function TakeProvider({ children }: { children: ReactNode }) {
  const held = useSyncExternalStore(
    subscribeHeldMaster,
    getHeldMaster,
    getHeldMaster,
  )
  const take = useMemo<FlatplanTake | null>(
    () =>
      held === null
        ? null
        : {
            at: held.over,
            word: <DropWord size="table">Use master {held.letter}</DropWord>,
          },
    [held],
  )
  return (
    <FlatplanTakeContext.Provider value={take}>
      {children}
    </FlatplanTakeContext.Provider>
  )
}
