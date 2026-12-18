import type { Book as CoreBook, Spread as CoreSpread } from '../../core'
import { getSpreadSizeMm } from '../../core/geometry/spreadSize'
import { resolveParentFrames } from '../../core/parentSpreads'
import type {
  ImageRef,
  SiteBookData,
  SiteCatalogBook,
  SitePageInput,
} from '../../site/siteInput'
import { siteSlides, type SiteSlide } from '../../site/siteModel'
import { pageHref } from '../../site/siteUrl'
import type { Photo, PhotosById, Spread } from '../kit'
import { spreadsOf } from '../model/bookOf'

/** `fetchBook`'s address rule (`src/site/loadBook.ts`): `book.json` in the book page's directory, page-relative. */
export const bookJsonHref = (href: string): string =>
  `${pageHref(href)}book.json`

/** A `srcset` candidate: its url and the rest (`480w`). */
const CANDIDATE = /^\s*(\S+)(.*)$/

/**
 * `ref` read from `dir` (the book page's directory) as paths from the site's origin: `book.json`'s links resolve
 * from its own directory, and the reader draws them on the home page. A link to another origin is dropped (`''`).
 */
function rebase(ref: ImageRef, dir: URL): ImageRef {
  const at = (url: string) => {
    const to = new URL(url, dir)
    return to.origin === dir.origin ? to.pathname : ''
  }
  const srcset = ref.srcset
    .split(',')
    .map((part) => {
      const m = CANDIDATE.exec(part)
      if (m === null) return ''
      const url = at(m[1] ?? '')
      return url === '' ? '' : `${url}${m[2] ?? ''}`
    })
    .filter((part) => part !== '')
    .join(', ')
  return { ...ref, src: at(ref.src), srcset }
}

/** The data of a book page as the home draws it: its images rebased from `dir`, the home's own catalog entry. */
export function onHome(
  data: SiteBookData,
  entry: SiteCatalogBook,
  dir: URL,
): SiteBookData {
  return {
    ...data,
    entry,
    images: Object.fromEntries(
      Object.entries(data.images).map(([id, ref]) => [id, rebase(ref, dir)]),
    ),
  }
}

/** Reads a published book's `book.json` beside its page (`base`: the home's address). */
export async function fetchBookData(
  entry: SiteCatalogBook,
  base: string,
  get: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<SiteBookData> {
  const url = new URL(bookJsonHref(entry.href), base)
  const res = await get(url.href)
  if (!res.ok) throw new Error(`book.json ${String(res.status)}`)
  const data = JSON.parse(await res.text()) as SiteBookData
  return onHome(data, entry, new URL('.', url))
}

type BookPage = Extract<SitePageInput, { kind: 'book' }>

/** `input` as a page of `kind`; another kind: the sample has no such page. */
function pageOf<K extends SitePageInput['kind']>(
  input: SitePageInput,
  kind: K,
  what: string,
): Extract<SitePageInput, { kind: K }> {
  if (input.kind !== kind) throw new Error(`no sample ${what}`)
  return input as Extract<SitePageInput, { kind: K }>
}

/** The sample site's book (`site.html?book=<id>`): built in the page, no file. */
async function sampleSiteData(entry: SiteCatalogBook, base: string) {
  const { sampleSiteInput } = await import('../../site/sampleSite')
  const search = new URL(entry.href, base).search
  const input = pageOf(sampleSiteInput(search), 'book', `book: ${entry.href}`)
  return { ...input, entry }
}

/** `book`'s frames moved from its page size to `trim` (mm), each frame scaled with its page. */
function retrim(
  spread: CoreSpread,
  from: CoreBook['settings']['trim'],
  to: CoreBook['settings']['trim'],
  key: string,
): CoreSpread {
  const sx = to.widthMm / from.widthMm
  const sy = to.heightMm / from.heightMm
  return {
    ...spread,
    id: `${spread.id}-${key}`,
    frames: spread.frames.map((f) => ({
      ...f,
      id: `${f.id}-${key}`,
      rect: {
        x: f.rect.x * sx,
        y: f.rect.y * sy,
        width: f.rect.width * sx,
        height: f.rect.height * sy,
      },
    })),
  }
}

/**
 * The sample book of `look` at `entry`'s page size and page count (`shelf.html?books=<n>`): its first and last
 * single pages, its inner spreads in turn between them.
 */
export function sampleBookAt(look: CoreBook, entry: SiteCatalogBook): CoreBook {
  const from = look.settings.trim
  const trim = { widthMm: entry.trimMm.w, heightMm: entry.trimMm.h }
  const inner = look.spreads.slice(1, -1)
  const first = look.spreads.at(0)
  const last = look.spreads.at(-1)
  const count = Math.max(2, entry.pageCount / 2 + 1)
  const spreads = Array.from({ length: count }, (_, i) => {
    const source =
      i === 0
        ? first
        : i === count - 1
          ? last
          : inner[(i - 1) % Math.max(1, inner.length)]
    return retrim(source ?? { id: 's', frames: [] }, from, trim, String(i))
  })
  return {
    ...look,
    id: entry.id,
    title: entry.title,
    settings: { ...look.settings, trim },
    spreads,
  }
}

/** The sample shelf's book `at` (`#<slug>`): the look `sampleShelf` gave it, at its own size. */
async function sampleShelfData(
  entry: SiteCatalogBook,
  at: number,
): Promise<SiteBookData> {
  const { sampleSiteInput } = await import('../../site/sampleSite')
  const looks = pageOf(sampleSiteInput(''), 'catalog', 'site').books
  const look = looks[at % looks.length]
  const search = `?book=${look?.id ?? ''}`
  const page = pageOf(sampleSiteInput(search), 'book', `look: ${entry.id}`)
  return { ...page, entry, book: sampleBookAt(page.book, entry) }
}

/**
 * The data of the catalog's book `at`: a published site's `book.json`; the sample pages (no file) build theirs:
 * `site.html?book=<id>` (the product's sample site), `#<slug>` (`shelf.html?books=<n>`).
 */
export function loadBookData(
  entry: SiteCatalogBook,
  at: number,
  base: string,
  get?: (url: string) => Promise<Response>,
): Promise<BookPage> {
  if (entry.href.startsWith('#')) return sampleShelfData(entry, at)
  if (entry.href.startsWith('site.html?book='))
    return sampleSiteData(entry, base)
  return fetchBookData(entry, base, get)
}

/** The placeholder photo of a book's cards (`placeOf`): never asked, it holds the paper. */
export const placeId = (slug: string): string => `${slug}/page`

/**
 * The photo a card's slot names: the kit draws a face-less page (the shelf's book in hand) from slots, and this
 * one is never asked and holds the paper's colour, so that page stays the paper it was before the book opened.
 */
export function placeOf(slug: string, paper: string): Photo {
  return {
    id: placeId(slug),
    ratio: 1,
    src: {},
    dominant: paper,
    late: true,
    palette: [],
    focus: { x: 0.5, y: 0.5 },
  }
}

/**
 * A card's slot across the kit's spread (0–1, the gutter at 0.5): a whole spread for `both`; for one page, the
 * frames on that page clipped to it (`siteSlides` made it a card, so it has one). The kit's narrow reader brings a
 * page whose picture sits inside wide margins closer by this box (`zoomsFor`), as it does its own books (M296).
 */
function cardBox(book: CoreBook, card: SiteSlide): { x: number; w: number } {
  if (card.side === 'both') return { x: 0, w: 1 }
  const { widthMm: pageW, heightMm: pageH } = book.settings.trim
  const frames = book.spreads
    .slice(card.spread, card.spread + 1)
    .flatMap((spread) => resolveParentFrames(book, spread))
  const single = getSpreadSizeMm(book, card.spread).pageCount === 1
  const off = single || card.side === 'left' ? 0 : pageW
  let x0 = pageW
  let x1 = 0
  for (const { frame } of frames) {
    const r = frame.rect
    if (r.y >= pageH || r.y + r.height <= 0) continue
    const a = Math.max(0, r.x - off)
    const b = Math.min(pageW, r.x + r.width - off)
    if (b <= a) continue
    x0 = Math.min(x0, a)
    x1 = Math.max(x1, b)
  }
  const half = card.side === 'right' ? 0.5 : 0
  return { x: half + x0 / pageW / 2, w: (x1 - x0) / pageW / 2 }
}

/**
 * The opened book's spreads for the kit (P46a's `spreadsOf`) with one slot per phone card (D40, `siteSlides`): a
 * page with a frame on it is a card, a frame across the gutter makes the spread one card, a blank page is none.
 * The kit's narrow reader builds its sequence from these slots (each as wide as its page's frames); the faces draw
 * the pages.
 */
export function openedSpreads(data: SiteBookData, slug: string): Spread[] {
  const cards = siteSlides(data.book)
  return spreadsOf(data.book, data.entry).map((spread, i) => ({
    ...spread,
    slots: cards
      .filter((card) => card.spread === i)
      .map((card) => ({
        id: `${spread.id}-${card.side}`,
        ...cardBox(data.book, card),
        y: 0,
        h: 1,
        mode: 'fill' as const,
        page: undefined,
        photoId: placeId(slug),
        focus: { x: 0.5, y: 0.5 },
        zoom: 1,
      })),
  }))
}

/** The page's width in px a face of the kit's size `res` is drawn at: the three web sizes (rd-prod-w8 §11). */
export function faceWidth(res: number): number {
  if (res <= 640) return 480
  return res >= 3840 ? 3200 : res
}

/** Registers the placeholder of `slug` in the site's photos (the shelf and the reader share one table). */
export function holdPlace(
  photos: PhotosById,
  slug: string,
  paper: string,
): void {
  photos[placeId(slug)] ??= placeOf(slug, paper)
}
