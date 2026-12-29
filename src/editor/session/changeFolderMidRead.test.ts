import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../../assets'
import { stubScanWorker } from '../../assets/scanWorkerMock.test-helpers'
import { createFakeBrowserDirectory } from '../../project/fsa/browserDirectory.test-helpers'
import type { SessionIdb, SessionIdbGetResult } from '../../project/session/idb'
import * as sourceRootHandles from '../../project/session/browserSourceRootHandles'
import { resetAssetSources } from '../../photo/assetSources'
import { clearRegisteredAssetSources } from '../assetSourceRegistry'
import {
  awaitPendingGalleryFlush,
  getBookStoreSnapshot,
  resetBookStore,
} from '../bookStore'
import { IMPORT_BODY_READ_CAP } from '../importBodyReads'
import type { ImportProgress } from '../importPhotos'
import { resetPendingHashesForTests } from '../pendingHashes'
import {
  getPhotoRootSessionSnapshot,
  resetPhotoRootSessionForTests,
} from '../photoRootSession'
import { changePhotoFolder } from './bookFromFolder'

// Every photo decodes, as in the browser (jsdom cannot, and a failed decode
// drops its tile, which would hide the photos this test looks for).
vi.mock('../../photo/assetPool', async (original) => ({
  ...(await original<typeof import('../../photo/assetPool')>()),
  runImportBatch: (items: readonly { assetId: string; file: File }[]) =>
    Promise.resolve({
      results: items.map((item) => ({
        assetId: item.assetId,
        name: item.file.name,
        correctedWidth: 10,
        correctedHeight: 10,
        orientation: 1,
        previewBuffer: new Uint8Array([9]).buffer,
        previewMimeType: 'image/jpeg',
      })),
      errors: [],
    }),
}))

// A test may hold the HEIC sniff of an extension-less file: its batch is then
// in flight inside the import, before any of its rows is queued.
const sniff = vi.hoisted(() => ({
  hold: null as (() => Promise<void>) | null,
}))

// The browser's File of a `.jpg` says `image/jpeg`; the fake folder's says nothing.
// Both the walk's Files (labelled with their path) and a path resolved again.
vi.mock('../../assets/resolveRelativeFile', async (original) => {
  const actual =
    await original<typeof import('../../assets/resolveRelativeFile')>()
  const browserLike = new WeakSet<File>()
  const asBrowserFile = (file: File): File => {
    if (browserLike.has(file)) {
      return file
    }
    let copy: File
    if (!file.name.includes('.')) {
      copy = new File([file], file.name, {
        lastModified: file.lastModified,
      })
      Object.defineProperty(copy, 'slice', {
        // the read's one-byte check that the walk's File still reads passes;
        // the HEIC sniff of the import holds
        value: (start?: number, end?: number) => ({
          arrayBuffer: async () => {
            if (start !== 0 || end !== 1) {
              await sniff.hold?.()
            }
            return new ArrayBuffer(0)
          },
        }),
      })
    } else {
      copy = new File([file], file.name, {
        type: 'image/jpeg',
        lastModified: file.lastModified,
      })
    }
    browserLike.add(copy)
    return copy
  }
  return {
    ...actual,
    fileWithRelativePath: (file: File, relativePath: string) =>
      asBrowserFile(actual.fileWithRelativePath(file, relativePath)),
    resolveRelativeFile: async (
      ...args: Parameters<typeof actual.resolveRelativeFile>
    ) => {
      const file = await actual.resolveRelativeFile(...args)
      return file === null ? null : asBrowserFile(file)
    },
  }
})

// the product's editor: every book lives in the library
vi.mock('../projectSession', async (original) => ({
  ...(await original<typeof import('../projectSession')>()),
  isLibraryBacked: () => true,
}))

function createMemoryIdb(): SessionIdb {
  const map = new Map<string, unknown>()
  return {
    get(key): Promise<SessionIdbGetResult> {
      if (!map.has(key)) {
        return Promise.resolve({ present: false })
      }
      return Promise.resolve({ present: true, value: map.get(key) })
    },
    set(key, value) {
      map.set(key, value)
      return Promise.resolve()
    },
    del(key) {
      map.delete(key)
      return Promise.resolve()
    },
    keys() {
      return Promise.resolve([...map.keys()])
    },
    runReadwrite(mutations) {
      for (const mutation of mutations) {
        if (mutation.op === 'set') {
          map.set(mutation.key, mutation.value)
        } else {
          map.delete(mutation.key)
        }
      }
      return Promise.resolve()
    },
  }
}

/** Memory IDB behind the folder bindings, so the real session runs end to end. */
function backHandlesWithMemory(): void {
  const options = {
    sourceRootIdb: createMemoryIdb(),
    bookPhotoRootIdb: createMemoryIdb(),
  }
  const real = { ...sourceRootHandles }
  vi.spyOn(sourceRootHandles, 'rememberSourceRootHandle').mockImplementation(
    (id, handle) => real.rememberSourceRootHandle(id, handle, options),
  )
  vi.spyOn(sourceRootHandles, 'recallSourceRootHandle').mockImplementation(
    (id) => real.recallSourceRootHandle(id, options),
  )
  vi.spyOn(sourceRootHandles, 'peekSourceRootHandle').mockImplementation((id) =>
    real.peekSourceRootHandle(id, options),
  )
  vi.spyOn(sourceRootHandles, 'clearSourceRootHandle').mockImplementation(
    (id) => real.clearSourceRootHandle(id, options),
  )
  vi.spyOn(sourceRootHandles, 'setBookPhotoRoot').mockImplementation(
    (bookId, binding) => real.setBookPhotoRoot(bookId, binding, options),
  )
  vi.spyOn(sourceRootHandles, 'getBookPhotoRoot').mockImplementation((bookId) =>
    real.getBookPhotoRoot(bookId, options),
  )
  vi.spyOn(sourceRootHandles, 'clearBookPhotoRoot').mockImplementation(
    (bookId) => real.clearBookPhotoRoot(bookId, options),
  )
}

function folderOf(
  name: string,
  count: number,
): ReturnType<typeof createFakeBrowserDirectory> {
  const directory = createFakeBrowserDirectory({ name })
  for (let i = 0; i < count; i += 1) {
    directory.writeFile(
      `${name}-${String(i).padStart(2, '0')}.jpg`,
      new Uint8Array([i + 1, 2, 3]),
    )
  }
  return directory
}

interface Gate {
  reached: Promise<void>
  release: () => void
  /** The read arrives at the hold; it waits until {@link release}. */
  arrive: () => Promise<void>
}

function gate(): Gate {
  let arrived = (): void => undefined
  let release = (): void => undefined
  const reached = new Promise<void>((resolve) => {
    arrived = resolve
  })
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    reached,
    release,
    arrive: () => {
      arrived()
      return released
    },
  }
}

/** Holds the n-th folder read (counted from 0) before `batch`, once. */
function holdReads(holds: ReadonlyMap<number, { batch: number; at: Gate }>) {
  let reads = -1
  window.__pbHoldRead = (batch) => {
    if (batch === 0) {
      reads += 1
    }
    const hold = holds.get(reads)
    if (hold?.batch !== batch) {
      return undefined
    }
    return hold.at.arrive()
  }
}

/** The root of the open book's photo folder, as its binding names it. */
async function boundRoot(): Promise<string> {
  const binding = await sourceRootHandles.getBookPhotoRoot(
    getBookStoreSnapshot().book.id,
  )
  if (!binding.ok) {
    throw new Error('the book has no photo folder')
  }
  return binding.value.sourceRootId
}

/** The gallery rows queued for the next frame land now. */
async function settleGallery(): Promise<void> {
  await awaitPendingGalleryFlush(() => Promise.resolve())
}

function galleryAssets() {
  const { book } = getBookStoreSnapshot()
  return book.gallery.map((id) => book.assets[id])
}

describe('Change photo folder… again while the first folder is still read', () => {
  const COUNT_A = 40

  beforeEach(() => {
    stubScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    backHandlesWithMemory()
  })

  afterEach(() => {
    delete window.__pbHoldRead
    sniff.hold = null
    resetScanWorker()
    vi.restoreAllMocks()
    resetPhotoRootSessionForTests()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetPendingHashesForTests()
    resetBookStore()
  })

  it('none of the first folder’s later batches land in the tray', async () => {
    const a = folderOf('A', COUNT_A)
    const b = folderOf('B', 3)
    const heldA = gate()
    holdReads(new Map([[0, { batch: 1, at: heldA }]]))

    const readA = changePhotoFolder(a)
    await heldA.reached
    // A's first batch is read; the rest of it waits behind the hold
    expect(IMPORT_BODY_READ_CAP).toBeLessThan(COUNT_A)
    expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('A')

    const rootA = await boundRoot()
    await changePhotoFolder(b)
    const rootB = await boundRoot()
    expect(rootB).not.toBe(rootA)
    heldA.release()
    await readA
    await settleGallery()

    const assets = galleryAssets()
    expect(assets.map((asset) => asset?.relativePath).sort()).toEqual([
      'B-00.jpg',
      'B-01.jpg',
      'B-02.jpg',
    ])
    expect(assets.every((asset) => asset?.sourceRootId === rootB)).toBe(true)
    expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('B')
  })

  it('the first folder’s read does not end the import while the second one reads', async () => {
    const a = folderOf('A', COUNT_A)
    const b = folderOf('B', COUNT_A)
    const heldA = gate()
    const heldB = gate()
    holdReads(
      new Map([
        [0, { batch: 1, at: heldA }],
        [1, { batch: 1, at: heldB }],
      ]),
    )

    const readA = changePhotoFolder(a)
    await heldA.reached
    const readB = changePhotoFolder(b)
    await heldB.reached
    heldA.release()
    await readA

    expect(getBookStoreSnapshot().importRunning).toBe(true)
    heldB.release()
    await readB
    expect(getBookStoreSnapshot().importRunning).toBe(false)
    expect(
      galleryAssets().every((asset) => asset?.relativePath?.startsWith('B-')),
    ).toBe(true)
  })

  it('the first folder’s read, taken over, leaves the second one’s progress up', async () => {
    const a = folderOf('A', COUNT_A)
    const b = folderOf('B', COUNT_A)
    const heldA = gate()
    const heldB = gate()
    holdReads(
      new Map([
        [0, { batch: 1, at: heldA }],
        [1, { batch: 1, at: heldB }],
      ]),
    )
    // one progress line on show, as the editor has
    let shown: ImportProgress | null = null
    const onImportProgress = (progress: ImportProgress | null): void => {
      shown = progress
    }

    const readA = changePhotoFolder(a, { onImportProgress })
    await heldA.reached
    const readB = changePhotoFolder(b, { onImportProgress })
    await heldB.reached
    const before = shown
    heldA.release()
    await readA

    expect(before).not.toBeNull()
    expect(shown).toBe(before)
    heldB.release()
    await readB
    expect(shown).toBeNull()
  })

  it('a read taken over after another book opened leaves that book’s photos of its folder', async () => {
    const a = folderOf('A', COUNT_A)
    const b = folderOf('B', 3)
    const heldA = gate()
    holdReads(new Map([[0, { batch: 1, at: heldA }]]))

    const readA = changePhotoFolder(a)
    await heldA.reached
    const rootA = await boundRoot()
    await changePhotoFolder(b)
    // a copy of the book, on the first folder, is opened now
    const copy = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...copy,
        id: 'copy-of-book',
        gallery: ['copied'],
        assets: { copied: { sourceRootId: rootA, relativePath: 'A-00.jpg' } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    heldA.release()
    await readA
    await settleGallery()

    expect(getBookStoreSnapshot().book.gallery).toEqual(['copied'])
  })

  it('a batch of the first folder in flight as the second is chosen leaves nothing behind', async () => {
    const a = folderOf('A', COUNT_A)
    // sorts into A's second batch; its sniff holds that batch in the import
    a.writeFile('A-20', new Uint8Array([1, 2, 3]))
    const b = folderOf('B', 3)
    const heldA = gate()
    sniff.hold = heldA.arrive

    const readA = changePhotoFolder(a)
    await heldA.reached
    await changePhotoFolder(b)
    heldA.release()
    await readA
    await settleGallery()

    expect(galleryAssets().map((asset) => asset?.relativePath)).toEqual([
      'B-00.jpg',
      'B-01.jpg',
      'B-02.jpg',
    ])
  })

  it('a read taken over before its first batch leaves none of its listed photos', async () => {
    const a = folderOf('A', COUNT_A)
    const b = folderOf('B', 3)
    const batchesRead: number[] = []
    window.__pbHoldRead = (batch) => {
      batchesRead.push(batch)
      return undefined
    }
    const second: { read: Promise<void> | null } = { read: null }

    // A's list is queued and says so; the second folder is chosen right then
    const readA = changePhotoFolder(a, {
      onImportProgress: (progress) => {
        if (progress?.completed === 0 && second.read === null) {
          second.read = changePhotoFolder(b)
        }
      },
    })
    await readA
    expect(second.read).not.toBeNull()
    await second.read
    await settleGallery()

    // only B's one batch was read: A stopped before its first
    expect(batchesRead).toEqual([0])
    expect(galleryAssets().map((asset) => asset?.relativePath)).toEqual([
      'B-00.jpg',
      'B-01.jpg',
      'B-02.jpg',
    ])
    expect(await boundRoot()).toBe(galleryAssets()[0]?.sourceRootId)
  })
})
