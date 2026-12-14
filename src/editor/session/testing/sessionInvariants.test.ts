import { describe, expect, it } from 'vitest'
import {
  checkSessionInvariants,
  type SessionInvariantSnapshot,
} from './sessionInvariants'

const welcome: SessionInvariantSnapshot = {
  libraryOpen: false,
  libraryId: null,
  bookId: null,
  accessPhase: 'idle',
  blockedBookId: null,
  surface: 'welcome',
  status: { kind: 'idle' },
  savePhase: 'idle',
  saving: false,
  restorePending: false,
}

const editor: SessionInvariantSnapshot = {
  ...welcome,
  libraryOpen: true,
  libraryId: 'lib-1',
  bookId: 'book-1',
  surface: 'editor',
  status: { kind: 'open', libraryId: 'lib-1', bookId: 'book-1' },
}

const lockedElsewhere: SessionInvariantSnapshot = {
  ...editor,
  bookId: null,
  accessPhase: 'locked-elsewhere',
  blockedBookId: 'book-1',
  status: { kind: 'open', libraryId: 'lib-1', bookId: null },
}

describe('checkSessionInvariants', () => {
  it.each([
    ['welcome', welcome],
    ['editor', editor],
    ['locked elsewhere', lockedElsewhere],
    [
      'library home',
      { ...editor, bookId: null, surface: 'library', status: { kind: 'idle' } },
    ],
    ['saving', { ...editor, savePhase: 'saving', saving: true }],
    ['error status', { ...welcome, status: { kind: 'error' } }],
    // today: a bind whose remember step fails
    [
      'library surface, no id, error status',
      { ...welcome, surface: 'library', status: { kind: 'error' } },
    ],
    // today: the open book was deleted
    ['editor after deleting the open book', { ...editor, bookId: null }],
    [
      'permission required',
      { ...welcome, accessPhase: 'permission-required', libraryId: 'lib-1' },
    ],
  ] satisfies [string, SessionInvariantSnapshot][])(
    'holds for %s',
    (_name, snapshot) => {
      expect(checkSessionInvariants(snapshot)).toEqual([])
    },
  )

  it.each([
    [
      'locked-elsewhere with a bookId',
      { ...lockedElsewhere, bookId: 'book-1', status: editor.status },
      ['locked-elsewhere ⇒ bookId null and blockedBookId set'],
    ],
    [
      'locked-elsewhere without a blockedBookId',
      { ...lockedElsewhere, blockedBookId: null },
      ['locked-elsewhere ⇒ bookId null and blockedBookId set'],
    ],
    [
      'blockedBookId while idle',
      { ...lockedElsewhere, accessPhase: 'idle' },
      ['blockedBookId set ⇒ locked-elsewhere'],
    ],
    [
      'bookId without an open library',
      { ...welcome, bookId: 'book-1', libraryId: 'lib-1' },
      ['bookId set ⇒ libraryOpen'],
    ],
    [
      'open library without an id',
      { ...welcome, libraryOpen: true },
      ['libraryOpen ⇒ libraryId set'],
    ],
    [
      'library surface without an id',
      { ...welcome, surface: 'library' },
      ["surface 'library' ⇒ libraryId set unless status 'error'"],
    ],
    [
      'open status naming another library',
      {
        ...editor,
        status: { kind: 'open', libraryId: 'lib-2', bookId: 'book-1' },
      },
      ["status 'open' ⇒ it names the open library"],
    ],
    [
      'saving flag without the saving phase',
      { ...editor, saving: true },
      ["saving ⇔ savePhase 'saving'"],
    ],
    [
      'saving phase without the flag',
      { ...editor, savePhase: 'saving' },
      ["saving ⇔ savePhase 'saving'"],
    ],
    [
      'several broken at once',
      { ...welcome, libraryOpen: true, surface: 'library', bookId: 'b' },
      [
        'libraryOpen ⇒ libraryId set',
        "surface 'library' ⇒ libraryId set unless status 'error'",
      ],
    ],
  ] satisfies [string, SessionInvariantSnapshot, string[]][])(
    'names the broken rule for %s',
    (_name, snapshot, broken) => {
      expect(checkSessionInvariants(snapshot)).toEqual(broken)
    },
  )
})
