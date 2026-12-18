import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StatusLine } from '../../kit'
import { OUT_MS } from '../../cover/carryStatus'
import { MOVING, usePhotoMoving } from '../state/photoMoving'
import { pinFade } from './pinFade'

/** The line's state: the gesture last seen, the line's id (a new gesture is a new line) and where the line is. */
interface Held {
  moving: boolean
  id: number
  phase: 'on' | 'out' | 'gone'
}

/**
 * Arrange's status line while the picked photo moves inside its frame (Designer parity rd-prod-w2 M314): the kit's
 * `StatusLine` at the table's top centre (`pk-table-status`, as Design's `DesignStatus` says it for crop), from the
 * gesture's first move until the pointer is let go; then it fades out over `OUT_MS` (at once with reduced motion),
 * as the kit's `useStatus` (M325), timed from the let go itself (`pinFade`). Put in Arrange's table `over`.
 */
export function ArrangeStatus() {
  const moving = usePhotoMoving()
  const [held, setHeld] = useState<Held>(() => ({
    moving,
    id: 1,
    phase: moving ? 'on' : 'gone',
  }))
  if (held.moving !== moving) {
    setHeld({
      moving,
      id: moving ? held.id + 1 : held.id,
      phase: moving ? 'on' : 'out',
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
  const leaving = held.phase === 'out'
  // the fade's clock starts at the let go, not on the frame the browser gets to it
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (leaving) pinFade(box.current?.firstElementChild)
  }, [leaving])
  if (held.phase === 'gone') return null
  return (
    <span ref={box} style={{ display: 'contents' }}>
      <StatusLine
        key={held.id}
        className={leaving ? 'pk-table-status is-out' : 'pk-table-status'}
      >
        {MOVING}
      </StatusLine>
    </span>
  )
}
