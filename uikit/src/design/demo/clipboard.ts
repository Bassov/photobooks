import { SPREAD_MM, type DesignFrame } from "./spreads"

/* Design's clipboard in the kit (hand-off rd-design 4.4, `39`; Designer spec rd-design 4.4, 7 D15). Copy, Cut,
   Paste and Duplicate, and the words Copy and Del leave. The clipboard lives for the kit's session (this module's
   state). Paste on the spread the frames came from, and Duplicate, put the copies 5 mm down and to the right, kept
   inside the spread, each paste 5 mm further; on another spread they keep their place. A copy keeps its photo
   (Designer decision: a photo can stand in two frames) and its turn, and is never locked (its id is new). Plain TS. */

/** Where a pasted or duplicated copy lands beside the frame it came from (millimetres, both ways). */
export const PASTE_MM = 5

/** A frame as copied, with its turn (degrees; 0 when it stands upright). */
export interface CopiedFrame {
  frame: DesignFrame
  angle: number
}

interface Clip {
  /** The spread the frames came from (`DesignSpread.index`). */
  spread: number
  frames: readonly CopiedFrame[]
  /** How many times they were pasted on that spread. */
  pastes: number
}

let held: Clip | null = null
let made = 0

/** Is something copied (the menu's `Paste` is on)? */
export const hasCopied = () => held !== null

/** Copy (or Cut): the frames take the clipboard's place. */
export function copy(spread: number, frames: readonly CopiedFrame[]) {
  held = { spread, frames, pastes: 0 }
}

/** The frame moved `n` steps of 5 mm down and to the right, kept inside the spread. */
export function offset(f: DesignFrame, n: number): DesignFrame {
  const x = f.x + (PASTE_MM * n) / SPREAD_MM.w
  const y = f.y + (PASTE_MM * n) / SPREAD_MM.h
  return { ...f, x: Math.max(0, Math.min(x, 1 - f.w)), y: Math.max(0, Math.min(y, 1 - f.h)) }
}

/** A copy of `f` with a new id (`<id>-paste-<n>`, apart from the Alt-drag copies' `-copy-`) moved `n` steps. */
function copyOf(f: CopiedFrame, n: number): CopiedFrame {
  made += 1
  return { frame: { ...offset(f.frame, n), id: `${f.frame.id}-paste-${String(made)}` }, angle: f.angle }
}

/** Paste on `spread`: the copies, or nothing when nothing is copied. */
export function paste(spread: number): CopiedFrame[] {
  if (!held) return []
  const same = held.spread === spread
  if (same) held = { ...held, pastes: held.pastes + 1 }
  const n = same ? held.pastes : 0
  return held.frames.map((f) => copyOf(f, n))
}

/** Duplicate: copies 5 mm down and to the right; the clipboard stays as it was. */
export function duplicate(frames: readonly CopiedFrame[]): CopiedFrame[] {
  return frames.map((f) => copyOf(f, 1))
}

/** The frames copied, for the status line's `3 frames copied`: `3 frames` is drawn 600 ink (`39`, rd-design M216). */
export const copiedCount = (count: number) => `${String(count)} ${count === 1 ? "frame" : "frames"}`

/** The toast Del leaves (hand-off 4.4; Designer spec 4.4: counts follow the frames), or null for frames without a
 *  photo, which leave without a word. */
export function deletedWords(frames: readonly DesignFrame[]): string | null {
  const photos = frames.filter((f) => f.kind === "photo" && f.photo).length
  if (photos === 0) return null
  if (frames.length === 1) return "Frame deleted. Its photo is back in the tray"
  const back = photos === 1 ? "photo is" : `${String(photos)} photos are`
  return `${String(frames.length)} frames deleted. Their ${back} back in the tray`
}

/** The spread's stack (back to front) with the frames `ids` put back where they stood in `before`: each just over
 *  the frame that stood under it there, or at the back. A stack that holds them still is kept. */
export function restacked(stack: readonly string[], before: readonly string[], ids: readonly string[]): readonly string[] {
  if (ids.every((id) => stack.includes(id))) return stack
  const next = stack.filter((id) => !ids.includes(id))
  before.forEach((id, i) => {
    if (!ids.includes(id)) return
    const under = before
      .slice(0, i)
      .reverse()
      .find((u) => next.includes(u))
    next.splice(under === undefined ? 0 : next.indexOf(under) + 1, 0, id)
  })
  return next
}

/** The step of Undo for Del (and the menu's row). */
export const deleteStep = (count: number) => (count === 1 ? "Delete frame" : `Delete ${String(count)} frames`)
