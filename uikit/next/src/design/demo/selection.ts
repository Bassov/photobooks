import { type DesignFrame, SPREAD_MM } from "./spreads"

/* Selecting frames in Design (Designer spec rd-design 4.1, addendum rd-design-1 4.1; hand-off rd-design 4.1).
   Pure: the demo's hook keeps the state, these say what a press, a key and a small frame do. */

/** The ids of the selected frames, in the order they were picked. */
export type Selection = readonly string[]

/** A press on a frame selects it alone; with Shift it adds the frame or takes it out. A press on the paper or the
 *  table (`id` null) lets go; with Shift it keeps the selection. */
export function pressFrame(sel: Selection, id: string | null, shift: boolean): Selection {
  if (id === null) return shift ? sel : []
  if (!shift) return [id]
  return sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]
}

/** Arrows: the selected frames move by millimetres (1, with Shift 10), each kept on the spread. */
export function nudge(frames: readonly DesignFrame[], sel: Selection, dxMm: number, dyMm: number): DesignFrame[] {
  const dx = dxMm / SPREAD_MM.w
  const dy = dyMm / SPREAD_MM.h
  const keep = (v: number, size: number) => Math.min(1 - size, Math.max(0, v))
  return frames.map((f) => (sel.includes(f.id) ? { ...f, x: keep(f.x + dx, f.w), y: keep(f.y + dy, f.h) } : f))
}

/** The arrow keys' direction, in millimetres before Shift's tenfold. */
export const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** Shift's step: 10 mm. */
export const SHIFT_STEP = 10

/** The eight handles: corners and the middles of the sides, where on the frame (0, 0.5, 1) and the sizing cursor. */
export const HANDLES = [
  { id: "nw", fx: 0, fy: 0, cursor: "nwse-resize" },
  { id: "n", fx: 0.5, fy: 0, cursor: "ns-resize" },
  { id: "ne", fx: 1, fy: 0, cursor: "nesw-resize" },
  { id: "w", fx: 0, fy: 0.5, cursor: "ew-resize" },
  { id: "e", fx: 1, fy: 0.5, cursor: "ew-resize" },
  { id: "sw", fx: 0, fy: 1, cursor: "nesw-resize" },
  { id: "s", fx: 0.5, fy: 1, cursor: "ns-resize" },
  { id: "se", fx: 1, fy: 1, cursor: "nwse-resize" },
] as const

export type HandleId = (typeof HANDLES)[number]["id"]

/** A handle's hit square, in screen pixels from the handle's centre: how far it reaches left, right, up, down. */
export interface HandleHit {
  id: HandleId
  fx: number
  fy: number
  cursor: string
  left: number
  right: number
  up: number
  down: number
}

/** Half the hit square (15 × 15) and the side under which it shrinks (addendum rd-design-1 4.1). */
export const HIT_HALF = 7.5
export const SMALL_SIDE = 30

/** The hit squares of a frame `w` × `h` screen pixels. 15 × 15 centred on each handle; on a side shorter than
 *  30 px a square reaches along that side and into the frame no further than a quarter of the side; outwards it
 *  keeps 7.5 px. So the eight never overlap and the frame's middle half still takes the press (a 9.43 px frame:
 *  corners 2.36 px in, a middle handle 4.71 px of its side, 4.71 × 4.71 in the middle moves it). */
export function handleHits(w: number, h: number): HandleHit[] {
  const inX = w < SMALL_SIDE ? w / 4 : HIT_HALF
  const inY = h < SMALL_SIDE ? h / 4 : HIT_HALF
  return HANDLES.map(({ id, fx, fy, cursor }) => {
    // a corner reaches out on its own side and in towards the middle; a side's middle reaches both ways along it
    const left = fx === 0 ? HIT_HALF : inX
    const right = fx === 1 ? HIT_HALF : inX
    const up = fy === 0 ? HIT_HALF : inY
    const down = fy === 1 ? HIT_HALF : inY
    return { id, fx, fy, cursor, left, right, up, down }
  })
}
