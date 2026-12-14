import { FONTS } from "../demo/cover"
import { toneOf } from "../photoTone"
import { type CoverFaceProps as ViewProps, CoverFaceView } from "./CoverFaceView"

export type { CoverFaceSide, CoverTextSlot } from "./CoverFaceView"

export type CoverFaceProps = Pick<ViewProps, "cover" | "face" | "text" | "words" | "mark">

/** The kit's face (`CoverFaceView`) on the sample's data: the sample's title faces and its picture's tone. */
export function CoverFace(props: CoverFaceProps) {
  return <CoverFaceView {...props} faces={FONTS} tone={toneOf(props.cover.photo.src)} />
}
