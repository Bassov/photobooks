import type { CSSProperties } from 'react'
import type { ResolvedItem } from '../core'

/** Kit frame style as CSS: mat ring, then stroke ring outside it, rounded corners. */
export function frameStyleCss(
  style: ResolvedItem['style'],
  pxPerMm: number,
): CSSProperties {
  if (style === undefined) {
    return {}
  }
  const rings: string[] = []
  const mat = style.matMm * pxPerMm
  const stroke = style.strokeMm * pxPerMm
  if (mat > 0) {
    rings.push(`0 0 0 ${String(mat)}px ${style.matColor ?? '#ffffff'}`)
  }
  if (stroke > 0) {
    rings.push(
      `0 0 0 ${String(mat + stroke)}px ${style.strokeColor ?? '#1c1b1a'}`,
    )
  }
  return {
    ...(rings.length === 0 ? {} : { boxShadow: rings.join(', ') }),
    ...(style.cornerRadiusMm > 0
      ? { borderRadius: style.cornerRadiusMm * pxPerMm }
      : {}),
  }
}

/** CSS `filter` for kit Adjust (shared with the print PDF, `src/core`). */
export { adjustFilter } from '../core'
