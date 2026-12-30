import { useMemo, useRef } from 'react'
import type { OverlayTriggerState } from 'react-aria-components'
import type { JournalQuestion } from '../../../editor/session/journalQuestion'

const nothing = () => undefined

type Answer = 'keep' | 'discard'

/** The dialog's open state for the journal's question: open while asked; closing answers it once: Keep or Discard
 *  when the button marked it first, else (Esc) only closes it and the edits stay for the next open. */
export function useQuestionState(asked: JournalQuestion | null): {
  state: OverlayTriggerState
  mark: (answer: Answer) => void
} {
  const answer = useRef<Answer | null>(null)
  const answered = useRef<JournalQuestion | null>(null)
  const state = useMemo<OverlayTriggerState>(() => {
    const close = () => {
      if (asked === null || answered.current === asked) return
      answered.current = asked
      const given = answer.current
      answer.current = null
      if (given === 'keep') void asked.keep()
      else if (given === 'discard') void asked.discard()
      else asked.dismiss()
    }
    return {
      isOpen: asked !== null,
      setOpen: (next) => {
        if (!next) close()
      },
      open: nothing,
      close,
      toggle: close,
      point: null,
      setPoint: nothing,
    }
  }, [asked])
  const mark = (given: Answer) => {
    answer.current = given
  }
  return { state, mark }
}
