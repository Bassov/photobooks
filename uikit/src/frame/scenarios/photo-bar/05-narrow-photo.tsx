import { PHOTOS, PhotoPiece, PhotoStage } from "../../PhotoBar/PhotoPiece"

/* C05 (board `32` cell 8): a photo 190 wide, narrower than the bar: the bar keeps its width and centre and
   reaches over both sides (x −88), never out of the table. */
export const name = "Narrow photo"
export function Demo() {
  return (
    <PhotoStage>
      <PhotoPiece photo={PHOTOS.wave} width={190} live />
    </PhotoStage>
  )
}
