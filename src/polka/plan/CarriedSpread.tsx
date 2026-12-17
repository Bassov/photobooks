import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from 'react'
import type { CarriedBox } from '../kitBook'

/** How long it takes to lift (the spring) and to go back (rd-book hand-off 4.3: 240 ms). */
const LIFT_MS = 240
const BACK_MS = 240

/**
 * A spread in the pointer's hand in the whole book: the kit's `CarriedSpread` (rd-book hand-off 4.7 *Carried*),
 * which the book door does not open yet (Spec rd-prod-w2 §7 P11c). Its paper on `--shadow-lifted`, 1.03 of its
 * size, turned −0.6°, over the cells and under the line; it takes no pointer and is not read. `back`: its own
 * place, which it flies back to in 240 ms, then `onBack`.
 */
export function CarriedSpread({
  paper,
  x,
  y,
  width,
  height,
  back,
  onBack,
}: {
  paper: ReactNode
  x: number
  y: number
  width: number
  height: number
  back: CarriedBox | null
  onBack: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const still = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const token = (name: string, or: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() ||
    or
  // the kit's `CarriedSpread.css` `.pk-spreadhand` (its sheet is not through the book door)
  const look: CSSProperties = {
    position: 'absolute',
    zIndex: 4,
    pointerEvents: 'none',
    borderRadius: 'var(--r-paper)',
    background: 'var(--page)',
    boxShadow: 'var(--shadow-lifted)',
    transform: 'scale(1.03) rotate(-0.6deg)',
    left: x,
    top: y,
    width,
    height,
  }
  // it lifts from the cell's paper on the spring, once, as it mounts
  useLayoutEffect(() => {
    if (still()) {
      return
    }
    root.current?.animate([{ transform: 'none', offset: 0 }], {
      duration: LIFT_MS,
      easing: token('--ease-spring', 'ease-out'),
    })
  }, [])
  const done = useRef(onBack)
  useLayoutEffect(() => {
    done.current = onBack
  })
  // back to its own place: the paper flies onto it and straightens
  useLayoutEffect(() => {
    const el = root.current
    if (!back || !el) {
      return undefined
    }
    const a = el.animate(
      [
        {
          left: `${String(back.x)}px`,
          top: `${String(back.y)}px`,
          width: `${String(back.width)}px`,
          height: `${String(back.height)}px`,
          transform: 'none',
        },
      ],
      {
        duration: still() ? 0 : BACK_MS,
        easing: token('--ease-out', 'ease-out'),
        fill: 'forwards',
      },
    )
    a.startTime = performance.now()
    const end = () => {
      done.current()
    }
    a.finished.then(end, end)
    return () => {
      a.cancel()
    }
  }, [back])
  return (
    <div
      ref={root}
      className="pk-spreadhand"
      aria-hidden="true"
      data-back={back ? '' : undefined}
      style={look}
    >
      {paper}
    </div>
  )
}
