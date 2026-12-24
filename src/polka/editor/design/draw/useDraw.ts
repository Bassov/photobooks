import { useSyncExternalStore } from 'react'
import {
  dispatchBookOp,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import {
  holdEditorStatus,
  releaseEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { setEditorTool } from '../../../../editor/editorToolStore'
import { createFlagStore } from '../../../../editor/flagStore'
import { setFrameSelection } from '../../../../editor/frameSelection'
import { mmText, type LayersProps } from '../../../kitDesign'
import { pickFrame } from '../../state/view'
import { DRAG_START_PX, round, type MoveSession } from '../move/useMove'
import { hold, letGo } from '../state/held'

/** The smallest frame the Frame tool makes, each way (the product's `MIN_FRAME_MM`, the kit's `MIN_SIZE`). */
export const MIN_DRAW_MM = 5
/** The frame being drawn's id on the kit's layer (the kit's `NEW_FRAME_ID`). */
export const NEW_FRAME_ID = 'new-frame'

/** A box of the spread in fractions (the kit's `Frame`). */
type Frame = NonNullable<LayersProps['drawn']>['box']

/** A held draw: the pointer's moves take the keys held. */
export interface DrawSession extends Omit<MoveSession, 'move'> {
  move: (x: number, y: number, keys?: DrawKeys) => void
}

/** The frame being drawn (fractions of the spread), null when none. */
const drawn = createFlagStore<Frame | null>(null)

/** The frame being drawn, as the kit's `Layers` takes it, null when none. */
export function useDrawn(): { box: Frame; id: string } | null {
  const box = useSyncExternalStore(drawn.subscribe, drawn.get, drawn.get)
  return box === null ? null : { box, id: NEW_FRAME_ID }
}

/** The keys held while drawing: Shift makes a square, Alt draws from the press outwards (the kit's `drawSnapped`). */
export interface DrawKeys {
  shiftKey: boolean
  altKey: boolean
}

/** The box (mm of the spread) drawn from `a` to `b` (mm), with the keys held. */
export function drawnBox(
  a: { x: number; y: number },
  b: { x: number; y: number },
  keys: DrawKeys,
): { x: number; y: number; width: number; height: number } {
  let w = Math.abs(b.x - a.x)
  let h = Math.abs(b.y - a.y)
  if (keys.shiftKey) w = h = Math.max(w, h)
  const sx = b.x < a.x ? -1 : 1
  const sy = b.y < a.y ? -1 : 1
  if (keys.altKey) {
    return {
      x: round(a.x - w),
      y: round(a.y - h),
      width: round(w * 2),
      height: round(h * 2),
    }
  }
  return {
    x: round(sx < 0 ? a.x - w : a.x),
    y: round(sy < 0 ? a.y - h : a.y),
    width: round(w),
    height: round(h),
  }
}

/** The status line while drawing: `New frame 77 × 68.6 mm` (the kit's `newFrameLine`, closed to the door). */
export function newFrameWords(rect: { width: number; height: number }) {
  return `New frame ${mmText(rect.width)} × ${mmText(rect.height)} mm`
}

let made = 0

export interface DrawStart {
  spreadId: string
  /** Where the button went down (client px). */
  x: number
  y: number
  /** The paper's box on the screen. */
  paper: DOMRect
}

/**
 * The Frame tool's press on the paper (Spec rd-prod-w3 §7 P23c, F8): past 3 px the frame being drawn shows (the
 * kit's `NewFrame`) and the status line gives its size; let go with both sides at least 5 mm, `addFrame` makes it as
 * one step, it is picked and the tool returns to Select; smaller, nothing is made. Esc drops it.
 */
export function startDraw(start: DrawStart): DrawSession {
  const resolved = getSpreadPaintSnapshot(start.spreadId)?.resolved
  const mmPerPx =
    resolved === undefined ? 0 : resolved.spreadWidthMm / start.paper.width
  const at = (x: number, y: number) => ({
    x: (x - start.paper.left) * mmPerPx,
    y: (y - start.paper.top) * mmPerPx,
  })
  const a = at(start.x, start.y)
  let rect: ReturnType<typeof drawnBox> | null = null
  /** `clear` the size's sentence: with the kit's fade when let go (M345), at once when Esc drops it. */
  const drop = (clear: () => void) => {
    drawn.set(null)
    clear()
    letGo()
  }
  return {
    move: (x, y, keys: DrawKeys = { shiftKey: false, altKey: false }) => {
      if (resolved === undefined) return
      if (rect === null && Math.hypot(x - start.x, y - start.y) < DRAG_START_PX)
        return
      rect = drawnBox(a, at(x, y), keys)
      drawn.set({
        x: rect.x / resolved.spreadWidthMm,
        y: rect.y / resolved.spreadHeightMm,
        w: rect.width / resolved.spreadWidthMm,
        h: rect.height / resolved.spreadHeightMm,
      })
      holdEditorStatus(newFrameWords(rect))
      hold({ kind: 'draw', snap: null, carried: [] })
    },
    end: () => {
      const box = rect
      drop(releaseEditorStatus)
      if (box === null) return false
      if (box.width < MIN_DRAW_MM || box.height < MIN_DRAW_MM) return true
      made += 1
      const id = `frame-${Date.now().toString(36)}-${String(made)}`
      dispatchBookOp({
        type: 'addFrame',
        spreadId: start.spreadId,
        rect: box,
        id,
      })
      setFrameSelection({ spreadId: start.spreadId, frameIds: [id] })
      pickFrame(id)
      setEditorTool('select')
      return true
    },
    cancel: () => {
      drop(() => {
        setEditorStatus('')
      })
    },
  }
}
