import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C03 (board `32` cell 6): Caption on while the caption is typed (typing it is rd-book). */
export const name = "Caption on"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.coast} on="caption" live />
    </PhotoStage>
  )
}
