import type { Book as CoreBook } from '../../core'
import { designOf } from '../../core/coverDesign'
import { pagesOf } from '../../core/pages'
import { displayBookTitle } from '../../project/bookTitle'
import type { SiteSettings } from '../../project/types'
import { bookFormatFromTrim } from '../../render/bookObjectLayout'
import { bookOf, spreadsOf } from '../../shelf/model/bookOf'
import { coverPhotoId, type ShelfEntry } from '../../shelf/model/coverOf'
import type { Book, PhotosById } from '../../shelf/model/kitShape'
import { ownerOf } from '../../shelf/model/owner'
import { photoOf } from '../../shelf/model/photos'
import type { ImageRef } from '../../site/siteInput'
import { siteBookFacts, siteMetaOf } from '../../site/siteModel'

/** The cover's picture as the editor shows it: its url and the asset's size. */
export interface PreviewCover {
  url: string
  widthPx: number
  heightPx: number
}

/** What the Preview shows of the live book (Designer Spec rd-prod-w8 §9 P50a). */
export interface PreviewData {
  /** The strip's title: the book's, as the bar shows it. */
  title: string
  /** The catalog entry the site would write for it: the model's and the faces' input. */
  entry: ShelfEntry
  book: Book
  photosById: PhotosById
  author: string
}

/** The catalog entry's spine ink for the place (unused by the kit's book; the old Preview's value). */
const INK = '#F5F5F5'
/** The long edge the cover's one file is listed at: the kit's 1600 size (`photoOf`). */
const COVER_EDGE = 1600

/** The cover's picture as an `ImageRef`: one file, listed at the display size. */
function coverRef({ url, widthPx, heightPx }: PreviewCover): ImageRef {
  const w = widthPx > 0 ? widthPx : 1
  const h = heightPx > 0 ? heightPx : 1
  const listed = Math.round((COVER_EDGE * w) / Math.max(w, h))
  return { src: url, srcset: `${url} ${String(listed)}w`, w, h }
}

/**
 * The live book (not a published one) as the kit's `Book`: the entry the site
 * writes (`siteBookFacts`, `designOf`), `bookOf` and its spreads, the cover's
 * picture from the editor (`cover`, none without a Front photo), the author
 * from the site's settings. `now` is the year's clock. Nothing is written.
 */
export function previewOf(
  core: CoreBook,
  site: SiteSettings,
  cover: PreviewCover | undefined,
  now: number,
): PreviewData {
  const title = displayBookTitle(core.title)
  const ref =
    cover === undefined || core.cover.front.assetId === undefined
      ? null
      : coverRef(cover)
  const entry: ShelfEntry = {
    id: core.id,
    href: '',
    title,
    pages: pagesOf(core.spreads.length),
    fmt: bookFormatFromTrim(
      core.settings.trim.widthMm,
      core.settings.trim.heightMm,
    ),
    cover: ref,
    ink: INK,
    place: 'top',
    ...siteBookFacts(core, now),
    design: designOf(core),
  }
  const book: Book = { ...bookOf(entry), spreads: spreadsOf(core, entry) }
  const photosById: PhotosById =
    ref === null
      ? {}
      : {
          [coverPhotoId(book.slug)]: photoOf(
            coverPhotoId(book.slug),
            ref,
            entry.paper,
          ),
        }
  return {
    title,
    entry,
    book,
    photosById,
    author: ownerOf(siteMetaOf({ site })).name,
  }
}
