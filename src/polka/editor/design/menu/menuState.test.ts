import { describe, expect, it } from 'vitest'
import { makeFrame, makeSpread } from '../../../../core/testing/fixtures'
import { holdsEnd, menuKind, menuOf } from './menuState'

const photo = (id: string, z: number, more = {}) =>
  makeFrame({ id, assetId: `asset-${id}`, z, ...more })
const empty = (id: string, z: number, more = {}) =>
  makeFrame({ id, z, ...more })

const spread = makeSpread({
  id: 's1',
  frames: [
    photo('a', 1),
    empty('b', 2),
    photo('c', 3, { fit: 'fit' }),
    makeFrame({ id: 't', kind: 'text', z: 4 }),
  ],
})

describe('menuKind', () => {
  it('names the kit’s five kinds', () => {
    expect(menuKind([photo('a', 1)])).toBe('photo')
    expect(menuKind([empty('b', 1)])).toBe('empty')
    expect(menuKind([makeFrame({ id: 't', kind: 'text' })])).toBe('text')
    expect(menuKind([photo('a', 1, { locked: true })])).toBe('locked')
    expect(menuKind([photo('a', 1), empty('b', 2)])).toBe('several')
  })

  it('calls no frame at all several (the menu never opens on it)', () => {
    expect(menuKind([])).toBe('several')
  })

  it('keeps a locked empty or text frame its own kind', () => {
    expect(menuKind([empty('b', 1, { locked: true })])).toBe('empty')
    expect(menuKind([makeFrame({ id: 't', kind: 'text', locked: true })])).toBe(
      'text',
    )
  })
})

describe('holdsEnd', () => {
  it('reads the top and bottom layers of the stack', () => {
    expect(holdsEnd(spread, ['t'], 'front')).toBe(true)
    expect(holdsEnd(spread, ['t'], 'back')).toBe(false)
    expect(holdsEnd(spread, ['a'], 'back')).toBe(true)
    expect(holdsEnd(spread, ['a'], 'front')).toBe(false)
    expect(holdsEnd(spread, ['b'], 'back')).toBe(false)
  })

  it('needs every picked frame among the end layers', () => {
    expect(holdsEnd(spread, ['a', 'b'], 'back')).toBe(true)
    expect(holdsEnd(spread, ['a', 'c'], 'back')).toBe(false)
    expect(holdsEnd(spread, ['c', 't'], 'front')).toBe(true)
    expect(holdsEnd(spread, ['b', 't'], 'front')).toBe(false)
  })

  it('is false for a frame not on the spread', () => {
    expect(holdsEnd(spread, ['gone'], 'front')).toBe(false)
  })
})

describe('menuOf', () => {
  it('is null when none of the frames is on the spread', () => {
    expect(menuOf(spread, [], true)).toBeNull()
    expect(menuOf(spread, ['gone'], true)).toBeNull()
  })

  it('gives a photo frame its state', () => {
    expect(menuOf(spread, ['a'], false)).toEqual({
      kind: 'photo',
      state: {
        count: 1,
        locked: false,
        copied: false,
        atFront: false,
        atBack: true,
        fitted: false,
      },
    })
  })

  it('reads a fitted photo and the clipboard', () => {
    expect(menuOf(spread, ['c'], true)?.state).toMatchObject({
      fitted: true,
      copied: true,
      atFront: false,
      atBack: false,
    })
  })

  it('counts several frames and only those on the spread', () => {
    const menu = menuOf(spread, ['c', 't', 'gone'], false)
    expect(menu?.kind).toBe('several')
    expect(menu?.state).toMatchObject({
      count: 2,
      atFront: true,
      fitted: false,
    })
  })

  it('is locked only when every picked frame is', () => {
    const locked = makeSpread({
      id: 's2',
      frames: [photo('a', 1, { locked: true }), photo('b', 2)],
    })
    expect(menuOf(locked, ['a'], false)?.state.locked).toBe(true)
    expect(menuOf(locked, ['a', 'b'], false)?.state.locked).toBe(false)
  })

  it('calls several fitted photos not fitted (no fit row)', () => {
    const s = makeSpread({
      id: 's4',
      frames: [photo('a', 1, { fit: 'fit' }), photo('b', 2, { fit: 'fit' })],
    })
    expect(menuOf(s, ['a', 'b'], false)?.state.fitted).toBe(false)
  })

  it('never calls an empty frame fitted', () => {
    const s = makeSpread({ id: 's3', frames: [empty('e', 1, { fit: 'fit' })] })
    expect(menuOf(s, ['e'], false)?.state.fitted).toBe(false)
  })
})
