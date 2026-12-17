import { describe, expect, it, vi } from 'vitest'
import {
  pageList,
  preflightRows,
  preflightRules,
  type PreflightIssue,
  type PreflightRuleId,
} from '../index'

const profile = { name: 'Shop', safeMarginMm: 4.5, colorSpace: 'srgb' } as const

function issue(
  rule: PreflightRuleId,
  page?: number,
  numbers: { measured?: number; threshold?: number } = {},
): PreflightIssue {
  return {
    rule,
    ...preflightRules()[rule],
    location: page === undefined ? {} : { page, itemId: `f${String(page)}` },
    ...numbers,
  }
}

function texts(issues: PreflightIssue[]) {
  return preflightRows({ issues, colors: [], profile }).map(
    ({ text, pageList }) => text + pageList,
  )
}

describe('pageList', () => {
  it('is empty without pages', () => {
    expect(pageList([])).toBe('')
  })

  it('names one page and lists up to five', () => {
    expect(pageList([6])).toBe(' · page 6')
    expect(pageList([2, 3, 6])).toBe(' · pages 2, 3, 6')
    expect(pageList([1, 2, 3, 4, 5])).toBe(' · pages 1, 2, 3, 4, 5')
  })

  it('counts the pages past five as +n', () => {
    expect(pageList([1, 2, 3, 4, 5, 6, 9, 12])).toBe(
      ' · pages 1, 2, 3, 4, 5 +3',
    )
  })
})

describe('preflightRows', () => {
  it('is empty for a clean book', () => {
    expect(preflightRows({ issues: [], colors: [], profile })).toEqual([])
  })

  it('words the page-count rules with the profile name', () => {
    expect(
      texts([
        issue('page-count-below-min', undefined, {
          measured: 12,
          threshold: 20,
        }),
      ]),
    ).toEqual(['Shop prints at least 20 pages. This book has 12.'])
    expect(
      texts([
        issue('page-count-above-max', undefined, {
          measured: 130,
          threshold: 120,
        }),
      ]),
    ).toEqual(['Shop prints up to 120 pages. This book has 130.'])
    expect(
      texts([
        issue('page-count-step', undefined, { measured: 23, threshold: 2 }),
      ]),
    ).toEqual(['Shop prints pages in steps of 2. This book has 23.'])
  })

  it('words one issue in the singular', () => {
    expect(
      texts([
        issue('asset-missing', 2),
        issue('asset-modified', 3),
        issue('dpi-below-min', 4, { measured: 90, threshold: 150 }),
        issue('dpi-below-warn', 5, { measured: 200, threshold: 240 }),
        issue('empty-image-frame', 6),
        issue('empty-text-frame', 7),
        issue('safe-zone-intrusion', 8),
        issue('bleed-hazard', 9),
      ]),
    ).toEqual([
      '1 photo can’t be found · page 2',
      '1 photo below 150 ppi · page 4',
      '1 photo changed on disk since it was added · page 3',
      '1 photo below 240 ppi · page 5',
      '1 empty photo frame · page 6',
      '1 frame crosses the 4.5 mm safe margin · page 8',
      '1 photo stops short of the bleed · page 9',
      '1 empty text frame · page 7',
    ])
  })

  it('groups a rule into one row with the count and the pages', () => {
    const rows = preflightRows({
      issues: [
        issue('bleed-hazard', 6),
        issue('asset-modified', 3),
        issue('bleed-hazard', 2),
        issue('asset-modified', 3),
        issue('safe-zone-intrusion', 4),
        issue('safe-zone-intrusion', 4),
        issue('empty-image-frame', 1),
        issue('empty-image-frame', 1),
        issue('empty-text-frame', 1),
        issue('empty-text-frame', 1),
      ],
      colors: [],
      profile,
    })

    expect(
      rows.map(({ id, count, text, pages }) => ({ id, count, text, pages })),
    ).toEqual([
      {
        id: 'asset-modified',
        count: 2,
        text: '2 photos changed on disk since they were added',
        pages: [3],
      },
      {
        id: 'empty-image-frame',
        count: 2,
        text: '2 empty photo frames',
        pages: [1],
      },
      {
        id: 'safe-zone-intrusion',
        count: 2,
        text: '2 frames cross the 4.5 mm safe margin',
        pages: [4],
      },
      {
        id: 'bleed-hazard',
        count: 2,
        text: '2 photos stop short of the bleed',
        pages: [2, 6],
      },
      {
        id: 'empty-text-frame',
        count: 2,
        text: '2 empty text frames',
        pages: [1],
      },
    ])
    expect(rows.map(({ severity }) => severity)).toEqual([
      'warning',
      'warning',
      'warning',
      'warning',
      'info',
    ])
  })

  it('adds the colour row after dpi-below-warn, families in a fixed order', () => {
    const rows = preflightRows({
      issues: [
        issue('empty-image-frame', 9),
        issue('dpi-below-warn', 5, { threshold: 240 }),
        issue('asset-missing', 2),
        issue('asset-missing', 4),
      ],
      colors: [
        { family: 'display-p3', pages: [8, 3] },
        { family: 'adobe-rgb', pages: [3] },
        { family: 'display-p3', pages: [] },
      ],
      profile,
    })

    expect(
      rows.map(({ id, severity, text, pageList }) => [
        id,
        severity,
        text + pageList,
      ]),
    ).toEqual([
      ['asset-missing', 'error', '2 photos can’t be found · pages 2, 4'],
      ['dpi-below-warn', 'warning', '1 photo below 240 ppi · page 5'],
      [
        'color-space',
        'warning',
        '3 photos aren’t sRGB (Adobe RGB, Display P3), colours may shift · pages 3, 8',
      ],
      ['empty-image-frame', 'warning', '1 empty photo frame · page 9'],
    ])
    expect(rows[2]?.count).toBe(3)
  })

  it('words the cover rules as the Designer table, scope cover, no page list', () => {
    const rows = preflightRows({
      issues: [
        issue('cover-front-empty'),
        issue('spine-text-cut'),
        issue('spine-text-small', undefined, {
          measured: (2 * 72) / 25.4,
          threshold: 6,
        }),
        { ...issue('cover-not-srgb'), family: 'display-p3' },
        issue('cover-dpi-below-warn', undefined, {
          measured: 182,
          threshold: 200,
        }),
        issue('cover-dpi-below-min', undefined, {
          measured: 110,
          threshold: 150,
        }),
        issue('cover-asset-modified'),
        issue('cover-asset-missing'),
        issue('bleed-hazard', 9),
        issue('asset-missing', 2),
      ],
      colors: [],
      profile,
    })

    expect(
      rows.map(({ id, severity, scope, text, pageList }) => [
        id,
        severity,
        scope,
        text + pageList,
      ]),
    ).toEqual([
      ['asset-missing', 'error', 'pages', '1 photo can’t be found · page 2'],
      [
        'cover-asset-missing',
        'error',
        'cover',
        'Front cover photo can’t be found',
      ],
      [
        'cover-dpi-below-min',
        'error',
        'cover',
        'Front cover photo is 110 ppi, below 150 ppi',
      ],
      [
        'bleed-hazard',
        'warning',
        'pages',
        '1 photo stops short of the bleed · page 9',
      ],
      [
        'cover-asset-modified',
        'warning',
        'cover',
        'Front cover photo changed on disk since it was added',
      ],
      [
        'cover-dpi-below-warn',
        'warning',
        'cover',
        'Front cover photo is 182 ppi, below 200 ppi',
      ],
      [
        'cover-not-srgb',
        'warning',
        'cover',
        'Front cover photo isn’t sRGB (Display P3), colours may shift',
      ],
      [
        'spine-text-small',
        'warning',
        'cover',
        'Spine text is 5.7 pt, below Shop’s 6 pt minimum',
      ],
      [
        'spine-text-cut',
        'warning',
        'cover',
        'Spine text is longer than the spine and ends in “…”',
      ],
      [
        'cover-front-empty',
        'info',
        'cover',
        'Front cover has no photo and prints in the back fill colour',
      ],
    ])
  })

  it('names no family for a cover-not-srgb issue without one', () => {
    expect(texts([issue('cover-not-srgb')])).toEqual([
      'Front cover photo isn’t sRGB (), colours may shift',
    ])
  })

  it('lists only the known families when one cover-not-srgb issue has none', () => {
    expect(
      texts([
        issue('cover-not-srgb'),
        { ...issue('cover-not-srgb'), family: 'adobe-rgb' },
      ]),
    ).toEqual(['Front cover photo isn’t sRGB (Adobe RGB), colours may shift'])
  })

  it('words one non-sRGB photo in the singular', () => {
    const [row] = preflightRows({
      issues: [],
      colors: [{ family: 'other-rgb', pages: [6] }],
      profile,
    })

    expect(row?.text).toBe('1 photo isn’t sRGB (other RGB), colours may shift')
  })
})

describe('preflightRows: photos the print decoder cannot open', () => {
  const named = (page: number, file: string): PreflightIssue => ({
    ...issue('asset-unreadable', page),
    file,
  })

  it('names one file, or counts and lists each file once', () => {
    expect(texts([named(3, 'IMG_1.HEIC')])).toEqual([
      'IMG_1.HEIC can’t be read and prints as blank paper · page 3',
    ])
    expect(
      texts([
        named(3, 'IMG_1.HEIC'),
        named(5, 'IMG_1.HEIC'),
        named(6, 'IMG_2.HEIC'),
      ]),
    ).toEqual([
      '3 photos can’t be read and print as blank paper: IMG_1.HEIC, IMG_2.HEIC · pages 3, 5, 6',
    ])
  })

  it('counts photos without a path', () => {
    expect(texts([issue('asset-unreadable', 3)])).toEqual([
      '1 photo can’t be read and prints as blank paper · page 3',
    ])
    expect(
      texts([issue('asset-unreadable', 3), issue('asset-unreadable', 4)]),
    ).toEqual(['2 photos can’t be read and print as blank paper · pages 3, 4'])
  })

  it('names the front cover photo when it has a path', () => {
    expect(texts([issue('cover-asset-unreadable')])).toEqual([
      'Front cover photo can’t be read and prints as blank paper',
    ])
    expect(
      texts([{ ...issue('cover-asset-unreadable'), file: 'IMG_3.HEIC' }]),
    ).toEqual([
      'Front cover photo IMG_3.HEIC can’t be read and prints as blank paper',
    ])
  })
})

describe('preflightRows: every rule text from a fresh module load', () => {
  // The per-rule text table is built when the module loads: a fresh import
  // runs that code inside this test.
  it('words one issue of each rule', async () => {
    vi.resetModules()
    const fresh = await import('./preflightText')
    const { preflightRules: rules } = await import('./preflight')
    const issues = Object.entries(rules()).map(
      ([rule, meta]): PreflightIssue => ({
        rule: rule as PreflightRuleId,
        ...meta,
        location: {},
        measured: 5,
        threshold: 6,
      }),
    )

    const rows = fresh.preflightRows({ issues, colors: [], profile })

    expect(Object.fromEntries(rows.map(({ id, text }) => [id, text]))).toEqual({
      'page-count-below-min': 'Shop prints at least 6 pages. This book has 5.',
      'page-count-above-max': 'Shop prints up to 6 pages. This book has 5.',
      'page-count-step': 'Shop prints pages in steps of 6. This book has 5.',
      'asset-missing': '1 photo can’t be found',
      'asset-modified': '1 photo changed on disk since it was added',
      'asset-unreadable': '1 photo can’t be read and prints as blank paper',
      'dpi-below-min': '1 photo below 6 ppi',
      'dpi-below-warn': '1 photo below 6 ppi',
      'empty-image-frame': '1 empty photo frame',
      'empty-text-frame': '1 empty text frame',
      'safe-zone-intrusion': '1 frame crosses the 4.5 mm safe margin',
      'bleed-hazard': '1 photo stops short of the bleed',
      'cover-asset-missing': 'Front cover photo can’t be found',
      'cover-asset-modified':
        'Front cover photo changed on disk since it was added',
      'cover-asset-unreadable':
        'Front cover photo can’t be read and prints as blank paper',
      'cover-dpi-below-min': 'Front cover photo is 5 ppi, below 6 ppi',
      'cover-dpi-below-warn': 'Front cover photo is 5 ppi, below 6 ppi',
      'cover-not-srgb': 'Front cover photo isn’t sRGB (), colours may shift',
      'spine-text-small': 'Spine text is 5 pt, below Shop’s 6 pt minimum',
      'spine-text-cut': 'Spine text is longer than the spine and ends in “…”',
      'cover-front-empty':
        'Front cover has no photo and prints in the back fill colour',
    })
  })
})
