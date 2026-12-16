import { pageLabel, type Book, type Frame } from '../../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { say } from '../../state/toasts'

/* `Fill empty frames` in Design (Spec rd-prod-w3 §11 P28a; the kit's `design/demo/fill.ts`, hand-off rd-design 4.8,
   D19): the tray's button fills the book (`TrayHost`'s `fillBook`, called unedited); Design says what it did in the
   kit's words, with `Undo`. */

/** An empty frame of the book: its spread, its id and the page (or pages) it stands on. */
interface EmptyFrame {
  spreadId: string
  frameId: string
  pages: string
}

/** What a fill did: the photos that went in, the frames still empty, the first frame filled. */
interface Filled {
  placed: number
  left: number
  first: EmptyFrame | null
}

/** A frame that takes a photo and has none: an unlocked image frame without a photo. */
function isEmpty(frame: Frame): boolean {
  return (
    frame.kind !== 'text' &&
    frame.locked !== true &&
    frame.assetId === undefined
  )
}

/** The page a frame stands on: the left or the right one, both when it crosses the fold. */
function pagesOf(f: Frame, pages: string, pageMm: number): string {
  const [left, right] = pages.split('–')
  if (left === undefined || right === undefined) return pages
  if (f.rect.x + f.rect.width <= pageMm) return left
  return f.rect.x >= pageMm ? right : pages
}

/** The frames of the book's spreads in spread order, each with its pages. */
function framesInOrder(book: Book) {
  const pageMm = book.settings.trim.widthMm
  return book.spreads.flatMap((spread, i) => {
    const pages = pageLabel(i, book.spreads.length)
    return spread.frames.map((frame) => ({
      frame,
      at: {
        spreadId: spread.id,
        frameId: frame.id,
        pages: pagesOf(frame, pages, pageMm),
      },
    }))
  })
}

/** The book's empty frames in page order (the cover, endpapers and masters are not the fill's). */
function emptyFrames(book: Book): EmptyFrame[] {
  return framesInOrder(book)
    .filter(({ frame }) => isEmpty(frame))
    .map(({ at }) => at)
}

/** What changed from `before` to `after`: the frames that took a photo, the empty ones left, the first filled. */
function filledBy(before: Book, after: Book): Filled {
  const was = new Set(
    before.spreads.flatMap((s) =>
      s.frames
        .filter((f) => f.assetId !== undefined)
        .map((f) => `${s.id} ${f.id}`),
    ),
  )
  const gone = framesInOrder(after).filter(
    ({ frame, at }) =>
      frame.assetId !== undefined && !was.has(`${at.spreadId} ${at.frameId}`),
  )
  return {
    placed: gone.length,
    left: emptyFrames(after).length,
    first: gone[0]?.at ?? null,
  }
}

const photosWord = (n: number) => `${String(n)} ${n === 1 ? 'photo' : 'photos'}`

/** The toast's sentence (the kit's `fillWords`, hand-off 4.8): one photo names its page; frames left are counted. */
function fillWords({ placed, left, first }: Filled): string {
  if (left > 0)
    return `${photosWord(placed)} placed. ${String(left)} ${left === 1 ? 'frame is' : 'frames are'} still empty`
  if (placed === 1 && first) {
    const page = first.pages.includes('–')
      ? `pages ${first.pages}`
      : `page ${first.pages}`
    return `1 photo placed in the empty frame on ${page}`
  }
  return `${photosWord(placed)} placed in empty frames`
}

const FILL = '.pk-tray-fill'

/** The tray's `Fill empty frames` when it acts (not off) is the target of `e`. */
function onFill(e: Event): boolean {
  if (!(e.target instanceof Element)) return false
  const button = e.target.closest(FILL)
  return (
    button !== null &&
    button.getAttribute('aria-disabled') !== 'true' &&
    !button.hasAttribute('disabled')
  )
}

/**
 * While installed, a press on the tray's `Fill empty frames` is followed: the book it publishes within that press
 * is compared with the book before, and the toast says what went in (`Undo` takes the fill back). `TrayHost` takes
 * no props, so the press is read in the window's capture phase and the press's end in its bubble phase (the
 * button acts in between). Returns the uninstall.
 */
export function watchFill(): () => void {
  const read = () => getBookStoreSnapshot().book
  let before: Book | null = null
  const arm = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return
    if (onFill(e)) before = read()
  }
  const disarm = () => {
    setTimeout(() => {
      before = null
    }, 0)
  }
  const off = subscribeBookStore(() => {
    const now = read()
    if (before === null || now === before) return
    const done = filledBy(before, now)
    before = null
    if (done.placed > 0)
      say({ key: 'design-fill', text: fillWords(done), undo: undoBook })
  })
  window.addEventListener('pointerdown', arm, true)
  window.addEventListener('keydown', arm, true)
  window.addEventListener('pointerup', disarm)
  window.addEventListener('keyup', disarm)
  return () => {
    off()
    window.removeEventListener('pointerdown', arm, true)
    window.removeEventListener('keydown', arm, true)
    window.removeEventListener('pointerup', disarm)
    window.removeEventListener('keyup', disarm)
  }
}
