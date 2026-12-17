import { CropInDesign } from '../photo/CropInDesign'
import { useView } from '../../state/view'
import { useCrop } from '../state/crop'

/** The frame in crop (Spec rd-prod-w3 §11 P28b), in `Layers`' `crop` slot: wave 2's `CropHost` on it. */
export function Crop() {
  const crop = useCrop()
  const { spreadId } = useView()
  if (crop === null || spreadId === null) return null
  return <CropInDesign spreadId={spreadId} frameId={crop} />
}
