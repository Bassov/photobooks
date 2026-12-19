import {
  editableSpread,
  resolveTextContent,
  type Book,
  type Frame,
  type ResolvedItem,
  type Spread,
} from '../../../../core'
import {
  handleSet,
  partChar,
  partOf,
  PARTS,
  type Part,
  type PartValues,
} from '../../../kitDesign'

/* A text frame's words between the book and the unseen field (Spec rd-prod-w3 §10 P27b): the book keeps a live text
   as a template (`{date}`, `{bookTitle}`, `{caption}`, `{camera}`, `{spread}`); the field and the kit's marks take
   each live part as one character (the kit's `partChar`), so the caret, Backspace and the arrows take it whole.
   `Title` is the book's title (`{bookTitle}`, M347); the old editor's `{title}` (a named photo's title) stays plain
   words in the field and is written back as it was. */

/** Each live part's tag in a template. */
export const PART_TAGS: Readonly<Record<Part, string>> = {
  Date: '{date}',
  Title: '{bookTitle}',
  Caption: '{caption}',
  Camera: '{camera}',
  Spread: '{spread}',
}

const TAGGED = /\{(date|bookTitle|caption|camera|spread)\}/g

const partOfTag = (tag: string): Part | undefined =>
  PARTS.find((p) => PART_TAGS[p] === tag)

/** The field's value for a frame's content: a template's tags as part characters, a static text as it is. */
export function fieldText(content: Frame['content']): string {
  if (content === undefined) return ''
  if (content.type === 'static') return content.text
  return content.template.replace(TAGGED, (tag) => {
    const part = partOfTag(tag)
    return part === undefined ? tag : partChar(part)
  })
}

/** The book's text for the field's value: each part character as its tag. */
export function bookText(field: string): string {
  let out = ''
  for (const ch of field) {
    const part = partOf(ch)
    out += part === null ? ch : PART_TAGS[part]
  }
  return out
}

/** What each live part of a template frame says on its spread (the engine's resolver, one tag at a time); none for
 *  a static text. */
export function partValues(
  book: Book,
  spread: Spread,
  frame: Frame,
): PartValues {
  if (frame.content?.type !== 'template') return {}
  const values: Record<string, string> = {}
  for (const part of PARTS) {
    const one: Frame = {
      ...frame,
      content: { type: 'template', template: PART_TAGS[part] },
    }
    values[part] = resolveTextContent(book, spread, one).text
  }
  return values
}

/** One text frame as the typing layer takes it. */
export interface TextOnSpread {
  id: string
  /** Its box, fractions of the spread. */
  box: { x: number; y: number; w: number; h: number }
  angle: number
  /** Its text, one character per live part. */
  text: string
  values: PartValues
  textStyle: 'title' | 'body' | 'caption'
}

/** A frame the spread can type in by id: its own, or its copy of a master item (`Override on this spread`, rd-prod-w4
 *  M337); a master's item it only inherits is none. */
export function frameOnSpread(
  spread: Spread,
  frameId: string,
): Frame | undefined {
  return (
    spread.frames.find((f) => f.id === frameId) ??
    spread.parentOverrides?.frames?.find((f) => f.id === frameId)
  )
}

/** The spread's own text frames and its copies of master texts (the engine's resolved boxes and turns, the book's
 *  words), in the engine's order. */
export function textsOnSpread(
  book: Book,
  spreadId: string,
  resolved: {
    items: readonly ResolvedItem[]
    spreadWidthMm: number
    spreadHeightMm: number
  },
): TextOnSpread[] {
  // a master on its own page too (rd-prod-w4 P32b)
  const spread = editableSpread(book, spreadId)?.spread
  if (spread === undefined) return []
  const out: TextOnSpread[] = []
  for (const item of resolved.items) {
    if (item.parent === true && item.override !== true) continue
    const frame = frameOnSpread(spread, item.frameId)
    if (frame?.kind !== 'text') continue
    const r = item.rectMm
    out.push({
      id: frame.id,
      box: {
        x: r.x / resolved.spreadWidthMm,
        y: r.y / resolved.spreadHeightMm,
        w: r.width / resolved.spreadWidthMm,
        h: r.height / resolved.spreadHeightMm,
      },
      angle: item.rotation,
      text: fieldText(frame.content),
      values: partValues(book, spread, frame),
      textStyle: frame.styleId ?? 'caption',
    })
  }
  return out
}

/** Where the `+` of a frame of `box` stands on a paper `paper` screen px large: clear of the corner handle when the
 *  frame's handles are the kit's `line` set (by its size on the screen), else inside the lower right corner. */
export function overMark(
  box: TextOnSpread['box'],
  paper: { width: number; height: number },
): 'rest' | 'handle' {
  const mode = handleSet(box.w * paper.width, box.h * paper.height).mode
  return mode === 'line' ? 'handle' : 'rest'
}

/** The frame typed in, if it is a text frame on the spread (its own or its copy of a master's). */
export function textFrameOf(
  book: Book,
  spreadId: string,
  frameId: string,
): { spread: Spread; frame: Frame } | null {
  const spread = editableSpread(book, spreadId)?.spread
  const frame =
    spread === undefined ? undefined : frameOnSpread(spread, frameId)
  if (spread === undefined || frame?.kind !== 'text') return null
  return { spread, frame }
}

/** Whether a frame takes the caret: a text frame that is not locked. */
export const takesCaret = (frame: Frame | undefined): frame is Frame =>
  frame?.kind === 'text' && frame.locked !== true

/** The field's selection as the store keeps it: `at` the caret (the moving end), `from` where the pick began. */
export function caretOf(field: {
  selectionStart: number
  selectionEnd: number
  selectionDirection: string | null
}): { at: number; from: number } {
  const back = field.selectionDirection === 'backward'
  return back
    ? { at: field.selectionStart, from: field.selectionEnd }
    : { at: field.selectionEnd, from: field.selectionStart }
}
