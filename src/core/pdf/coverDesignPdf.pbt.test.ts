import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { describe, expect, it } from 'vitest'
import { balancedLines } from './coverDesignPdf'
import { breakTextLines } from './textLayout'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number; numRuns: number } }

const runs = {
  seed: gates.pbt.seed,
  numRuns: Number(process.env.FC_NUM_RUNS ?? gates.pbt.numRuns),
}

/** One unit per character, the space included. */
const measure = (text: string) => text.length

/** The least widest line over every way to set `words` in at most `count` lines (brute force). */
function bestWidest(words: readonly string[], count: number): number {
  let best = Number.POSITIVE_INFINITY
  const cuts = words.length - 1
  for (let mask = 0; mask < 1 << cuts; mask++) {
    const lines: string[][] = [[]]
    words.forEach((word, index) => {
      lines.at(-1)?.push(word)
      if (index < cuts && mask & (1 << index)) lines.push([])
    })
    if (lines.length > count) continue
    best = Math.min(
      best,
      Math.max(...lines.map((line) => measure(line.join(' ')))),
    )
  }
  return best
}

const word = fc.stringMatching(/^[a-z]{1,8}$/)

describe('balancedLines (property)', () => {
  it('sets the greedy line count at the least widest line any break allows', () => {
    return assertProperty(
      fc.property(
        fc.array(word, { minLength: 1, maxLength: 7 }),
        fc.integer({ min: 0, max: 40 }),
        (words, extra) => {
          const text = words.join(' ')
          const width = Math.max(...words.map(measure)) + extra
          const count = breakTextLines(measure, text, width).length
          const lines = balancedLines(measure, text, width)
          expect(lines.join(' ')).toBe(text)
          expect(lines.length).toBeLessThanOrEqual(count)
          expect(Math.max(...lines.map(measure))).toBe(bestWidest(words, count))
        },
      ),
      runs,
    )
  })
})
