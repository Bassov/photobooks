import { describe, expect, it } from 'vitest'
import type { Book } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { livesWithoutPhoto, partsOn } from './textRules'

const book: Book = {
  ...makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] }),
  parents: [
    { id: 'pa', name: 'Master A', frames: [], guides: [] },
    { id: 'pb', name: 'Master B', frames: [], guides: [] },
  ],
}

describe('a master’s text rules', () => {
  it('Insert offers Title and Spread on a master, the kit’s own parts elsewhere', () => {
    expect(partsOn(book, 'pa')).toEqual(['Title', 'Spread'])
    expect(partsOn(book, 's1')).toBeUndefined()
    expect(partsOn({ ...book, parents: undefined }, 'pa')).toBeUndefined()
  })

  it('a part makes a master’s text live with no photo; a spread’s needs one', () => {
    expect(livesWithoutPhoto(book, 'pa')).toBe(true)
    expect(livesWithoutPhoto(book, 's1')).toBe(false)
    expect(livesWithoutPhoto({ ...book, parents: undefined }, 'pa')).toBe(false)
  })
})
