import type { Cover } from "../demo/cover"
import { CoverPhotoView } from "./CoverPhotoView"
import type { CoverPhotoState } from "./useCoverPhoto"

/** The kit's photo selection (`CoverPhotoView`) on the demo's `useCoverPhoto` state. */
export function CoverPhoto({ cover, photo }: { cover: Cover; photo: CoverPhotoState }) {
  return <CoverPhotoView cover={cover} photo={photo} />
}
