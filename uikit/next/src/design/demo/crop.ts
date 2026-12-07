import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../../book/SpreadPaper/SpreadPaper"
import type { DesignFrame } from "./spreads"

/* A photo moved inside its frame in Design (hand-off rd-design 4.5 *Crop*, `37` row 3; Designer spec rd-design 4.5;
   D20). rd-book's crop (B8): `zoom` 100–400 %, `x`, `y` fractions of the frame, kept by `clampCrop` inside what no
   paper shows. Kit only. */

/** An arrow moves the photo 1 % of the frame, Shift 10 % (Designer spec rd-design 4.5). */
export const CROP_STEP = 0.01
export const CROP_SHIFT_STEP = 0.1

/** The wheel's gain: 100 px of wheel zoom the photo 10 % of itself, in or out. */
const WHEEL_GAIN = 1.1
const WHEEL_PX = 100

/** A photo frame's crop as it stands (none yet: as it was placed). */
export const cropOf = (crops: Readonly<Record<string, Crop>>, id: string): Crop => crops[id] ?? NO_CROP

/** The photo moved by fractions of its frame, kept inside the frame. */
export const nudged = (c: Crop, dx: number, dy: number): Crop => clampCrop({ ...c, x: c.x + dx, y: c.y + dy })

/** The photo dragged by screen pixels (`dx`, `dy`) over a frame `w` × `h` screen pixels turned `deg` clockwise: the
 *  move is read in the frame's own axes, so the photo follows the pointer in a turned frame too. */
export function dragged(from: Crop, dx: number, dy: number, w: number, h: number, deg: number): Crop {
  const a = (deg * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  return nudged(from, (dx * cos + dy * sin) / w, (dy * cos - dx * sin) / h)
}

/** The photo zoomed by a wheel (`deltaY` px; down zooms out), in whole per cent, kept inside the frame. */
export const wheeled = (c: Crop, deltaY: number): Crop =>
  clampCrop({ ...c, zoom: Math.round(c.zoom * WHEEL_GAIN ** (-deltaY / WHEEL_PX)) })

/** The frame a crop may start on: the one selected frame, a photo whose file is there. */
export function croppable(frames: readonly DesignFrame[], selected: readonly string[]): string | null {
  if (selected.length !== 1) return null
  const f = frames.find((x) => x.id === selected[0])
  return f?.kind === "photo" && f.photo && !f.photo.missing ? f.id : null
}
