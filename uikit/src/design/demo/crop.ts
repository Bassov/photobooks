import { clampCrop, panned, type PannedPhoto, wheelZoom } from "../../book/PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../../book/SpreadPaper/SpreadPaper"
import type { DesignFrame } from "./spreads"

/* A photo moved inside its frame in Design (hand-off rd-design 4.5 *Crop*, `37` row 3; Designer spec rd-design 4.5;
   D20). rd-book's crop (B8): `zoom` 100–400 %, `x`, `y` fractions of the frame, kept by `clampCrop` inside what no
   paper shows. Kit only. */

/** An arrow moves the photo 1 % of the frame, Shift 10 % (Designer spec rd-design 4.5). */
export const CROP_STEP = 0.01
export const CROP_SHIFT_STEP = 0.1

/** A photo frame's crop as it stands (none yet: as it was placed). */
export const cropOf = (crops: Readonly<Record<string, Crop>>, id: string): Crop => crops[id] ?? NO_CROP

/** The photo moved by fractions of its frame, kept inside the frame. */
export const nudged = (c: Crop, dx: number, dy: number): Crop => clampCrop({ ...c, x: c.x + dx, y: c.y + dy })

/** The photo dragged by screen pixels (`dx`, `dy`) over a frame `w` × `h` screen pixels turned `deg` clockwise: the
 *  move is read in the frame's own axes, so the photo follows the pointer in a turned frame too; past the zoom's
 *  room it moves the photo's focus over its cover slack (`panned`, spec demo-behaviour 3.2). */
export const dragged = (
  from: Crop,
  dx: number,
  dy: number,
  w: number,
  h: number,
  deg: number,
  photo: PannedPhoto | null,
): Crop => panned(from, dx, dy, { w, h }, deg, photo)

/** The photo zoomed by a wheel (`deltaY` px; down zooms out), in whole per cent, kept inside the frame. */
export const wheeled = (c: Crop, deltaY: number): Crop => clampCrop({ ...c, zoom: wheelZoom(c.zoom, deltaY) })

/* The Photo section's controls on the frame's crop live with the section (`design/Inspector/crop.ts`). */
export { cropReset, flipped, rotated } from "../Inspector/crop"

/** The frame a crop may start on: the one selected frame, a photo whose file is there. */
export function croppable(frames: readonly DesignFrame[], selected: readonly string[]): string | null {
  if (selected.length !== 1) return null
  const f = frames.find((x) => x.id === selected[0])
  return f?.kind === "photo" && f.photo && !f.photo.missing ? f.id : null
}
