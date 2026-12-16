import { useState } from 'react'
import { dispatchBookOp } from '../../editor/bookStore'
import {
  CoverBarView,
  CoverPhotoSlot,
  CoverSetView,
  CoverText,
  DESIGNS,
  fontWords,
  type CoverBarGroup,
  type CoverBarViewProps,
  type CoverTextSlot,
} from '../kitCover'
import { CarryLayer } from '../editor/spread/CarryLayer'
import { coverOf, measureOf } from './coverModel'
import { CoverPhotoHost } from './CoverPhotoHost'
import { FALLBACK_FACE, facesOf, fontOps } from './faces'
import { spineHost } from './SpineHost'
import { useBook, useCoverPicture, waiting } from './useCoverPicture'
import { useCoverDrop } from './useCoverDrop'
import { useCoverPhoto } from './useCoverPhoto'
import { useCoverText, type CoverText as TextState } from './useCoverText'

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

/** The title and the back's text typed in place (P34b): the kit's `CoverText` on the screen's text state. */
function textSlot(text: TextState): CoverTextSlot {
  return (place, value, lines) => (
    <CoverText
      place={place}
      text={value}
      {...(lines ? { lines } : {})}
      {...text.stateOf(place)}
      onKeep={() => {
        text.keep()
      }}
      onRestore={text.restore}
    />
  )
}

/**
 * The Cover on the table (Designer Spec rd-prod-w5 §5 P34a, P34b): the kit's `CoverSetView` (back, spine and front,
 * the safe frames, the spine's note) and its `CoverBarView` over the open book. The back's text, the spine and the
 * title are typed in place, each kept text one undo step (P34b). The Title font list offers the book's three faces
 * and adds no file (P38c); the design and the colour are off (P35b). The front's photo is selected, cropped,
 * replaced and removed beside the front (`CoverPhotoHost`, P34d), and the front takes a carried tray photo
 * (`useCoverDrop` under P13's `CarryLayer`).
 */
export function CoverScreen() {
  const book = useBook()
  const picture = useCoverPicture(book)
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  const cover = coverOf(book, picture)
  const text = useCoverText(cover)
  const faces = facesOf(book)
  const measure = measureOf(book)
  const photo = useCoverPhoto(book, cover)
  useCoverDrop()
  return (
    <CoverPhotoSlot.Provider
      value={<CoverPhotoHost cover={text.shown} photo={photo} />}
    >
      <CoverSetView
        cover={text.shown}
        text={textSlot(text)}
        spine={spineHost(text)}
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
      <CarryLayer />
    </CoverPhotoSlot.Provider>
  )
}
