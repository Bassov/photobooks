import { useId, type KeyboardEvent } from 'react'
import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { ListBoxItem, NumberField, Section, Select, Switch } from '../../../kit'
import {
  ANGLE,
  angleOf,
  clamp,
  frameMm,
  rangesOf,
  orderCommands,
  withMm,
  zMoveOf,
  type FrameKey,
  type Range,
  type SpreadMm,
} from './frameValues'
import { IconGroup, InspRow } from './IconGroup'
import './panel.css'

export interface FramePanelProps {
  spreadId: string
  frame: Frame
  /** The spread's size in mm (X is read from the frame's own page). */
  size: SpreadMm
  /** `layer 2 of 6`. */
  layer: string
  atBack: boolean
  atFront: boolean
  /** The frame's style as the list names it (`None` without one). */
  style: string
}

const XYWH: readonly { key: FrameKey; label: string }[] = [
  { key: 'x', label: 'X' },
  { key: 'y', label: 'Y' },
  { key: 'w', label: 'W' },
  { key: 'h', label: 'H' },
]

const MM = { maximumFractionDigits: 1 } as const
const DEG = {
  style: 'unit',
  unit: 'degree',
  unitDisplay: 'narrow',
  maximumFractionDigits: 1,
} as const

/** Shift ↑ ↓ change a number by ten (the field's own arrows step one), as the kit's `bigStep`. */
function bigStep(
  e: KeyboardEvent,
  value: number,
  range: Range,
  set: (v: number) => void,
) {
  if (!e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
  e.preventDefault()
  e.stopPropagation()
  const step = e.key === 'ArrowUp' ? 10 : -10
  set(clamp(Math.round((value + step) * 10) / 10, range))
}

/**
 * The Frame section of one photo or empty frame (Spec rd-prod-w3 §9 P25b; the kit's `FrameSection`, closed to this
 * tree, drawn as it is): X, Y, W, H in mm from the frame's own page, Angle, Style (P25c turns it on), Order with
 * `layer n of m`, Lock. A field commits on Enter or on leaving, clamped to its range, as one undo step; locked, the
 * five fields are off.
 */
export function FramePanel(props: FramePanelProps) {
  const { spreadId, frame, size } = props
  const orderId = useId()
  const target = { spreadId, frameId: frame.id }
  const locked = frame.locked === true
  const mm = frameMm(frame, size)
  const ranges = rangesOf(frame, size)
  const angle = angleOf(frame)
  const setMm = (key: FrameKey, v: number) => {
    dispatchBookOp({
      type: 'setFrameRect',
      ...target,
      rect: withMm(frame, key, v, size),
    })
  }
  const setAngle = (v: number) => {
    dispatchBookOp({ type: 'rotateFrame', ...target, rotationDeg: v })
  }
  return (
    <Section title="Frame">
      <div className="pk-insp-g2">
        {XYWH.map(({ key, label }) => (
          <div
            key={key}
            className="pk-insp-xy"
            onKeyDownCapture={(e) => {
              bigStep(e, mm[key], ranges[key], (v) => {
                setMm(key, v)
              })
            }}
          >
            <NumberField
              label={label}
              side="beside"
              labelWidth={10}
              unit="mm"
              value={mm[key]}
              formatOptions={MM}
              isDisabled={locked}
              onChange={(v) => {
                if (!Number.isNaN(v)) setMm(key, clamp(v, ranges[key]))
              }}
            />
          </div>
        ))}
      </div>
      <div
        onKeyDownCapture={(e) => {
          bigStep(e, angle, ANGLE, setAngle)
        }}
      >
        <NumberField
          label="Angle"
          side="beside"
          value={angle}
          formatOptions={DEG}
          isDisabled={locked}
          onChange={(v) => {
            if (!Number.isNaN(v)) setAngle(clamp(v, ANGLE))
          }}
        />
      </div>
      <Select label="Style" side="beside" value="style" isDisabled>
        <ListBoxItem id="style">{props.style}</ListBoxItem>
      </Select>
      <InspRow label="Order" labelId={orderId}>
        <IconGroup
          aria-labelledby={orderId}
          commands={orderCommands(props)}
          onCommand={(id) => {
            const move = zMoveOf(id)
            if (move === null) return
            dispatchBookOp({
              type: 'reorderFrames',
              spreadId,
              frameIds: [frame.id],
              move,
            })
          }}
        />
      </InspRow>
      <div className="pk-insp-capline">{props.layer}</div>
      <Switch
        className="pk-insp-switch"
        isSelected={locked}
        onChange={(on) => {
          dispatchBookOp({ type: 'setFrameLocked', ...target, locked: on })
        }}
      >
        Lock
      </Switch>
    </Section>
  )
}
