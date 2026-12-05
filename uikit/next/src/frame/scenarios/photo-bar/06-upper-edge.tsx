import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C06 (board `32` cell 9): the photo's lower edge is out of sight (past the piece's lower edge), so the bar
   stands inside its upper edge, 10 px down. */
export const name = "At the upper edge"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.bay} height={220} top={14} live />
    </PhotoStage>
  )
}
