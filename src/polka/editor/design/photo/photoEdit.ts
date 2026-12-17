import {
  COVER_CROP,
  clampCrop,
  frameDpi,
  sourceCropRect,
  type BookOp,
  type Frame,
  type FrameAdjust,
} from '../../../../core'
import { straightenedCrop, turnedCrop } from '../../../../editor/photoRotate'
import { NO_ADJUST, type Adjust } from '../../../kitDesign'

type EngineCrop = NonNullable<Frame['crop']>

/** What the Photo section shows of a frame's photo (Spec rd-prod-w3 §11 P28b). */
export interface PhotoValues {
  fit: 'fill' | 'fit'
  /** Zoom in per cent, 100 (the frame filled) to 400. */
  percent: number
  /** Degrees, −45 to 45. */
  straighten: number
  adjust: Adjust
}

/** One change of the section: each is one op and one undo step. */
export type PhotoChange =
  | { kind: 'fit'; fit: 'fill' | 'fit' }
  | { kind: 'enlarge'; percent: number }
  | { kind: 'straighten'; deg: number }
  | { kind: 'turn'; by: 1 | -1 }
  | { kind: 'flip'; axis: 'h' | 'v' }
  | { kind: 'adjust'; adjust: Adjust }
  | { kind: 'reset' }

/** The engine's adjust as the kit's sliders read it, and back. */
export function kitAdjust(adjust: FrameAdjust | undefined): Adjust {
  if (adjust === undefined) return NO_ADJUST
  return {
    Brightness: adjust.brightness,
    Contrast: adjust.contrast,
    Saturation: adjust.saturation,
  }
}

function engineAdjust(adjust: Adjust): FrameAdjust | null {
  const next = {
    brightness: adjust.Brightness,
    contrast: adjust.Contrast,
    saturation: adjust.Saturation,
  }
  return Object.values(next).every((v) => v === 0) ? null : next
}

/** The section's values of a frame. */
export function photoValues(frame: Frame): PhotoValues {
  // destructured: the polka tree's T3 reads a dotted zoom as the interface's size
  const { zoom, straightenDeg } = frame.crop ?? COVER_CROP
  return {
    fit: frame.fit ?? 'fill',
    percent: zoom * 100,
    straighten: straightenDeg ?? 0,
    adjust: kitAdjust(frame.adjust),
  }
}

/** Pixels per inch at the frame's printed width; null while the file's size is not known. */
export function photoPpi(
  frame: Frame,
  aspect: number,
  size: { widthPx: number; heightPx: number } | undefined,
): number | null {
  if (size === undefined) return null
  const crop = frame.crop ?? COVER_CROP
  const window = sourceCropRect(frame.rect, crop, aspect, frame.fit)
  return Math.round(
    frameDpi(
      frame.rect,
      window,
      crop.quarterTurns ?? 0,
      size.widthPx,
      size.heightPx,
    ),
  )
}

/** The step each change is named by in Undo's tooltip. */
export const PHOTO_WORDS = {
  fit: 'Change fit',
  enlarge: 'Zoom photo',
  straighten: 'Straighten photo',
  turn: 'Rotate photo',
  flip: 'Flip photo',
  adjust: 'Adjust photo',
  reset: 'Reset crop',
} as const satisfies Record<PhotoChange['kind'], string>

function cropOf(change: PhotoChange, frame: Frame, aspect: number): EngineCrop {
  const crop = frame.crop ?? COVER_CROP
  switch (change.kind) {
    case 'enlarge': {
      const zoom = change.percent / 100
      return clampCrop(frame.rect, { ...crop, zoom }, aspect, frame.fit)
    }
    case 'straighten':
      return straightenedCrop(frame.rect, crop, aspect, frame.fit, change.deg)
    case 'turn':
      return turnedCrop(frame.rect, crop, aspect, frame.fit, change.by)
    default:
      // flip (photoRotate's `flipPhoto`): the engine's own mirror flag
      return change.kind === 'flip' && change.axis === 'v'
        ? { ...crop, flipV: crop.flipV !== true }
        : { ...crop, flipH: crop.flipH !== true }
  }
}

/** The op a change of the section dispatches on a photo frame; null on an empty one. */
export function photoOp(
  change: PhotoChange,
  target: { spreadId: string; frameId: string },
  frame: Frame,
  aspect: number,
): BookOp | null {
  if (frame.assetId === undefined) return null
  switch (change.kind) {
    case 'fit':
      return { type: 'setFit', ...target, fit: change.fit }
    case 'reset':
      return { type: 'resetCrop', ...target }
    case 'adjust':
      return {
        type: 'setFrameAdjust',
        ...target,
        patch: engineAdjust(change.adjust),
      }
    default:
      return { type: 'setCrop', ...target, crop: cropOf(change, frame, aspect) }
  }
}
