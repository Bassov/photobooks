import { afterEach, describe, expect, it } from 'vitest'
import { genericPrintProfile, type PrintProfile } from '../../core'
import {
  getPrintProfilesState,
  resetPrintProfilesForTests,
  savePrintProfile,
  setDefaultPrintProfileId,
} from '../../editor/printProfilesStore'
import { ABOVE_ZERO, RULES, type ShopNumber, wrongOf } from '../kitSettings'
import {
  deleteShop,
  keepNumber,
  keepShopNumber,
  NAME_MAX,
  nextAfter,
  renameShop,
  renameShopById,
} from './shopEdit'
import { shopNumbers } from './shopModel'

afterEach(() => {
  resetPrintProfilesForTests()
})

/** A shop of one's own whose hidden fields all differ from Generic's. */
const LAB: PrintProfile = {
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
    manualOverride: true,
  },
  coverWrapMm: 16,
  coverHingeMm: 9,
  coverBleedMm: 2.5,
  dpi: { warn: 280, min: 140 },
  minFontPt: 7,
  output: 'spreads',
  cropMarks: true,
  printedEndpapers: true,
  singleFirstPage: true,
  basedOn: 'Generic',
  fileLimits: { maxFileBytes: 1234, maxSidePx: 5678 },
}

const TABLE: PrintProfile = {
  ...LAB,
  spine: {
    width: {
      kind: 'table',
      rows: [
        { maxPages: 100, widthMm: 10 },
        { maxPages: 200, widthMm: 14 },
      ],
    },
    manualOverride: false,
  },
}

/** A right new value for each number, with Lab's others as kept. */
const RIGHT: Record<ShopNumber, number> = {
  smallest: 120,
  largest: 310,
  bleed: 2,
  safe: 0,
  fewest: 28,
  most: 196,
  step: 2,
  spineBase: 0,
  spinePerPage: 0.2,
  wrap: 12,
  hinge: 0,
  warnUnder: 300,
  minimum: 150,
}

/** The fields the card does not show. */
const hidden = (p: PrintProfile) =>
  JSON.stringify([
    p.id,
    p.basedOn,
    p.coverBleedMm,
    p.output,
    p.cropMarks,
    p.colorSpace,
    p.fileLimits,
    p.minFontPt,
    p.printedEndpapers,
    p.singleFirstPage,
    p.spine.manualOverride,
    p.name,
  ])

const keys = Object.keys(RIGHT) as ShopNumber[]

/** The profile a keep writes; throws when it writes none. */
function written(kept: PrintProfile | null): PrintProfile {
  if (kept === null) throw new Error('not written')
  return kept
}

describe('keepNumber: a right number is written at once', () => {
  it.each(keys)(
    '%s: written, the others and the hidden fields as saved',
    (key) => {
      const profile = written(keepNumber(LAB, key, RIGHT[key]))
      expect(shopNumbers(profile)).toEqual({
        ...shopNumbers(LAB),
        [key]: RIGHT[key],
      })
      expect(hidden(profile)).toBe(hidden(LAB))
    },
  )

  it('a bleed range kept as one bleed', () => {
    const kept = keepNumber(
      { ...LAB, bleedMinMm: 2, bleedMaxMm: 5 },
      'bleed',
      6,
    )
    expect(kept).toMatchObject({ bleedMinMm: 6, bleedMaxMm: 6 })
  })
})

describe('keepNumber: the schema has the last word', () => {
  it('a 0 the schema refuses is one the kit refuses with Enter a number above 0, and no other', () => {
    for (const profile of [LAB, genericPrintProfile()]) {
      expect(
        keys.filter((key) => keepNumber(profile, key, 0) === null),
      ).toEqual(keys.filter((key) => ABOVE_ZERO.includes(key)))
    }
    expect(wrongOf('spinePerPage', 0, shopNumbers(LAB))).toBe(RULES.aboveZero)
  })

  it.each([
    ['smallest above largest', 'smallest', 400],
    ['largest under smallest', 'largest', 50],
    ['most under fewest', 'most', 20],
    ['most not whole steps', 'most', 198],
    ['fewest not whole steps', 'fewest', 26],
    ['a step that is not whole', 'step', 3],
    ['a page count that is not whole', 'fewest', 24.5],
    ['most past the safe integers', 'most', 2 ** 60],
    ['minimum above warn under', 'minimum', 281],
    ['warn under below minimum', 'warnUnder', 139],
    ['a negative bleed', 'bleed', -1],
    ['a negative wrap', 'wrap', -1],
    ['a negative hinge', 'hinge', -1],
    ['a negative safe margin', 'safe', -1],
    ['a negative spine base', 'spineBase', -1],
    ['a page side not a number', 'smallest', Number.NaN],
    ['a negative page side', 'largest', -0.5],
  ] as const)('%s: the kept number comes back', (_, key, value) => {
    expect(keepNumber(LAB, key, value)).toBeNull()
  })

  it.each(['bleed', 'safe', 'spineBase', 'wrap', 'hinge'] as const)(
    '%s 0: the schema takes it, written',
    (key) => {
      expect(written(keepNumber(LAB, key, 0))).not.toBe(LAB)
    },
  )

  it('a table spine is read only: its numbers come back, the table saved untouched', () => {
    expect(keepNumber(TABLE, 'spineBase', 12)).toBeNull()
    expect(keepNumber(TABLE, 'spinePerPage', 0.2)).toBeNull()
    expect(written(keepNumber(TABLE, 'wrap', 12)).spine).toBe(TABLE.spine)
  })
})

describe('renameShop', () => {
  it('renames in place, trimmed; the rest as saved', () => {
    expect(renameShop(LAB, '  Printer  ')).toEqual({ ...LAB, name: 'Printer' })
  })

  it('an empty name or the same one writes nothing', () => {
    expect(renameShop(LAB, '   ')).toBeNull()
    expect(renameShop(LAB, 'Lab')).toBeNull()
  })

  it(`at most ${String(NAME_MAX)} letters`, () => {
    expect(NAME_MAX).toBe(60)
    expect(renameShop(LAB, 'x'.repeat(61))?.name).toBe('x'.repeat(60))
  })

  it('a name in use is allowed', () => {
    expect(renameShop(LAB, 'Generic')?.name).toBe('Generic')
  })
})

describe('nextAfter', () => {
  const own = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  it('the next of one’s own, the one before when it was last, else none', () => {
    expect(nextAfter(own, 'a')).toBe('b')
    expect(nextAfter(own, 'b')).toBe('c')
    expect(nextAfter(own, 'c')).toBe('b')
    expect(nextAfter([{ id: 'a' }], 'a')).toBeNull()
  })
})

describe('the store: a shop of one’s own by its id', () => {
  const OTHER: PrintProfile = { ...LAB, id: 'custom-b', name: 'Other' }
  const customs = () => getPrintProfilesState().customs

  it('keepShopNumber writes that shop at once; the others as saved', () => {
    savePrintProfile(LAB)
    savePrintProfile(OTHER)
    expect(keepShopNumber('custom-b', 'smallest', 150)).toBe(true)
    expect(customs().map((p) => p.trimMinMm)).toEqual([101, 150])
    expect(hidden(customs()[1] ?? LAB)).toBe(hidden(OTHER))
  })

  it('keepShopNumber writes nothing for a refused number or a shop not there', () => {
    savePrintProfile(LAB)
    expect(keepShopNumber('custom-a', 'most', 2 ** 60)).toBe(false)
    expect(keepShopNumber('gone', 'smallest', 150)).toBe(false)
    expect(customs()).toEqual([LAB])
  })

  it('renameShopById renames that shop; empty or not there writes nothing', () => {
    savePrintProfile(LAB)
    savePrintProfile(OTHER)
    renameShopById('custom-b', ' Printer ')
    renameShopById('custom-a', '  ')
    renameShopById('gone', 'Ghost')
    expect(customs().map((p) => p.name)).toEqual(['Lab', 'Printer'])
  })

  it('deleteShop: the shop goes, the default falls back to Generic; the next to pick', () => {
    savePrintProfile(LAB)
    savePrintProfile(OTHER)
    setDefaultPrintProfileId('custom-a')
    const own = customs()
    expect(deleteShop('custom-a', own)).toBe('custom-b')
    expect(getPrintProfilesState()).toEqual({
      customs: [OTHER],
      defaultId: 'generic',
    })
  })
})
