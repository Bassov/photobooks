import type { CSSProperties } from 'react'
import { groundOf, Picture } from '../kit'
import type { CoverCrop } from '../kitCover'
import './sheetImage.css'

function pct(f: number): string {
  return `${(f * 100).toFixed(3)}%`
}

/** A quarter turn: the image sized as its place turned (the crop's box is a size container), so it covers it again. */
function turned(turn: number): CSSProperties | undefined {
  const q = turn % 4
  if (q === 0) return undefined
  const rotate = `${String(q * 90)}deg`
  if (q === 2) return { rotate }
  return {
    width: '100cqh',
    height: '100cqw',
    left: '50%',
    top: '50%',
    translate: '-50% -50%',
    rotate,
  }
}

/** The photo across an endpaper (the kit's `EndpaperImageView`): `object-fit: cover` about its middle; the sheet's
 *  crop zooms, moves and turns it. The Endpapers screen's sheet and the Whole book's cell both draw it, so a cell
 *  shows its sheet's crop (M336). While its picture is on its way the table's ground shows. */
export function SheetImage({
  src,
  crop,
  onLoad,
}: {
  src: string | undefined
  crop: CoverCrop
  /** The picture's file arrived (the Whole book's cell reads its thumb's size here, M346). */
  onLoad?: (img: HTMLImageElement) => void
}) {
  const { x, y, zoom, turn } = crop
  return (
    <span
      className="pk-endphoto"
      style={{
        ...groundOf(),
        transform: `translate(${pct(x)}, ${pct(y)}) scale(${String(zoom / 100)})`,
      }}
    >
      {src === undefined ? null : (
        <Picture
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          onLoad={(e) => {
            onLoad?.(e.currentTarget)
          }}
          style={{ objectPosition: '50% 50%', ...turned(turn) }}
        />
      )}
    </span>
  )
}
