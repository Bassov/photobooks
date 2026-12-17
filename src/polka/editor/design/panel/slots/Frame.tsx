import { FramePanel } from '../FramePanel'
import { layerWordOf, spreadMmOf, stackEnds, styleOf } from '../frameValues'
import { usePickedFrame } from '../usePicked'

/** A photo or empty frame's Frame section (Spec rd-prod-w3 §9 P25b). */
export function Frame() {
  const found = usePickedFrame()
  if (found === null) return null
  const { book, spread, frame } = found
  return (
    <FramePanel
      spreadId={spread.id}
      frame={frame}
      size={spreadMmOf(book)}
      layer={layerWordOf(spread, frame.id)}
      {...stackEnds(book, spread.id, [frame.id])}
      {...styleOf(book, frame)}
    />
  )
}
