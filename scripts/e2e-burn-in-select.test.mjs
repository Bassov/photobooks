import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MIN_COUNT,
  changedLines,
  main,
  p90,
  secondsPerSpec,
  selectBurnIn,
} from './e2e-burn-in-select.mjs'

/** Ten recorded specs, 10 … 100 s, split over two locations each. */
const DURATIONS = Object.fromEntries(
  Array.from({ length: 10 }, (_, i) => [
    [`s${String(i)}.spec.ts:1`, (i + 1) * 4],
    [`s${String(i)}.spec.ts:9`, (i + 1) * 6],
  ]).flat(),
)
const SPEC_SECONDS = secondsPerSpec(DURATIONS)

/**
 * @param {string[]} targets
 * @param {number} count
 * @param {number} budget
 * @param {Record<string, number>} [lines]
 */
function select(targets, count, budget, lines = {}) {
  return selectBurnIn({
    targets,
    count,
    budget,
    specSeconds: SPEC_SECONDS,
    lines: new Map(Object.entries(lines)),
  })
}

describe('secondsPerSpec / p90 / changedLines', () => {
  it('sums locations per spec file, keeping subdirectories', () => {
    const seconds = secondsPerSpec({
      'a.spec.ts:1': 1.5,
      'a.spec.ts:20': 2,
      'perf/b.spec.ts:3': 4,
    })

    expect([...seconds]).toEqual([
      ['a.spec.ts', 3.5],
      ['perf/b.spec.ts', 4],
    ])
  })

  it('takes the nearest-rank 90th percentile', () => {
    expect(p90(SPEC_SECONDS)).toBe(90)
    expect(p90(new Map())).toBe(0)
  })

  it('adds and deletes per path, binary rows as 0', () => {
    const lines = changedLines(
      '3\t2\te2e/a.spec.ts\n-\t-\te2e/img.png\n1\t0\te2e/a.spec.ts\n',
    )

    expect([...lines]).toEqual([
      ['e2e/a.spec.ts', 6],
      ['e2e/img.png', 0],
    ])
  })
})

describe('selectBurnIn', () => {
  it('keeps every target and the count when the estimate fits', () => {
    const targets = ['e2e/s2.spec.ts', 'e2e/s0.spec.ts', 'e2e/s1.spec.ts']

    const result = select(targets, 10, 1500)

    expect(result).toMatchObject({
      targets,
      count: 10,
      dropped: [],
      total: (30 + 10 + 20) * 10,
      capped: false,
    })
  })

  it('weighs an unrecorded spec at the p90 spec time', () => {
    const result = select(['e2e/new.spec.ts'], 10, 1500)

    expect(result.kept).toEqual([{ path: 'e2e/new.spec.ts', seconds: 90 }])
    expect(result.total).toBe(900)
  })

  it('keeps the most-changed specs while the total stays within budget', () => {
    const targets = [
      'e2e/s0.spec.ts',
      'e2e/s1.spec.ts',
      'e2e/s4.spec.ts',
      'e2e/s2.spec.ts',
    ]

    const result = select(targets, 10, 700, {
      'e2e/s0.spec.ts': 5,
      'e2e/s1.spec.ts': 40,
      'e2e/s2.spec.ts': 40,
      'e2e/s4.spec.ts': 9,
    })

    expect(result.targets).toEqual(['e2e/s1.spec.ts', 'e2e/s2.spec.ts'])
    expect(result.count).toBe(10)
    expect(result.total).toBe(500)
    expect(result.estimated).toBe(1100)
    expect(result.dropped.map((spec) => [spec.lines, spec.path])).toEqual([
      [9, 'e2e/s4.spec.ts'],
      [5, 'e2e/s0.spec.ts'],
    ])
  })

  it('stops at the first spec that overflows, even if a later one fits', () => {
    const result = select(
      ['e2e/s0.spec.ts', 'e2e/s9.spec.ts', 'e2e/s1.spec.ts'],
      10,
      400,
      {
        'e2e/s1.spec.ts': 30,
        'e2e/s9.spec.ts': 20,
        'e2e/s0.spec.ts': 10,
      },
    )

    expect(result.targets).toEqual(['e2e/s1.spec.ts'])
  })

  it('lowers the count so the top spec alone fits', () => {
    const result = select(['e2e/s9.spec.ts', 'e2e/s0.spec.ts'], 10, 405, {
      'e2e/s9.spec.ts': 2,
    })

    expect(result.targets).toEqual(['e2e/s9.spec.ts'])
    expect(result.count).toBe(4)
    expect(result.total).toBe(400)
  })

  it(`never lowers the count below ${String(MIN_COUNT)}`, () => {
    const result = select(['e2e/s9.spec.ts', 'e2e/s0.spec.ts'], 10, 50, {
      'e2e/s9.spec.ts': 2,
    })

    expect(result.targets).toEqual(['e2e/s9.spec.ts'])
    expect(result.count).toBe(MIN_COUNT)
    expect(result.total).toBe(200)
  })
})

describe('main', () => {
  /** @type {string | undefined} */
  let dir

  afterEach(() => {
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true })
    dir = undefined
  })

  /** @param {string[]} targets @param {number} budget @param {string} numstat */
  function run(targets, budget, numstat) {
    dir = mkdtempSync(join(tmpdir(), 'burn-in-select-'))
    const durationsPath = join(dir, 'durations.json')
    const numstatPath = join(dir, 'numstat.txt')
    writeFileSync(durationsPath, JSON.stringify(DURATIONS))
    writeFileSync(numstatPath, numstat)
    /** @type {string[]} */
    const log = []
    /** @type {string[]} */
    const output = []
    const code = main(
      [
        '--count',
        '10',
        '--budget',
        String(budget),
        '--numstat',
        numstatPath,
        ...targets,
      ],
      {
        out: (line) => log.push(line),
        output: (line) => output.push(line),
        durationsPath,
      },
    )
    return { code, log, output }
  }

  it('writes the targets unchanged when they fit', () => {
    const { code, log, output } = run(
      ['e2e/s0.spec.ts', 'e2e/s1.spec.ts'],
      1500,
      '',
    )

    expect(code).toBe(0)
    expect(output).toEqual([
      'targets=e2e/s0.spec.ts e2e/s1.spec.ts',
      'count=10',
      'has_targets=true',
    ])
    expect(log).toEqual([
      'Burn-in estimate: 300.0 s (2 specs × 10)',
      'Burn-in targets: e2e/s0.spec.ts e2e/s1.spec.ts',
    ])
  })

  it('logs kept specs, the lowered count and the dropped list', () => {
    const { output, log } = run(
      ['e2e/s0.spec.ts', 'e2e/s9.spec.ts'],
      405,
      '7\t1\te2e/s9.spec.ts\n1\t0\te2e/s0.spec.ts\n',
    )

    expect(output).toEqual([
      'targets=e2e/s9.spec.ts',
      'count=4',
      'has_targets=true',
    ])
    expect(log).toEqual([
      'Burn-in budget: 2 targets × 10 ≈ 1100.0 s > 405 s; most changed lines first',
      'Burn-in count lowered: 10 → 4 (top spec 100.0 s)',
      '  kept: e2e/s9.spec.ts 100.0 s',
      '  dropped: 1 e2e/s0.spec.ts',
      'Burn-in estimate: 400.0 s (1 specs × 4)',
      'Burn-in targets: e2e/s9.spec.ts',
    ])
  })

  it('reports no targets', () => {
    const { output, log } = run([''], 1500, '')

    expect(output).toEqual(['targets=', 'count=10', 'has_targets=false'])
    expect(log.at(-1)).toBe('No burn-in targets')
  })

  it('rejects a missing option', () => {
    expect(() =>
      main(['--count', '10'], {
        out: () => undefined,
        output: () => undefined,
      }),
    ).toThrow('missing --budget <value>')
  })
})
