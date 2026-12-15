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

/** The long edge the cover's one file is listed at: the kit's 1600 size (`photoOf`). */
const COVER_EDGE = 1600

/** The cover's picture at `url` as an `ImageRef`: one file of its asset's size, listed at the display size. */
function coverRef(
  url: string,
  asset:
    { widthPx?: number | undefined; heightPx?: number | undefined } | undefined,
): ImageRef {
  const w = Math.max(asset?.widthPx ?? 0, 0) || 1
  const h = Math.max(asset?.heightPx ?? 0, 0) || 1
  const listed = Math.round((COVER_EDGE * w) / Math.max(w, h))
  return { src: url, srcset: `${url} ${String(listed)}w`, w, h }
}

/**
 * The live book (not a published one) as the kit's `Book`: the entry the site
 * writes (`siteBookFacts`, `designOf`), `bookOf` and its spreads, the cover's
 * picture at `coverUrl` (the editor's; none without a Front photo), the author
 * from the site's settings. `now` is the year's clock. Nothing is written.
 */
export function previewOf(
  core: CoreBook,
  site: SiteSettings,
  coverUrl: string | undefined,
  now: number,
): PreviewData {
  const title = displayBookTitle(core.title)
  const coverId = core.cover.front.assetId
  const ref =
    coverId === undefined || coverUrl === undefined
      ? null
      : coverRef(coverUrl, core.assets[coverId])
  const facts = siteBookFacts(core, now)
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
    ink: facts.spine.ink,
    place: 'top',
    ...facts,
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
