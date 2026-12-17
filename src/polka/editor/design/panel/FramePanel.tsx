import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import {
  FrameSection,
  type FrameSectionProps,
  type SpreadMm,
} from '../../../kitDesign'
import { angleOf, frameFields, rectWithMm } from './frameValues'

export interface FramePanelProps {
  spreadId: string
  frame: Frame
  /** The spread's size in mm (X is read from the frame's own page). */
  size: SpreadMm
  /** `layer 2 of 6`. */
  layer: string
  atBack: boolean
  atFront: boolean
  /** The frame's style as the kit's list keys it, and its numbers. */
  style: string
  look: FrameSectionProps['look']
}

/** Style choices are P25c's (Spec rd-prod-w3 §9): the list shows the frame's style and does nothing yet. */
const inert = () => undefined

/**
 * The Frame section of one photo or empty frame (Spec rd-prod-w3 §9 P25b): the kit's `FrameSection` over the book's
 * frame. X, Y, W, H in mm from the frame's own page commit by `setFrameRect`, Angle by `rotateFrame`, Order by
 * `reorderFrames`, Lock by `setFrameLocked`; each commit is one undo step.
 */
export function FramePanel(props: FramePanelProps) {
  const { spreadId, frame, size } = props
  const target = { spreadId, frameId: frame.id }
  return (
    <FrameSection
      {...frameFields(frame, size)}
      onMm={(key, v) => {
        dispatchBookOp({
          type: 'setFrameRect',
          ...target,
          rect: rectWithMm(frame, key, v, size),
        })
      }}
      angle={angleOf(frame)}
      onAngle={(v) => {
        dispatchBookOp({ type: 'rotateFrame', ...target, rotationDeg: v })
      }}
      style={props.style}
      look={props.look}
      own={[]}
      onStyle={inert}
      onLook={inert}
      onSaveAs={inert}
      layer={props.layer}
      atBack={props.atBack}
      atFront={props.atFront}
      onOrder={(move) => {
        dispatchBookOp({
          type: 'reorderFrames',
          spreadId,
          frameIds: [frame.id],
          move,
        })
      }}
      locked={frame.locked === true}
      onLocked={(on) => {
        dispatchBookOp({ type: 'setFrameLocked', ...target, locked: on })
      }}
    />
  )
}
