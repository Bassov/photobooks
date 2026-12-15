import { describe, expect, it } from 'vitest'
import {
  genericPrintProfile,
  printIssues,
  type PrintProfile,
  type PrintProfileIssue,
} from '../../core'
import { largeBook, makeBook } from '../../core/testing/fixtures'
import { NOT_HERE, shopKey, shopWords } from './shopWords'

const generic = genericPrintProfile()

/** Lulu's numbers as a shop of the library's own (the kit's `LULU`). */
const lulu: PrintProfile = {
  ...generic,
  id: 'custom-lulu',
  name: 'Lulu Photo book',
  basedOn: generic.name,
  trimMinMm: 152,
  trimMaxMm: 305,
  bleedMinMm: 3.175,
  bleedMaxMm: 3.175,
  safeMarginMm: 12.7,
  pageCount: { min: 24, step: 2, max: 240 },
}

const width = (valueMm: number, minMm = 152, maxMm = 305) =>
  ({
    code: 'out-of-range',
    field: 'trim-width',
    valueMm,
    minMm,
    maxMm,
  }) as const

describe('shopWords: printIssues in the kit’s sentences', () => {
  it('each of the six issues', () => {
    const name = 'Lulu Photo book'
    const one = (issue: PrintProfileIssue) => shopWords([issue], name)
    expect(one({ code: 'unknown-profile', profileId: 'gone' })).toEqual([
      {
        lead: 'This book’s print shop is not in this library.',
        rest: 'Polka uses Generic.',
      },
    ])
    expect(one(width(150))).toEqual([
      {
        lead: 'Lulu Photo book takes pages from 15.2 cm.',
        rest: 'This page is 15 cm wide.',
      },
    ])
    expect(one(width(320))).toEqual([
      {
        lead: 'Lulu Photo book takes pages up to 30.5 cm.',
        rest: 'This page is 32 cm wide.',
      },
    ])
    expect(one({ ...width(140), field: 'trim-height' })).toEqual([
      {
        lead: 'Lulu Photo book takes pages from 15.2 cm.',
        rest: 'This page is 14 cm high.',
      },
    ])
    expect(one({ ...width(310), field: 'trim-height' })).toEqual([
      {
        lead: 'Lulu Photo book takes pages up to 30.5 cm.',
        rest: 'This page is 31 cm high.',
      },
    ])
    expect(one({ ...width(3, 3.175, 3.175), field: 'bleed' })).toEqual([
      {
        lead: 'Lulu Photo book takes a bleed of 3.175 mm.',
        rest: 'This book has 3 mm.',
      },
    ])
    expect(one({ ...width(9.5, 3, 5), field: 'bleed' })).toEqual([
      {
        lead: 'Lulu Photo book takes a bleed of 5 mm.',
        rest: 'This book has 9.5 mm.',
      },
    ])
    expect(one({ code: 'pages-below-min', pages: 20, min: 24 })).toEqual([
      {
        lead: 'Lulu Photo book prints 24 pages or more.',
        rest: 'This book has 20 and will print as 24.',
      },
    ])
    expect(one({ code: 'pages-above-max', pages: 250, max: 240 })).toEqual([
      {
        lead: 'Lulu Photo book prints up to 240 pages.',
        rest: 'This book has 250.',
      },
    ])
  })

  it('in the kit’s order: width, height, bleed, fewest, most', () => {
    const issues: PrintProfileIssue[] = [
      { code: 'pages-above-max', pages: 250, max: 240 },
      { code: 'pages-below-min', pages: 20, min: 24 },
      { ...width(3, 3.175, 3.175), field: 'bleed' },
      { ...width(310), field: 'trim-height' },
      width(150),
    ]
    expect(shopWords(issues, 'S').map((w) => w.lead)).toEqual([
      'S takes pages from 15.2 cm.',
      'S takes pages up to 30.5 cm.',
      'S takes a bleed of 3.175 mm.',
      'S prints 24 pages or more.',
      'S prints up to 240 pages.',
    ])
  })

  it('a shop not in this library: its one warning alone', () => {
    expect(
      shopWords(
        [
          width(40, 50, 500),
          { code: 'unknown-profile', profileId: 'gone' },
          { code: 'pages-below-min', pages: 20, min: 24 },
        ],
        'Generic',
      ),
    ).toEqual([NOT_HERE])
    expect(shopWords([], 'Generic')).toEqual([])
  })

  it('the book’s own printIssues: two warnings on a 15 × 23 cm book of 20 pages', () => {
    const book = makeBook({
      ...largeBook(11, 0),
      settings: { trim: { widthMm: 150, heightMm: 230 }, bleedMm: 3.175 },
      printProfile: { id: lulu.id, overrides: {} },
    })
    expect(shopWords(printIssues(book, [lulu]), lulu.name)).toEqual([
      {
        lead: 'Lulu Photo book takes pages from 15.2 cm.',
        rest: 'This page is 15 cm wide.',
      },
      {
        lead: 'Lulu Photo book prints 24 pages or more.',
        rest: 'This book has 20 and will print as 24.',
      },
    ])
  })
})

describe('shopKey', () => {
  it('the book’s own id when the library does not hold its shop, else the profile’s', () => {
    expect(shopKey(generic, [])).toBe(generic.id)
    expect(shopKey(lulu, [width(150)])).toBe(lulu.id)
    expect(
      shopKey(generic, [
        width(150),
        { code: 'unknown-profile', profileId: 'photo-world-classic' },
      ]),
    ).toBe('photo-world-classic')
  })
})
