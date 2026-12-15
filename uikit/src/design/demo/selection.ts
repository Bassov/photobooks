import type { Frame } from "../../book/demo/layouts"
import type { Selection } from "../types"
import { type DesignFrame, SPREAD_MM } from "./spreads"

/* Selecting frames in Design (Designer spec rd-design 4.1, addendum rd-masters-1 3.1; hand-offs rd-design 4.1,
   rd-masters-1 4). Pure: the demo's hook keeps the state, these say what a press, a key and a small frame do. The
   selection, the handles and the small frame's numbers live in `design/types.ts` (rd-prod-w3 KD1). */

export {
  HANDLE_SETS,
  type HandleAt,
  type HandleId,
  type HandleMode,
  HANDLES,
  handleSet,
  type Selection,
  SMALL,
} from "../types"

/** A press on a frame selects it alone; with Shift it adds the frame or takes it out. A press on the paper or the
 *  table (`id` null) lets go; with Shift it keeps the selection. */
export function pressFrame(sel: Selection, id: string | null, shift: boolean): Selection {
  if (id === null) return shift ? sel : []
  if (!shift) return [id]
  return sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]
}

/** A press that may become a drag (D8, hand-off 4.3): on a frame of a selection of several, without Shift, the
 *  selection stays, so the group moves together; a click there without a drag picks the frame alone when it is let
 *  go (`useDrag`). Elsewhere as `pressFrame`. */
export function pressGroup(sel: Selection, id: string | null, shift: boolean): Selection {
  return !shift && id !== null && sel.length > 1 && sel.includes(id) ? sel : pressFrame(sel, id, shift)
}

/** The box a marquee drew between two points (fractions of the spread; either way round). */
export function marqueeBox(x0: number, y0: number, x1: number, y1: number): Frame {
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }
}

/** The frames a marquee picks (Designer spec rd-design 4.3): those whose box shares at least 1 px with it on the
 *  screen (`px`: the spread's size there), in the spread's order. A master's item is never a frame here. */
export function marqueePick(
  frames: readonly DesignFrame[],
  box: Frame,
  px: { w: number; h: number },
): Selection {
  const shared = (a0: number, a1: number, b0: number, b1: number, size: number) =>
    (Math.min(a1, b1) - Math.max(a0, b0)) * size >= 1
  return frames
    .filter(
      (f) => shared(f.x, f.x + f.w, box.x, box.x + box.w, px.w) && shared(f.y, f.y + f.h, box.y, box.y + box.h, px.h),
    )
    .map((f) => f.id)
}

/** A marquee's selection: what it picks, after the earlier selection when Shift was held (it never takes out). */
export function marqueeSelection(before: Selection, picked: Selection, shift: boolean): Selection {
  return shift ? [...before, ...picked.filter((id) => !before.includes(id))] : picked
}

const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`

/** The inspector's header for several frames (hand-off rd-design 4.3, `08`, `08b`, `08c`): `3 frames` and what they
 *  are, `2 photos, 1 empty`. */
export function severalWords(frames: readonly DesignFrame[]): { title: string; sub: string } {
  const of = (kind: DesignFrame["kind"]) => frames.filter((f) => f.kind === kind).length
  const parts = [
    of("photo") > 0 ? count(of("photo"), "photo", "photos") : null,
    of("empty") > 0 ? `${String(of("empty"))} empty` : null,
    of("text") > 0 ? `${String(of("text"))} text` : null,
  ].filter((p) => p !== null)
  return { title: count(frames.length, "frame", "frames"), sub: parts.join(", ") }
}

/** The frames of a group sized from `from` to `to` (the group's box before and after): each keeps its place and size
 *  in the box, scaled with it (Designer spec rd-design 4.3). */
export function scaledInto(frames: readonly DesignFrame[], olds: ReadonlyMap<string, Frame>, from: Frame, to: Frame): DesignFrame[] {
  const sx = to.w / from.w
  const sy = to.h / from.h
  return frames.map((f) => {
    const was = olds.get(f.id)
    return was
      ? { ...f, x: to.x + (was.x - from.x) * sx, y: to.y + (was.y - from.y) * sy, w: was.w * sx, h: was.h * sy }
      : f
  })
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
