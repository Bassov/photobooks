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
   `Title` puts in the book's title (`{bookTitle}`, M347); the old editor's `{title}` (a named photo's title) is a
   `Title` chip too, and each `Title` chip is written back as its own tag (M349): the field holds one character for
   both, so a write lines the field up with the frame's words before it (`titlesAfter`). */

/** A `Title` chip's tag: Polka's (the book's title) or the old editor's (a named photo's title). */
export type TitleTag = '{bookTitle}' | '{title}'

/** The tag `Insert` puts in for `Title` (M347). */
export const BOOK_TITLE: TitleTag = '{bookTitle}'

/** Each live part's tag in a template (the tag `Insert` puts in). */
export const PART_TAGS: Readonly<Record<Part, string>> = {
  Date: '{date}',
  Title: BOOK_TITLE,
  Caption: '{caption}',
  Camera: '{camera}',
  Spread: '{spread}',
}

const TAGGED = /\{(date|title|bookTitle|caption|camera|spread)\}/g

function isTitleTag(tag: string): tag is TitleTag {
  return tag === BOOK_TITLE || tag === '{title}'
}

function partOfTag(tag: string): Part | undefined {
  return isTitleTag(tag) ? 'Title' : PARTS.find((p) => PART_TAGS[p] === tag)
}

/** How many `Title` chips a field's text holds. */
export function titlesIn(field: string): number {
  return Array.from(field).filter((ch) => partOf(ch) === 'Title').length
}

/** The field's value for a frame's content: a template's tags as part characters, a static text as it is. */
export function fieldText(content: Frame['content']): string {
  if (content === undefined) return ''
  if (content.type === 'static') return content.text
  return content.template.replace(TAGGED, (tag) => {
    const part = partOfTag(tag)
    return part === undefined ? tag : partChar(part)
  })
}

/** The tags of a frame's `Title` chips, in order (none for a static text). */
export function titleTags(content: Frame['content']): TitleTag[] {
  if (content?.type !== 'template') return []
  return Array.from(content.template.matchAll(TAGGED), (m) => m[0]).filter(
    isTitleTag,
  )
}

/** The book's text for the field's value: each part character as its tag, the `Title` chips as `titles` in order
 *  (`{bookTitle}` past their end). */
export function bookText(
  field: string,
  titles: readonly TitleTag[] = [],
): string {
  let out = ''
  let t = 0
  for (const ch of field) {
    const part = partOf(ch)
    if (part === 'Title') out += titles[t++] ?? BOOK_TITLE
    else out += part === null ? ch : PART_TAGS[part]
  }
  return out
}

/** The tags of a field's `Title` chips after an edit, and the chips taken out so far. */
export interface Titles {
  tags: TitleTag[]
  kept: TitleTag[]
}

/** What an edit put into the field (`Insert`, Paste): the `Title` tags of its chips, where it stands in the field
 *  after the edit. */
export interface Put {
  titles: readonly TitleTag[]
  from: number
  to: number
}

/** The tags of `field`'s `Title` chips after an edit of a frame whose words were `before`: a chip in the head or tail
 *  the edit left alone keeps its own; a chip the edit put in (`put`, the edited middle when there is none) takes its
 *  tag from `put`, else the last of `kept` with the chips this edit took out (the stay's Undo brings one back), else
 *  `{bookTitle}`. `kept` comes back without the ones taken. */
export function titlesAfter(
  before: Frame['content'],
  field: string,
  kept: readonly TitleTag[],
  put?: Put,
): Titles {
  const old = fieldText(before)
  const had = titleTags(before)
  // what the edit put in is never its head or tail, even when it put back what was there
  const headEnd = Math.min(old.length, put?.from ?? old.length)
  const tailEnd = put?.to ?? 0
  let head = 0
  // past the field's end its character is none, so the head stops there
  while (head < headEnd && old[head] === field[head]) head++
  let tail = 0
  while (
    tail < old.length - head &&
    tail < field.length - Math.max(head, tailEnd) &&
    old[old.length - 1 - tail] === field[field.length - 1 - tail]
  )
    tail++
  const first = titlesIn(old.slice(0, head))
  const last = had.length - titlesIn(old.slice(old.length - tail))
  const pool = [...kept, ...had.slice(first, last)]
  const given = put?.titles ?? []
  const count = titlesIn(field.slice(head, field.length - tail))
  // the chips the edit brings back are the last ones taken, in the order they stood (M355): one edit taking out
  // several and its undo bringing them back puts each tag in its own place
  const back = pool.splice(
    Math.max(0, pool.length - Math.max(0, count - given.length)),
  )
  const middle = Array.from(
    { length: count },
    (_, i) => given[i] ?? back[i - given.length] ?? BOOK_TITLE,
  )
  return {
    tags: [...had.slice(0, first), ...middle, ...had.slice(last)],
    kept: pool,
  }
}

/** The page field's pick (or caret) replaced by `s`, whose `Title` chips are `titles`, the caret after it; its `input`
 *  says what it put in (`Put`), so the field's `input` lands it in the book under the stay's key. */
export function putIn(
  field: HTMLTextAreaElement,
  s: string,
  titles: readonly TitleTag[],
): void {
  const from = field.selectionStart
  field.setRangeText(s, from, field.selectionEnd, 'end')
  const put: Put = { titles, from, to: from + s.length }
  field.dispatchEvent(new CustomEvent<Put>('input', { detail: put }))
}

/** What `insertIn`'s browser edit is putting in while its `input` comes (none between edits). */
let inserting: Put | undefined

/** `document.execCommand('insertText')`: deprecated, yet the only edit a script makes that lands on the field's own
 *  undo (absent in happy-dom). */
interface InsertCommand {
  execCommand?: (command: 'insertText', ui: boolean, value: string) => boolean
}

/** The focused field's pick (or caret) replaced by `s` (a paste), whose `Title` chips are `titles`, by the browser's
 *  own edit, so the field's Ctrl Z takes it out and the edits before it stay undoable (M358); its `input` says what
 *  it put in, as `putIn`'s does. A browser without that edit: `putIn`, unseen by its undo. */
export function insertIn(
  field: HTMLTextAreaElement,
  s: string,
  titles: readonly TitleTag[],
): void {
  const { selectionStart: from, selectionEnd, selectionDirection } = field
  // the selection set again ends the browser's open typing (a cut just before it), so the paste is its own step
  field.setSelectionRange(from, selectionEnd, selectionDirection)
  if (!browserInserts(s, { titles, from, to: from + s.length }))
    putIn(field, s, titles)
}

/** Whether the browser's own edit put `s` in (its `input` hearing `put` meanwhile). */
function browserInserts(s: string, put: Put): boolean {
  inserting = put
  try {
    return (
      (document as InsertCommand).execCommand?.('insertText', false, s) === true
    )
  } finally {
    inserting = undefined
  }
}

/** What an `input` put in (none for the browser's own, `insertIn`'s while its edit comes). */
export function putOf(e: Event): Put | undefined {
  return e instanceof CustomEvent ? (e.detail as Put) : inserting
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
  // the marks say one value per part: the old `{title}`'s when every `Title` chip of the frame is one
  const titles = titleTags(frame.content)
  const oldTitle = titles.length > 0 && titles.every((tag) => tag === '{title}')
  for (const part of PARTS) {
    const tag = part === 'Title' && oldTitle ? '{title}' : PART_TAGS[part]
    const one: Frame = {
      ...frame,
      content: { type: 'template', template: tag },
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
