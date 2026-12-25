import { useEffect, useState } from 'react'
import { discardStep } from './bookStore'

/** How long typed text waits after the last key before it reaches the book. */
export const TYPING_IDLE_MS = 500

/** The newest typed text's write into the book. */
type Write = () => void
type Listener = () => void

/**
 * One text field's typing that is not in the book yet. The field writes the
 * book only through it: the newest text a moment after the last key, at once
 * on `flush` (the field, page or tab left), never after `drop`.
 */
export interface TypingDraft {
  /** A key typed: `write` runs `TYPING_IDLE_MS` after the last one. */
  type: (write: Write) => void
  /** The waiting text into the book now. */
  flush: () => void
  /** Enter, Esc or the field kept: the waiting text is dropped; whether an earlier one reached the book. */
  drop: () => boolean
}

const waiting = new Set<TypingDraft>()
const listeners = new Set<Listener>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

/** A field's draft (its writes share the field's history key: one typing, one step). */
export function openTypingDraft(): TypingDraft {
  let pending: Write | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let wrote = false
  const settle = (): Write | null => {
    clearTimeout(timer)
    const write = pending
    pending = null
    if (waiting.delete(draft)) {
      emit()
    }
    return write
  }
  const draft: TypingDraft = {
    type: (write) => {
      pending = write
      clearTimeout(timer)
      timer = setTimeout(draft.flush, TYPING_IDLE_MS)
      if (!waiting.has(draft)) {
        waiting.add(draft)
        emit()
      }
    },
    flush: () => {
      const write = settle()
      if (write !== null) {
        wrote = true
        write()
      }
    },
    drop: () => {
      settle()
      const landed = wrote
      wrote = false
      return landed
    },
  }
  return draft
}

/** A field's draft for its mount: leaving the page (unmount) writes what is waiting. */
export function useTypingDraft(): TypingDraft {
  const [draft] = useState(openTypingDraft)
  useEffect(
    () => () => {
      draft.flush()
    },
    [draft],
  )
  return draft
}

/** Every field's waiting text into the book (save, page hide or close). */
export function flushTyping(): void {
  for (const draft of [...waiting]) {
    draft.flush()
  }
}

/** Typed text is waiting to reach the book: the bar does not say `Saved`. */
export function isTypingWaiting(): boolean {
  return waiting.size > 0
}

export function subscribeTyping(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Esc after a write landed: the typing's step (`key`) is taken back, nothing lands in redo. */
export function takeBackTyping(draft: TypingDraft, key: string): void {
  if (draft.drop()) {
    discardStep(key)
  }
}

export function resetTypingForTests(): void {
  for (const draft of [...waiting]) {
    draft.drop()
  }
}
