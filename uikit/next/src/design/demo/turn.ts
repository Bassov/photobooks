/* Turning a frame from the page (Designer spec rd-design-1 3.1, addendum rd-masters-1 4.2; Studio kit.js `TURN`,
   `turnCursorSvg`, `CORNER`, `turnPoint`). Pure and without imports (the e2e reads it as it reads `tone.ts`): the
   numbers, the 24 images, the place beside a corner, the angle. Screen pixels and degrees clockwise, as CSS
   `rotate` turns. */

/** A selected frame's handle set (`selection.ts` `HandleMode`). */
type HandleMode = "line" | "sides" | "corners"

/** The numbers of the turn: the image and its hot spot, a handle's hit, the band past it where the cursor shows, the
 *  image's step and Shift's step (degrees), and the drag that starts a turn (px). */
export const TURN = { box: 24, hot: 12, hit: 15, band: 12, imageStep: 15, shiftStep: 15, start: 3 } as const

/** The one drawing, for the upper right corner of a frame that is not turned: a quarter of a circle of radius 11
 *  around 5, 19 with a head of two strokes at each end (Studio `cursors/turn.svg`). */
export const TURN_PATH = "M8.5 4.5 5 8l3.5 3.5M5 8a11 11 0 0 1 11 11M12.5 15.5 16 19l3.5-3.5"

/** A cursor file cannot read a token: `--ink` and `--surface` written as values. */
export const TURN_INK = "#121311"
export const TURN_EDGE = "#fafbf8"

/** How far the drawing is turned for `deg`: to the nearest 15°, within 0 … 345. */
export const imageAngle = (deg: number) =>
  (((Math.round(deg / TURN.imageStep) * TURN.imageStep) % 360) + 360) % 360

/** The image as SVG: the path twice, 4.5 px of the edge colour under 1.5 px of ink, turned about its middle. */
export function turnCursorSvg(deg: number, { ink = TURN_INK, edge = TURN_EDGE }: { ink?: string; edge?: string } = {}) {
  const a = String(imageAngle(deg))
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" ` +
    `stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(${a} 12 12)">` +
    `<path d="${TURN_PATH}" stroke="${edge}" stroke-width="4.5"/>` +
    `<path d="${TURN_PATH}" stroke="${ink}" stroke-width="1.5"/></g></svg>`
  )
}

const cursorOf = (deg: number, keyword: "grab" | "grabbing") =>
  `url("data:image/svg+xml,${encodeURIComponent(turnCursorSvg(deg))}") 12 12, ${keyword}`

/** The 24 cursors beside a corner, by image (0, 15 … 345 is index 0 … 23); built once, decoded once. */
export const TURN_CURSORS: readonly string[] = Array.from({ length: 24 }, (_, i) => cursorOf(i * TURN.imageStep, "grab"))
/** The same 24 while the frame turns. */
export const TURNING_CURSORS: readonly string[] = Array.from({ length: 24 }, (_, i) =>
  cursorOf(i * TURN.imageStep, "grabbing"),
)

/** The cursor for an image (`imageAngle`), at rest beside a corner or while the frame turns. */
export const cursorFor = (image: number, turning: boolean) =>
  (turning ? TURNING_CURSORS : TURN_CURSORS)[imageAngle(image) / TURN.imageStep] ?? TURN_CURSORS[0]

export type TurnCorner = "ne" | "se" | "sw" | "nw"

/** Each corner: its signs in the frame's own axes (y down) and the drawing's turn (Studio kit.js `CORNER`). */
export const CORNERS: Readonly<Record<TurnCorner, { sx: 1 | -1; sy: 1 | -1; deg: number }>> = {
  ne: { sx: 1, sy: -1, deg: 0 },
  se: { sx: 1, sy: 1, deg: 90 },
  sw: { sx: -1, sy: 1, deg: 180 },
  nw: { sx: -1, sy: -1, deg: 270 },
}

/** A frame on the screen: its middle and its own width and height, px. */
export interface ScreenFrame {
  cx: number
  cy: number
  w: number
  h: number
}

export interface Point {
  x: number
  y: number
}

/** A handle's offset off the line for a set (addendum rd-masters-1 4.2): 0 on the line, 6.5 outside it. */
export const handleOut = (mode: HandleMode) => (mode === "line" ? 0 : 6.5)

/** The place beside a corner under `point` (rd-design-1 3.1 with addendum rd-masters-1 4.2): the point turned back
 *  by `angle` about the middle; within 19.5 px of a corner handle's centre on both axes, outside its hit (7.5) and
 *  outside the frame's box. None on `sides`. The corner is the signs (zero counts as plus): the nearer wins. */
export function turnCorner(frame: ScreenFrame, angle: number, point: Point, mode: HandleMode): TurnCorner | null {
  if (mode === "sides") return null
  const t = (angle * Math.PI) / 180
  const dx = point.x - frame.cx
  const dy = point.y - frame.cy
  const px = dx * Math.cos(t) + dy * Math.sin(t)
  const py = -dx * Math.sin(t) + dy * Math.cos(t)
  const o = handleOut(mode)
  const reach = TURN.hit / 2 + TURN.band
  const u = Math.abs(px) - (frame.w / 2 + o)
  const v = Math.abs(py) - (frame.h / 2 + o)
  if (Math.abs(u) > reach || Math.abs(v) > reach) return null
  if (Math.max(Math.abs(u), Math.abs(v)) <= TURN.hit / 2) return null
  if (Math.abs(px) <= frame.w / 2 && Math.abs(py) <= frame.h / 2) return null
  if (px >= 0) return py >= 0 ? "se" : "ne"
  return py >= 0 ? "sw" : "nw"
}

/** The image for a corner of a frame turned `angle`: the corner's turn plus the angle, to the nearest 15°. */
export const turnImage = (corner: TurnCorner, angle: number) => imageAngle(CORNERS[corner].deg + angle)

/** Where the pointer stands `out` px outside a corner along both of the frame's own sides (Studio `turnPoint`). */
export function turnPoint(frame: ScreenFrame, angle: number, corner: TurnCorner, out: number): Point {
  const { sx, sy } = CORNERS[corner]
  const t = (angle * Math.PI) / 180
  const dx = sx * (frame.w / 2 + out)
  const dy = sy * (frame.h / 2 + out)
  return { x: frame.cx + dx * Math.cos(t) - dy * Math.sin(t), y: frame.cy + dx * Math.sin(t) + dy * Math.cos(t) }
}

/** An angle within −180 … 180, −180 told as 180. */
export function within180(deg: number) {
  const v = ((deg % 360) + 360) % 360
  return v > 180 ? v - 360 : v
}

/** The angle of a turn (rd-design-1 3.1): the angle it started at plus the change of the pointer's direction seen
 *  from the middle since the press, in whole degrees (Shift: 15° steps), within −180 … 180. Null with the pointer
 *  under 1 px from the middle: the angle keeps its last value. */
export function turnAngle(start: number, from: Point, to: Point, middle: Point, shift: boolean): number | null {
  if (Math.hypot(to.x - middle.x, to.y - middle.y) < 1) return null
  const d =
    ((Math.atan2(to.y - middle.y, to.x - middle.x) - Math.atan2(from.y - middle.y, from.x - middle.x)) * 180) /
    Math.PI
  const raw = shift ? Math.round((start + d) / TURN.shiftStep) * TURN.shiftStep : Math.round(start + d)
  return within180(raw) + 0
}

/** The angle as the status line tells it: whole degrees, minus U+2212, no plus. */
export const angleWords = (deg: number) => (deg < 0 ? `−${String(-deg)}°` : `${String(deg + 0)}°`)
