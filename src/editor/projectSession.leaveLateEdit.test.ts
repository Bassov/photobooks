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
import {
  getEditorStatus,
  holdEditorStatus,
  setEditorStatus,
} from './editorStatus'
import {
  attachLibraryForTests,
  configureProjectSession,
  createBookInLibrary,
  flushBeforeReload,
  holdExternalBookLockForTests,
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  resetProjectSessionForTests,
} from './projectSession'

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

/** The next book write lets one more change in while it runs (a photo's
 *  size read from its file after the import), then writes as before. */
function changeDuringNextSave(storage: LibraryStorage, change: () => void) {
  const write = storage.saveBook.bind(storage)
  return vi.spyOn(storage, 'saveBook').mockImplementationOnce(async (book) => {
    change()
    return write(book)
  })
}

describe('projectSession: a change that lands while the leave writes', () => {
  beforeEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetBookStore()
    resetProjectSessionForTests()
  })

  it('Library writes the newer change too and leaves; no save error', async () => {
    const { storage, spreadId } = await openEditedBook()
    const bookId = getProjectSessionSnapshot().bookId
    assert(bookId !== null, 'expected an open book')
    // what the save indicator reads while each write runs
    const shown: string[] = []
    const write = storage.saveBook.bind(storage)
    const save = vi
      .spyOn(storage, 'saveBook')
      .mockImplementation(async (book) => {
        shown.push(getProjectSessionSnapshot().savePhase)
        if (shown.length === 1) {
          dispatchBookOp({
            type: 'applyTemplate',
            spreadId,
            templateId: '4-grid',
          })
        }
        return write(book)
      })

    await leaveEditorForLibrary()

    expect(save).toHaveBeenCalledTimes(2)
    expect(shown).toEqual(['saving', 'saving'])
    expect(getProjectSessionSnapshot().bookId).toBeNull()
    expect(getProjectSessionSnapshot().savePhase).not.toBe('error')
    expect(getEditorStatus()).not.toMatch(/Could not save/)
    const saved = await storage.loadBook(bookId)
    assert(saved.ok, 'expected the saved book')
    expect(saved.value.spreads[0]?.templateId).toBe('4-grid')
  })

  it('a new book after such a change is made, not refused as not-found', async () => {
    const { storage, spreadId } = await openEditedBook()
    const first = getProjectSessionSnapshot().bookId
    changeDuringNextSave(storage, () => {
      dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '4-grid' })
    })

    const made = await createBookInLibrary('Без фото')

    assert(made.ok, `expected the new book, got ${JSON.stringify(made)}`)
    expect(getProjectSessionSnapshot().bookId).toBe(made.value.id)
    assert(first !== null, 'expected the first book')
    const saved = await storage.loadBook(first)
    assert(saved.ok, 'expected the first book saved')
    expect(saved.value.spreads[0]?.templateId).toBe('4-grid')
  })

  it('a write that fails after a newer change still keeps the book open', async () => {
    const { storage, spreadId } = await openEditedBook()
    const bookId = getProjectSessionSnapshot().bookId
    const write = storage.saveBook.bind(storage)
    vi.spyOn(storage, 'saveBook')
      .mockImplementationOnce(async (book) => {
        dispatchBookOp({
          type: 'applyTemplate',
          spreadId,
          templateId: '4-grid',
        })
        return write(book)
      })
      .mockResolvedValueOnce({ ok: false, code: 'corrupted' })

    await leaveEditorForLibrary()

    expect(getProjectSessionSnapshot().bookId).toBe(bookId)
    expect(getProjectSessionSnapshot().savePhase).toBe('error')
  })

  it('a write that fails while a newer change comes in is not written over', async () => {
    const { storage, spreadId } = await openEditedBook()
    const bookId = getProjectSessionSnapshot().bookId
    const save = vi.spyOn(storage, 'saveBook').mockImplementationOnce(() => {
      dispatchBookOp({
        type: 'applyTemplate',
        spreadId,
        templateId: '4-grid',
      })
      return Promise.resolve({ ok: false, code: 'corrupted' })
    })

    await leaveEditorForLibrary()

    expect(save).toHaveBeenCalledTimes(1)
    expect(getProjectSessionSnapshot().bookId).toBe(bookId)
    expect(getProjectSessionSnapshot().savePhase).toBe('error')
    expect(getEditorStatus()).toBe(
      'Could not save changes. Fix the save error before leaving the editor.',
    )
  })

  it('a lock let go while the leave writes stops the leave, with no save error and no second write', async () => {
    const { storage } = await openEditedBook()
    const bookId = getProjectSessionSnapshot().bookId
    assert(bookId !== null, 'expected an open book')
    const write = storage.saveBook.bind(storage)
    const save = vi
      .spyOn(storage, 'saveBook')
      .mockImplementationOnce(async (book) => {
        // another tab takes the book while this write runs
        const held = await holdExternalBookLockForTests(bookId)
        assert(held.ok, 'expected the lock held elsewhere')
        return write(book)
      })

    const flushed = await flushBeforeReload()

    expect(flushed).toBe(false)
    expect(save).toHaveBeenCalledTimes(1)
    expect(getProjectSessionSnapshot().savePhase).not.toBe('error')
    expect(getEditorStatus()).not.toMatch(/Could not save/)
  })

  it("the leave's write keeps a gesture's held sentence instead of 'Book saved'", async () => {
    await openEditedBook()
    holdEditorStatus('Turning 12°')

    const flushed = await flushBeforeReload()

    expect(flushed).toBe(true)
    expect(getProjectSessionSnapshot().dirty).toBe(false)
    expect(getEditorStatus()).toBe('Turning 12°')
    setEditorStatus('')
  })
})
