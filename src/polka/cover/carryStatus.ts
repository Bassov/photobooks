import { useEffect, useState } from 'react'
import { getCarry, subscribeCarry } from '../editor/state/carry'

/** The status line while a tray photo is carried on the Cover screen (the kit's `OVER_FRONT`, hand-off rd-cover 4.3). */
export const OVER_FRONT = 'Drop on the front to make it the cover’s photo'
/** The same on a *Type only* cover, whose front takes no photo (the kit's `TYPE_ONLY`, rd-cover 4.2). */
export const TYPE_ONLY =
  'Type only has no photo. Pick another design to add one'
/** The status line while a tray photo is carried on an Endpaper screen (the kit's `OVER_ENDPAPER`, rd-cover 4.5). */
export const OVER_ENDPAPER = 'Drop on the endpaper to lay the photo across it'

/** The Cover screen's sentence for its front: none to take on *Type only*. */
export function coverSentence(typeOnly: boolean): string {
  return typeOnly ? TYPE_ONLY : OVER_FRONT
}

/** How long the status line takes to leave (rd-frame 4.1, `--t-move`; the kit's `OUT_MS`). */
export const OUT_MS = 240

/** The line shown: a new `id` for each carry (the line fades in again), `out` while it fades away. */
export interface CarryLine {
  id: number
  out: boolean
}

const carriesPhotos = () => getCarry().what?.kind === 'photos'

/**
 * The status line of a carry on the Cover or an Endpaper screen, as the kit's `useCarry`: it stands from the photo's
 * lift for as long as the carry lasts; when the carry ends (a drop, Esc, a release elsewhere) it fades out over
 * `OUT_MS` (at once with reduced motion) and is gone.
 */
export function useCarryLine(): CarryLine | null {
  const [line, setLine] = useState<CarryLine | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let held = false
    const read = () => {
      const now = carriesPhotos()
      if (now === held) return
      held = now
      clearTimeout(timer)
      if (now) {
        setLine((l) => ({ id: (l?.id ?? 0) + 1, out: false }))
        return
      }
      setLine((l) => (l ? { ...l, out: true } : l))
      const still = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      timer = setTimeout(
        () => {
          setLine((l) => (l?.out ? null : l))
        },
        still ? 0 : OUT_MS,
      )
    }
    read()
    const off = subscribeCarry(read)
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [])
  return line
}
