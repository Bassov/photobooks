import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../testFixtures/assertProperty.test-helpers'
import {
  checkBookInvariants,
  deadAssetIds,
  parseBook,
  serializeBook,
  type BookOp,
} from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  redoBook,
  resetBookStore,
  undoBook,
} from './bookStore'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number; numRuns: number } }

const runs = {
  seed: gates.pbt.seed,
  numRuns: Number(process.env.FC_NUM_RUNS ?? gates.pbt.numRuns),
}

afterEach(() => {
  resetBookStore()
})

const SPREAD = 'spread-pbt'
const FRAMES = ['f0', 'f1', 'f2']
const ASSETS = ['a0', 'a1', 'a2', 'a3']

type Step = { kind: 'op'; op: BookOp } | { kind: 'undo' } | { kind: 'redo' }

const asset = fc.constantFrom(...ASSETS)
const frame = fc.constantFrom(...FRAMES)

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ a: asset, f: frame }).map(({ a, f }): Step => ({
    kind: 'op',
    op: { type: 'place', spreadId: SPREAD, frameId: f, assetId: a },
  })),
  frame.map((f): Step => ({
    kind: 'op',
    op: { type: 'unplace', spreadId: SPREAD, frameId: f },
  })),
  asset.map((a): Step => ({
    kind: 'op',
    op: { type: 'setCoverPhoto', assetId: a },
  })),
  fc
    .record({ a: asset, side: fc.constantFrom('front', 'back' as const) })
    .map(({ a, side }): Step => ({
      kind: 'op',
      op: { type: 'setEndpaperPhoto', side, assetId: a },
    })),
  fc.subarray(ASSETS, { minLength: 1 }).map((ids): Step => ({
    kind: 'op',
    op: { type: 'removeManyFromGallery', assetIds: ids },
  })),
  fc.subarray(ASSETS, { minLength: 1 }).map((ids): Step => ({
    kind: 'op',
    op: { type: 'addToGallery', assetIds: ids },
  })),
  fc.constant<Step>({ kind: 'undo' }),
  fc.constant<Step>({ kind: 'redo' }),
)

function open(): void {
  resetBookStore({
    book: makeBook({
      assets: Object.fromEntries(ASSETS.map((id) => [id, {}])),
      gallery: [...ASSETS],
      spreads: [
        makeSpread({
          id: SPREAD,
          frames: FRAMES.map((id, z) => makeFrame({ id, z })),
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function run(s: Step): void {
  if (s.kind === 'undo') {
    undoBook()
  } else if (s.kind === 'redo') {
    redoBook()
  } else {
    dispatchBookOp(s.op)
  }
}

describe('placements, removals, Undo and Redo', () => {
  it('never leave a book that does not open clean', () => {
    return assertProperty(
      fc.property(fc.array(step, { maxLength: 40 }), (steps) => {
        open()
        for (const s of steps) {
          run(s)
          const { book } = getBookStoreSnapshot()
          expect([...deadAssetIds(book)]).toEqual([])
          expect(checkBookInvariants(book)).toEqual({ ok: true })
          const parsed = parseBook(
            JSON.parse(JSON.stringify(serializeBook(book))),
          )
          expect(parsed.ok).toBe(true)
        }
      }),
      runs,
    )
  })
})
