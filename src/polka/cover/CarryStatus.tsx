import type { CSSProperties } from 'react'
import { StatusLine } from '../kit'
import { useCarryLine } from './carryStatus'

/** The kit's place for a screen's own line: rd-frame's table top centre, 12 px down (the kit's `CoverDemo`). */
const PLACE = {
  display: 'contents',
  '--pk-status-top': '12px',
} as CSSProperties

/**
 * The status line while a tray photo is carried on the Cover or an Endpaper screen (Designer parity rd-prod-w5
 * M290): the kit's `StatusLine` at the table's top centre with the screen's `sentence`, for as long as the carry
 * lasts (`useCarryLine`).
 */
export function CarryStatus({ sentence }: { sentence: string }) {
  const line = useCarryLine()
  if (!line) return null
  return (
    <span style={PLACE}>
      <StatusLine
        key={line.id}
        className={line.out ? 'pk-table-status is-out' : 'pk-table-status'}
      >
        {sentence}
      </StatusLine>
    </span>
  )
}
