import { type CSSProperties, type ReactNode, useRef } from "react"
import { type ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { DropFrame } from "../DropFrame/DropFrame"
import type { FolderDrop } from "../useFolderDrop"
import "./StartScreen.css"

export interface StartScreenProps {
  /** The bar: `<StartBar />`. */
  bar: ReactNode
  /** What stands under the bar: the first run, the books. */
  children?: ReactNode
  /** `&still=1`: no transitions, no animations (the checks' starting state). */
  still?: boolean | undefined
  /** The root's accessible name. */
  label?: string
  /** A narrower window (a scenario's `root`, spec 5): the root at this size in px, centred at the top of
   *  its place, its edge drawn. Absent: the root fills its place. */
  size?: { w: number; h: number } | undefined
  /** A folder carried over the window (`useFolderDrop`): the whole root is the target. */
  drop: FolderDrop
  /** Start's toasts: the drop's refusals, a removed book, the folder changed. */
  toasts: ToastQueue
}

/** The Start screen (spec rd-start 3): the bar, then the rest; the drop frame, the toasts and the scrim of
 *  a question (`StartQuestion`) are absolute in the root. The root is the `start` container. */
export function StartScreen({ bar, children, still, label = "Start", size, drop, toasts }: StartScreenProps) {
  const style: CSSProperties | undefined = size ? { width: size.w, height: size.h } : undefined
  // the clocks of the toasts stop while the pointer or the focus is on one (rd-foundation-1 section 3)
  const hover = useRef(false)
  const focus = useRef(false)
  const settle = () => {
    if (hover.current || focus.current) toasts.pause()
    else toasts.resume()
  }
  return (
    <section
      className="pk-start"
      aria-label={label}
      data-still={still ? "" : undefined}
      data-sized={size ? "" : undefined}
      style={style}
      {...drop.handlers}
    >
      {bar}
      <div className="pk-start-body">{children}</div>
      <DropFrame over={drop.over} />
      <div
        className="pk-start-toasts"
        onPointerOver={() => {
          hover.current = true
          settle()
        }}
        onPointerOut={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
          hover.current = false
          settle()
        }}
        onFocus={() => {
          focus.current = true
          settle()
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
          focus.current = false
          settle()
        }}
      >
        {/* in place, not portalled: Start's toasts stand in its root (spec 2), above its bottom edge */}
        <ToastRegion queue={toasts} isStatic />
      </div>
    </section>
  )
}
