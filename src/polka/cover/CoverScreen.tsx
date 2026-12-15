import { useState } from 'react'
import { dispatchBookOp } from '../../editor/bookStore'
import {
  CoverBarView,
  CoverSetView,
  DESIGNS,
  fontWords,
  type CoverBarGroup,
  type CoverBarViewProps,
} from '../kitCover'
import { coverOf, measureOf } from './coverModel'
import { FALLBACK_FACE, facesOf, fontOps } from './faces'
import { useBook, useCoverPicture, waiting } from './useCoverPicture'

/** The bar's groups not built yet (rd-prod-w5 §2): the design and the colour until P35b. */
const OFF: readonly CoverBarGroup[] = ['design', 'colour']

const words: CoverBarViewProps['words'] = (kind, file) =>
  fontWords(kind, file, FALLBACK_FACE)

const NOTHING = () => undefined

/** The pager's Next: the front endpaper once P36b runs the sequence; a stand-in until then. */
const onNext = NOTHING

/** A pick in the Title font list: the book's title font, one undo step. */
function pickFont(name: string) {
  for (const op of fontOps(name)) dispatchBookOp(op)
}

/**
 * The Cover on the table (Designer Spec rd-prod-w5 §5 P34a): the kit's `CoverSetView` (back, spine and front, the
 * safe frames, the spine's note) and its `CoverBarView` over the open book. The Title font list offers the book's
 * three faces and adds no file (P38c); the design and the colour are off (P35b); the texts are at rest (P34b) and
 * the photo takes no pointer (P34d).
 */
export function CoverScreen() {
  const book = useBook()
  const picture = useCoverPicture(book)
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  const cover = coverOf(book, picture)
  const faces = facesOf(book)
  const measure = measureOf(book)
  return (
    <>
      <CoverSetView
        cover={cover}
        spineMm={measure.spineMm}
        note={measure.note}
        faces={faces}
        safe={measure.safe}
        page={measure.page}
        noteRef={setNote}
        {...waiting(picture)}
      />
      <CoverBarView
        cover={cover}
        onDesign={NOTHING}
        onColour={NOTHING}
        onFont={pickFont}
        note={note}
        designs={DESIGNS}
        // the colour group is off: the book's own cloth only (P35b's six swatches)
        colours={[cover.colour]}
        faces={faces}
        font={cover.font ?? ''}
        words={words}
        onNext={onNext}
        off={OFF}
        canAdd={false}
      />
    </>
  )
}
