import { CaptionPanel } from '../CaptionPanel'
import { usePickedFrame } from '../usePicked'

/** A photo frame's Caption section (Spec rd-prod-w3 §9 P25b); an empty frame has none (kit "Empty frame"). */
export function Caption() {
  const found = usePickedFrame()
  if (found?.frame.assetId === undefined) return null
  return <CaptionPanel spreadId={found.spread.id} frame={found.frame} />
}
