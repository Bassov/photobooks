import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const OPEN = {
  libraryOpen: true,
  accessPhase: 'idle',
  libraryMissing: false,
} as const

const deps = vi.hoisted(() => ({
  listLibraryBooks: vi.fn(),
  measureDerivedCacheBytes: vi.fn(),
  snapshot: vi.fn(),
}))

vi.mock('../../editor/projectSession', () => ({
  listLibraryBooks: deps.listLibraryBooks,
  getProjectSessionSnapshot: deps.snapshot,
}))
vi.mock('../../assets', () => ({
  measureDerivedCacheBytes: deps.measureDerivedCacheBytes,
}))

const {
  cacheWords,
  holdLibraryReadsForTests,
  libraryAccess,
  libraryValues,
  NOT_MEASURED,
  noLibraryChosen,
  readLibrary,
} = await import('./libraryModel')

beforeEach(() => {
  deps.snapshot.mockReturnValue(OPEN)
})

describe('noLibraryChosen', () => {
  it('holds with no folder open, none withheld and none lost (a fresh profile, the sample trip)', () => {
    expect(noLibraryChosen({ ...OPEN, libraryOpen: false })).toBe(true)
  })

  it('does not hold with a folder open, withheld by Chrome or lost', () => {
    expect(noLibraryChosen(OPEN)).toBe(false)
    const closed = { ...OPEN, libraryOpen: false }
    expect(
      noLibraryChosen({ ...closed, accessPhase: 'permission-required' }),
    ).toBe(false)
    expect(noLibraryChosen({ ...closed, libraryMissing: true })).toBe(false)
    expect(
      noLibraryChosen({ ...closed, accessPhase: 'locked-elsewhere' }),
    ).toBe(true)
  })
})

const IDLE = { accessPhase: 'idle', libraryMissing: false } as const
const READ = { books: 3, cache: '212 MB' }
const NOT_READ = { books: null, cache: null }

afterEach(() => {
  vi.clearAllMocks()
})

describe('libraryAccess', () => {
  it('is ok with both values read', () => {
    expect(libraryAccess(IDLE, READ)).toBe('ok')
  })

  it('is reading while the count or the cache is not known yet (LS04)', () => {
    expect(libraryAccess(IDLE, NOT_READ)).toBe('reading')
    expect(libraryAccess(IDLE, { books: 3, cache: null })).toBe('reading')
    expect(libraryAccess(IDLE, { books: null, cache: '1 KB' })).toBe('reading')
  })

  it('asks when Chrome withholds the folder (LS02)', () => {
    expect(
      libraryAccess({ ...IDLE, accessPhase: 'permission-required' }, READ),
    ).toBe('ask')
  })

  it('is lost when the folder is not found, over any other state (LS03)', () => {
    expect(
      libraryAccess(
        { accessPhase: 'permission-required', libraryMissing: true },
        NOT_READ,
      ),
    ).toBe('lost')
  })

  it('is ok while another tab holds the folder', () => {
    expect(
      libraryAccess({ ...IDLE, accessPhase: 'locked-elsewhere' }, READ),
    ).toBe('ok')
  })
})

describe('libraryValues', () => {
  it('passes the reads through when the folder is open or being read', () => {
    expect(libraryValues('ok', READ)).toBe(READ)
    expect(libraryValues('reading', NOT_READ)).toBe(NOT_READ)
  })

  it('counts no book, with no pending mark, when withheld or lost (`Not counted`)', () => {
    expect(libraryValues('ask', NOT_READ)).toEqual({
      books: 0,
      cache: NOT_MEASURED,
    })
    expect(libraryValues('lost', READ)).toEqual({ books: 0, cache: '212 MB' })
  })
})

describe('cacheWords', () => {
  it.each([
    [0, '0 KB'],
    [512, '0.5 KB'],
    [9.94 * 1024, '9.9 KB'],
    [10 * 1024, '10 KB'],
    [212 * 1024 ** 2 + 400 * 1024, '212 MB'],
    [1.25 * 1024 ** 2, '1.3 MB'],
    [3.5 * 1024 ** 3, '3.5 GB'],
    [2048 * 1024 ** 4, '2048 TB'],
  ])('prints %d bytes as %s', (bytes, words) => {
    expect(cacheWords(bytes)).toBe(words)
  })

  it('says nothing was measured when the browser has no private folder', () => {
    expect(cacheWords(null)).toBe('Not measured')
  })
})

describe('readLibrary', () => {
  it('counts the listed books and prints the cache', async () => {
    deps.listLibraryBooks.mockResolvedValue({ ok: true, value: [{}, {}] })
    deps.measureDerivedCacheBytes.mockResolvedValue(20 * 1024 ** 2)

    await expect(readLibrary()).resolves.toEqual({
      books: 2,
      cache: '20 MB',
    })
  })

  it('counts no book when the listing fails', async () => {
    deps.listLibraryBooks.mockResolvedValue({ ok: false, code: 'not-found' })
    deps.measureDerivedCacheBytes.mockResolvedValue(null)

    await expect(readLibrary()).resolves.toEqual({
      books: 0,
      cache: NOT_MEASURED,
    })
  })

  it('lists nothing with no library folder chosen: no book, no recent library recalled (M297)', async () => {
    deps.snapshot.mockReturnValue({ ...OPEN, libraryOpen: false })
    deps.measureDerivedCacheBytes.mockResolvedValue(0)

    await expect(readLibrary()).resolves.toEqual({ books: 0, cache: '0 KB' })
    expect(deps.listLibraryBooks).not.toHaveBeenCalled()
  })

  it('waits while held, then reads', async () => {
    deps.listLibraryBooks.mockResolvedValue({ ok: true, value: [] })
    deps.measureDerivedCacheBytes.mockResolvedValue(0)
    const release = holdLibraryReadsForTests()
    let done = false
    const reading = readLibrary().then((value) => {
      done = true
      return value
    })
    await Promise.resolve()
    await Promise.resolve()

    expect(done).toBe(false)
    expect(deps.listLibraryBooks).not.toHaveBeenCalled()

    release()
    await expect(reading).resolves.toEqual({ books: 0, cache: '0 KB' })
  })
})
