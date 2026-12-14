import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import type { BookSummary } from '../../project'
import { Picture } from '../kit'
import { coverPosition, tileTitle, tileTitleStyle } from './booksView'
import './TileCover.css'

export interface TileCoverProps {
  summary: BookSummary
  /** The cover's width at 160 tall. */
  width: number
}

/** The `face` of a book's tile (Spec rd-prod-w1 §6 "The cover on a tile"):
 *  the front as the product paints it, the photo through the derived cache
 *  over the cloth `coverBackFill`, the title in the cover's own font. While
 *  the photo is on its way, or when its file is gone, the cloth and the title
 *  stand alone (no toast: missing files are P18's). */
export function TileCover({ summary, width }: TileCoverProps) {
  const url = useCachedCoverUrl(summary.coverCacheKey)
  const position = coverPosition(summary)
  return (
    <span
      className="po-tilecover"
      data-cover={url === undefined ? 'cloth' : 'photo'}
      style={
        summary.coverBackFill === undefined
          ? undefined
          : { backgroundColor: summary.coverBackFill }
      }
    >
      {url === undefined ? null : (
        <Picture
          src={url}
          alt=""
          draggable={false}
          style={
            position === undefined ? undefined : { objectPosition: position }
          }
        />
      )}
      <span
        className="po-tilecover-title"
        style={tileTitleStyle(summary, width, url !== undefined)}
      >
        {tileTitle(summary)}
      </span>
    </span>
  )
}
