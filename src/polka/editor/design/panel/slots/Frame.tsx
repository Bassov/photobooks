import { frameStyleName } from '../../../../../core'
import { FramePanel } from '../FramePanel'
import { layerWord, spreadMmOf, stackEnds } from '../frameValues'
import { usePickedFrame } from '../usePicked'

/** A photo or empty frame's Frame section (Spec rd-prod-w3 §9 P25b). */
export function Frame() {
  const found = usePickedFrame()
  if (found === null) return null
  const { book, spread, frame } = found
  const styleId = frame.frameStyleId
  return (
    <FramePanel
      spreadId={spread.id}
      frame={frame}
      size={spreadMmOf(book)}
      layer={layerWord(spread, frame.id)}
      {...stackEnds(book, spread.id, [frame.id])}
      style={
        styleId === undefined
          ? 'None'
          : frameStyleName(styleId, book.frameStyles[styleId])
      }
    />
  )
}
