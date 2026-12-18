import assert from 'node:assert/strict'
import { describe, expect, it } from 'vitest'
import {
  finishRows,
  genericPrintProfile,
  orderedRows,
  pagesWords,
  parsePrintProfile,
  preflight,
  preflightRules,
  type Asset,
  type FinishCheckInput,
  type FinishCheckRow,
  type PreflightColorIssue,
  type PreflightIssue,
  type PreflightRuleId,
  type PrintProfile,
} from '../index'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'

const profile = {
  name: 'Generic',
  safeMarginMm: 5,
  colorSpace: 'srgb',
  pageCount: { min: 20, step: 2, max: 120 },
} as const

const NOTHING = 'Nothing to look at in the photos, the text and the cover'

function issue(
  rule: PreflightRuleId,
  page?: number,
  numbers: { measured?: number; threshold?: number } = {},
): PreflightIssue {
  return {
    rule,
    ...preflightRules()[rule],
    location:
      page === undefined
        ? {}
        : { page, spreadId: `s${String(page)}`, itemId: `f${String(page)}` },
    ...numbers,
  }
}

function rows(
  issues: readonly PreflightIssue[],
  more: Partial<FinishCheckInput> = {},
): FinishCheckRow[] {
  return finishRows({ issues, colors: [], profile, pageCount: 26, ...more })
}

/** The rows other than the two ticks. */
function found(
  issues: readonly PreflightIssue[],
  more: Partial<FinishCheckInput> = {},
): FinishCheckRow[] {
  return rows(issues, more).filter(({ kind }) => kind !== 'fine')
}

describe('finishRows: the title font did not load (P38b)', () => {
  it.each([
    ['gone', 'was not found'],
    ['unread', 'could not be read'],
  ] as const)('one Cover row for %s, after the pages’ rows', (lost, why) => {
    const font: FinishCheckRow = {
      kind: 'look',
      text: `The title font did not load: Lato-Regular.ttf ${why}`,
      shows: 'font',
      cover: true,
    }
    const titleFont = { file: 'Lato-Regular.ttf', lost }
    expect(found([], { titleFont })).toEqual([font])
    expect(rows([], { titleFont }).map(({ text }) => text)).not.toContain(
      NOTHING,
    )
    const withPages = found([issue('dpi-below-warn', 3)], { titleFont })
    expect(withPages.map(({ shows }) => shows)).toEqual([undefined, 'font'])
  })

  it('has no font row when the font loaded', () => {
    expect(rows([]).some(({ shows }) => shows === 'font')).toBe(false)
  })
})

describe('finishRows: the rule table', () => {
  it.each<[string, PreflightIssue[], FinishCheckRow]>([
    [
      'page-count-below-min',
      [
        issue('page-count-below-min', undefined, {
          measured: 16,
          threshold: 20,
        }),
      ],
      {
        kind: 'refuse',
        text: 'Generic prints 20 pages or more. This book has 16.',
        shows: 'settings',
      },
    ],
    [
      'page-count-above-max',
      [
        issue('page-count-above-max', undefined, {
          measured: 130,
          threshold: 120,
        }),
      ],
      {
        kind: 'refuse',
        text: 'Generic prints up to 120 pages. This book has 130.',
        shows: 'settings',
      },
    ],
    [
      'page-count-step in twos',
      [issue('page-count-step', undefined, { measured: 27, threshold: 2 })],
      {
        kind: 'refuse',
        text: 'Generic prints pages in twos. This book has 27.',
        shows: 'settings',
      },
    ],
    [
      'page-count-step in fours',
      [issue('page-count-step', undefined, { measured: 26, threshold: 4 })],
      {
        kind: 'refuse',
        text: 'Generic prints pages in fours. This book has 26.',
        shows: 'settings',
      },
    ],
    [
      'page-count-step in another step',
      [issue('page-count-step', undefined, { measured: 26, threshold: 3 })],
      {
        kind: 'refuse',
        text: 'Generic prints pages in steps of 3. This book has 26.',
        shows: 'settings',
      },
    ],
    [
      'asset-missing, two',
      [issue('asset-missing', 12), issue('asset-missing', 3)],
      {
        kind: 'refuse',
        text: '2 photos are missing and print as empty frames',
        pages: [3, 12],
        shows: 'missing',
        spreadId: 's3',
        itemId: 'f3',
      },
    ],
    [
      'asset-missing, one',
      [issue('asset-missing', 4)],
      {
        kind: 'refuse',
        text: '1 photo is missing and prints as an empty frame',
        pages: [4],
        shows: 'missing',
        spreadId: 's4',
        itemId: 'f4',
      },
    ],
    [
      'dpi-below-min',
      [issue('dpi-below-min', 9, { measured: 80, threshold: 100 })],
      {
        kind: 'refuse',
        text: '1 photo under 100 ppi',
        pages: [9],
        spreadId: 's9',
        itemId: 'f9',
      },
    ],
    [
      'dpi-below-warn',
      [
        issue('dpi-below-warn', 15, { measured: 120, threshold: 150 }),
        issue('dpi-below-warn', 2, { measured: 140, threshold: 150 }),
        issue('dpi-below-warn', 7, { measured: 130, threshold: 150 }),
      ],
      {
        kind: 'look',
        text: '3 photos under 150 ppi',
        pages: [2, 7, 15],
        spreadId: 's2',
        itemId: 'f2',
      },
    ],
    [
      'asset-modified, two',
      [issue('asset-modified', 5), issue('asset-modified', 5)],
      {
        kind: 'look',
        text: '2 photos changed on disk since they were added',
        pages: [5],
        spreadId: 's5',
        itemId: 'f5',
      },
    ],
    [
      'asset-unreadable, two',
      [issue('asset-unreadable', 5), issue('asset-unreadable', 7)],
      {
        kind: 'look',
        text: '2 photos can’t be read and print as empty frames',
        pages: [5, 7],
        spreadId: 's5',
        itemId: 'f5',
      },
    ],
    [
      'asset-unreadable, one',
      [issue('asset-unreadable', 5)],
      {
        kind: 'look',
        text: '1 photo can’t be read and prints as an empty frame',
        pages: [5],
        spreadId: 's5',
        itemId: 'f5',
      },
    ],
    [
      'cover-asset-unreadable',
      [issue('cover-asset-unreadable')],
      {
        kind: 'look',
        text: 'The front cover’s photo can’t be read and prints as an empty frame',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'asset-modified, one',
      [issue('asset-modified', 5)],
      {
        kind: 'look',
        text: '1 photo changed on disk since it was added',
        pages: [5],
        spreadId: 's5',
        itemId: 'f5',
      },
    ],
    [
      'empty-image-frame, one on one page',
      [issue('empty-image-frame', 8)],
      {
        kind: 'look',
        text: '1 empty frame on page 8',
        shows: 'spread:8',
        spreadId: 's8',
        itemId: 'f8',
      },
    ],
    [
      'empty-image-frame, two on one page',
      [issue('empty-image-frame', 8), issue('empty-image-frame', 8)],
      {
        kind: 'look',
        text: '2 empty frames on page 8',
        shows: 'spread:8',
        spreadId: 's8',
        itemId: 'f8',
      },
    ],
    [
      'empty-image-frame, on several pages',
      [
        issue('empty-image-frame', 8),
        issue('empty-image-frame', 3),
        issue('empty-image-frame', 8),
      ],
      {
        kind: 'look',
        text: '3 empty frames',
        pages: [3, 8],
        spreadId: 's3',
        itemId: 'f3',
      },
    ],
    [
      'safe-zone-intrusion, two',
      [issue('safe-zone-intrusion', 4), issue('safe-zone-intrusion', 6)],
      {
        kind: 'look',
        text: '2 frames cross the 5 mm safe margin',
        pages: [4, 6],
        spreadId: 's4',
        itemId: 'f4',
      },
    ],
    [
      'safe-zone-intrusion, one',
      [issue('safe-zone-intrusion', 4)],
      {
        kind: 'look',
        text: '1 frame crosses the 5 mm safe margin',
        pages: [4],
        spreadId: 's4',
        itemId: 'f4',
      },
    ],
    [
      'bleed-hazard, one',
      [issue('bleed-hazard', 1)],
      {
        kind: 'look',
        text: '1 photo stops short of the bleed',
        pages: [1],
        spreadId: 's1',
        itemId: 'f1',
      },
    ],
    [
      'bleed-hazard, two',
      [issue('bleed-hazard', 1), issue('bleed-hazard', 2)],
      {
        kind: 'look',
        text: '2 photos stop short of the bleed',
        pages: [1, 2],
        spreadId: 's1',
        itemId: 'f1',
      },
    ],
    [
      'empty-text-frame, one',
      [issue('empty-text-frame', 12)],
      {
        kind: 'told',
        text: '1 empty text frame',
        pages: [12],
        spreadId: 's12',
        itemId: 'f12',
      },
    ],
    [
      'empty-text-frame, two',
      [issue('empty-text-frame', 12), issue('empty-text-frame', 13)],
      {
        kind: 'told',
        text: '2 empty text frames',
        pages: [12, 13],
        spreadId: 's12',
        itemId: 'f12',
      },
    ],
    [
      'cover-asset-missing',
      [issue('cover-asset-missing')],
      {
        kind: 'refuse',
        text: 'The front cover’s photo is missing',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'cover-dpi-below-min',
      [
        issue('cover-dpi-below-min', undefined, {
          measured: 89.96,
          threshold: 100,
        }),
      ],
      {
        kind: 'refuse',
        text: 'The front cover’s photo is 90 ppi, under 100',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'cover-dpi-below-warn',
      [
        issue('cover-dpi-below-warn', undefined, {
          measured: 132,
          threshold: 150,
        }),
      ],
      {
        kind: 'look',
        text: 'The front cover’s photo is 132 ppi, under 150',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'cover-asset-modified',
      [issue('cover-asset-modified')],
      {
        kind: 'look',
        text: 'The front cover’s photo changed on disk since it was added',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'cover-not-srgb',
      [{ ...issue('cover-not-srgb'), family: 'adobe-rgb' }],
      {
        kind: 'look',
        text: 'The front cover’s photo is not sRGB, its colours may shift',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'spine-text-small',
      [issue('spine-text-small', undefined, { measured: 5.66, threshold: 6 })],
      {
        kind: 'look',
        text: 'The spine text is 5.7 pt, under Generic’s 6 pt',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'spine-text-cut',
      [issue('spine-text-cut')],
      {
        kind: 'look',
        text: 'The spine text is longer than the spine and is cut',
        shows: 'cover',
        cover: true,
      },
    ],
    [
      'cover-front-empty',
      [issue('cover-front-empty')],
      {
        kind: 'told',
        text: 'The front cover has no photo and prints in the cover’s colour',
        shows: 'cover',
        cover: true,
      },
    ],
  ])('%s', (_name, issues, row) => {
    expect(found(issues)).toStrictEqual([row])
  })

  it('says the colour space of two photos', () => {
    const colors: PreflightColorIssue[] = [
      { family: 'adobe-rgb', pages: [6] },
      { family: 'display-p3', pages: [5, 6] },
    ]
    expect(found([], { colors })).toStrictEqual([
      {
        kind: 'look',
        text: '2 photos are not sRGB, their colours may shift',
        pages: [5, 6],
      },
    ])
  })

  it('says the colour space of one photo', () => {
    const colors: PreflightColorIssue[] = [{ family: 'other-rgb', pages: [] }]
    expect(found([], { colors })).toStrictEqual([
      { kind: 'look', text: '1 photo is not sRGB, its colours may shift' },
    ])
  })

  it('gives a pages row with no page no pages and no place', () => {
    expect(
      found([issue('bleed-hazard'), issue('empty-image-frame')]),
    ).toStrictEqual([
      { kind: 'look', text: '1 empty frame' },
      { kind: 'look', text: '1 photo stops short of the bleed' },
    ])
  })

  it('takes the place of the first given issue on the lowest page', () => {
    const second = {
      ...issue('dpi-below-warn', 2, { threshold: 150 }),
      location: { page: 2, spreadId: 's2', itemId: 'g2' },
    }
    const [row] = found([
      issue('dpi-below-warn', 7, { threshold: 150 }),
      issue('dpi-below-warn', 2, { threshold: 150 }),
      second,
    ])
    expect(row).toMatchObject({ spreadId: 's2', itemId: 'f2' })
  })
})

describe('finishRows: the ticks', () => {
  it('gives the two ticks for a clean book', () => {
    expect(rows([])).toStrictEqual([
      { kind: 'fine', text: '26 pages, within Generic’s 20–120' },
      { kind: 'fine', text: NOTHING },
    ])
  })

  it('gives the refuse row instead of the page count tick', () => {
    expect(
      rows(
        [
          issue('page-count-below-min', undefined, {
            measured: 16,
            threshold: 20,
          }),
        ],
        {
          pageCount: 16,
        },
      ).map(({ kind, text }) => [kind, text]),
    ).toStrictEqual([
      ['fine', NOTHING],
      ['refuse', 'Generic prints 20 pages or more. This book has 16.'],
    ])
  })

  it('drops the nothing tick when any other row stands', () => {
    expect(
      rows([issue('cover-front-empty')]).map(({ text }) => text),
    ).toStrictEqual([
      '26 pages, within Generic’s 20–120',
      'The front cover has no photo and prints in the cover’s colour',
    ])
    expect(
      rows([], { colors: [{ family: 'adobe-rgb', pages: [3] }] }).map(
        ({ kind }) => kind,
      ),
    ).toStrictEqual(['fine', 'look'])
  })
})

describe('finishRows: the order of `45` fig 4', () => {
  // The kit's ROWS_REFUSE (uikit/src/finish/demo/check.ts) in its order, without the title font row (P38).
  const FIG_4: FinishCheckRow[] = [
    {
      kind: 'refuse',
      text: 'Lulu Photo book prints 24 pages or more. This book has 20.',
      shows: 'settings',
    },
    {
      kind: 'refuse',
      text: '2 photos are missing and print as empty frames',
      pages: [3, 12],
      shows: 'missing',
    },
    { kind: 'refuse', text: '1 photo under 100 ppi', pages: [9] },
    { kind: 'look', text: '3 photos under 150 ppi', pages: [2, 7, 15] },
    {
      kind: 'look',
      text: '2 photos are not sRGB, their colours may shift',
      pages: [5, 6],
    },
    {
      kind: 'look',
      text: 'The spine text is longer than the spine and is cut',
      shows: 'cover',
      cover: true,
    },
    { kind: 'told', text: '1 empty text frame', pages: [12] },
    {
      kind: 'told',
      text: 'The front cover has no photo and prints in the cover’s colour',
      shows: 'cover',
      cover: true,
    },
  ]
  const issues = [
    issue('cover-front-empty'),
    issue('dpi-below-warn', 15, { threshold: 150 }),
    issue('page-count-below-min', undefined, { measured: 20, threshold: 24 }),
    issue('empty-text-frame', 12),
    issue('spine-text-cut'),
    issue('asset-missing', 12),
    issue('dpi-below-min', 9, { threshold: 100 }),
    issue('dpi-below-warn', 2, { threshold: 150 }),
    issue('asset-missing', 3),
    issue('dpi-below-warn', 7, { threshold: 150 }),
  ]

  it.each([
    ['as given', issues],
    ['reversed', [...issues].reverse()],
    ['rotated', [...issues.slice(4), ...issues.slice(0, 4)]],
  ])('orders the rows %s', (_name, shuffled) => {
    const got = finishRows({
      issues: shuffled,
      colors: [
        { family: 'display-p3', pages: [6] },
        { family: 'adobe-rgb', pages: [5] },
      ],
      profile: {
        ...profile,
        name: 'Lulu Photo book',
        pageCount: { min: 24, step: 2, max: 240 },
      },
      pageCount: 20,
    })
    expect(
      got.map((row) =>
        Object.fromEntries(
          Object.entries(row).filter(
            ([key]) => key !== 'spreadId' && key !== 'itemId',
          ),
        ),
      ),
    ).toStrictEqual(FIG_4)
  })
})

describe('orderedRows', () => {
  it('puts the ticks first, then refuse, look, told; cover rows after the pages’ rows of their kind', () => {
    const row = (kind: FinishCheckRow['kind'], text: string, cover?: true) =>
      cover ? { kind, text, cover } : { kind, text }
    const input = [
      row('told', 'told cover', true),
      row('look', 'look cover', true),
      row('told', 'told'),
      row('refuse', 'refuse cover', true),
      row('look', 'look a'),
      row('fine', 'fine'),
      row('refuse', 'refuse'),
      row('look', 'look b'),
    ]
    expect(orderedRows(input).map(({ text }) => text)).toStrictEqual([
      'fine',
      'refuse',
      'refuse cover',
      'look a',
      'look b',
      'look cover',
      'told',
      'told cover',
    ])
  })
})

describe('pagesWords', () => {
  it('names one page and lists up to five', () => {
    expect(pagesWords([9])).toBe('page 9')
    expect(pagesWords([2, 7, 15])).toBe('pages 2, 7, 15')
    expect(pagesWords([1, 2, 3, 4, 5])).toBe('pages 1, 2, 3, 4, 5')
  })

  it('counts the pages past five as +N', () => {
    expect(pagesWords([2, 7, 15, 16, 21, 22])).toBe('pages 2, 7, 15, 16, 21 +1')
    expect(pagesWords([2, 7, 15, 16, 21, 22, 23, 24, 25])).toBe(
      'pages 2, 7, 15, 16, 21 +4',
    )
  })

  it('reads a row of nine pages as five, then +4', () => {
    const pages = [25, 2, 7, 15, 16, 21, 22, 23, 24]
    const [row] = found(
      pages.map((page) => issue('dpi-below-warn', page, { threshold: 150 })),
    )
    expect(row?.pages).toStrictEqual([2, 7, 15, 16, 21, 22, 23, 24, 25])
    expect(pagesWords(row?.pages ?? [])).toBe('pages 2, 7, 15, 16, 21 +4')
  })
})

describe('finishRows: the low-res rows of a book made from a folder (round 98 M294)', () => {
  const CENTER = { x: 0.5, y: 0.5 }
  /** The record a folder scan writes: where the file is, no pixel size. */
  const scanned = (name: string): Asset => ({
    sourceRootId: 'root-1',
    relativePath: `Trip/${name}`,
    byteSize: 1000,
    mtimeMs: 1,
  })
  /** Square photos in 100 mm frames: `p2` on page 2, `p3` on page 3 (spread `s1`), `p4` on page 4. */
  function folderBook(sizes: Partial<Record<'p2' | 'p3' | 'p4', number>>) {
    const asset = (id: 'p2' | 'p3' | 'p4'): Asset => {
      const px = sizes[id]
      return px === undefined
        ? scanned(`${id}.png`)
        : { ...scanned(`${id}.png`), widthPx: px, heightPx: px }
    }
    const frame = (id: string, x: number) =>
      makeFrame({
        id: `f-${id}`,
        rect: { x, y: 50, width: 100, height: 100 },
        assetId: id,
        crop: { zoom: 1, center: CENTER },
      })
    return makeBook({
      settings: { trim: { widthMm: 200, heightMm: 200 }, bleedMm: 3 },
      assets: { p2: asset('p2'), p3: asset('p3'), p4: asset('p4') },
      gallery: ['p2', 'p3', 'p4'],
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames: [frame('p2', 50), frame('p3', 250)] }),
        makeSpread({ id: 's2', frames: [frame('p4', 50)] }),
      ],
    })
  }
  /** The kit sample's shop: under 150 ppi to look at, under 100 a shop may refuse. */
  function kitShop(): PrintProfile {
    const parsed = parsePrintProfile({
      ...genericPrintProfile(),
      id: 'kit',
      name: 'Kit',
      dpi: { warn: 150, min: 100 },
    })
    assert(parsed.ok)
    return parsed.profile
  }
  const lowRows = (
    sizes: Parameters<typeof folderBook>[0],
    shop: PrintProfile,
  ) =>
    finishRows({
      issues: preflight(folderBook(sizes), shop),
      colors: [],
      profile: shop,
      pageCount: 20,
    }).filter(({ text }) => text.includes('ppi'))

  it('says nothing of a photo whose size is not known (the record as scanned)', () => {
    expect(lowRows({}, kitShop())).toStrictEqual([])
  })

  it('150 / 100: one photo under 100 ppi a shop may refuse, one under 150 to look at, each with its page', () => {
    // 300 px over 100 mm = 76 ppi; 500 px = 127 ppi; 4000 px = 1016 ppi
    expect(lowRows({ p2: 500, p3: 300, p4: 4000 }, kitShop())).toStrictEqual([
      {
        kind: 'refuse',
        text: '1 photo under 100 ppi',
        pages: [3],
        spreadId: 's1',
        itemId: 'f-p3',
      },
      {
        kind: 'look',
        text: '1 photo under 150 ppi',
        pages: [2],
        spreadId: 's1',
        itemId: 'f-p2',
      },
    ])
  })

  it('a photo just over a limit is not under it', () => {
    // 591 px over 100 mm = 150.1 ppi: no row; 393 px = 99.8 ppi: under 100; 395 px = 100.3 ppi: under 150 only
    const rows = lowRows({ p2: 591, p3: 393, p4: 395 }, kitShop())
    expect(rows.map(({ text, pages }) => [text, pages])).toStrictEqual([
      ['1 photo under 100 ppi', [3]],
      ['1 photo under 150 ppi', [4]],
    ])
  })

  it('Generic (200 / 150): both under 150 make one row of two pages', () => {
    const rows = lowRows({ p2: 500, p3: 300, p4: 700 }, genericPrintProfile())
    expect(rows.map(({ kind, text, pages }) => [kind, text, pages])).toEqual([
      ['refuse', '2 photos under 150 ppi', [2, 3]],
      ['look', '1 photo under 200 ppi', [4]],
    ])
  })
})
