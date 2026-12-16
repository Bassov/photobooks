import { useRef } from 'react'
import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { Section, TextField } from '../../../kit'

export interface CaptionPanelProps {
  spreadId: string
  frame: Frame
}

/**
 * The Caption section of a photo frame (Spec rd-prod-w3 §9 P25b; the kit's `CaptionSection`, closed to this tree,
 * drawn as it is): the caption printed under the photo, written as it is typed; one stay in the field is one undo
 * step (a history key minted on focus), and leaving it trims the words.
 */
export function CaptionPanel({ spreadId, frame }: CaptionPanelProps) {
  const stay = useRef('')
  const write = (caption: string) => {
    dispatchBookOp(
      { type: 'setFrameCaption', spreadId, frameId: frame.id, caption },
      stay.current === '' ? undefined : stay.current,
    )
  }
  return (
    <Section title="Caption">
      <TextField
        aria-label="Caption"
        placeholder="Add a caption under the photo"
        value={frame.caption ?? ''}
        onFocus={() => {
          stay.current = `caption:${crypto.randomUUID()}`
        }}
        onChange={write}
        onBlur={() => {
          write((frame.caption ?? '').trim())
          stay.current = ''
        }}
      />
    </Section>
  )
}
