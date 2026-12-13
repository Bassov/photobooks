import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C02 (board `32` cell 5): zoom 160 %, the photo scaled 1.6 in its frame; the halo shows while the thumb is held. */
export const name = "Zoom 160 %"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.coast} zoom={160} live />
    </PhotoStage>
  )
}
