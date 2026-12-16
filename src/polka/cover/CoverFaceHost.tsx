import { CoverFaceView, type CoverFaceSide } from '../kitCover'
import { coverOf } from './coverModel'
import { facesOf } from './faces'
import { useBook, useCoverPicture, waiting } from './useCoverPicture'

/**
 * One face of the open book's cover (Designer Spec rd-prod-w5 §5 P34a, P34b X4): the kit's `CoverFaceView` on the
 * book's cover and faces, for the whole book's Cover cell (`front`) and its Back cover cell (`back`: the back's text
 * at the cell's scale). `onOpen`: a click on it opens the Cover.
 */
export function CoverFaceHost({
  onOpen,
  face = 'front',
}: {
  onOpen: () => void
  face?: CoverFaceSide
}) {
  const book = useBook()
  const picture = useCoverPicture(book)
  return (
    <div style={{ display: 'contents' }} onClick={onOpen}>
      <CoverFaceView
        cover={coverOf(book, picture)}
        face={face}
        faces={facesOf(book)}
        {...waiting(picture)}
      />
    </div>
  )
}
