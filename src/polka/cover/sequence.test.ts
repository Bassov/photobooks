import { fc } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { endsOf, placeOf, sequenceOf, stepFrom, type Stop } from './sequence'

const COVER: Stop = { kind: 'cover' }
const FRONT: Stop = { kind: 'endpaper', side: 'front' }
const BACK: Stop = { kind: 'endpaper', side: 'back' }
const spread = (spreadId: string): Stop => ({ kind: 'spread', spreadId })

describe('sequenceOf', () => {
  it('endpapers on: the Cover, the front endpaper, the spreads, the back endpaper', () => {
    expect(sequenceOf(['a', 'b'], true)).toEqual([
      COVER,
      FRONT,
      spread('a'),
      spread('b'),
      BACK,
    ])
  })

  it('endpapers off: the Cover and the spreads, no endpaper', () => {
    expect(sequenceOf(['a', 'b'], false)).toEqual([
      COVER,
      spread('a'),
      spread('b'),
    ])
  })

  it('no spreads: the Cover, then the endpapers while on', () => {
    expect(sequenceOf([], false)).toEqual([COVER])
    expect(sequenceOf([], true)).toEqual([COVER, FRONT, BACK])
  })
})

describe('stepFrom', () => {
  const walk = sequenceOf(['a', 'b'], true)

  it('walks Cover → Front endpaper → spreads → Back endpaper and back', () => {
    expect(stepFrom(walk, COVER, 1)).toEqual(FRONT)
    expect(stepFrom(walk, FRONT, 1)).toEqual(spread('a'))
    expect(stepFrom(walk, spread('a'), 1)).toEqual(spread('b'))
    expect(stepFrom(walk, spread('b'), 1)).toEqual(BACK)
    expect(stepFrom(walk, BACK, -1)).toEqual(spread('b'))
    expect(stepFrom(walk, spread('a'), -1)).toEqual(FRONT)
    expect(stepFrom(walk, FRONT, -1)).toEqual(COVER)
  })

  it('nothing before the Cover, nothing after the back endpaper', () => {
    expect(stepFrom(walk, COVER, -1)).toBeNull()
    expect(stepFrom(walk, BACK, 1)).toBeNull()
  })

  it('a screen not in the walk goes nowhere', () => {
    const off = sequenceOf(['a'], false)
    expect(stepFrom(off, FRONT, 1)).toBeNull()
    expect(stepFrom(off, FRONT, -1)).toBeNull()
    expect(stepFrom(walk, spread('gone'), 1)).toBeNull()
  })

  it('the sides of the endpapers and the ids of the spreads tell screens apart', () => {
    expect(placeOf(walk, BACK)).toBe(4)
    expect(placeOf(walk, FRONT)).toBe(1)
    expect(placeOf(walk, spread('b'))).toBe(3)
  })
})

describe('endsOf', () => {
  it('Previous off on the Cover, Next off on the last screen', () => {
    const walk = sequenceOf(['a'], true)
    expect(endsOf(walk, COVER)).toEqual({ isFirst: true, isLast: false })
    expect(endsOf(walk, FRONT)).toEqual({ isFirst: false, isLast: false })
    expect(endsOf(walk, spread('a'))).toEqual({ isFirst: false, isLast: false })
    expect(endsOf(walk, BACK)).toEqual({ isFirst: false, isLast: true })
  })

  it('endpapers off: Next off on the last spread', () => {
    const walk = sequenceOf(['a', 'b'], false)
    expect(endsOf(walk, spread('a'))).toEqual({ isFirst: false, isLast: false })
    expect(endsOf(walk, spread('b'))).toEqual({ isFirst: false, isLast: true })
  })

  it('a screen not in the walk: both off', () => {
    expect(endsOf(sequenceOf([], false), BACK)).toEqual({
      isFirst: true,
      isLast: true,
    })
  })
})

describe('the walk (properties)', () => {
  const ids = fc.uniqueArray(fc.string({ minLength: 1, maxLength: 4 }), {
    maxLength: 12,
  })

  it('starts on the Cover, holds each spread once in order, endpapers only while on', () => {
    return assertProperty(
      fc.property(ids, fc.boolean(), (spreadIds, on) => {
        const walk = sequenceOf(spreadIds, on)
        expect(walk[0]).toEqual(COVER)
        expect(walk.length).toBe(spreadIds.length + (on ? 3 : 1))
        expect(
          walk.flatMap((s) => (s.kind === 'spread' ? [s.spreadId] : [])),
        ).toEqual(spreadIds)
        expect(walk.some((s) => s.kind === 'endpaper')).toBe(on)
        if (on) expect(walk[walk.length - 1]).toEqual(BACK)
      }),
    )
  })

  it('Next then Previous comes back; only the first has no Previous and only the last no Next', () => {
    return assertProperty(
      fc.property(ids, fc.boolean(), (spreadIds, on) => {
        const walk = sequenceOf(spreadIds, on)
        walk.forEach((at, i) => {
          const next = stepFrom(walk, at, 1)
          if (next !== null) expect(stepFrom(walk, next, -1)).toEqual(at)
          expect(next === null).toBe(i === walk.length - 1)
          expect(stepFrom(walk, at, -1) === null).toBe(i === 0)
          expect(endsOf(walk, at)).toEqual({
            isFirst: i === 0,
            isLast: i === walk.length - 1,
          })
        })
      }),
    )
  })
})
