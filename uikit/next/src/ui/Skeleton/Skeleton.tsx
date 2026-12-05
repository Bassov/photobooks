import type { CSSProperties } from "react"
import "./Skeleton.css"

export interface SkeletonProps {
  /** A line of text being read: 9 px tall, radius 3. Else a block in the thing's own shape. */
  line?: boolean
  /** CSS width (a number is px). A line defaults to the full width. */
  width?: number | string
  /** CSS height (a number is px); a line is always 9. */
  height?: number | string
  className?: string
}

/** The place of something being read: its own shape in `--table`, no shimmer (Studio kit.css
 *  `.k-skel`, hand-off 4.5). What replaces it fades in over `--t-move`. Hidden from assistive
 *  tech: the thing being read says so itself. */
export function Skeleton({ line, width, height, className }: SkeletonProps) {
  const style: CSSProperties = { width, height: line ? undefined : height }
  return (
    <span
      aria-hidden="true"
      className={className ? `pk-skel ${className}` : "pk-skel"}
      data-line={line ? "" : undefined}
      style={style}
    />
  )
}
