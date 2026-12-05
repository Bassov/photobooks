import type { ReactNode } from "react"
import { PHOTOS, PhotoPiece, type PhotoPieceProps } from "../../frame/PhotoBar/PhotoPiece"
import type { CardMeta } from "../sections"
import "./255-photo-bar.css"

export const card: CardMeta = {
  id: "photo-bar",
  title: "Photo bar",
  group: "Actions",
  span: 12,
  note: "Arrange, one photo selected. Five things to do with it; the bar leaves when the photo is let go",
}

/* The nine cells of the Studio's board `32`, in its order and words: each a piece of a page with the photo
   selected and the real PhotoBar where it stands; cells 2 to 4 force their state. */
const CELLS: readonly { id: string; caption: ReactNode; piece: PhotoPieceProps }[] = [
  {
    id: "rest",
    caption: (
      <>
        <b>At rest</b>, as accepted: 36 tall, radius 10, inside the photo’s lower edge, 10 px up, centred
      </>
    ),
    piece: { photo: PHOTOS.coast },
  },
  {
    id: "hover",
    caption: (
      <>
        <b>A button under the pointer:</b> a light tint, 16 %. The words stay as they are
      </>
    ),
    piece: { photo: PHOTOS.coast, force: { rotate: "hover" } },
  },
  {
    id: "focus",
    caption: (
      <>
        <b>Focus from the keyboard:</b> the ring is yellow on ink, 2 px, 1 px away. Tab walks the slider and the four
        buttons
      </>
    ),
    piece: { photo: PHOTOS.coast, force: { replace: "focus" } },
  },
  {
    id: "held",
    caption: (
      <>
        <b>Held down:</b> tint 30 %, the button a touch smaller
      </>
    ),
    piece: { photo: PHOTOS.coast, force: { remove: "pressed" } },
  },
  {
    id: "zoom",
    caption: (
      <>
        <b>Zoom in hand:</b> the thumb has a halo, the number follows it, the photo under it follows too. 100 to 400 %
      </>
    ),
    piece: { photo: PHOTOS.coast, zoom: 160, force: { zoom: "drag" } },
  },
  {
    id: "caption",
    caption: (
      <>
        <b>Caption is on</b> while the caption under the photo is typed: tint 24 %. Enter or a click elsewhere ends it
      </>
    ),
    piece: { photo: PHOTOS.coast, on: "caption" },
  },
  {
    id: "replace",
    caption: (
      <>
        <b>Replace is on:</b> the next photo clicked in the tray takes this frame. Esc, or Replace again, keeps the
        photo
      </>
    ),
    piece: { photo: PHOTOS.coast, on: "replace" },
  },
  {
    id: "narrow",
    caption: (
      <>
        <b>A photo narrower than the bar:</b> the bar keeps its width and its centre, and reaches over both sides
      </>
    ),
    piece: { photo: PHOTOS.wave, width: 190 },
  },
  {
    id: "upper",
    caption: (
      <>
        <b>The lower edge is out of sight,</b> or under the bar of the spread: the bar stands inside the upper edge,
        10 px down
      </>
    ),
    piece: { photo: PHOTOS.bay, height: 220, top: 14 },
  },
]

export default function PhotoBarCard() {
  return (
    <div className="pk-pbgrid">
      {CELLS.map((c) => (
        <figure key={c.id} data-cell={c.id}>
          <PhotoPiece {...c.piece} />
          <figcaption>{c.caption}</figcaption>
        </figure>
      ))}
    </div>
  )
}
