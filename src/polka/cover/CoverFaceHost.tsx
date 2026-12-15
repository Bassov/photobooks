import { CoverFaceView } from '../kitCover'
import { coverOf } from './coverModel'
import { facesOf } from './faces'
import { useBook, useCoverPicture, waiting } from './useCoverPicture'

/**
 * The front of the open book's cover (Designer Spec rd-prod-w5 §5 P34a): the kit's `CoverFaceView` on the book's
 * cover and faces, for the whole book's cell. `onOpen`: a click on it opens the Cover.
 */
export function CoverFaceHost({ onOpen }: { onOpen: () => void }) {
  const book = useBook()
  const picture = useCoverPicture(book)
  return (
    <div style={{ display: 'contents' }} onClick={onOpen}>
      <CoverFaceView
        cover={coverOf(book, picture)}
        face="front"
        faces={facesOf(book)}
        {...waiting(picture)}
      />
    </div>
  )
}
