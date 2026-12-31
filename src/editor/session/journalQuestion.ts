/**
 * The one question the edit journal asks: this browser holds newer edits of
 * a book whose file changed elsewhere meanwhile. The disk has won already;
 * the person may keep the edits as a copy of the book or discard them.
 */
export interface JournalQuestion {
  /** The book's title as shown (`Untitled book` for none). */
  title: string
  /** The record set aside cannot be read at all: Keep leaves it for the next open, Discard drops it. */
  damaged?: boolean
  keep: () => Promise<void>
  discard: () => Promise<void>
  /** Closed without an answer (Esc): the edits stay, asked about at the next open. */
  dismiss: () => void
}

let asked: JournalQuestion | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function askJournalQuestion(question: JournalQuestion): void {
  asked = question
  emit()
}

/** The question goes (answered, or its book is gone). */
export function clearJournalQuestion(): void {
  if (asked !== null) {
    asked = null
    emit()
  }
}

export function getJournalQuestion(): JournalQuestion | null {
  return asked
}

export function subscribeJournalQuestion(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
