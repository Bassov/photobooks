import type { CSSProperties } from "react"
import type { Frame } from "../../book/demo/layouts"

/** A box on the spread as CSS: fractions of the spread to percentages. */
export const place = (f: Frame): CSSProperties => {
  const pct = (v: number) => `${(v * 100).toFixed(4)}%`
  return { left: pct(f.x), top: pct(f.y), width: pct(f.w), height: pct(f.h) }
}
