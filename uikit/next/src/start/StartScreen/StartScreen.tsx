import type { CSSProperties, ReactNode } from "react"
import { type ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { useStandInDrop } from "../demo/state"
import { DropFrame } from "../DropFrame/DropFrame"
import type { FolderDrop } from "../useFolderDrop"
import "./StartScreen.css"

export interface StartScreenProps {
  /** The bar: `<StartBar />`. */
  bar: ReactNode
  /** What stands under the bar: the first run, the books. */
  children?: ReactNode
  /** `&still=1`: no transitions, no animations (the checks' starting state). */
  still?: boolean
  /** The root's accessible name. */
  label?: string
  /** A narrower window (a scenario's `root`, spec 5): the root at this size in px, centred at the top of
   *  its place, its edge drawn. Absent: the root fills its place. */
  size?: { w: number; h: number }
  /** A folder carried over the window (`useFolderDrop`): the whole root is the target. With `toasts`, the
   *  queue its refusals go to. Absent: the books screen's stand-in (a library is open). */
  drop?: FolderDrop
  toasts?: ToastQueue
}

/** The Start screen (spec rd-start 3): the bar, then the rest; the drop frame and the toasts are absolute
 *  in the root. The root is the `start` container. */
export function StartScreen(props: StartScreenProps) {
  return props.drop && props.toasts ? (
    <Root {...props} drop={props.drop} toasts={props.toasts} />
  ) : (
    <StandIn {...props} />
  )
}

function StandIn(props: StartScreenProps) {
  const { drop, toasts } = useStandInDrop()
  return <Root {...props} drop={drop} toasts={toasts} />
}

function Root({
  bar,
  children,
  still,
  label = "Start",
  size,
  drop,
  toasts,
}: StartScreenProps & { drop: FolderDrop; toasts: ToastQueue }) {
  const style: CSSProperties | undefined = size ? { width: size.w, height: size.h } : undefined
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
      <div className="pk-start-toasts">
        {/* in place, not portalled: Start's toasts stand in its root (spec 2), above its bottom edge */}
        <ToastRegion queue={toasts} isStatic />
      </div>
    </section>
  )
}
