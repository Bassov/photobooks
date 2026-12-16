import { useLayoutEffect, useSyncExternalStore } from 'react'
import {
  getLayoutBookSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import {
  CarriedMaster,
  useMasterCarry,
  type MasterPaperSlot,
} from '../../kitMasters'
import {
  lookOf,
  masterGrid,
  masterOf,
  parentOfLetter,
  rowMasters,
  spreadMmOf,
} from './mastersModel'
import { setHeldMaster } from './heldMaster'
import { MasterThumb, RowHost } from './RowHost'
import { applyMaster } from './useApplyMaster'

/**
 * A master carried from the row onto a spread of the whole book (Spec rd-prod-w4 §6 P31b; kit M5): kit
 * `useMasterCarry` over the row (`RowHost`'s `onCarry`), the master's paper left at 32 % in the row (`source`) and
 * kit `CarriedMaster` in the hand, drawn by the engine (`MasterThumb`). A spread that has another master (or none)
 * takes it: the drop goes through `applyMaster`. Let go on nothing, or Esc: it flies back in 240 ms and nothing
 * changes (the kit's). Not by keys: the tag's menu is the keyboard's way.
 */
export function CarryHost({ bookId }: { bookId: string | null }) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const hold = useMasterCarry(
    undefined,
    (letter, i) => {
      const spread = book.spreads[i]
      return spread !== undefined && masterOf(book, spread) !== letter
    },
    (letter, i) => {
      const spread = book.spreads[i]
      if (spread !== undefined) applyMaster(spread.id, letter)
    },
  )
  const hand = hold.hand
  // the hand for the whole book's take line (`TakeProvider`), while carried, not on its way back
  const heldLetter = hand?.back === null ? hand.letter : null
  const heldOver = hand?.over ?? null
  useLayoutEffect(() => {
    setHeldMaster(
      heldLetter === null ? null : { letter: heldLetter, over: heldOver },
    )
  }, [heldLetter, heldOver])
  useLayoutEffect(
    () => () => {
      setHeldMaster(null)
    },
    [],
  )
  const carried =
    hand === null
      ? undefined
      : rowMasters(book).find((m) => m.letter === hand.letter)
  const spreadMm = spreadMmOf(book)
  const paper: MasterPaperSlot = (master, width) => {
    const parent = parentOfLetter(book, master.letter)
    return parent === undefined ? null : (
      <MasterThumb
        parentId={parent.id}
        width={width}
        grid={masterGrid(book, parent)}
        spreadMm={spreadMm}
      />
    )
  }
  return (
    <>
      <RowHost bookId={bookId} source={hand?.letter} onCarry={hold.press} />
      {hand === null || carried === undefined ? null : (
        <CarriedMaster
          master={carried}
          look={lookOf(book, carried)}
          spreadMm={spreadMm}
          paper={paper}
          x={hand.x}
          y={hand.y}
          back={hand.back}
          onBack={hold.settled}
        />
      )}
    </>
  )
}
