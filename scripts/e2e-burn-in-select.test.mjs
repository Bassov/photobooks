import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MIN_COUNT,
  changedLines,
  functionalTargets,
  listedFiles,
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
 * A functional-lane `playwright test --list --reporter=json` report: s2 has
 * a top-level test, s3 one in a nested describe; s0 / s1 (frame-budget only)
 * are absent, as Playwright omits files with no collected test.
 */
const LIST_REPORT = {
  config: {},
  suites: [
    { title: 's2.spec.ts', file: 's2.spec.ts', specs: [{ title: 'a' }] },
    {
      title: 's3.spec.ts',
      file: 's3.spec.ts',
      specs: [],
      suites: [
        { title: 'describe', file: 's3.spec.ts', specs: [{ title: 'b' }] },
      ],
    },
  ],
  errors: [],
}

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

describe('listedFiles / functionalTargets', () => {
  it('collects files with specs at any depth, skipping empty suites', () => {
    expect(
      listedFiles({
        suites: [
          { file: 'a.spec.ts', specs: [] },
          { specs: [{}], suites: [{ file: 'b.spec.ts', specs: [{}] }] },
          { file: 'c.spec.ts' },
        ],
      }),
    ).toEqual(new Set(['b.spec.ts']))
  })

  it('names every error, even one without a message', () => {
    expect(() =>
      listedFiles({ errors: [{ message: 'one' }, {}, { message: 'two' }] }),
    ).toThrow('playwright --list reported errors: one; ; two')
  })

  it('treats a report without suites as listing nothing', () => {
    expect(listedFiles({})).toEqual(new Set())
  })

  it('splits kept, perf-only and missing paths', () => {
    expect(
      functionalTargets(
        ['e2e/a.spec.ts', 'e2e/perf.spec.ts', 'e2e/gone.spec.ts'],
        new Set(['a.spec.ts']),
        (path) => path !== 'e2e/gone.spec.ts',
      ),
    ).toEqual({
      kept: ['e2e/a.spec.ts', 'e2e/gone.spec.ts'],
      perfOnly: ['e2e/perf.spec.ts'],
    })
  })
})

describe('main', () => {
  /** @type {string | undefined} */
  let dir

  afterEach(() => {
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true })
    dir = undefined
  })

  /**
   * @param {string[]} targets
   * @param {number} budget
   * @param {string} numstat
   * @param {{ listed?: object, exists?: (path: string) => boolean, realFs?: boolean }} [extra]
   */
  function run(targets, budget, numstat, extra = {}) {
    dir = mkdtempSync(join(tmpdir(), 'burn-in-select-'))
    const durationsPath = join(dir, 'durations.json')
    const numstatPath = join(dir, 'numstat.txt')
    const listedPath = join(dir, 'listed.json')
    writeFileSync(durationsPath, JSON.stringify(DURATIONS))
    writeFileSync(numstatPath, numstat)
    const listedArgs = []
    if (extra.listed !== undefined) {
      writeFileSync(listedPath, JSON.stringify(extra.listed))
      listedArgs.push('--listed', listedPath)
    }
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
        ...listedArgs,
        ...targets,
      ],
      {
        out: (line) => log.push(line),
        output: (line) => output.push(line),
        durationsPath,
        exists:
          extra.realFs === true ? undefined : (extra.exists ?? (() => true)),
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

  it('skips a list of frame-budget-only specs as nothing to burn in', () => {
    const { code, output, log } = run(
      ['e2e/s0.spec.ts', 'e2e/s1.spec.ts'],
      1500,
      '',
      { listed: LIST_REPORT },
    )

    expect(code).toBe(0)
    expect(output).toEqual(['targets=', 'count=10', 'has_targets=false'])
    expect(log).toEqual([
      '  no functional tests: e2e/s0.spec.ts (frame-budget gates run in perf)',
      '  no functional tests: e2e/s1.spec.ts (frame-budget gates run in perf)',
      'Burn-in estimate: 0.0 s (0 specs × 10)',
      'No burn-in targets',
    ])
  })

  it('burns in the functional specs of a mixed list at the computed count', () => {
    const { output, log } = run(
      ['e2e/s0.spec.ts', 'e2e/s2.spec.ts', 'e2e/s3.spec.ts'],
      1500,
      '',
      { listed: LIST_REPORT },
    )

    expect(output).toEqual([
      'targets=e2e/s2.spec.ts e2e/s3.spec.ts',
      'count=10',
      'has_targets=true',
    ])
    expect(log[0]).toBe(
      '  no functional tests: e2e/s0.spec.ts (frame-budget gates run in perf)',
    )
    expect(log.at(-2)).toBe('Burn-in estimate: 700.0 s (2 specs × 10)')
  })

  it('keeps a path missing on disk so Playwright still fails it', () => {
    const { output } = run(['e2e/typo.spec.ts', 'e2e/s0.spec.ts'], 1500, '', {
      listed: LIST_REPORT,
      exists: (path) => path !== 'e2e/typo.spec.ts',
    })

    expect(output[0]).toBe('targets=e2e/typo.spec.ts')
    expect(output[2]).toBe('has_targets=true')
  })

  it('checks the disk by default: a path that is not there stays', () => {
    const missing = join(tmpdir(), 'burn-in-select-nowhere.spec.ts')
    const { output, log } = run([missing], 1500, '', {
      listed: LIST_REPORT,
      realFs: true,
    })

    expect(output[0]).toBe(`targets=${missing}`)
    expect(log.join('\n')).not.toContain('no functional tests')
  })

  it('drops a path that is on disk but lists no test', () => {
    const present = join(
      mkdtempSync(join(tmpdir(), 'burn-in-present-')),
      'present.spec.ts',
    )
    writeFileSync(present, '')
    const { output, log } = run([present], 1500, '', {
      listed: LIST_REPORT,
      realFs: true,
    })

    expect(output).toEqual(['targets=', 'count=10', 'has_targets=false'])
    expect(log[0]).toBe(
      `  no functional tests: ${present} (frame-budget gates run in perf)`,
    )
  })

  it('rejects a list report with collection errors', () => {
    expect(() =>
      run(['e2e/s2.spec.ts'], 1500, '', {
        listed: { suites: [], errors: [{ message: 'SyntaxError in s2' }] },
      }),
    ).toThrow('playwright --list reported errors: SyntaxError in s2')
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
