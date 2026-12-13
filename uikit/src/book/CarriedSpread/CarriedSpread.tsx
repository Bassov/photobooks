import { useLayoutEffect, useRef } from "react"
import type { CarriedBox } from "../Carried/Carried"
import type { SampleBook } from "../demo/book"
import { cropsOf } from "../demo/paper"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import "./CarriedSpread.css"

export interface CarriedSpreadProps {
  book: SampleBook
  /** The spread carried, by index. */
  index: number
  /** Its paper's box as it would stand untransformed, in the whole book's wrap (px): the cell paper's size, kept
   *  where the pointer took it. */
  x: number
  y: number
  width: number
  height: number
  /** Dropped on nothing, or Esc: its own place (in the wrap), which it flies back to in 240 ms, then `onBack`. */
  back?: CarriedBox | null
  onBack?: () => void
}

/** How long it takes to lift (the spring) and to go back (rd-book hand-off 4.3: 240 ms). */
const LIFT_MS = 240
const BACK_MS = 240

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const token = (name: string, or: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || or

/** A spread in the pointer's hand in the whole book (rd-book hand-off 4.7 *Carried*, Studio editor.css
 *  `.fp-cell.is-lifted .fp-paper`): its paper on `--shadow-lifted`, 1.03 of its size, turned −0.6°. It hangs over
 *  the cells and under the line that shows where it lands (Designer decision, D10.11: the paper hangs where the
 *  label row was taken, so it would hide the line), takes no pointer and is not read (the cell in its own place is). */
export function CarriedSpread({ book, index, x, y, width, height, back = null, onBack }: CarriedSpreadProps) {
  const root = useRef<HTMLDivElement>(null)
  // it lifts from the cell's paper on the spring, once, as it mounts
  useLayoutEffect(() => {
    if (still()) return
    root.current?.animate([{ transform: "none", offset: 0 }], {
      duration: LIFT_MS,
      easing: token("--ease-spring", "ease-out"),
    })
  }, [])
  // back to its own place: the paper flies onto it and straightens
  const done = useRef(onBack)
  done.current = onBack
  useLayoutEffect(() => {
    const el = root.current
    if (!back || !el) return
    const a = el.animate(
      [
        {
          left: `${String(back.x)}px`,
          top: `${String(back.y)}px`,
          width: `${String(back.width)}px`,
          height: `${String(back.height)}px`,
          transform: "none",
        },
      ],
      { duration: still() ? 0 : BACK_MS, easing: token("--ease-out", "ease-out"), fill: "forwards" },
    )
    // it starts now (as `Carried`'s way back): a pending start could be dated before the key under load
    a.startTime = performance.now()
    const end = () => done.current?.()
    a.finished.then(end, end)
    return () => a.cancel()
  }, [back])
  return (
    <div
      ref={root}
      className="pk-spreadhand"
      aria-hidden="true"
      data-back={back ? "" : undefined}
      style={{ left: x, top: y, width, height }}
    >
      <SpreadPaper book={book} index={index} width={width} crops={cropsOf(book.spreads[index])} />
    </div>
  )
}
