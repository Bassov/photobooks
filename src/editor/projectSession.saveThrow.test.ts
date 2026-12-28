import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type LibraryStorage,
} from '../project'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import { getEditorStatus } from './editorStatus'
import {
  attachLibraryForTests,
  configureProjectSession,
  flushBeforeReload,
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  resetProjectSessionForTests,
  saveBookNow,
} from './projectSession'

const LEAVE_REFUSED =
  'Could not save changes. Fix the save error before leaving the editor.'

/** A platform write error (disk full, file locked) thrown by the next saveBook. */
function throwOnNextSave(storage: LibraryStorage) {
  return vi
    .spyOn(storage, 'saveBook')
    .mockRejectedValueOnce(new DOMException('disk full', 'QuotaExceededError'))
}

async function openEditedBook() {
  const storage = createMemoryLibraryStorage()
  const session = createMemorySessionState()
  configureProjectSession({
    session,
    createStorage: () => storage,
    autosaveDebounceMs: 60_000,
  })
  await attachLibraryForTests({ storage, session })
  const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
  assert(spreadId !== undefined, 'expected a spread')
  dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
  expect(getProjectSessionSnapshot().dirty).toBe(true)
  return { storage, spreadId }
}

/** The save state as words: a failure, a write under way, unsaved edits, or saved. */
function indicator(): string {
  const { savePhase, dirty } = getProjectSessionSnapshot()
  if (savePhase === 'saving') return 'Saving…'
  if (savePhase === 'error') return 'Save failed'
  return savePhase === 'pending' || dirty ? 'Unsaved' : 'Saved'
}

describe('projectSession: a save that throws', () => {
  beforeEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetBookStore()
    resetProjectSessionForTests()
  })

  it('a thrown book write shows "Save failed", not "Saving…"', async () => {
    const { storage } = await openEditedBook()
    const save = throwOnNextSave(storage)

    saveBookNow()

    await vi.waitFor(
      () => {
        expect(indicator()).toBe('Save failed')
      },
      { timeout: 2000 },
    )
    expect(save).toHaveBeenCalledTimes(1)
    expect(getProjectSessionSnapshot().dirty).toBe(true)
    expect(getEditorStatus()).toBe('Could not save.')
  })

  it('a throw during the flush before release does not leave the phase at saving', async () => {
    const { storage, spreadId } = await openEditedBook()
    throwOnNextSave(storage)

    expect(await flushBeforeReload()).toBe(false)
    expect(getProjectSessionSnapshot().savePhase).toBe('error')
    expect(indicator()).toBe('Save failed')

    // The write works again: the next edit's save runs and lands.
    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '4-grid' })
    saveBookNow()
    await vi.waitFor(() => {
      expect(indicator()).toBe('Saved')
    })
    const saved = await storage.loadBook(getBookStoreSnapshot().book.id)
    assert(saved.ok, 'expected the saved book')
    expect(saved.value.spreads[0]?.templateId).toBe('4-grid')
  })

  it('Library after a thrown save says why it stays, then leaves once the write works', async () => {
    const { storage, spreadId } = await openEditedBook()
    const bookId = getProjectSessionSnapshot().bookId
    expect(bookId).not.toBeNull()
    throwOnNextSave(storage)

    await leaveEditorForLibrary()

    expect(getProjectSessionSnapshot().bookId).toBe(bookId)
    expect(getEditorStatus()).toBe(LEAVE_REFUSED)
    expect(indicator()).toBe('Save failed')

    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '4-grid' })
    await leaveEditorForLibrary()

    expect(getProjectSessionSnapshot().bookId).toBeNull()
    assert(bookId !== null, 'expected an open book')
    const saved = await storage.loadBook(bookId)
    assert(saved.ok, 'expected the saved book')
    expect(saved.value.spreads[0]?.templateId).toBe('4-grid')
  })
})
