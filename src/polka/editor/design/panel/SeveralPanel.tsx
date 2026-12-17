import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import {
  AlignSection,
  DistributeSection,
  OrderSection,
} from '../../../kitDesign'
import { ALIGN_EDGE, axisOf, lockedWordOf, severalOff } from './frameValues'

export interface SeveralPanelProps {
  spreadId: string
  /** The picked frames, two at least. */
  frames: readonly Frame[]
  /** `layers 3–5 of 6`. */
  layers: string
  atBack: boolean
  atFront: boolean
}

/**
 * Several frames' sections (Spec rd-prod-w3 §9 P25b): the kit's `AlignSection`, `DistributeSection`, `OrderSection`
 * over the book. Align moves the frames that are not locked and is off under two of them, Distribute under three;
 * Order moves the frames as one; Lock is on when every frame is locked and locks them all otherwise.
 */
export function SeveralPanel(props: SeveralPanelProps) {
  const { spreadId, frames } = props
  const frameIds = frames.map((f) => f.id)
  const off = severalOff(frames)
  return (
    <>
      <AlignSection
        isDisabled={off.align}
        onAlign={(move) => {
          dispatchBookOp({
            type: 'alignFrames',
            spreadId,
            frameIds,
            edge: ALIGN_EDGE[move],
          })
        }}
      />
      <DistributeSection
        isDisabled={off.distribute}
        onDistribute={(across) => {
          dispatchBookOp({
            type: 'distributeFrames',
            spreadId,
            frameIds,
            axis: axisOf(across),
          })
        }}
      />
      <OrderSection
        layers={props.layers}
        atBack={props.atBack}
        atFront={props.atFront}
        onOrder={(move) => {
          dispatchBookOp({ type: 'reorderFrames', spreadId, frameIds, move })
        }}
        allLocked={frames.every((f) => f.locked === true)}
        count={lockedWordOf(frames)}
        onLocked={(on) => {
          dispatchBookOp({
            type: 'setFramesLocked',
            spreadId,
            frameIds,
            locked: on,
          })
        }}
      />
    </>
  )
}
