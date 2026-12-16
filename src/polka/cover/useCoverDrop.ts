import { useLayoutEffect } from 'react'
import { dispatchBookOp, getBookStoreSnapshot } from '../../editor/bookStore'
import { end, getCarry, subscribeCarry } from '../editor/state/carry'

/** The front of the cover on the table: the Cover screen's one place for a carried photo (the kit's C8). */
export const FRONT = '.pk-coverset-face[data-face="front"]'

/** A front saved as *Type only* has no photo place: a drop there goes back to the tray (rd-cover 4.2). */
const takesPhoto = () =>
  getBookStoreSnapshot().book.cover.style.design !== 'type'

/** The front under the point while tray photos are carried, if it takes one. */
export function frontAt(x: number, y: number): HTMLElement | null {
  const { what } = getCarry()
  if (what?.kind !== 'photos' || !takesPhoto()) return null
  return document.elementFromPoint(x, y)?.closest<HTMLElement>(FRONT) ?? null
}

function light(front: HTMLElement | null) {
  for (const el of document.querySelectorAll<HTMLElement>(
    `${FRONT}[data-target]`,
  )) {
    if (el !== front) el.removeAttribute('data-target')
  }
  front?.setAttribute('data-target', '')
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
      light(frontAt(e.clientX, e.clientY))
    }
    const up = (e: PointerEvent) => {
      const front = frontAt(e.clientX, e.clientY)
      const { what } = getCarry()
      light(null)
      if (front === null || what?.kind !== 'photos') return
      const [assetId] = what.assetIds
      if (assetId !== undefined)
        dispatchBookOp({ type: 'setCoverPhoto', assetId })
      end()
    }
    const off = subscribeCarry(() => {
      if (getCarry().what === null) light(null)
    })
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    return () => {
      off()
      light(null)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
    }
  }, [])
}
