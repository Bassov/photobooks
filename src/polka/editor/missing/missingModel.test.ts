import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import type { Book } from '../../../core'
import {
  replaceRelinkStatuses,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import {
  fileName,
  folderFiles,
  isReviewOpen,
  missingRows,
  openReview,
  photosWord,
  relinkedText,
  removeOps,
  setReviewOpen,
  stillMissingText,
  subscribeReview,
  useMissingTray,
} from './missingModel'

const asset = (path: string) => ({ relativePath: path })

/** Four spreads (pages 1, 2–3, 4–5, 6): `a` on the cover and in 2–3, `b` in 4–5, `c` on page 1, `d` on the back
 *  endpaper, `e` in no frame, `f` not missing. */
function book(): Book {
  const base = makeBook({
    spreads: [
      makeSpread({ id: 's0', frames: [makeFrame({ id: 'f0', assetId: 'c' })] }),
      makeSpread({
        id: 's1',
        frames: [
          makeFrame({ id: 'f1', assetId: 'a' }),
          makeFrame({ id: 'f2', assetId: 'f' }),
        ],
      }),
      makeSpread({
        id: 's2',
        frames: [
          makeFrame({ id: 'f3', assetId: 'b' }),
          makeFrame({ id: 'f4', assetId: 'a' }),
        ],
      }),
      makeSpread({ id: 's3', frames: [] }),
    ],
  })
  return {
    ...base,
    gallery: ['e', 'd', 'b', 'a', 'c', 'f'],
    assets: {
      a: asset('trip/a.png'),
      b: asset('b.png'),
      c: asset('c.png'),
      d: asset('d.png'),
      e: {},
      f: asset('f.png'),
    },
    cover: { ...base.cover, front: { ...base.cover.front, assetId: 'a' } },
    endpapers: {
      ...base.endpapers,
      back: { ...base.endpapers.back, assetId: 'd' },
    },
  }
}

const missing = (...ids: string[]) =>
  new Map(ids.map((id) => [id, 'missing'] as const))

afterEach(() => {
  setReviewOpen(false)
  resetRelinkStore()
})

describe('missingRows', () => {
  it('lists the missing files in the book’s order, the cover’s first, those in no frame last', () => {
    expect(
      missingRows(
        book(),
        new Map([...missing('a', 'b', 'c', 'd', 'e'), ['f', 'modified']]),
        new Set(),
        'Away',
      ),
    ).toStrictEqual([
      { id: 'a', file: 'a.png', where: 'cover' },
      { id: 'c', file: 'c.png', where: 'page 1' },
      { id: 'b', file: 'b.png', where: 'pages 4–5' },
      { id: 'd', file: 'd.png', where: 'endpaper' },
      { id: 'e', file: 'e', where: 'in no frame' },
    ])
  })

  it('says where a found file was found; the front endpaper stands before the spreads', () => {
    const b = book()
    const front: Book = {
      ...b,
      endpapers: {
        ...b.endpapers,
        front: { ...b.endpapers.front, assetId: 'e' },
      },
    }
    expect(
      missingRows(front, missing('e', 'c'), new Set(['c']), 'Away'),
    ).toStrictEqual([
      { id: 'e', file: 'e', where: 'endpaper' },
      { id: 'c', file: 'c.png', where: 'page 1', found: 'Away' },
    ])
  })

  it('keeps the tray’s order among files of equal rank', () => {
    const rows = missingRows(book(), missing('f', 'e'), new Set(), 'x')
    expect(rows.map((r) => r.where)).toStrictEqual(['pages 2–3', 'in no frame'])
    const two = missingRows(
      { ...book(), gallery: ['x', 'f', 'b', 'e'] },
      missing('e', 'b', 'x', 'f'),
      new Set(),
      'x',
    )
    expect(two.map((r) => r.id)).toStrictEqual(['f', 'b', 'x', 'e'])
  })
})

describe('fileName', () => {
  it('is the path’s last part, else the id', () => {
    expect(fileName(book(), 'a')).toBe('a.png')
    expect(fileName(book(), 'zz')).toBe('zz')
  })
})

describe('removeOps', () => {
  it('takes the photo out of the book, placed or in no frame', () => {
    for (const id of ['a', 'd', 'e'])
      expect(removeOps(book(), id)).toStrictEqual([
        { type: 'removeFromGallery', assetId: id },
      ])
  })

  it('a photo only in the assets map or only in the gallery still leaves', () => {
    const b = book()
    expect(
      removeOps({ ...b, gallery: b.gallery.filter((id) => id !== 'a') }, 'a'),
    ).toStrictEqual([{ type: 'removeFromGallery', assetId: 'a' }])
    expect(
      removeOps({ ...b, gallery: [...b.gallery, 'g'] }, 'g'),
    ).toStrictEqual([{ type: 'removeFromGallery', assetId: 'g' }])
  })

  it('a photo gone from the book already: nothing to do', () => {
    expect(removeOps(book(), 'zz')).toStrictEqual([])
  })
})

describe('folderFiles', () => {
  it('walks the folder, each file with its path below it', async () => {
    const file = (name: string) => ({
      kind: 'file' as const,
      name,
      getFile: () => Promise.resolve(new File(['x'], name)),
    })
    const dir = (name: string, entries: unknown[]) => ({
      kind: 'directory' as const,
      name,
      values: async function* () {
        for (const e of entries) yield await Promise.resolve(e)
      },
    })
    const root = dir('Away', [file('a.png'), dir('sub', [file('b.png')])])
    const files = await folderFiles(
      root as unknown as FileSystemDirectoryHandle,
    )
    expect(files.map((f) => f.webkitRelativePath)).toStrictEqual([
      'a.png',
      'sub/b.png',
    ])
  })
})

describe('words', () => {
  it('counts photos', () => {
    expect(photosWord(1)).toBe('1 photo')
    expect(relinkedText(2)).toBe('2 photos relinked')
    expect(stillMissingText('Trip')).toBe('The files are still not in Trip')
  })
})

describe('the open state', () => {
  it('tells its listeners once per change until they leave', () => {
    const heard = vi.fn()
    const off = subscribeReview(heard)
    openReview()
    openReview()
    expect(isReviewOpen()).toBe(true)
    expect(heard).toHaveBeenCalledTimes(1)
    off()
    setReviewOpen(false)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('useMissingTray: the link opens it; it closes once nothing is missing', () => {
    replaceRelinkStatuses(missing('a'))
    const { result } = renderHook(() => useMissingTray())
    expect(result.current.missingOpen).toBe(false)
    act(() => {
      result.current.onMissingOpen(true)
    })
    expect(result.current.missingOpen).toBe(true)
    act(() => {
      replaceRelinkStatuses(new Map([['a', 'modified']]))
    })
    expect(result.current.missingOpen).toBe(false)
  })
})
