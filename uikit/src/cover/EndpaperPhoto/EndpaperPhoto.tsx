import { toneOf } from "../photoTone"
import { EndpaperImageView, EndpaperSelectionView } from "./EndpaperPhotoView"
import type { EndpaperPhoto as Photo, EndpaperPhotoState } from "./useEndpaperPhoto"

/** The kit's endpaper photo (`EndpaperImageView`) on a demo photo: its tone from the sample's files. */
export function EndpaperImage({ photo }: { photo: Photo }) {
  return <EndpaperImageView photo={photo} tone={toneOf(photo.src)} />
}

/** The kit's endpaper selection (`EndpaperSelectionView`) on the demo's `useEndpaperPhoto` state. */
export function EndpaperSelection({ photo }: { photo: EndpaperPhotoState }) {
  return <EndpaperSelectionView photo={photo} />
}
