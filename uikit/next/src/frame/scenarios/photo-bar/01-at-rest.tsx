import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C01 (spec 5 `photo-bar`, board `32` cell 1): at rest, inside the photo's lower edge, 10 px up, centred.
   Cells 2 to 4 (pointer, focus, held) are its real states. */
export const name = "At rest"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.coast} live />
    </PhotoStage>
  )
}
