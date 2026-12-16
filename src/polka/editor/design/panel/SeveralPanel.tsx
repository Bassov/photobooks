import { useId } from 'react'
import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { NumRange, Section, Switch } from '../../../kit'
import {
  alignCommands,
  axisOf,
  distributeCommands,
  edgeOf,
  lockedWord,
  orderCommands,
  severalOff,
  zMoveOf,
} from './frameValues'
import { IconGroup } from './IconGroup'
import './panel.css'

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
 * Several frames' sections (Spec rd-prod-w3 §9 P25b; the kit's `AlignSection`, `DistributeSection`, `OrderSection`,
 * closed to this tree, drawn as they are): Align moves the frames that are not locked and is off under two of them,
 * Distribute under three; Order moves the frames as one; Lock is on when every frame is locked and locks them all
 * otherwise, `1 of 3 locked` beside it when some are.
 */
export function SeveralPanel(props: SeveralPanelProps) {
  const { spreadId, frames } = props
  const lockId = useId()
  const countId = useId()
  const frameIds = frames.map((f) => f.id)
  const off = severalOff(frames)
  const count = lockedWord(frames)
  return (
    <>
      <Section title="Align">
        <IconGroup
          aria-label="Align"
          commands={alignCommands(off.align)}
          onCommand={(id) => {
            const edge = edgeOf(id)
            if (edge !== null)
              dispatchBookOp({ type: 'alignFrames', spreadId, frameIds, edge })
          }}
        />
      </Section>
      <Section title="Distribute">
        <div className="pk-insp-two">
          <IconGroup
            aria-label="Distribute"
            commands={distributeCommands(off.distribute)}
            onCommand={(id) => {
              const axis = axisOf(id)
              if (axis !== null)
                dispatchBookOp({
                  type: 'distributeFrames',
                  spreadId,
                  frameIds,
                  axis,
                })
            }}
          />
        </div>
      </Section>
      <Section title="Order">
        <div className="pk-insp-order">
          <IconGroup
            aria-label="Order"
            commands={orderCommands(props)}
            onCommand={(id) => {
              const move = zMoveOf(id)
              if (move !== null)
                dispatchBookOp({
                  type: 'reorderFrames',
                  spreadId,
                  frameIds,
                  move,
                })
            }}
          />
          <span className="pk-insp-layers">
            <NumRange>{props.layers}</NumRange>
          </span>
        </div>
        <div className="pk-insp-r" data-wide="">
          <span className="pk-insp-label" id={lockId}>
            Lock
          </span>
          {count === null ? null : (
            <span className="pk-insp-count" id={countId}>
              {count}
            </span>
          )}
          <Switch
            className="pk-insp-lock"
            aria-labelledby={lockId}
            {...(count === null ? {} : { 'aria-describedby': countId })}
            isSelected={frames.every((f) => f.locked === true)}
            onChange={(on) => {
              dispatchBookOp({
                type: 'setFramesLocked',
                spreadId,
                frameIds,
                locked: on,
              })
            }}
          />
        </div>
      </Section>
    </>
  )
}
