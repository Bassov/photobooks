import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C04 (board `32` cell 7): Replace on while a photo is chosen in the tray (choosing it is rd-book). Esc keeps
   the photo and switches Replace off. */
export const name = "Replace on"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.coast} on="replace" live />
    </PhotoStage>
  )
}
