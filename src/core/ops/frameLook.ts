import {
  FRAME_STYLE_NAME_MAX,
  type Book,
  type Frame,
  type FrameAdjust,
  type FrameStyle,
} from '../schema'
import { findBookFrame, updateFrame } from '../update'
import { omitKey } from '../omitKey'

/** Kit built-in frame styles (uikit/src/sandbox/model.ts DEFAULT_STYLES). */
export function frameStylePresets(): readonly {
  id: string
  name: string
  style: FrameStyle
}[] {
  return [
    {
      id: 'white-mat',
      name: 'White mat',
      style: { matMm: 3, matColor: '#ffffff' },
    },
    {
      id: 'hairline',
      name: 'Hairline',
      style: { strokeMm: 0.3, strokeColor: '#1c1b1a' },
    },
    { id: 'soft-corners', name: 'Soft corners', style: { cornerRadiusMm: 4 } },
  ]
}

export function noAdjust(): FrameAdjust {
  return { brightness: 0, contrast: 0, saturation: 0 }
}

export function isAdjusted(adjust: FrameAdjust | undefined): boolean {
  return (
    adjust !== undefined &&
    (adjust.brightness !== 0 ||
      adjust.contrast !== 0 ||
      adjust.saturation !== 0)
  )
}

/**
 * CSS / canvas `filter` for kit Adjust: each −100…100 maps to 0…2 around 1.
 * The one mapping the canvas, the DOM and the print PDF share.
 */
export function adjustFilter(
  adjust: FrameAdjust | undefined,
): string | undefined {
  if (adjust === undefined) {
    return undefined
  }
  const amount = (n: number): string => String(1 + n / 100)
  return `brightness(${amount(adjust.brightness)}) contrast(${amount(adjust.contrast)}) saturate(${amount(adjust.saturation)})`
}

/**
 * Display name of a style: its own `name`, else the preset name, else
 * "Style n" from the key.
 */
export function frameStyleName(styleId: string, style?: FrameStyle): string {
  if (style?.name !== undefined) {
    return style.name
  }
  const preset = frameStylePresets().find((item) => item.id === styleId)
  return preset?.name ?? `Style ${styleId.replace(/^style-/, '')}`
}

/** Trimmed and cut to 60 code points; blank → no name. */
function cleanStyleName(raw: string | undefined): string | undefined {
  const name = Array.from(raw?.trim() ?? '')
    .slice(0, FRAME_STYLE_NAME_MAX)
    .join('')
    .trimEnd()
  return name === '' ? undefined : name
}

/** Empty text clears the caption. */
export function setFrameCaption(
  book: Book,
  spreadId: string,
  frameId: string,
  caption: string,
): Book {
  return updateFrame(book, spreadId, frameId, (frame) => {
    if (frame.kind === 'text' || (frame.caption ?? '') === caption) {
      return frame
    }
    const rest = omitKey(frame, 'caption')
    return caption === '' ? rest : { ...rest, caption }
  })
}

function clampAmount(n: number): number {
  return Math.min(100, Math.max(-100, Math.round(n)))
}

/** Patch tone adjustments; all-zero removes the field. Needs a photo. */
export function setFrameAdjust(
  book: Book,
  spreadId: string,
  frameId: string,
  patch: Partial<FrameAdjust> | null,
): Book {
  return updateFrame(book, spreadId, frameId, (frame) => {
    if (frame.assetId === undefined) {
      return frame
    }
    const base = frame.adjust ?? noAdjust()
    const next: FrameAdjust =
      patch === null
        ? noAdjust()
        : {
            brightness: clampAmount(patch.brightness ?? base.brightness),
            contrast: clampAmount(patch.contrast ?? base.contrast),
            saturation: clampAmount(patch.saturation ?? base.saturation),
          }
    if (
      next.brightness === base.brightness &&
      next.contrast === base.contrast &&
      next.saturation === base.saturation
    ) {
      return frame
    }
    const rest = omitKey(frame, 'adjust')
    return isAdjusted(next) ? { ...rest, adjust: next } : rest
  })
}

/**
 * Apply a style key to an image frame (`undefined` = None). A preset key not
 * yet in the book is added to `book.frameStyles` first.
 */
export function applyFrameStyle(
  book: Book,
  spreadId: string,
  frameId: string,
  styleId: string | undefined,
): Book {
  let frameStyles = book.frameStyles
  if (styleId !== undefined && !(styleId in frameStyles)) {
    const preset = frameStylePresets().find((item) => item.id === styleId)
    if (preset === undefined) {
      return book
    }
    frameStyles = { ...frameStyles, [styleId]: preset.style }
  }
  const withStyles =
    frameStyles === book.frameStyles ? book : { ...book, frameStyles }
  return updateFrame(withStyles, spreadId, frameId, (frame: Frame) => {
    if (frame.kind === 'text' || frame.frameStyleId === styleId) {
      return frame
    }
    const rest = omitKey(frame, 'frameStyleId')
    return styleId === undefined ? rest : { ...rest, frameStyleId: styleId }
  })
}

/** Edit a style in place: every frame using it follows. */
export function editFrameStyle(
  book: Book,
  styleId: string,
  patch: Partial<FrameStyle>,
): Book {
  const current = book.frameStyles[styleId]
  if (current === undefined) {
    return book
  }
  const next = { ...current, ...patch }
  const same = (Object.keys(next) as (keyof FrameStyle)[]).every(
    (key) => next[key] === current[key],
  )
  return same
    ? book
    : { ...book, frameStyles: { ...book.frameStyles, [styleId]: next } }
}

/**
 * Copy the frame's style look (or a blank one) to a new `style-n` and apply
 * it. `name` is trimmed and cut to 60 letters; blank or absent → no name (the
 * source style's name is never copied).
 */
export function newFrameStyleFromFrame(
  book: Book,
  spreadId: string,
  frameId: string,
  name?: string,
): Book {
  const frame = findBookFrame(book, spreadId, frameId)
  if (frame === undefined || frame.kind === 'text') {
    return book
  }
  let n = Object.keys(book.frameStyles).length + 1
  while (`style-${String(n)}` in book.frameStyles) {
    n += 1
  }
  const id = `style-${String(n)}`
  const source = omitKey(
    book.frameStyles[frame.frameStyleId ?? ''] ?? {},
    'name',
  )
  const clean = cleanStyleName(name)
  const style = clean === undefined ? source : { ...source, name: clean }
  return applyFrameStyle(
    { ...book, frameStyles: { ...book.frameStyles, [id]: style } },
    spreadId,
    frameId,
    id,
  )
}
