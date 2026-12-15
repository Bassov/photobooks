import type { RoomBook } from '../../site/SiteSlide'
import { spreadSide } from '../../site/siteModel'

/** What a book's faces are drawn from: the catalog entry, the document and its photos (`book.json`). */
export type FaceData = Pick<RoomBook, 'entry' | 'book' | 'images'>

/** The kit's `Face` (`uikit/src/shelf/site/engine.ts`), written by shape: the door exports no engine. */
export type Face = HTMLElement & { dispose?: () => void }
export type Side = 'L' | 'R'

/** What a page of the kit's view `view` is in the product's book. */
export type PageOf =
  | { kind: 'page'; spread: number; side: 'left' | 'right' }
  | { kind: 'endpaper'; colour: string }
  | null

/**
 * The kit's views are the title (0), one per product spread (spread v − 1) and the end: the title and the end are
 * not the product's (`null`). A single first or last page's other side is the endpaper when the book has them, else
 * the paper (`null`): what the printed book shows there.
 */
export function pageOf(
  { book, entry }: FaceData,
  view: number,
  side: Side,
): PageOf {
  const spread = view - 1
  if (spread < 0 || spread >= book.spreads.length) return null
  const page = side === 'L' ? 'left' : 'right'
  const single = spreadSide(book, spread)
  if (single === undefined || single === page)
    return { kind: 'page', spread, side: page }
  return book.settings.endpapers.enabled
    ? { kind: 'endpaper', colour: entry.endpaper }
    : null
}

type Mount = (
  el: HTMLElement,
  data: FaceData,
  spread: number,
  side: 'left' | 'right',
  res: number,
) => () => void
let chunk: Promise<Mount> | undefined
// React lives only in this chunk: whoever imports `faceOf` does not take it (rd-prod-w8 M2).
const loadMount = (): Promise<Mount> =>
  (chunk ??= import('./PageFace').then((m) => m.mountPageFace))

// About one row of All pages around the ones in sight: the rest mount on scroll.
const NEAR = '50% 0px'

/** Run `mount` once `el` is first near the screen (at once with no `IntersectionObserver`); the returned stop cancels. */
function whenNear(
  el: HTMLElement,
  mount: () => void,
): (() => void) | undefined {
  if (typeof IntersectionObserver === 'undefined') {
    mount()
    return undefined
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      mount()
    },
    // `scrollMargin` reaches the scrollports All pages scrolls in (`rootMargin` only the window's)
    { rootMargin: NEAR, scrollMargin: NEAR },
  )
  io.observe(el)
  return () => {
    io.disconnect()
  }
}

/**
 * KH2's `face(book, view, side, res)` for one product book: the page as `SiteSlide`'s `PageFace` draws it, in its
 * own React root, every picture through the kit's `arrive`, mounted near the screen and unmounted by `dispose`.
 */
export function faceOf(data: FaceData) {
  return (
    _book: unknown,
    view: number,
    side: Side,
    res: number,
  ): Face | null => {
    const page = pageOf(data, view, side)
    if (page === null) return null
    const face: Face = document.createElement('div')
    face.className = 'ps-face'
    face.style.cssText = 'position:absolute;inset:0;overflow:hidden'
    if (page.kind === 'endpaper') {
      face.style.background = page.colour
      return face
    }
    let disposed = false
    let unmount: (() => void) | undefined
    const stop = whenNear(face, () => {
      void loadMount().then((mount) => {
        if (!disposed) unmount = mount(face, data, page.spread, page.side, res)
      })
    })
    face.dispose = () => {
      disposed = true
      stop?.()
      unmount?.()
      unmount = undefined
    }
    return face
  }
}
