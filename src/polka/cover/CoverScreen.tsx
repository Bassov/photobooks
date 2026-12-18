import { useState } from 'react'
import { dispatchBookOp } from '../../editor/bookStore'
import {
  CoverBarView,
  CoverPhotoSlot,
  CoverSetView,
  CoverText,
  DESIGNS,
  fontWords,
  type CoverBarViewProps,
  type CoverDesign,
  type CoverTextSlot,
} from '../kitCover'
import { CarryLayer } from '../editor/spread/CarryLayer'
import { coverSentence } from './carryStatus'
import { CarryStatus } from './CarryStatus'
import { swatchesOf } from './colours'
import { coverOf, measureOf, wordOf } from './coverModel'
import { CoverPhotoHost } from './CoverPhotoHost'
import { FALLBACK_FACE, facesOf, fontOps } from './faces'
import { spineHost } from './SpineHost'
import { useBook, useCoverPicture, waiting } from './useCoverPicture'
import { useCoverDrop } from './useCoverDrop'
import { useCoverPhoto } from './useCoverPhoto'
import { useCoverText, type CoverText as TextState } from './useCoverText'
import { useScreenKeys, walk } from './walk'

const words: CoverBarViewProps['words'] = (kind, file) =>
  fontWords(kind, file, FALLBACK_FACE)

/** The pager's Next: the next screen of the walk (P36b), the front endpaper or the first spread. */
const onNext = () => {
  walk(1)
}

/** A pick in the Title font list: the book's title font, one undo step. */
function pickFont(name: string) {
  for (const op of fontOps(name)) dispatchBookOp(op)
}

/** A pick in the Design group: the book's design, saved as its word, one undo step (P35b). */
function pickDesign(design: CoverDesign) {
  dispatchBookOp({
    type: 'setCoverStyle',
    patch: { design: wordOf(design) },
  })
}

/** A pick in the Colour group: the book's cloth, one undo step (P35b). */
function pickColour(backFill: string) {
  dispatchBookOp({ type: 'setCoverStyle', patch: { backFill } })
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
 * and adds no file (P38c); a pick in the Design or the Colour group is the book's design or cloth, one step each
 * (P35b), and redraws any mark standing on the faces. The front's photo is selected, cropped,
 * replaced and removed beside the front (`CoverPhotoHost`, P34d), and the front takes a carried tray photo
 * (`useCoverDrop` under P13's `CarryLayer`) and, while it is carried, the status line says so (`CarryStatus`, M290). The pager's Next and → walk on (P36b); Esc with nothing picked goes
 * back to the whole book.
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
  useScreenKeys(photo.selected)
  return (
    <>
      {/* the photo's selection stands on the set's front only: the bar's design thumbnails draw faces too */}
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
      </CoverPhotoSlot.Provider>
      <CoverBarView
        cover={cover}
        onDesign={pickDesign}
        onColour={pickColour}
        onFont={pickFont}
        note={note}
        designs={DESIGNS}
        colours={swatchesOf(cover.colour)}
        faces={faces}
        font={cover.font ?? ''}
        words={words}
        onNext={onNext}
        canAdd={false}
      />
      <CarryStatus
        sentence={coverSentence(book.cover.style.design === 'type')}
      />
      <CarryLayer />
    </>
  )
}
