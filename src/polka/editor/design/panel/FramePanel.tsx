import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import {
  FrameSection,
  type FrameSectionProps,
  type SpreadMm,
} from '../../../kitDesign'
import { angleOf, frameFields, rectWithMm } from './frameValues'
import { StylesHost, type StyleProps } from './StylesHost'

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

/**
 * The Frame section of one photo or empty frame (Spec rd-prod-w3 §9 P25b): the kit's `FrameSection` over the book's
 * frame. X, Y, W, H in mm from the frame's own page commit by `setFrameRect`, Angle by `rotateFrame`, Order by
 * `reorderFrames`, Lock by `setFrameLocked`; each commit is one undo step. The Style list and its numbers are
 * `StylesHost`'s (P25c).
 */
export function FramePanel(props: FramePanelProps) {
  return (
    <StylesHost
      spreadId={props.spreadId}
      frame={props.frame}
      style={props.style}
      look={props.look}
    >
      {(styles) => <FrameFields {...props} styles={styles} />}
    </StylesHost>
  )
}

function FrameFields(props: FramePanelProps & { styles: StyleProps }) {
  const { spreadId, frame, size } = props
  const target = { spreadId, frameId: frame.id }
  return (
    <FrameSection
      {...props.styles}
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
