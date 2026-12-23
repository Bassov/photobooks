import { memo } from 'react'
import { FramePanel, type FramePanelProps } from '../FramePanel'
import {
  layerWordOf,
  sameFrameSection,
  spreadMmOf,
  stackEnds,
  styleOf,
} from '../frameValues'
import { usePickedFrame } from '../usePicked'

// a key typed in a text frame (its content alone) leaves the section as it was drawn
const Panel = memo(FramePanel, (a: FramePanelProps, b: FramePanelProps) =>
  sameFrameSection({ ...a }, { ...b }),
)

/** A photo or empty frame's Frame section (Spec rd-prod-w3 §9 P25b). */
export function Frame() {
  const found = usePickedFrame()
  if (found === null) return null
  const { book, spread, frame } = found
  return (
    <Panel
      spreadId={spread.id}
      frame={frame}
      size={spreadMmOf(book)}
      layer={layerWordOf(spread, frame.id)}
      {...stackEnds(book, spread.id, [frame.id])}
      {...styleOf(book, frame)}
    />
  )
}
