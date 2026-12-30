import { useMemo, useRef } from 'react'
import type { OverlayTriggerState } from 'react-aria-components'
import type { JournalQuestion } from '../../../editor/session/journalQuestion'

const nothing = () => undefined

/** The dialog's open state for the journal's question: open while asked; closing answers it once, Keep when
 *  `markKeep` ran first, else Discard. */
export function useQuestionState(asked: JournalQuestion | null): {
  state: OverlayTriggerState
  markKeep: () => void
} {
  const keep = useRef(false)
  const answered = useRef<JournalQuestion | null>(null)
  const state = useMemo<OverlayTriggerState>(() => {
    const close = () => {
      if (asked === null || answered.current === asked) return
      answered.current = asked
      const kept = keep.current
      keep.current = false
      void (kept ? asked.keep() : asked.discard())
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
  const markKeep = () => {
    keep.current = true
  }
  return { state, markKeep }
}
