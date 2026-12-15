import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  genericPrintProfile,
  preflightRules,
  type PreflightIssue,
  type PreflightRow,
  type PrintProfile,
} from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'

interface FakeCheckDeps {
  runWorker: (request: unknown, onMessage: (message: object) => void) => void
}

const print = vi.hoisted(() => ({
  message: {},
  rows: [] as unknown[],
}))
vi.mock('../../editor/print/startPrint', () => ({
  resolvePrintPhotos: () => Promise.resolve({ photos: {}, missing: [] }),
  runPdfWorker: (_request: unknown, onMessage: (message: object) => void) => {
    onMessage(print.message)
  },
  checkPrint: async (deps: FakeCheckDeps) => {
    await new Promise<void>((resolve) => {
      deps.runWorker({}, () => {
        resolve()
      })
    })
    return print.rows
  },
}))

const { checkInputOf, checkList, checkSeam, kitRowsOf, useCheck } =
  await import('./useCheck')
const { finishRows } = await import('../../core')
const { resetBookStore } = await import('../../editor/bookStore')

const realRun = checkSeam.run

const PROFILE: PrintProfile = {
  ...genericPrintProfile(),
  name: 'Lulu',
  pageCount: { min: 20, max: 200, step: 4 },
  dpi: { min: 150, warn: 250 },
  minFontPt: 7,
}

function row(
  id: PreflightRow['id'],
  count: number,
  text: string,
  pages: number[] = [],
): PreflightRow {
  const spec =
    id === 'color-space'
      ? { severity: 'warning' as const, scope: 'pages' as const }
      : preflightRules()[id]
  return {
    id,
    severity: spec.severity,
    scope: spec.scope,
    count,
    text,
    pages,
    pageList: '',
  }
}

/** The rows the Finish sheet draws for the old check's `rows`. */
const shown = (rows: PreflightRow[], pageCount = 24) =>
  kitRowsOf(finishRows(checkInputOf(rows, PROFILE, pageCount)))

afterEach(() => {
  checkSeam.run = realRun
  print.message = {}
  print.rows = []
})

describe('checkInputOf', () => {
  it('gives a clean book the two ticks', () => {
    expect(shown([])).toStrictEqual([
      { kind: 'fine', text: '24 pages, within Lulu’s 20–200' },
      {
        kind: 'fine',
        text: 'Nothing to look at in the photos, the text and the cover',
      },
    ])
  })

  it('takes the page count rules’ limits from the shop', () => {
    expect(
      shown([row('page-count-below-min', 1, 'x')], 10).map((r) => r.text),
    ).toContain('Lulu prints 20 pages or more. This book has 10.')
    expect(
      shown([row('page-count-above-max', 1, 'x')], 210).map((r) => r.text),
    ).toContain('Lulu prints up to 200 pages. This book has 210.')
    expect(
      shown([row('page-count-step', 1, 'x')], 22).map((r) => r.text),
    ).toContain('Lulu prints pages in fours. This book has 22.')
  })

  it('drops Show for Book settings, a place not built yet', () => {
    const [refuse] = shown([row('page-count-below-min', 1, 'x')], 10).filter(
      (r) => r.kind === 'refuse',
    )
    expect(refuse).toStrictEqual({
      kind: 'refuse',
      text: 'Lulu prints 20 pages or more. This book has 10.',
    })
  })

  it('keeps the missing photos’ name on a row with pages: its Show is not drawn', () => {
    expect(
      shown([row('asset-missing', 2, 'x', [3, 12])]).filter(
        (r) => r.kind === 'refuse',
      ),
    ).toStrictEqual([
      {
        kind: 'refuse',
        text: '2 photos are missing and print as empty frames',
        pages: [3, 12],
        shows: 'missing',
      },
    ])
  })

  it('puts each issue where the book’s check found its rule on its page', () => {
    const place = (
      rule: PreflightIssue['rule'],
      page: number,
      itemId: string,
    ): PreflightIssue => ({
      rule,
      ...preflightRules()[rule],
      location: { spreadId: `s${String(page)}`, page, itemId },
    })
    const input = checkInputOf(
      [row('dpi-below-warn', 2, 'x', [4, 6])],
      PROFILE,
      24,
      [
        place('dpi-below-min', 4, 'other-rule'),
        place('dpi-below-warn', 5, 'other-page'),
        place('dpi-below-warn', 4, 'first'),
        place('dpi-below-warn', 4, 'second'),
      ],
    )
    expect(input.issues.map((i) => i.location)).toStrictEqual([
      { spreadId: 's4', page: 4, itemId: 'first' },
      { page: 6 },
    ])
  })

  it('counts photos on their pages with the shop’s ppi', () => {
    expect(
      shown([
        row('dpi-below-min', 1, '1 photo below 150 ppi', [5]),
        row('dpi-below-warn', 3, '3 photos below 250 ppi', [3, 7]),
      ]).filter((r) => r.kind !== 'fine'),
    ).toStrictEqual([
      { kind: 'refuse', text: '1 photo under 150 ppi', pages: [5] },
      { kind: 'look', text: '3 photos under 250 ppi', pages: [3, 7] },
    ])
  })

  it('keeps Show for one page, drops it for the missing photos', () => {
    expect(
      shown([
        row('empty-image-frame', 2, '2 empty photo frames', [8]),
        row('asset-missing', 1, '1 photo can’t be found'),
      ]).filter((r) => r.kind !== 'fine'),
    ).toStrictEqual([
      // P18 built the missing files' review: the row keeps its Show
      {
        kind: 'refuse',
        text: '1 photo is missing and prints as an empty frame',
        shows: 'missing',
      },
      { kind: 'look', text: '2 empty frames on page 8', shows: 'spread:8' },
    ])
  })

  it('reads the cover’s numbers from the old sentences', () => {
    const rows = shown([
      row(
        'cover-dpi-below-min',
        1,
        'Front cover photo is 120 ppi, below 150 ppi',
      ),
      row(
        'cover-dpi-below-warn',
        1,
        'Front cover photo is 200 ppi, below 250 ppi',
      ),
      row(
        'spine-text-small',
        1,
        'Spine text is 6,25 pt, below Lulu’s 7 pt minimum',
      ),
      row('cover-front-empty', 1, 'Front cover has no photo'),
    ]).filter((r) => r.kind !== 'fine')
    expect(rows).toStrictEqual([
      {
        kind: 'refuse',
        text: 'The front cover’s photo is 120 ppi, under 150',
        cover: true,
      },
      {
        kind: 'look',
        text: 'The front cover’s photo is 200 ppi, under 250',
        cover: true,
      },
      {
        kind: 'look',
        text: 'The spine text is 6.3 pt, under Lulu’s 7 pt',
        cover: true,
      },
      {
        kind: 'told',
        text: 'The front cover has no photo and prints in the cover’s colour',
        cover: true,
      },
    ])
  })

  it('leaves a sentence with no number unmeasured', () => {
    const input = checkInputOf(
      [row('spine-text-small', 1, 'Spine text')],
      PROFILE,
      24,
    )
    expect(input.issues[0]).not.toHaveProperty('measured')
    expect(input.issues[0]?.threshold).toBe(7)
  })

  it('gives the colour row its photos and pages', () => {
    const input = checkInputOf(
      [row('color-space', 2, 'x', [1, 4])],
      PROFILE,
      24,
    )
    expect(input.colors).toEqual([
      { family: 'other-rgb', pages: [1, 4] },
      { family: 'other-rgb', pages: [] },
    ])
    expect(shown([row('color-space', 2, 'x', [1, 4])])).toContainEqual({
      kind: 'look',
      text: '2 photos are not sRGB, their colours may shift',
      pages: [1, 4],
    })
  })

  it('puts one issue per counted one on the row’s pages', () => {
    const input = checkInputOf(
      [row('empty-text-frame', 3, 'x', [2, 6]), row('bleed-hazard', 0, 'x')],
      PROFILE,
      24,
    )
    expect(input.issues.map((i) => [i.rule, i.location])).toStrictEqual([
      ['empty-text-frame', { page: 2 }],
      ['empty-text-frame', { page: 6 }],
      ['empty-text-frame', { page: 6 }],
      ['bleed-hazard', {}],
    ])
    expect(input.profile).toBe(PROFILE)
    expect(input.pageCount).toBe(24)
  })
})

describe('checkList', () => {
  const on = {
    book: makeBook({ spreads: [makeSpread({ id: 'a' })] }),
    printProfiles: [],
  }

  it('draws the seam’s rows for the layout', async () => {
    const run = vi.fn(() => Promise.resolve([]))
    checkSeam.run = run
    const rows = await checkList(on, '2up')
    expect(run).toHaveBeenCalledWith(on, '2up')
    expect(rows.map((r) => r.kind)).toEqual(['fine', 'fine'])
  })

  it('is empty when the check threw', async () => {
    checkSeam.run = () => Promise.resolve(null)
    expect(await checkList(on, 'single')).toEqual([])
    checkSeam.run = () => Promise.reject(new Error('boom'))
    expect(await checkList(on, 'single')).toEqual([])
  })

  it('finds the spread and the frame of a one-page row in the book', async () => {
    const book = makeBook({
      spreads: ['a', 'b', 'c'].map((id) =>
        makeSpread({ id, frames: [makeFrame({ id: `f-${id}` })] }),
      ),
    })
    checkSeam.run = () =>
      Promise.resolve([row('empty-image-frame', 1, 'x', [2])])
    expect(
      (await checkList({ book, printProfiles: [] }, 'single')).filter(
        (r) => r.kind !== 'fine',
      ),
    ).toStrictEqual([
      {
        kind: 'look',
        text: '1 empty frame on page 2',
        shows: 'spread:2',
        spreadId: 'b',
        itemId: 'f-b',
      },
    ])
  })

  it('reads no places for rows of several pages or none', async () => {
    const book = makeBook({
      spreads: ['a', 'b', 'c'].map((id) =>
        makeSpread({ id, frames: [makeFrame({ id: `f-${id}` })] }),
      ),
    })
    checkSeam.run = () =>
      Promise.resolve([
        row('empty-image-frame', 2, 'x', [2, 4]),
        row('page-count-below-min', 1, 'x'),
      ])
    const rows = await checkList({ book, printProfiles: [] }, 'single')
    expect(rows.find((r) => r.pages !== undefined)).toStrictEqual({
      kind: 'look',
      text: '2 empty frames',
      pages: [2, 4],
    })
  })

  it('runs today’s check and tells a failed worker from a clean book', async () => {
    print.message = { checked: { rows: [] } }
    print.rows = []
    expect((await checkList(on, 'single')).length).toBe(2)
    print.message = { failed: { message: 'x' } }
    expect(await checkList(on, 'single')).toEqual([])
  })
})

describe('useCheck', () => {
  beforeEach(() => {
    resetBookStore()
  })

  it('checks the open book', async () => {
    const book = makeBook({ title: 'Open' })
    resetBookStore({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const run = vi.fn(() => Promise.resolve([]))
    checkSeam.run = run
    const { result } = renderHook(() => useCheck('single'))
    await waitFor(() => {
      expect(result.current).not.toBe('checking')
    })
    expect(run).toHaveBeenCalledWith(
      { book, printProfiles: expect.any(Array) as unknown },
      'single',
    )
  })

  it('is checking until the rows come, and again for another layout', async () => {
    let finish: (rows: PreflightRow[]) => void = () => undefined
    checkSeam.run = vi.fn(
      () =>
        new Promise<PreflightRow[]>((resolve) => {
          finish = resolve
        }),
    )
    const { result, rerender } = renderHook(
      ({ layout }: { layout: 'single' | '2up' }) => useCheck(layout),
      { initialProps: { layout: 'single' } },
    )
    expect(result.current).toBe('checking')
    await act(async () => {
      finish([])
      await Promise.resolve()
    })
    await waitFor(() => {
      expect(result.current).not.toBe('checking')
    })
    rerender({ layout: '2up' })
    expect(result.current).toBe('checking')
    expect(checkSeam.run).toHaveBeenCalledTimes(2)
  })
})
