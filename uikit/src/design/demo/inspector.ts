import { type Photo, trayPhotoId } from "../../book/demo/book"
import { fileName } from "../../sample/photos"
import { PHOTOS } from "../../sample/thailand.data"
import type { PhotoFile } from "../Inspector/values"

/* What the inspector shows of a frame: the pure part lives in `design/Inspector/values.ts` (millimetres of the
   spread given, the kit's 560 × 210 mm when left out), re-exported here so the demo's callers keep their path; the
   sample's file facts stay here. Sample data. */

export {
  ADJUST,
  type Adjust,
  aligned,
  type AlignMove,
  atEnd,
  distributed,
  type FrameKey,
  frameMm,
  fromPhotos,
  LAYERS_7_8,
  layersWord,
  layerWord,
  lockedWord,
  NO_ADJUST,
  onRightPage,
  type OrderMove,
  pageWord,
  type PhotoFile,
  type PhotoStart,
  type PhotoState,
  photoState,
  ppiOf,
  rangeOf,
  reorder,
  reorderMany,
  signed,
  WARN_UNDER,
  withMm,
} from "../Inspector/values"

/** The sample photo's file: its name and pixels (`06.webp`, 2880 × 3840: the sample's data, Designer Spec
 *  rd-demo-book 4). */
export function photoFile(photo: Photo): PhotoFile {
  const nn = trayPhotoId(photo.id)
  const p = PHOTOS.find((q) => q.id === nn)
  return p ? { name: fileName(nn), w: p.w, h: p.h } : { name: `${nn}.jpg`, w: 2200, h: 1467 }
}
