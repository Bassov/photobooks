import type { Book as CoreBook } from '../../core'
import { designOf, type CoverDesign } from '../../core/coverDesign'
import { lightOn, stampOn } from '../../core/coverTone'
import type { SiteCatalogBook } from '../../site/siteInput'
import type { Cover, KitCoverDesign, KitTitleFont } from './kitShape'

/** A catalog entry; `design` is written from P49a on, absent in older sites. */
export type ShelfEntry = SiteCatalogBook & { design?: CoverDesign }

/** The core's design names as the kit's letters (`coverDesign.ts` `CoverDesign`). */
const KIT_DESIGN: Record<CoverDesign, KitCoverDesign> = {
  photo: 'A',
  'cloth-photo': 'B',
  type: 'C',
  band: 'D',
}

/** The id the cover's picture has in the shelf's `photosById`. */
export function coverPhotoId(slug: string): string {
  return `${slug}-cover`
}

/**
 * The entry's design: its own, else what `designOf` gives a book saved with
 * none (`photo` with a cover picture, `type` without). `designOf` reads only
 * the cover's style and front.
 */
function designOfEntry(entry: ShelfEntry): CoverDesign {
  const cover = {
    style: { design: entry.design },
    front: { assetId: entry.cover === null ? undefined : 'cover' },
  }
  return designOf({ cover } as unknown as CoreBook)
}

/**
 * The kit's `Cover` of a catalog entry. Every colour is the entry's or a
 * rule of `coverTone.ts`; `dominant` is the cover picture's waiting colour.
 */
export function coverOf(
  entry: ShelfEntry,
  slug: string,
  dominant: string,
): Cover {
  const cloth = entry.spine.cloth
  return {
    design: KIT_DESIGN[designOfEntry(entry)],
    photoId: entry.cover === null ? '' : coverPhotoId(slug),
    title: entry.title,
    year: entry.year,
    color: cloth,
    ink: stampOn(cloth),
    titleAt: entry.place === 'bottom' ? 'low' : 'top',
    scrim: false,
    onPhoto: lightOn(entry.ink) ? 'ink' : 'white',
    onSpine: lightOn(dominant) ? 'white' : 'ink',
    wash: cloth,
    ...(entry.cover === null || entry.coverCrop === undefined
      ? {}
      : { crop: entry.coverCrop }),
    ...titleFontOf(entry.titleFont),
  }
}

/**
 * The entry's Title font for the front title (site-viewer "Cover title
 * face"); a missing (older site) or unknown value is left out, so the design
 * keeps its own face.
 */
function titleFontOf(font: string | undefined): { titleFont?: KitTitleFont } {
  return font === 'serif' || font === 'serif-italic' || font === 'sans'
    ? { titleFont: font }
    : {}
}
