import { TextPanel } from '../../text/TextPanel'
import { usePickedFrame } from '../usePicked'

/** A text frame's Text section (Spec rd-prod-w3 §10 P27d). */
export function Text() {
  const found = usePickedFrame()
  if (found?.frame.kind !== 'text') return null
  return (
    <TextPanel book={found.book} spread={found.spread} frame={found.frame} />
  )
}
