import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyTemplate, type Book, type SavedTemplate } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
} from '../../../editor/bookStore'
import { getEditorStatus } from '../../../editor/editorStatus'
import {
  getSavedTemplates,
  resetSavedTemplatesForTests,
} from '../../../editor/savedTemplates'
import {
  CUSTOM_ID,
  customOf,
  goneWords,
  saveAsTemplate,
  templateNameFor,
} from './useCustom'

const photo = (id: string, x: number) =>
  makeFrame({ id, assetId: id, rect: { x, y: 20, width: 100, height: 80 } })

/** Page 1 with one photo on `one-per-page`, a pair on `one-per-page` with two photos and a caption, the last page
 *  with no frame. */
function bookOf(): Book {
  const book = makeBook({
    settings: { trim: { widthMm: 280, heightMm: 210 } },
    spreads: [
      makeSpread({
        id: 's0',
        templateId: 'one-per-page',
        frames: [photo('a', 0)],
      }),
      makeSpread({
        id: 's1',
        templateId: 'one-per-page',
        frames: [
          photo('b', 0),
          makeFrame({
            id: 't',
            kind: 'text',
            rect: { x: 0, y: 0, width: 50, height: 10 },
          }),
          photo('c', 300),
        ],
      }),
      makeSpread({ id: 's2', frames: [] }),
    ],
  })
  return applyTemplate(
    applyTemplate(book, 's0', 'one-per-page'),
    's1',
    'one-per-page',
  )
}

/** Spread `spreadId`'s first frame `dx` mm off its layout, the spread still on it. */
function shifted(book: Book, spreadId: string, dx: number): Book {
  return {
    ...book,
    spreads: book.spreads.map((s) => {
      const [first, ...rest] = s.frames
      return s.id !== spreadId || first === undefined
        ? s
        : {
            ...s,
            frames: [
              { ...first, rect: { ...first.rect, x: first.rect.x + dx } },
              ...rest,
            ],
          }
    }),
  }
}

const load = (book: Book) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}
const book = () => getBookStoreSnapshot().book
const spreadOf = (id: string) => book().spreads.find((s) => s.id === id)

beforeEach(() => {
  load(bookOf())
})

afterEach(() => {
  resetBookStore()
  resetSavedTemplatesForTests()
})

describe('customOf', () => {
  it('on its layout, an unknown spread or no photo frame: none', () => {
    for (const id of ['s0', 's1', 's2', 'gone']) {
      expect(customOf(book(), id, []), id).toBeNull()
    }
    // a layout with its photo frames gone (a caption left) keeps nothing to show
    const captioned = {
      ...book(),
      spreads: book().spreads.map((s) =>
        s.id === 's1'
          ? { ...s, frames: s.frames.filter((f) => f.kind === 'text') }
          : s,
      ),
    }
    expect(customOf(captioned, 's1', [])).toBeNull()
  })

  it('a pair off its layout: `Custom, 2 frames`, the photo frames as fractions of the spread (text left out)', () => {
    const own = customOf(shifted(bookOf(), 's1', 0.6), 's1', [])
    expect(own?.id).toBe(CUSTOM_ID)
    expect(own?.name).toBe('Custom, 2 frames')
    expect(own?.frames).toHaveLength(2)
    const laid = spreadOf('s1')?.frames[0]?.rect
    expect(own?.frames[0]?.x).toBeCloseTo(((laid?.x ?? 0) + 0.6) / 560, 9)
    expect(own?.frames[0]?.w).toBeCloseTo((laid?.width ?? 0) / 560, 9)
  })

  it('a single page: fractions of the page; one frame reads `1 frame`', () => {
    const own = customOf(shifted(bookOf(), 's0', 0.6), 's0', [])
    expect(own?.name).toBe('Custom, 1 frame')
    const laid = spreadOf('s0')?.frames[0]?.rect
    expect(own?.frames[0]?.x).toBeCloseTo(((laid?.x ?? 0) + 0.6) / 280, 9)
  })
})

describe('templateNameFor', () => {
  const t = (name: string, pages: 1 | 2): SavedTemplate => ({
    id: name,
    name,
    pages,
    slots: [],
  })

  it('`Template N`: one past the templates of that shape, past a name taken', () => {
    expect(templateNameFor([], 2)).toBe('Template 1')
    expect(templateNameFor([t('A', 2), t('B', 1)], 2)).toBe('Template 2')
    expect(templateNameFor([t('A', 2), t('B', 1)], 1)).toBe('Template 2')
    expect(templateNameFor([t('Template 2', 2), t('Template 3', 2)], 2)).toBe(
      'Template 4',
    )
    // another shape's names are not this shape's
    expect(templateNameFor([t('Template 1', 1)], 2)).toBe('Template 1')
  })
})

describe('saveAsTemplate', () => {
  it('on its layout: the template added, the spread not tied, no step', () => {
    const before = book()
    expect(saveAsTemplate('s1')).toEqual({ added: getSavedTemplates()[0]?.id })
    expect(book()).toBe(before)
    expect(getHistorySnapshot().canUndo).toBe(false)
    expect(getSavedTemplates()[0]?.slots).toHaveLength(2)
  })

  it('a page saves `pages: 1`; the pair beside it counts its own', () => {
    load(shifted(bookOf(), 's0', 0.6))
    saveAsTemplate('s0')
    saveAsTemplate('s1')
    expect(getSavedTemplates().map((x) => [x.name, x.pages])).toEqual([
      ['Template 1', 1],
      ['Template 1', 2],
    ])
    expect(spreadOf('s0')?.templateId).toBe(getSavedTemplates()[0]?.id)
    expect(customOf(book(), 's0', getSavedTemplates())).toBeNull()
  })

  it('the same frames again: nothing added, nothing tied', () => {
    load(shifted(bookOf(), 's1', 0.6))
    const first = saveAsTemplate('s1')
    load(shifted(bookOf(), 's1', 0.6))
    expect(saveAsTemplate('s1')).toEqual({
      same: first !== null && 'added' in first ? first.added : '',
    })
    expect(getSavedTemplates()).toHaveLength(1)
    expect(spreadOf('s1')?.templateId).toBe('one-per-page')
    expect(getEditorStatus()).toBe('Already in My templates as “Template 1”')
  })

  it('no photo frame or no spread: nothing', () => {
    expect(saveAsTemplate('s2')).toBeNull()
    expect(saveAsTemplate('gone')).toBeNull()
    expect(getSavedTemplates()).toEqual([])
  })
})

describe('goneWords', () => {
  it('an id the book does not know is named by itself', () => {
    expect(goneWords(book(), 1, 'user-gone')).toBe(
      'Pages 2–3 use user-gone. The arrangement you made is gone',
    )
  })
})
