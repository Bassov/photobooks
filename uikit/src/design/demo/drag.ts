import type { Frame } from "../../book/demo/layouts"
import { KEEP_MM } from "../Inspector/limits"
import type { DesignFrame } from "./spreads"
import { HANDLES, type HandleId, nudge, type Selection } from "./selection"
import { SPREAD_MM } from "./spreads"
import type { Push } from "./useHistory"

/* Moving and sizing frames in Design (Designer spec rd-design 4.1; hand-off rd-design 4.1). Pure: fractions of the
   spread as `demo/spreads.ts` keeps them; `useDrag` turns the pointer into these deltas and adds the snap. */

/** A drag starts after 3 px on the screen. */
export const DRAG_START_PX = 3

/** The smallest frame: 5 × 5 mm, as fractions of the spread. */
export const MIN_SIZE = { w: 5 / SPREAD_MM.w, h: 5 / SPREAD_MM.h } as const

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/* The box around frames lives in `design/types.ts` (rd-prod-w3 KD2). */
export { boundsOf } from "../types"

/** How far a box may move: to the bleed and past it, as the product lets a frame (`src/core/ops/transform.ts` has no
 *  clamp to the page; a full-bleed photo needs it), keeping `KEEP_MM` of it on the spread each way (rd-prod-plan §7
 *  decision 6, rd-prod-w3 KD6; the Inspector's X and Y keep the same, `Inspector/values.ts`). */
export function keepOnSpread(
  box: Frame,
  dx: number,
  dy: number,
  spreadMm: { readonly w: number; readonly h: number } = SPREAD_MM,
): readonly [number, number] {
  const kx = KEEP_MM / spreadMm.w
  const ky = KEEP_MM / spreadMm.h
  return [clamp(dx, kx - box.x - box.w, 1 - kx - box.x), clamp(dy, ky - box.y - box.h, 1 - ky - box.y)]
}

/** The selected frames moved together from where they stood when the drag began (`from`, by id). */
export function moveFrames(
  frames: readonly DesignFrame[],
  from: ReadonlyMap<string, Frame>,
  sel: Selection,
  dx: number,
  dy: number,
): DesignFrame[] {
  return frames.map((f) => {
    const was = from.get(f.id)
    return was && sel.includes(f.id) ? { ...f, x: was.x + dx, y: was.y + dy } : f
  })
}

/** A frame sized by one of its handles: the handle's edges follow the pointer by `dx`, `dy`, the opposite ones
 *  stay; never under 5 × 5 mm and never further off the spread than the edge stood (a frame moved into the bleed
 *  keeps its place there, `keepOnSpread`). Shift keeps the proportion: a corner follows the axis that grew most, a
 *  side's middle sizes the other axis around the frame's middle. */
export function sizeBox(from: Frame, handle: HandleId, dx: number, dy: number, shift: boolean): Frame {
  const spec = HANDLES.find((h) => h.id === handle) ?? HANDLES[0]
  let l = from.x
  let r = from.x + from.w
  let t = from.y
  let b = from.y + from.h
  if (spec.fx === 0) l = clamp(l + dx, Math.min(0, l), r - MIN_SIZE.w)
  if (spec.fx === 1) r = clamp(r + dx, l + MIN_SIZE.w, Math.max(1, r))
  if (spec.fy === 0) t = clamp(t + dy, Math.min(0, t), b - MIN_SIZE.h)
  if (spec.fy === 1) b = clamp(b + dy, t + MIN_SIZE.h, Math.max(1, b))
  if (!shift) return { x: l, y: t, w: r - l, h: b - t }
  const ratio = from.w / from.h
  const corner = spec.fx !== 0.5 && spec.fy !== 0.5
  const byWidth = corner ? (r - l) / from.w >= (b - t) / from.h : spec.fx !== 0.5
  if (byWidth) {
    const h = (r - l) / ratio
    if (!corner) {
      const mid = from.y + from.h / 2
      return { x: l, y: mid - h / 2, w: r - l, h }
    }
    return { x: l, y: spec.fy === 0 ? b - h : t, w: r - l, h }
  }
  const w = (b - t) * ratio
  if (!corner) {
    const mid = from.x + from.w / 2
    return { x: mid - w / 2, y: t, w, h: b - t }
  }
  return { x: spec.fx === 0 ? r - w : l, y: t, w, h: b - t }
}

type Places = ReadonlyMap<string, { x: number; y: number }>

const placesOf = (frames: readonly DesignFrame[], ids: Selection): Places =>
  new Map(frames.filter((f) => ids.includes(f.id)).map((f) => [f.id, { x: f.x, y: f.y }]))

const placedAt = (frames: readonly DesignFrame[], at: Places): DesignFrame[] =>
  frames.map((f) => {
    const p = at.get(f.id)
    return p ? { ...f, ...p } : f
  })

/** An arrow key's nudge of `ids` by millimetres (spec rd-design 4.1): the frames go and the step is pushed, its undo
 *  and redo putting them back where they stood and where the key left them. The keys on one selection are a run
 *  (`push`'s `run`): a run that ends with 600 ms of rest is one step, its undo where the run began. A key that
 *  moves nothing (every frame at the spread's edge) is no step. */
export function nudgeStep(
  frames: readonly DesignFrame[],
  ids: Selection,
  dxMm: number,
  dyMm: number,
  setFrames: (to: (fs: DesignFrame[]) => DesignFrame[]) => void,
  push: Push | undefined,
): void {
  const was = placesOf(frames, ids)
  const now = placesOf(nudge(frames, ids, dxMm, dyMm), ids)
  if ([...was].every(([id, p]) => now.get(id)?.x === p.x && now.get(id)?.y === p.y)) return
  setFrames((fs) => placedAt(fs, now))
  push?.(ids.length > 1 ? "Nudge frames" : "Nudge frame", {
    undo: () => {
      setFrames((fs) => placedAt(fs, was))
    },
    redo: () => {
      setFrames((fs) => placedAt(fs, now))
    },
  }, `nudge:${[...ids].sort().join(" ")}`)
}
