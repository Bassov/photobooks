import { afterEach, describe, expect, it } from 'vitest'
import { genericPrintProfile, type PrintProfile } from '../../core'
import {
  getPrintProfilesState,
  resetPrintProfilesForTests,
  savePrintProfile,
} from '../../editor/printProfilesStore'
import {
  createShop,
  duplicateShop,
  fromDraft,
  pickForNew,
  shopLists,
  shopNumbers,
  toShop,
  withNumbers,
} from './shopModel'

afterEach(() => {
  resetPrintProfilesForTests()
})

/** Every mapped field differs from Generic and from each other field. */
const CUSTOM: PrintProfile = {
  ...genericPrintProfile(),
  id: 'custom-a',
  name: 'Lab',
  trimMinMm: 101,
  trimMaxMm: 302,
  bleedMinMm: 4,
  bleedMaxMm: 4,
  safeMarginMm: 7,
  pageCount: { min: 24, step: 4, max: 200 },
  spine: {
    width: { kind: 'formula', baseMm: 5.8, perPageMm: 0.125 },
    manualOverride: false,
  },
  coverWrapMm: 16,
  coverHingeMm: 9,
  coverBleedMm: 2.5,
  dpi: { warn: 280, min: 140 },
  minFontPt: 7,
  output: 'spreads',
  cropMarks: true,
  printedEndpapers: true,
  fileLimits: { maxFileBytes: 1234, maxSidePx: 5678 },
}

const NUMBERS = {
  smallest: 101,
  largest: 302,
  bleed: 4,
  safe: 7,
  fewest: 24,
  most: 200,
  step: 4,
  spineBase: 5.8,
  spinePerPage: 0.125,
  wrap: 16,
  hinge: 9,
  warnUnder: 280,
  minimum: 140,
}

describe('shopModel', () => {
  it('maps every profile field to its kit number', () => {
    expect(toShop(CUSTOM)).toEqual({
      id: 'custom-a',
      name: 'Lab',
      numbers: NUMBERS,
    })
  })

  it('round-trips: profile → shop → profile is the same profile', () => {
    expect(withNumbers(CUSTOM, shopNumbers(CUSTOM))).toEqual(CUSTOM)
    const generic = genericPrintProfile()
    expect(withNumbers(generic, shopNumbers(generic))).toEqual(generic)
  })

  it('writes each number to its own field and keeps the hidden ones', () => {
    const next = withNumbers(CUSTOM, {
      smallest: 1,
      largest: 2,
      bleed: 3,
      safe: 4,
      fewest: 5,
      most: 6,
      step: 7,
      spineBase: 8,
      spinePerPage: 9,
      wrap: 10,
      hinge: 11,
      warnUnder: 12,
      minimum: 13,
    })
    expect(next).toEqual({
      ...CUSTOM,
      trimMinMm: 1,
      trimMaxMm: 2,
      bleedMinMm: 3,
      bleedMaxMm: 3,
      safeMarginMm: 4,
      pageCount: { min: 5, max: 6, step: 7 },
      spine: {
        width: { kind: 'formula', baseMm: 8, perPageMm: 9 },
        manualOverride: false,
      },
      coverWrapMm: 10,
      coverHingeMm: 11,
      dpi: { warn: 12, min: 13 },
    })
    expect(shopNumbers(next).spinePerPage).toBe(9)
  })

  it('fromDraft: the numbers the schema takes, the hidden fields byte-equal; else null', () => {
    const next = fromDraft(CUSTOM, { ...NUMBERS, smallest: 150, hinge: 0 })
    expect(JSON.stringify(next)).toBe(
      JSON.stringify({ ...CUSTOM, trimMinMm: 150, coverHingeMm: 0 }),
    )
    expect(fromDraft(CUSTOM, { ...NUMBERS, smallest: 0 })).toBeNull()
    expect(fromDraft(CUSTOM, { ...NUMBERS, most: 201 })).toBeNull()
  })

  it('shows Generic’s bleed range as its 3 mm and keeps the range', () => {
    const generic = genericPrintProfile()
    expect(shopNumbers(generic).bleed).toBe(3)
    expect(withNumbers(generic, shopNumbers(generic)).bleedMaxMm).toBe(
      generic.bleedMaxMm,
    )
  })

  it('reads a table spine as its first row and keeps the table', () => {
    const table: PrintProfile = {
      ...CUSTOM,
      spine: {
        width: {
          kind: 'table',
          rows: [
            { maxPages: 40, widthMm: 6 },
            { maxPages: 80, widthMm: 9 },
          ],
        },
        manualOverride: false,
      },
    }
    const n = shopNumbers(table)
    expect([n.spineBase, n.spinePerPage]).toEqual([6, 0])
    expect(withNumbers(table, { ...n, spineBase: 20 }).spine).toBe(table.spine)
    expect(
      shopNumbers({
        ...table,
        spine: { width: { kind: 'table', rows: [] }, manualOverride: false },
      }).spineBase,
    ).toBe(0)
  })

  it('prints 3.175 as 3.175 in the facts', () => {
    const shop = toShop({ ...CUSTOM, bleedMinMm: 3.175, bleedMaxMm: 3.175 })
    expect(shop.numbers.bleed).toBe(3.175)
  })

  it('lists the catalog as Built in and the customs in saved order', () => {
    const lists = shopLists({
      customs: [CUSTOM, { ...CUSTOM, id: 'custom-b', name: 'Another' }],
      defaultId: 'custom-b',
    })
    expect(lists.builtIn.map((s) => s.name)).toEqual(['Generic'])
    expect(lists.own.map((s) => s.id)).toEqual(['custom-a', 'custom-b'])
    expect(lists.forNew).toBe('custom-b')
  })

  it('Duplicate saves a copy at once under the kit’s name', () => {
    const first = duplicateShop('generic')
    const second = duplicateShop('generic')
    const { customs } = getPrintProfilesState()
    expect(customs.map((p) => [p.id, p.name])).toEqual([
      [first, 'Generic copy'],
      [second, 'Generic copy 2'],
    ])
    expect(customs[0]?.basedOn).toBe('Generic')
    expect(duplicateShop('nobody')).toBeNull()
  })

  it('duplicates a shop of one’s own with its numbers', () => {
    savePrintProfile(CUSTOM)
    const id = duplicateShop(CUSTOM.id)
    const copy = getPrintProfilesState().customs.find((p) => p.id === id)
    expect(copy?.name).toBe('Lab copy')
    expect(copy && shopNumbers(copy)).toEqual(NUMBERS)
  })

  it('New print shop saves Generic’s numbers under a free name', () => {
    const a = createShop()
    const b = createShop()
    const { customs } = getPrintProfilesState()
    expect(customs.map((p) => [p.id, p.name])).toEqual([
      [a, 'New print shop'],
      [b, 'New print shop 2'],
    ])
    expect(shopNumbers(customs[0] ?? CUSTOM)).toEqual(
      shopNumbers(genericPrintProfile()),
    )
  })

  it('For new books sets the library default', () => {
    savePrintProfile(CUSTOM)
    pickForNew(CUSTOM.id)
    expect(getPrintProfilesState().defaultId).toBe(CUSTOM.id)
  })
})
