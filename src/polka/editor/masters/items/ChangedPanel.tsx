import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Book, Frame, Spread } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { Link, NumberField, Section, Switch } from '../../../kit'
import type { FrameKey } from '../../../kitDesign'
import {
  angleOf,
  frameFields,
  rectWithMm,
  spreadMmOf,
} from '../../design/panel/frameValues'
import { usePickedCopy } from '../../design/panel/usePicked'
import { TextPanel } from '../../design/text/TextPanel'
import './changed.css'
import { backToMaster, changedItem } from './useItemMenu'

/* The panel of an item changed on this spread (rd-prod-w4 M327; the kit's `masters/ChangedPanel`, held back from the
   Masters door): wave 3's Text section over the copy, ending with the two ways back, `Reset to master` and `Hide on
   this spread`; then a Frame section with X, Y, W, H, `Angle` and `Lock` only (no Style, no Order: the item keeps its
   place in the master's order). The header is `PanelHost`'s, its second line `changedHeaderOf`'s. */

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

function clamp(v: number, { min, max }: { min: number; max: number }): number {
  return Math.min(max, Math.max(min, v))
}

/** The Text section, its body ending with the two links (the kit's `TextSection` has no place for them). */
function TextWithLinks({ book, spread, frame }: ChangedProps) {
  // the wrapper, once drawn: the section's body is found in it on the next render
  const [at, setAt] = useState<HTMLDivElement | null>(null)
  const body = at?.querySelector('.pk-sec-b') ?? null
  const spreadId = spread.id
  const item = changedItem(spreadId, frame.id)
  return (
    <div ref={setAt} data-changed-text="" style={{ display: 'contents' }}>
      <TextPanel book={book} spread={spread} frame={frame} />
      {body !== null && item !== undefined
        ? createPortal(
            <div className="pk-insp-links" data-changed-links="">
              <Link
                onPress={() => {
                  backToMaster(spreadId, item, 'reset')
                }}
              >
                Reset to master
              </Link>
              <Link
                onPress={() => {
                  backToMaster(spreadId, item, 'hide')
                }}
              >
                Hide on this spread
              </Link>
            </div>,
            body,
          )
        : null}
    </div>
  )
}

/** The copy's Frame section: X, Y, W, H in mm (X on its own page), the angle, `Lock`; each commit one step. */
function FrameFields({ book, spread, frame }: ChangedProps) {
  const size = spreadMmOf(book)
  const { mm, ranges } = frameFields(frame, size)
  const target = { spreadId: spread.id, frameId: frame.id }
  const locked = frame.locked === true
  return (
    <Section title="Frame">
      <div className="pk-insp-g2">
        {XYWH.map(({ key, label }) => (
          <div key={key} className="pk-insp-xy">
            <NumberField
              label={label}
              side="beside"
              labelWidth={10}
              unit="mm"
              value={mm[key]}
              formatOptions={MM}
              isDisabled={locked}
              onChange={(v) => {
                if (Number.isNaN(v)) return
                const rect = rectWithMm(frame, key, clamp(v, ranges[key]), size)
                dispatchBookOp({ type: 'setFrameRect', ...target, rect })
              }}
            />
          </div>
        ))}
      </div>
      <NumberField
        label="Angle"
        side="beside"
        value={angleOf(frame)}
        formatOptions={DEG}
        isDisabled={locked}
        onChange={(v) => {
          if (Number.isNaN(v)) return
          dispatchBookOp({ type: 'rotateFrame', ...target, rotationDeg: v })
        }}
      />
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

interface ChangedProps {
  book: Book
  spread: Spread
  frame: Frame
}

/** The picked changed item's sections: Text with its two links, then Frame. */
export function ChangedPanel() {
  const found = usePickedCopy()
  if (found === null) return null
  return (
    <>
      {found.frame.kind === 'text' ? (
        <TextWithLinks key={found.frame.id} {...found} />
      ) : null}
      <FrameFields {...found} />
    </>
  )
}
