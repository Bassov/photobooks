import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { Button, DialogTrigger } from 'react-aria-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  cancelFolderRescan,
  rescanPhotoFolderNow,
  resetPhotoRootSessionForTests,
  setPhotoAccessPhaseForTests,
} from '../../../editor/photoRootSession'
import { regrantPhotoFolder } from '../../../editor/projectSession'
import { installRelinkAutoDetect } from '../../../editor/relink/autoDetect'
import { detectMissingAssets } from '../../../editor/relink/detect'
import {
  clearPendingRelinkMatches,
  rescanRelinkFiles,
  resolvePendingRelink,
  type RescanResult,
} from '../../../editor/relink/rescan'
import {
  getRelinkStatuses,
  markRelinkFound,
  replaceRelinkStatuses,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import { clearToasts, editorToasts } from '../state/toasts'
import { isReviewOpen, setReviewOpen } from './missingModel'
import { MissingWatch, ReviewHost } from './ReviewHost'

vi.mock('../../../editor/photoRootSession', async (load) => ({
  ...(await load<typeof import('../../../editor/photoRootSession')>()),
  rescanPhotoFolderNow: vi.fn(() => Promise.resolve(true)),
  cancelFolderRescan: vi.fn(),
}))
vi.mock('../../../editor/projectSession', async (load) => ({
  ...(await load<typeof import('../../../editor/projectSession')>()),
  regrantPhotoFolder: vi.fn(() => Promise.resolve('denied')),
}))
vi.mock('../../../editor/relink/rescan', () => ({
  rescanRelinkFiles: vi.fn(),
  resolvePendingRelink: vi.fn(() => Promise.resolve(1)),
  clearPendingRelinkMatches: vi.fn(),
}))
vi.mock('../../../editor/relink/detect', () => ({
  detectMissingAssets: vi.fn(() => ({ missing: 0 })),
}))
vi.mock('../../../editor/relink/autoDetect', () => ({
  installRelinkAutoDetect: vi.fn(() => vi.fn()),
}))

const staged = (n: number): RescanResult =>
  ({
    matched: Array.from({ length: n }),
    sourceRootId: 'r',
    byAssetId: new Map(),
  }) as unknown as RescanResult

/** The folder dialog's double: `Away`, holding `a.png`; null: the dialog closed. */
function picker(answer: 'Away' | null) {
  const away = {
    name: 'Away',
    values: async function* () {
      yield await Promise.resolve({
        kind: 'file',
        name: 'a.png',
        getFile: () => Promise.resolve(new File(['x'], 'a.png')),
      })
    },
  }
  vi.stubGlobal(
    'showDirectoryPicker',
    vi.fn(() =>
      answer === null
        ? Promise.reject(new DOMException('closed', 'AbortError'))
        : Promise.resolve(away),
    ),
  )
}

beforeEach(() => {
  const base = makeBook({
    title: 'Trip',
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({
        id: 's1',
        frames: [
          makeFrame({ id: 'f1', assetId: 'a' }),
          makeFrame({ id: 'f2', assetId: 'b' }),
        ],
      }),
      makeSpread({ id: 's2', frames: [makeFrame({ id: 'f3', assetId: 'a' })] }),
      makeSpread({ id: 's3', frames: [] }),
    ],
  })
  resetBookStore({
    book: {
      ...base,
      gallery: ['a', 'b'],
      assets: { a: { relativePath: 'a.png' }, b: { relativePath: 'b.png' } },
      cover: { ...base.cover, front: { ...base.cover.front, assetId: 'a' } },
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  replaceRelinkStatuses(
    new Map([
      ['a', 'missing'],
      ['b', 'missing'],
    ]),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  resetRelinkStore()
  resetBookStore()
  clearToasts()
  setReviewOpen(false)
})

function draw() {
  return render(
    <DialogTrigger isOpen>
      <Button>2 missing</Button>
      <ReviewHost />
    </DialogTrigger>,
  )
}

const dialog = () => screen.getByRole('dialog', { name: 'Missing files' })
const toasts = () => editorToasts.visible.map((t) => t.text)
const rows = () => screen.getAllByRole('listitem').map((li) => li.textContent)
const flush = () =>
  act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  })

describe('ReviewHost', () => {
  it('draws the kit’s review: the title, a row a file, the cover’s first', () => {
    draw()
    expect(dialog().querySelector('b')?.textContent).toBe(
      '2 photos are not in Trip',
    )
    expect(rows()).toStrictEqual(['a.pngcover', 'b.pngpages 2–3'])
  })

  it('Check the folder again reads the photo folder; still missing: the toast', async () => {
    draw()
    fireEvent.click(screen.getByText('Check the folder again'))
    expect(dialog().textContent).toContain('Looking through Trip…')
    await flush()
    expect(vi.mocked(rescanPhotoFolderNow)).toHaveBeenCalledOnce()
    expect(vi.mocked(detectMissingAssets)).toHaveBeenCalledWith({
      openDialog: false,
    })
    expect(toasts()).toStrictEqual(['The files are still not in Trip'])
  })

  it('Check the folder again while Chrome withholds the folder asks again, not reads; refused, nothing is called missing', async () => {
    setPhotoAccessPhaseForTests('permission-required', 'Trip', true)
    draw()
    fireEvent.click(screen.getByText('Check the folder again'))
    await flush()
    expect(vi.mocked(regrantPhotoFolder)).toHaveBeenCalledOnce()
    expect(vi.mocked(rescanPhotoFolderNow)).not.toHaveBeenCalled()
    expect(vi.mocked(detectMissingAssets)).not.toHaveBeenCalled()
    expect(toasts()).toStrictEqual([])

    // allowed: the folder's photos are counted again
    vi.mocked(regrantPhotoFolder).mockResolvedValueOnce('granted')
    fireEvent.click(screen.getByText('Check the folder again'))
    await flush()
    expect(vi.mocked(detectMissingAssets)).toHaveBeenCalledWith({
      openDialog: false,
    })
    expect(toasts()).toStrictEqual([])
    resetPhotoRootSessionForTests()
  })

  it('Check the folder again with every file back closes the review', async () => {
    setReviewOpen(true)
    vi.mocked(detectMissingAssets).mockImplementationOnce(() => {
      replaceRelinkStatuses(new Map())
      return { missing: 0 }
    })
    draw()
    fireEvent.click(screen.getByText('Check the folder again'))
    await flush()
    expect(isReviewOpen()).toBe(false)
    expect(toasts()).toStrictEqual([])
  })

  it('another folder: found rows, the statuses kept, Relink puts them back', async () => {
    picker('Away')
    vi.mocked(rescanRelinkFiles).mockImplementationOnce((files) => {
      expect(files.map((f) => f.webkitRelativePath)).toStrictEqual(['a.png'])
      // the scan judges every photo against the other folder: the review keeps its own statuses
      replaceRelinkStatuses(new Map([['a', 'missing']]))
      markRelinkFound(['b'])
      return Promise.resolve(staged(1))
    })
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    await flush()
    expect([...getRelinkStatuses().keys()]).toStrictEqual(['a', 'b'])
    expect(rows()[1]).toContain('Found in Away')
    expect(dialog().querySelector('b')?.textContent).toBe('1 of 2 photos found')
    fireEvent.click(screen.getByRole('button', { name: 'Relink 1 photo' }))
    await flush()
    expect(vi.mocked(resolvePendingRelink)).toHaveBeenCalledOnce()
    expect(toasts()).toStrictEqual(['1 photo relinked'])
  })

  it('another folder finding nothing: the toast; a closed dialog: nothing', async () => {
    picker('Away')
    vi.mocked(rescanRelinkFiles).mockResolvedValueOnce(staged(0))
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    await flush()
    expect(toasts()).toStrictEqual(['The files are still not in Trip'])
    clearToasts()
    picker(null)
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    expect(vi.mocked(rescanRelinkFiles)).toHaveBeenCalledOnce()
  })

  it('another book opened while another folder is read: the left book’s statuses and toast stay out of it', async () => {
    picker('Away')
    vi.mocked(rescanRelinkFiles).mockImplementationOnce(() => {
      // book B opens (its relink rows start empty) before the read ends
      const { book } = getBookStoreSnapshot()
      resetBookStore({
        book: { ...book, id: 'book-b' },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      resetRelinkStore()
      return Promise.resolve(staged(0))
    })
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    await flush()
    expect(getRelinkStatuses().size).toBe(0)
    expect(toasts()).toStrictEqual([])
    expect(dialog().textContent).not.toContain('Looking through')
  })

  it('another book opened while the picked folder is walked: its files are not matched against that book', async () => {
    const away = {
      name: 'Away',
      values: async function* () {
        yield await Promise.resolve({
          kind: 'file',
          name: 'a.png',
          getFile: () => {
            // book B (same file names) opens while A's picked folder is still walked
            const { book } = getBookStoreSnapshot()
            resetBookStore({
              book: { ...book, id: 'book-b' },
              sessionMeta: new Map(),
              importRunning: false,
              importExpectedCount: 0,
            })
            resetRelinkStore()
            return Promise.resolve(new File(['x'], 'a.png'))
          },
        })
      },
    }
    vi.stubGlobal(
      'showDirectoryPicker',
      vi.fn(() => Promise.resolve(away)),
    )
    vi.mocked(rescanRelinkFiles).mockResolvedValueOnce(staged(1))
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    await flush()
    await flush()
    expect(vi.mocked(rescanRelinkFiles)).not.toHaveBeenCalled()
    // the unused answer must not reach the next test
    vi.mocked(rescanRelinkFiles).mockReset()
    expect(getRelinkStatuses().size).toBe(0)
    expect(toasts()).toStrictEqual([])
    expect(dialog().textContent).not.toContain('Looking through')
  })

  it('Stop ends the search; what it finds later is dropped', async () => {
    picker('Away')
    let done: (r: RescanResult) => void = () => undefined
    vi.mocked(rescanRelinkFiles).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve
        }),
    )
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Look in another folder…' }),
    )
    await flush()
    await flush()
    expect(dialog().textContent).toContain('Looking through Away…')
    fireEvent.click(screen.getByText('Stop'))
    expect(vi.mocked(cancelFolderRescan)).toHaveBeenCalledOnce()
    expect(vi.mocked(clearPendingRelinkMatches)).toHaveBeenCalledOnce()
    expect(dialog().textContent).not.toContain('Looking through')
    done(staged(1))
    await flush()
    expect(vi.mocked(clearPendingRelinkMatches)).toHaveBeenCalledTimes(2)
    expect(toasts()).toStrictEqual([])
  })

  it('a stopped Check says nothing', async () => {
    let done: (v: boolean) => void = () => undefined
    vi.mocked(rescanPhotoFolderNow).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve
        }),
    )
    draw()
    fireEvent.click(screen.getByText('Check the folder again'))
    fireEvent.click(screen.getByText('Stop'))
    done(true)
    await flush()
    expect(vi.mocked(detectMissingAssets)).not.toHaveBeenCalled()
    expect(toasts()).toStrictEqual([])
  })

  it('a row’s cross on a photo in a frame asks the tray’s question; Cancel changes nothing', () => {
    draw()
    const before = getBookStoreSnapshot().book
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove a.png from the book' }),
    )
    const ask = screen.getByRole('alertdialog')
    expect(ask.textContent).toContain('Remove this photo from the book?')
    expect(ask.textContent).toContain('pages 2–3')
    // the row's file is missing: the question does not say it stays in the folder (T-66)
    expect(ask.textContent).toContain('The file is not in Trip.')
    expect(ask.textContent).not.toContain('stays in')
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(toasts()).toStrictEqual([])
  })

  it('a photo in no frame leaves at its cross, with no question', () => {
    act(() => {
      dispatchBookOp({ type: 'unplace', spreadId: 's1', frameId: 'f2' })
    })
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove b.png from the book' }),
    )
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['a'])
    expect(toasts()).toStrictEqual(['1 photo removed from the book'])
  })

  it('a row’s cross, confirmed, takes the photo out of the book: its frames, the cover, the gallery and the list, as the tray’s Remove', () => {
    draw()
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove a.png from the book' }),
    )
    expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['a', 'b'])
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Remove photo',
      }),
    )
    expect(screen.queryByRole('alertdialog')).toBeNull()
    const book = () => getBookStoreSnapshot().book
    expect(book().cover.front.assetId).toBeUndefined()
    expect(
      book().spreads.flatMap((s) => s.frames.map((f) => f.assetId)),
    ).toStrictEqual([undefined, 'b', undefined])
    expect(book().gallery).toStrictEqual(['b'])
    expect('a' in book().assets).toBe(false)
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toContain('b.png')
    expect(toasts()).toStrictEqual(['1 photo removed from the book'])
    // outside the undo history, as the tray's Remove: Undo does not bring it back
    act(() => {
      undoBook()
    })
    expect(book().gallery).toStrictEqual(['b'])
  })
})

describe('MissingWatch', () => {
  it('runs the files’ check while the editor stands, and closes the review as it leaves', () => {
    setReviewOpen(true)
    const { unmount } = render(<MissingWatch />)
    expect(vi.mocked(installRelinkAutoDetect)).toHaveBeenCalledOnce()
    const off = vi.mocked(installRelinkAutoDetect).mock.results[0]?.value as
      (() => void) | undefined
    unmount()
    expect(off).toHaveBeenCalledOnce()
    expect(isReviewOpen()).toBe(false)
  })
})
