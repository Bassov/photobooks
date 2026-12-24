import { BARE_PLATE_RATIO, defaultCoverStyle, stampOn } from '../../core'
import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import type { BookSummary } from '../../project'
import { LETTER } from '../cover/coverModel'
import { faceName, FACES } from '../cover/faces'
import { CoverFaceView, type Cover } from '../kitCover'

export interface TileCoverProps {
  summary: BookSummary
}

/** The book's design (`coverDesign`, the core's `designOf`); a summary without one reads R4: `Photo all over` with a
 *  front photo, `Type only` without. */
const designOfSummary = (summary: BookSummary): Cover['design'] =>
  summary.coverDesign === undefined
    ? summary.coverCacheKey === undefined
      ? 'C'
      : 'A'
    : LETTER[summary.coverDesign]

/** The summary as the kit's `Cover`, as the cover's `coverOf` reads the open book: its design, the cloth
 *  `coverBackFill` with the kit's stamp, the front's typed title (`coverTitle`; the book's title without one) in the
 *  cover's font, the front photo laid about the middle with the Cover screen's crop (`coverCrop`, the one rule of
 *  `coverCropMove`). */
function coverOfSummary(summary: BookSummary, src: string | undefined): Cover {
  const colour = summary.coverBackFill ?? defaultCoverStyle().backFill
  return {
    design: designOfSummary(summary),
    colour,
    ink: stampOn(colour),
    title: summary.coverTitle ?? summary.title,
    back: '',
    font: faceName(summary.coverTitleFont ?? defaultCoverStyle().titleFont),
    photo: {
      id: summary.coverCacheKey ?? '',
      src: src ?? '',
      alt: '',
      focus: { x: 0.5, y: 0.5 },
      ratio: BARE_PLATE_RATIO,
      onPhoto: 'white',
    },
    ...(summary.coverCacheKey === undefined
      ? { photoState: 'none' as const }
      : {}),
    ...(summary.coverCrop === undefined ? {} : { crop: summary.coverCrop }),
  }
}

/** The `face` of a book's tile (Designer Spec rd-prod-w5 §6 P35c): the same kit face as the whole book's Cover
 *  cell and the Cover screen, drawn from the book's summary (the tile's book is not the open one). The photo comes
 *  through the derived cache; while it is on its way the face shows its ground. */
export function TileCover({ summary }: TileCoverProps) {
  const src = useCachedCoverUrl(summary.coverCacheKey)
  return (
    <CoverFaceView
      cover={coverOfSummary(summary, src)}
      face="front"
      faces={FACES}
      {...(src === undefined ? { picture: null } : {})}
    />
  )
}
