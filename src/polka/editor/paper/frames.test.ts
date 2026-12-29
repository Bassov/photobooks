import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { assertProperty } from '../../../testFixtures/assertProperty.test-helpers'
import type { ResolvedItem, ResolvedSpread } from '../../../core'
import { paperFrames, slotFrames } from './frames'

function item(over: Partial<ResolvedItem>): ResolvedItem {
  return {
    frameId: 'f',
    rectMm: { x: 0, y: 0, width: 10, height: 10 },
    z: 0,
    rotation: 0,
    ...over,
  }
}

function spread(items: ResolvedItem[]): ResolvedSpread {
  return {
    items,
    pageCuts: [],
    spreadWidthMm: 560,
    spreadHeightMm: 210,
  }
}

const look = {
  isMissing: (id: string) => id === 'gone',
  hasPicture: (id: string) => id === 'here',
}

describe('paperFrames', () => {
  it('gives fractions of the spread and the turn', () => {
    const [frame] = paperFrames(
      spread([
        item({
          frameId: 'a',
          rectMm: { x: 56, y: 21, width: 140, height: 105 },
          rotation: -7,
          assetId: 'here',
        }),
      ]),
      look,
    )
    expect(frame).toEqual({
      frameId: 'a',
      frame: { x: 0.1, y: 0.1, w: 0.25, h: 0.5 },
      angle: -7,
      kind: 'photo',
    })
  })

  it('tells each kind apart, and the slots are the empty, missing and waiting', () => {
    const frames = paperFrames(
      spread([
        item({ frameId: 'photo', assetId: 'here' }),
        item({ frameId: 'empty' }),
        item({ frameId: 'missing', assetId: 'gone' }),
        item({ frameId: 'waiting', assetId: 'late' }),
        item({
          frameId: 'text',
          text: { text: 'Привет', styleId: 'title', align: 'left' },
        }),
      ]),
      look,
    )
    expect(frames.map((f) => [f.frameId, f.kind])).toEqual([
      ['photo', 'photo'],
      ['empty', 'empty'],
      ['missing', 'missing'],
      ['waiting', 'waiting'],
      ['text', 'text'],
    ])
    expect(slotFrames(frames).map((f) => f.frameId)).toEqual([
      'empty',
      'missing',
      'waiting',
    ])
  })

  it('a missing file is missing even with a stale picture', () => {
    const [frame] = paperFrames(spread([item({ assetId: 'gone' })]), {
      isMissing: () => true,
      hasPicture: () => true,
    })
    expect(frame?.kind).toBe('missing')
  })

  it('scales back to the frame in mm (property)', () => {
    return assertProperty(
      fc.property(
        fc.integer({ min: 0, max: 400 }),
        fc.integer({ min: 0, max: 150 }),
        fc.integer({ min: 1, max: 160 }),
        fc.integer({ min: 1, max: 60 }),
        (x, y, width, height) => {
          const [frame] = paperFrames(
            spread([item({ rectMm: { x, y, width, height } })]),
            look,
          )
          expect(frame?.frame.x).toBeCloseTo(x / 560, 12)
          expect(frame?.frame.y).toBeCloseTo(y / 210, 12)
          expect(frame?.frame.w).toBeCloseTo(width / 560, 12)
          expect(frame?.frame.h).toBeCloseTo(height / 210, 12)
        },
      ),
    )
  })
})
