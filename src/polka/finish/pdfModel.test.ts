import { describe, expect, it } from 'vitest'
import { builtInPrintProfiles } from '../../core'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { PDF_OPTIONS_DEFAULT } from '../../editor/finish/pdfOptions'
import type { ExportFileHandle } from '../../project'
import {
  bleedNoteOf,
  doneRows,
  drawnOptions,
  layoutOf,
  makesOf,
  optionsOf,
  shownOf,
  skippedRow,
  stepOf,
  storedOf,
  wordsOf,
  type PdfRun,
} from './pdfModel'

const handle = (name: string): ExportFileHandle => ({
  kind: 'file',
  name,
  getFile: () => Promise.resolve(new File([], name)),
  createWritable: () => Promise.reject(new Error('read only')),
})

const book = makeBook({
  spreads: Array.from({ length: 10 }, (_, i) =>
    makeSpread({ id: `s${String(i)}` }),
  ),
})
const profiles = builtInPrintProfiles()

type Running = Extract<PdfRun, { at: 'run' }>
type Done = Extract<PdfRun, { at: 'done' }>

const running = (over: Partial<Running> = {}): Running => ({
  at: 'run',
  pct: 46,
  painted: 13,
  sheets: 26,
  percent: 46,
  saving: false,
  layout: 'single',
  imposing: null,
  ...over,
})

const NO_SKIP = { count: 0, pages: [], cover: false }

const done = (over: Partial<Done> = {}): Done => ({
  at: 'done',
  unseen: false,
  file: 'ruby-A5.pdf',
  layout: 'single',
  sheets: 18,
  bytes: 52_323_942,
  skipped: NO_SKIP,
  handle: handle('ruby-A5.pdf'),
  cover: {
    file: 'ruby-A5-cover.pdf',
    bytes: 3_040_870,
    handle: handle('ruby-A5-cover.pdf'),
  },
  library: 'Family',
  ...over,
})

describe('options', () => {
  it('maps the kept layout to the kit’s booklet and back', () => {
    expect(optionsOf({ layout: 'single', bleed: true, open: false })).toEqual({
      open: false,
      booklet: 'None',
      bleed: true,
    })
    expect(optionsOf({ layout: '2up', bleed: false, open: true })).toEqual({
      open: true,
      booklet: '2 pages a side',
      bleed: false,
    })
    expect(optionsOf({ layout: '4up', bleed: true, open: false }).booklet).toBe(
      '4 pages a side',
    )
    expect(layoutOf('None')).toBe('single')
    expect(layoutOf('2 pages a side')).toBe('2up')
    expect(layoutOf('4 pages a side')).toBe('4up')
    for (const layout of ['single', '2up', '4up'] as const) {
      const kept = { layout, bleed: false, open: true }
      expect(storedOf(optionsOf(kept))).toEqual(kept)
    }
    expect(storedOf(optionsOf(PDF_OPTIONS_DEFAULT))).toEqual(
      PDF_OPTIONS_DEFAULT,
    )
  })

  it('names the pages and the cover file with its spine', () => {
    expect(
      makesOf({ open: true, booklet: 'None', bleed: true }, book, profiles),
    ).toMatch(
      /^18 pages in one file\. The cover in another, [\d.]+ × [\d.]+ cm with its spine\.$/,
    )
    expect(
      makesOf({ open: true, booklet: 'None', bleed: false }, book, profiles),
    ).toContain('at the trim size')
  })

  it('counts a booklet’s paper sheets by printCounts', () => {
    expect(
      makesOf(
        { open: true, booklet: '2 pages a side', bleed: true },
        book,
        profiles,
      ),
    ).toContain('18 pages on 5 sheets')
    expect(
      makesOf(
        { open: true, booklet: '4 pages a side', bleed: true },
        book,
        profiles,
      ),
    ).toContain('18 pages on 3 sheets')
  })

  it('says the book’s bleed and its shop', () => {
    const b = makeBook({ settings: { ...book.settings, bleedMm: 3.175 } })
    expect(bleedNoteOf(b, profiles)).toMatch(/^3\.175 mm, from .+$/)
  })
})

describe('stepOf', () => {
  it('says the page painted, then the cover, then the saving', () => {
    expect(stepOf(running())).toBe('Page 14 of 26')
    expect(stepOf(running({ painted: 0 }))).toBe('Page 1 of 26')
    expect(stepOf(running({ painted: 26 }))).toBe('Cover')
    expect(stepOf(running({ painted: 26, saving: true }))).toBe(
      'Saving the files',
    )
  })

  it('a booklet: the pages, its sheets imposed, the one file', () => {
    const booklet = running({ layout: '2up', sheets: 20 })
    expect(stepOf({ ...booklet, painted: 20 })).toBe('Page 20 of 20')
    expect(stepOf({ ...booklet, imposing: { imposed: 2, sheets: 7 } })).toBe(
      'Sheet 3 of 7',
    )
    expect(stepOf({ ...booklet, imposing: { imposed: 7, sheets: 7 } })).toBe(
      'Sheet 7 of 7',
    )
    expect(stepOf({ ...booklet, saving: true })).toBe('Saving the file')
  })
})

describe('done rows', () => {
  it('one row a file with the product’s names and sizes as the kit prints them', () => {
    expect(doneRows(done(), 18)).toEqual([
      {
        kind: 'fine',
        file: true,
        text: 'ruby-A5.pdf',
        facts: '18 pages, 49.9 MB',
      },
      {
        kind: 'fine',
        file: true,
        text: 'ruby-A5-cover.pdf',
        facts: 'cover, 2.9 MB',
      },
    ])
  })

  it('a booklet: one file, its pages on its sheets', () => {
    const booklet = done({
      layout: '2up',
      file: 'ruby-A5-2up.pdf',
      sheets: 5,
      cover: null,
    })
    expect(doneRows(booklet, 18)).toEqual([
      {
        kind: 'fine',
        file: true,
        text: 'ruby-A5-2up.pdf',
        facts: '18 pages on 5 sheets, 49.9 MB',
      },
    ])
    expect(doneRows({ ...booklet, sheets: 1 }, 1)[0]?.facts).toBe(
      '1 page on 1 sheet, 49.9 MB',
    )
  })

  it('photos not read: the triangle row with their pages and the cover', () => {
    expect(skippedRow(NO_SKIP)).toBeNull()
    expect(skippedRow({ count: 2, pages: [3, 12], cover: false })).toEqual({
      kind: 'look',
      text: '2 photos could not be read and print as empty frames',
      facts: 'pages 3, 12',
    })
    expect(skippedRow({ count: 3, pages: [3, 12], cover: true })?.facts).toBe(
      'pages 3, 12, cover',
    )
    expect(skippedRow({ count: 1, pages: [], cover: true })).toEqual({
      kind: 'look',
      text: '1 photo could not be read and prints as an empty frame',
      facts: 'cover',
    })
    expect(skippedRow({ count: 1, pages: [4], cover: false })?.facts).toBe(
      'page 4',
    )
    expect(skippedRow({ count: 1, pages: [], cover: false })).toEqual({
      kind: 'look',
      text: '1 photo could not be read and prints as an empty frame',
    })
    const rows = doneRows(
      done({ skipped: { count: 2, pages: [3], cover: false } }),
      18,
    )
    expect(rows).toHaveLength(3)
    expect(rows[2]?.kind).toBe('look')
  })
})

describe('the card', () => {
  it('rest, run, done and the three failures', () => {
    expect(shownOf({ at: 'rest' }, 18)).toEqual({ at: 'rest' })
    expect(shownOf(running(), 18)).toEqual({
      at: 'run',
      pct: 46,
      step: 'Page 14 of 26',
    })
    expect(shownOf(done(), 18)).toEqual({
      at: 'done',
      files: doneRows(done(), 18),
    })
    const fail = (code: 'access' | 'full' | 'other') =>
      shownOf({ at: 'fail', unseen: false, code, library: 'Family' }, 18)
    expect(fail('access')).toEqual({
      at: 'fail',
      reason:
        'Polka cannot write to “Family”. Allow access to the folder and try again.',
    })
    expect(fail('full')).toEqual({ at: 'fail', reason: 'The disk is full.' })
    expect(fail('other')).toEqual({
      at: 'fail',
      reason: 'Something went wrong while the PDF was made.',
    })
  })

  it('says where a done run’s files are', () => {
    expect(wordsOf(done()).saved).toBe('Saved in Family/exports.')
    expect(wordsOf({ at: 'rest' }).go).toBe('Save PDF')
    expect(wordsOf({ at: 'rest' }).saved).toBe('')
  })

  it('draws a done run with the layout it ran with', () => {
    const value = { open: true, booklet: 'None', bleed: true } as const
    expect(drawnOptions(done({ layout: '4up' }), value).booklet).toBe(
      '4 pages a side',
    )
    expect(drawnOptions(running({ layout: '4up' }), value)).toBe(value)
  })
})
