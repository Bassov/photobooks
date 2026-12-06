import type { CSSProperties } from "react"
import { imageAngle, TURN, TURN_PATH } from "../demo/turn"
import "../DesignSurface/DesignSurface.css"

export interface TurnCursorProps {
  /** The drawing's turn: a corner's turn plus the frame's angle, taken to the nearest 15°. */
  deg: number
  /** Its middle (the hot spot), px of its holder; in the holder's flow when not given. */
  x?: number
  y?: number
  /** Its size: 24, the image's; larger only on the card. */
  size?: number
}

/** The picture of the turn pointer (Designer spec rd-design-1 3.2; Studio kit.css `.k-turncur`): the image the
 *  pointer takes beside a corner, drawn where a still says the pointer is, with `--ink` on an edge of `--surface`.
 *  Never the live pointer: only a scenario's still and the card show it. Its rules live in the surface's CSS. */
export function TurnCursor({ deg, x, y, size = TURN.box }: TurnCursorProps) {
  const a = imageAngle(deg)
  const style: CSSProperties = {
    // 24 is the rule's own size; a card's larger picture keeps its middle on the point
    ...(size === TURN.box ? {} : { width: size, height: size, margin: `${String(-size / 2)}px 0 0 ${String(-size / 2)}px` }),
    ...(x === undefined || y === undefined ? {} : { left: x, top: y }),
  }
  return (
    <span className="pk-turncur" aria-hidden="true" data-turn-cursor={a} style={style}>
      <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g transform={`rotate(${String(a)} 12 12)`}>
          <path d={TURN_PATH} stroke="var(--surface)" strokeWidth={4.5} />
          <path d={TURN_PATH} stroke="var(--ink)" strokeWidth={1.5} />
        </g>
      </svg>
    </span>
  )
}
