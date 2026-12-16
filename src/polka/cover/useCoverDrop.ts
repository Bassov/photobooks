import { useLayoutEffect } from 'react'
import { dispatchBookOp, getBookStoreSnapshot } from '../../editor/bookStore'
import { end, getCarry, subscribeCarry } from '../editor/state/carry'

/** The front of the cover on the table: the Cover screen's one place for a carried photo (the kit's C8). */
export const FRONT = '.pk-coverset-face[data-face="front"]'

/** A front saved as *Type only* has no photo place: a drop there goes back to the tray (rd-cover 4.2). */
const takesPhoto = () =>
  getBookStoreSnapshot().book.cover.style.design !== 'type'

/** The carried photos the front under the point would take: none off the front, or for a front with no place. */
export function dropAt(x: number, y: number): readonly string[] | null {
  const { what } = getCarry()
  if (what?.kind !== 'photos' || !takesPhoto()) return null
  const over = document.elementFromPoint(x, y)?.closest(FRONT)
  return over ? what.assetIds : null
}

/** The front lit as the carry's target, or not. */
function light(on: boolean) {
  for (const el of document.querySelectorAll(FRONT)) {
    el.toggleAttribute('data-target', on)
  }
}

/**
 * The front as a drop place of `state/carry` (Designer Spec rd-prod-w5 §5 P34d; the kit's C8): a tray photo carried
 * over it lights it (`data-target`, the kit's yellow outline); released there it is the cover's photo
 * (`setCoverPhoto`, one step) and the carry ends at once, so P13's `CarryLayer` puts its hand away instead of flying
 * it back. Read in the window's capture phase from a layout effect: ahead of the layer's own release.
 */
export function useCoverDrop(): void {
  useLayoutEffect(() => {
    const move = (e: PointerEvent) => {
      light(dropAt(e.clientX, e.clientY) !== null)
    }
    const up = (e: PointerEvent) => {
      const ids = dropAt(e.clientX, e.clientY)
      light(false)
      if (ids === null) return
      const [assetId] = ids
      if (assetId !== undefined)
        dispatchBookOp({ type: 'setCoverPhoto', assetId })
      end()
    }
    // the carry's end (a drop, Esc, the tray's release) puts the light out; its other changes keep it
    const off = subscribeCarry(() => {
      if (getCarry().what === null) light(false)
    })
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    return () => {
      off()
      light(false)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
    }
  }, [])
}
