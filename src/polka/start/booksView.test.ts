import { afterEach, describe, expect, it, vi } from 'vitest'
import { pagesText } from '../../core'
import { LOCK_BANNER_MESSAGE } from '../../editor/session/bookLockController'
import type { BookSummary } from '../../project'
import { COVER_TITLE_FACES, coverInk } from '../../render/coverTitleFace'
import { bookLine } from '../kitStart'
import {
  coverPosition,
  failureText,
  forgetListingForTests,
  lastListing,
  listingFailureText,
  pageOf,
  placesOf,
  rememberListing,
  sayFailure,
  shelfLine,
  shelfOrder,
  tileTitle,
  tileTitleStyle,
  toShelfBooks,
} from './booksView'
import { START_ERROR_KEY } from './startState'

const NOW = 1_800_000_000_000
const DAY = 86_400_000

const book = (over: Partial<BookSummary> = {}): BookSummary => ({
  id: 'b',
  title: 'Ruby',
  ...over,
})

afterEach(() => {
  forgetListingForTests()
})

describe('pageOf', () => {
  it('reads the page mm', () => {
    expect(pageOf(book({ pageWidthMm: 280, pageHeightMm: 210 }))).toEqual({
      w: 280,
      h: 210,
    })
  })

  it.each([
    [{}],
    [{ pageWidthMm: 280 }],
    [{ pageHeightMm: 210 }],
    [{ pageWidthMm: 0, pageHeightMm: 210 }],
    [{ pageWidthMm: 280, pageHeightMm: 0 }],
  ])('is 1 : 1 when the size is not known (%o)', (over) => {
    expect(pageOf(book(over))).toEqual({ w: 1, h: 1 })
  })
})

describe('shelfLine', () => {
  it('is the kit line with the edit time', () => {
    const summary = book({ spreadCount: 5, editedAtMs: NOW - 2 * DAY })
    expect(shelfLine(summary, NOW)).toBe(bookLine(8, NOW - 2 * DAY, NOW))
  })

  it('is the pages alone with no edit time', () => {
    expect(shelfLine(book({ spreadCount: 1 }), NOW)).toBe(pagesText(1))
    expect(shelfLine(book(), NOW)).toBe(pagesText(0))
  })
})

describe('toShelfBooks', () => {
  it('maps a summary to a tile 160 tall', () => {
    const summary = book({
      id: 'a',
      title: '',
      pageWidthMm: 210,
      pageHeightMm: 280,
      spreadCount: 3,
      editedAtMs: NOW - DAY,
    })
    const [tile] = toShelfBooks([summary], NOW)
    expect(tile).toEqual({
      id: 'a',
      title: 'Untitled book',
      page: { w: 210, h: 280 },
      coverW: 120,
      edited: NOW - DAY,
      created: 0,
      line: bookLine(4, NOW - DAY, NOW),
      summary,
    })
  })

  it('takes the listing order as created and 0 for no edit time', () => {
    const tiles = toShelfBooks(
      [
        book({ id: 'x' }),
        book({ id: 'y', pageWidthMm: 280, pageHeightMm: 210 }),
      ],
      NOW,
    )
    expect(tiles.map((t) => t.created)).toEqual([0, 1])
    expect(tiles.map((t) => t.edited)).toEqual([0, 0])
    expect(tiles.map((t) => t.coverW)).toEqual([160, 213])
  })
})

describe('shelfOrder', () => {
  const tiles = toShelfBooks(
    [
      book({ id: '1', title: 'Book 10', editedAtMs: NOW - 3 * DAY }),
      book({ id: '2', title: 'Book 2', editedAtMs: NOW - DAY }),
      book({ id: '3', title: 'Lake', editedAtMs: NOW - 2 * DAY }),
    ],
    NOW,
  )
  const ids = (sort: 'edited' | 'title' | 'created', query = '') =>
    shelfOrder(tiles, sort, query).map((t) => t.id)

  it('sorts the kit way', () => {
    expect(ids('edited')).toEqual(['2', '3', '1'])
    expect(ids('title')).toEqual(['2', '1', '3'])
    expect(ids('created')).toEqual(['3', '2', '1'])
  })

  it('searches after sorting', () => {
    expect(ids('title', 'book')).toEqual(['2', '1'])
    expect(ids('edited', 'norway')).toEqual([])
  })
})

describe('failure words', () => {
  it.each([
    ['permission-required', null],
    ['storage-unavailable', 'No storage'],
    ['locked-elsewhere', LOCK_BANNER_MESSAGE],
    ['corrupted', 'Could not.'],
    ['not-found', 'Could not.'],
  ] as const)('failureText(%s)', (code, text) => {
    expect(failureText(code, 'Could not.', 'No storage')).toBe(text)
  })

  it('leaves a missing folder to A04 and says the rest', () => {
    expect(listingFailureText('not-found', 'No storage')).toBeNull()
    expect(listingFailureText('corrupted', 'No storage')).toBe(
      'Could not list books.',
    )
    expect(listingFailureText('storage-unavailable', 'No storage')).toBe(
      'No storage',
    )
  })
})

describe('sayFailure', () => {
  const queue = () => ({ add: vi.fn(), close: vi.fn() })

  it('says nothing for no words', () => {
    const toasts = queue()
    sayFailure(toasts as never, 'permission-required', null)
    expect(toasts.add).not.toHaveBeenCalled()
  })

  it('adds the start error toast', () => {
    const toasts = queue()
    sayFailure(toasts as never, 'corrupted', 'Could not.', vi.fn())
    expect(toasts.add).toHaveBeenCalledWith({
      key: START_ERROR_KEY,
      text: 'Could not.',
    })
  })

  it('offers Try again for storage-unavailable with a retry', () => {
    const toasts = queue()
    const retry = vi.fn()
    sayFailure(toasts as never, 'storage-unavailable', 'No storage', retry)
    expect(toasts.add).toHaveBeenCalledWith({
      key: START_ERROR_KEY,
      text: 'No storage',
      action: { label: 'Try again', onAction: retry },
    })

    const without = queue()
    sayFailure(without as never, 'storage-unavailable', 'No storage')
    expect(without.add).toHaveBeenCalledWith({
      key: START_ERROR_KEY,
      text: 'No storage',
    })
  })
})

describe('the last listing and the places', () => {
  it('is five places 213 wide in a fresh tab', () => {
    expect(lastListing()).toBeNull()
    expect(placesOf(lastListing())).toEqual(
      [0, 1, 2, 3, 4].map((i) => ({ id: `place-${String(i)}`, width: 213 })),
    )
  })

  it('is one place per book of the last listing', () => {
    rememberListing([
      book({ id: 'p', pageWidthMm: 210, pageHeightMm: 280 }),
      book({ id: 'q' }),
    ])
    expect(placesOf(lastListing())).toEqual([
      { id: 'p', width: 120 },
      { id: 'q', width: 160 },
    ])
  })
})

describe('cover title', () => {
  it('reads Untitled book for an empty title', () => {
    expect(tileTitle(book({ title: '' }))).toBe('Untitled book')
    expect(tileTitle(book())).toBe('Ruby')
  })

  it('is 14 % of the short side, kit ink when nothing is known', () => {
    expect(tileTitleStyle(book(), 213, false)).toEqual({ fontSize: 22 })
    expect(tileTitleStyle(book(), 120, false)).toEqual({ fontSize: 17 })
  })

  it('is light on a photo, coverInk on the cloth, in the book face', () => {
    const summary = book({ coverBackFill: '#e8e2d6', coverTitleFont: 'sans' })
    const face = COVER_TITLE_FACES.sans
    const faceStyle = {
      fontFamily: face.family,
      fontStyle: face.style,
      fontWeight: face.weight,
    }
    expect(tileTitleStyle(summary, 160, true)).toEqual({
      fontSize: 22,
      color: 'var(--on-ink)',
      ...faceStyle,
    })
    expect(tileTitleStyle(summary, 160, false)).toEqual({
      fontSize: 22,
      color: coverInk('#e8e2d6'),
      ...faceStyle,
    })
  })

  it('positions the photo by coverCenter', () => {
    expect(coverPosition(book())).toBeUndefined()
    expect(coverPosition(book({ coverCenter: { x: 0.25, y: 0.5 } }))).toBe(
      '25% 50%',
    )
  })
})
