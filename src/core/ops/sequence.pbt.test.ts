import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { parseBook } from '../parse'
import type { Book } from '../schema'
import { applyTemplate } from '../templates/apply'
import {
  assertAgrees,
  bookCommands,
  commandFactories,
  modelOf,
  type BookModel,
  type BookRun,
} from '../testing/bookModel'
import { makeBook, makeSpread } from '../testing/fixtures'
import { applyBookOp, type BookOp } from './applyBookOp'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number; numRuns: number } }

const runs = {
  seed: gates.pbt.seed,
  numRuns: Number(process.env.FC_NUM_RUNS ?? gates.pbt.numRuns),
}

function initialBook(): Book {
  return applyTemplate(
    makeBook({ spreads: [makeSpread({ id: 'spread-1', frames: [] })] }),
    'spread-1',
    'one-per-page',
  )
}

function setup(): { model: BookModel; real: BookRun } {
  const book = initialBook()
  return { model: modelOf(book), real: { book } }
}

function parses(book: Book): void {
  const result = parseBook(JSON.parse(JSON.stringify(book)))
  expect(result.ok).toBe(true)
}

describe('editor command sequences', () => {
  it('keeps the book valid and equal to the model after every step', () => {
    assertAgrees(setup().model, initialBook())
    return assertProperty(
      fc.property(bookCommands({ parse: parses }), (commands) => {
        fc.modelRun(setup, commands)
      }),
      runs,
    )
  })

  it('catches a swap that drops a placement and shrinks it', async () => {
    const buggy = (book: Book, op: BookOp): Book => {
      const next = applyBookOp(book, op)
      if (op.type !== 'swap' || next === book) {
        return next
      }
      return applyBookOp(next, {
        type: 'unplace',
        spreadId: op.spreadIdB,
        frameId: op.frameIdB,
      })
    }
    // fast-check 5 has no `fc.check`: the run must reject, and the last
    // failing run is the shrunk counterexample it reports.
    let shrunkLength: number | undefined
    await expect(
      assertProperty(
        fc.property(
          bookCommands({ apply: buggy, parse: parses }),
          (commands) => {
            try {
              fc.modelRun(setup, commands)
            } catch (error) {
              shrunkLength = [...commands].length
              throw error
            }
          },
        ),
        { seed: runs.seed, numRuns: 1000 },
      ),
    ).rejects.toThrow()
    expect(shrunkLength).toBeDefined()
    expect(shrunkLength).toBeLessThanOrEqual(5)
  }, 30_000)

  // Shrunk sequences from past failures are replayed here verbatim.
  describe('regression sequences', () => {
    const c = commandFactories({ parse: parses })
    const cases: Record<string, ReturnType<typeof c.swap>[]> = {
      'swap of two placed frames keeps both placements': [
        c.addToGallery([0, 1]),
        c.place(0, 0, 0),
        c.place(0, 1, 1),
        c.swap(0, 0, 0, 1),
      ],
      'removing a placed asset clears its frame': [
        c.addToGallery([0]),
        c.place(0, 0, 0),
        c.removeFromGallery(0),
      ],
      'template reflow keeps the placement prefix': [
        c.addToGallery([0]),
        c.place(0, 0, 0),
        c.applyTemplate(0, 3),
        c.addSpread(0),
        c.moveSpread(0, 1),
      ],
      'paste and duplicate copy placements onto other spreads': [
        c.addToGallery([0, 1]),
        c.place(0, 0, 0),
        c.addSpread(1),
        c.pasteFrames(0, 0, 1, false),
        c.duplicateFrames(0, 0, 1),
        c.removeFromGallery(0),
        c.pasteFrames(1, 0, 0, true),
      ],
    }
    for (const [name, commands] of Object.entries(cases)) {
      it(name, () => {
        fc.modelRun(setup, commands)
      })
    }
  })
})
