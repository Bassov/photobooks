import { useEffect, useState, useSyncExternalStore } from 'react'
import { getCarry, subscribeCarry } from '../editor/state/carry'

/** The status line while a tray photo is carried on the Cover screen (the kit's `OVER_FRONT`, hand-off rd-cover 4.3). */
export const OVER_FRONT = 'Drop on the front to make it the cover’s photo'
/** The same on a *Type only* cover, whose front takes no photo (the kit's `TYPE_ONLY`, rd-cover 4.2). */
export const TYPE_ONLY =
  'Type only has no photo. Pick another design to add one'
/** The status line while a tray photo is carried on an Endpaper screen (the kit's `OVER_ENDPAPER`, rd-cover 4.5). */
export const OVER_ENDPAPER = 'Drop on the endpaper to lay the photo across it'

/** The status line while a tray photo is carried over the open spread in Arrange (the kit's `FROM_TRAY`, M303). */
export const FROM_TRAY =
  'Drop on a photo to take its place, or on the white of a page to add it'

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

/** Whether photos (not a spread) are carried. */
function carriesPhotos(): boolean {
  return getCarry().what?.kind === 'photos'
}

/** The hook's state: the carry last seen, the line's id and where the line is. */
interface Held {
  photos: boolean
  id: number
  phase: 'on' | 'out' | 'gone'
}

/**
 * The status line of a carry on the Cover or an Endpaper screen, as the kit's `useCarry`: it stands from the photo's
 * lift for as long as the carry lasts; when the carry ends (a drop, Esc, a release elsewhere) it fades out over
 * `OUT_MS` (at once with reduced motion) and is gone.
 */
export function useCarryLine(): CarryLine | null {
  const photos = useSyncExternalStore(
    subscribeCarry,
    carriesPhotos,
    carriesPhotos,
  )
  const [held, setHeld] = useState<Held>(() => ({
    photos,
    id: 1,
    phase: photos ? 'on' : 'gone',
  }))
  if (held.photos !== photos) {
    // a lift is a new line (it fades in again); a carry's end fades the line out
    setHeld({
      photos,
      id: photos ? held.id + 1 : held.id,
      phase: photos ? 'on' : 'out',
    })
  }
  useEffect(() => {
    if (held.phase !== 'out') return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(
      () => {
        setHeld({ ...held, phase: 'gone' })
      },
      still ? 0 : OUT_MS,
    )
    return () => {
      clearTimeout(timer)
    }
  }, [held])
  return held.phase === 'gone'
    ? null
    : { id: held.id, out: held.phase === 'out' }
}
