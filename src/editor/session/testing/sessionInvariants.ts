/**
 * Invariants every `ProjectSessionSnapshot` holds today (craft-session-state
 * step 1). Pure: the phase suite and its PBT call this after each public
 * session call, and later steps must keep them true with no edits.
 */
export interface SessionInvariantSnapshot {
  libraryOpen: boolean
  libraryId: string | null
  bookId: string | null
  accessPhase: 'idle' | 'permission-required' | 'locked-elsewhere'
  blockedBookId: string | null
  surface: 'unsupported' | 'welcome' | 'library' | 'editor'
  status:
    | { kind: 'idle' }
    | { kind: 'open'; libraryId: string; bookId: string | null }
    | { kind: 'error' }
  savePhase: string
  saving: boolean
  restorePending: boolean
}

type Rule = readonly [
  name: string,
  holds: (s: SessionInvariantSnapshot) => boolean,
]

const RULES: readonly Rule[] = [
  [
    'locked-elsewhere ⇒ bookId null and blockedBookId set',
    (s) =>
      s.accessPhase !== 'locked-elsewhere' ||
      (s.bookId === null && s.blockedBookId !== null),
  ],
  [
    'blockedBookId set ⇒ locked-elsewhere',
    (s) => s.blockedBookId === null || s.accessPhase === 'locked-elsewhere',
  ],
  ['bookId set ⇒ libraryOpen', (s) => s.bookId === null || s.libraryOpen],
  [
    'libraryOpen ⇒ libraryId set',
    (s) => !s.libraryOpen || s.libraryId !== null,
  ],
  // Today a bind whose remember step fails leaves surface 'library' with no
  // library id, so the design.md rule "library ⇒ libraryId" holds only
  // outside an error status.
  [
    "surface 'library' ⇒ libraryId set unless status 'error'",
    (s) =>
      s.surface !== 'library' ||
      s.libraryId !== null ||
      s.status.kind === 'error',
  ],
  // Today deleting the open book clears bookId but keeps status 'open' with
  // the deleted id, so only the library half of the status is pinned.
  [
    "status 'open' ⇒ it names the open library",
    (s) => s.status.kind !== 'open' || s.status.libraryId === s.libraryId,
  ],
  [
    "saving ⇔ savePhase 'saving'",
    (s) => s.saving === (s.savePhase === 'saving'),
  ],
]

/** Names of the invariants `snapshot` breaks; empty when it holds them all. */
export function checkSessionInvariants(
  snapshot: SessionInvariantSnapshot,
): string[] {
  return RULES.filter(([, holds]) => !holds(snapshot)).map(([name]) => name)
}
