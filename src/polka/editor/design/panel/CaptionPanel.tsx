import { useRef } from 'react'
import type { Frame } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { CaptionSection } from '../../../kitDesign'

export interface CaptionPanelProps {
  spreadId: string
  frame: Frame
}

/**
 * The Caption section of a photo frame (Spec rd-prod-w3 §9 P25b): the kit's `CaptionSection` over the book. The
 * caption is written as it is typed; one stay in the field is one undo step (a history key minted on focus), and
 * leaving it trims the words.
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
    // the kit's section takes no focus props: the stay is read from focus moving in and out of it
    <div
      onFocus={() => {
        stay.current = `caption:${crypto.randomUUID()}`
      }}
      onBlur={() => {
        write((frame.caption ?? '').trim())
        stay.current = ''
      }}
    >
      <CaptionSection value={frame.caption ?? ''} onChange={write} />
    </div>
  )
}
