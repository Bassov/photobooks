import { Fragment, useLayoutEffect, useRef } from "react"
import { useUNSAFE_PortalContext } from "react-aria"
import { createPortal } from "react-dom"
import { winBox, winOf } from "../../core/win"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import "./Carried.css"

/** Where a carried photo springs from and goes back to, in window px. */
export interface CarriedBox {
  x: number
  y: number
  width: number
  height: number
}

export interface CarriedProps {
  /** What is carried, first on top; three are drawn, however many. Each print's ground until its picture is there
   *  is its `tone`; none: the `Picture`'s own waiting ground (`groundOf`, the table). */
  photos: readonly CarriedPhoto[]
  /** The pointer, in window px: the first photo hangs centred on it. */
  x: number
  y: number
  /** The first photo's box: its own proportions, 110 to 168 wide (the source's width inside those limits). */
  width: number
  height: number
  /** The source's width over `width`: the photo springs from that size in 300 ms as it lifts. */
  grow?: number
  /** Dropped on nothing, or Esc: the place it goes back to in 240 ms, then `onBack`. */
  back?: CarriedBox | null
  onBack?: () => void
  /** The box `fixed` hangs in, in window px (its corner is taken from the pointer's px): without it the product's
   *  window on `#/demo`, else the viewport (as the Tray's `bounds`). */
  bounds?: () => DOMRect
}

/** A carried photograph: its file and the colour of its place while the picture is on its way. */
export interface CarriedPhoto {
  src: string
  tone?: string | undefined
}

const SPRING_MS = 300
const BACK_MS = 240

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const token = (name: string, or: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || or

/** What the pointer carries (rd-book hand-off 4.3, Studio kit.css `.k-carry`, `.k-carry-n`): the photograph itself,
 *  radius 2 on the lifted shadow, turned −2°, centred on the pointer; several are fanned out behind the first
 *  (8 / 7 px and 5°, 16 / 14 px and 10°) with their count 10 px out at the top right. It hangs in the window over
 *  everything and takes no pointer. */
export function Carried({ photos, x, y, width, height, grow = 1, back = null, onBack, bounds }: CarriedProps) {
  const root = useRef<HTMLDivElement>(null)
  const stack = useRef<HTMLDivElement>(null)
  // it lifts from its source's size on the spring, once, as it mounts
  const lift = useRef(grow)
  // inside the product's window on `#/demo` it hangs in the window, which is its `fixed` containing block: the
  // pointer's window px less the window's corner (Designer spec rd-demo 4.3); elsewhere in the browser's window
  const win = winOf(useUNSAFE_PortalContext().getContainer?.())
  const at = bounds ? bounds() : winBox(win)
  const corner = useRef(at)
  corner.current = at
  useLayoutEffect(() => {
    const k = lift.current
    if (k === 1 || still()) return
    stack.current?.animate([{ transform: `scale(${String(k)})` }, { transform: "none" }], {
      duration: SPRING_MS,
      easing: token("--ease-spring", "ease-out"),
    })
  }, [])
  // back to its source: the box flies onto the source's and straightens
  const done = useRef(onBack)
  done.current = onBack
  useLayoutEffect(() => {
    const el = root.current
    if (!back || !el) return
    const a = el.animate(
      // one keyframe: it starts from where it hangs
      [
        {
          left: `${String(back.x - corner.current.left)}px`,
          top: `${String(back.y - corner.current.top)}px`,
          width: `${String(back.width)}px`,
          height: `${String(back.height)}px`,
          transform: "none",
        },
      ],
      { duration: still() ? 0 : BACK_MS, easing: token("--ease-out", "ease-out"), fill: "forwards" },
    )
    // it starts now, after the key: left pending, Chromium starts it with a start group (Esc also eases the lit
    // frame's scale and the status line's opacity on the compositor) and on a loaded machine gave it a start time
    // before the key, up to 1.6 s before at 4× CPU throttling, so it was over on its first frame and snapped back
    a.startTime = performance.now()
    const end = () => done.current?.()
    a.finished.then(end, end)
    return () => a.cancel()
  }, [back])
  const drawn = photos.slice(0, 3)
  return createPortal(
    <div
      ref={root}
      className="pk-carried"
      aria-hidden="true"
      data-back={back ? "" : undefined}
      style={{ left: x - width / 2 - at.left, top: y - height / 2 - at.top, width, height }}
    >
      <div ref={stack} className="pk-carried-stack">
        {/* each print's box is its photo's colour until its picture is there (Designer Spec rd-demo-book-1 3): a
            ground under the print, in its box */}
        {drawn
          .map((p, n) => (
            <Fragment key={n}>
              <i className="pk-carried-ground" data-n={n} style={groundOf(p.tone)} />
              <Picture src={p.src} alt="" draggable={false} data-n={n} />
            </Fragment>
          ))
          .reverse()}
      </div>
      {photos.length > 1 ? <b className="pk-carried-n">{photos.length}</b> : null}
    </div>,
    win ?? document.body,
  )
}
