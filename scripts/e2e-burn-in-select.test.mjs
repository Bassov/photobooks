import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MAX_BURN_IN_SHARDS,
  functionalTargets,
  listedFiles,
  main,
  mergeReports,
  p90,
  planBurnIn,
  secondsPerSpec,
  splitCount,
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
 * @param {Map<string, number>} [specSeconds]
 */
function plan(targets, count, budget, specSeconds = SPEC_SECONDS) {
  return planBurnIn({ targets, count, budget, specSeconds })
}

/**
 * Runs per target over all machines.
 * @param {ReturnType<typeof planBurnIn>} result
 */
function runsPerTarget(result) {
  /** @type {Map<string, number>} */
  const runs = new Map()
  for (const shard of result.shards) {
    for (const path of shard.targets) {
      runs.set(path, (runs.get(path) ?? 0) + shard.count)
    }
  }
  return runs
}

const s = (/** @type {number} */ i) => `e2e/s${String(i)}.spec.ts`

describe('secondsPerSpec / p90', () => {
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
})

describe('splitCount', () => {
  it('splits repeats into near-equal shares, larger first', () => {
    expect(splitCount(10, 3)).toEqual([4, 3, 3])
    expect(splitCount(10, 1)).toEqual([10])
    expect(splitCount(10, 10)).toEqual(Array.from({ length: 10 }, () => 1))
  })
})

describe('planBurnIn', () => {
  it('puts targets that fit on one machine, in the given order', () => {
    const result = plan([s(2), s(0), s(1)], 10, 1500)

    expect(result).toEqual({
      count: 10,
      shards: [
        { shard: 1, targets: [s(2), s(0), s(1)], count: 10, seconds: 600 },
      ],
      total: 600,
    })
  })

  it('weighs an unrecorded spec at the p90 spec time', () => {
    const result = plan(['e2e/new.spec.ts'], 10, 1500)

    expect(result.shards).toEqual([
      { shard: 1, targets: ['e2e/new.spec.ts'], count: 10, seconds: 900 },
    ])
  })

  it('spreads specs over more machines instead of dropping any', () => {
    const result = plan([s(0), s(1), s(2), s(3), s(4)], 10, 700)

    expect(result.shards).toEqual([
      { shard: 1, targets: [s(4)], count: 10, seconds: 500 },
      { shard: 2, targets: [s(0), s(3)], count: 10, seconds: 500 },
      { shard: 3, targets: [s(1), s(2)], count: 10, seconds: 500 },
    ])
    expect(result.total).toBe(1500)
  })

  it('adds a machine when the fewest by total still leave one over', () => {
    const result = plan([s(4), s(5), s(6)], 10, 900)

    expect(result.shards.map((shard) => shard.targets)).toEqual([
      [s(6)],
      [s(5)],
      [s(4)],
    ])
  })

  it('splits the repeats of a spec over budget alone, never lowering them', () => {
    const result = plan([s(0), s(9)], 10, 405)

    expect(result.shards).toEqual([
      { shard: 1, targets: [s(9)], count: 4, seconds: 400 },
      { shard: 2, targets: [s(9)], count: 3, seconds: 300 },
      { shard: 3, targets: [s(9)], count: 3, seconds: 300 },
      { shard: 4, targets: [s(0)], count: 10, seconds: 100 },
    ])
    expect(runsPerTarget(result)).toEqual(
      new Map([
        [s(9), 10],
        [s(0), 10],
      ]),
    )
  })

  it('gives each run its own machine when one run is over budget', () => {
    const result = plan([s(9)], 10, 50)

    expect(result.shards).toHaveLength(10)
    expect(result.shards.every((shard) => shard.count === 1)).toBe(true)
  })

  it(`fails naming the size past ${String(MAX_BURN_IN_SHARDS)} machines`, () => {
    expect(() =>
      plan([s(3), s(4), s(5), s(6), s(7), s(8), s(9)], 10, 1),
    ).toThrow(
      'burn-in needs 70 machines (over 64) for 7 specs × 10: split the PR',
    )
  })

  it('plans 40 machines, under the cap', () => {
    const result = plan([s(6), s(7), s(8), s(9)], 10, 1)

    expect(result.shards).toHaveLength(40)
  })

  it('runs every target count times in all, each machine within budget', () => {
    const targets = [
      ...Array.from({ length: 10 }, (_, i) => s(i)),
      'e2e/n.spec.ts',
    ]
    for (const budget of [405, 700, 1500, 9000]) {
      for (const count of [3, 7, 10]) {
        const result = plan(targets, count, budget)

        expect(runsPerTarget(result)).toEqual(
          new Map(targets.map((path) => [path, count])),
        )
        for (const shard of result.shards) {
          const one = shard.seconds / shard.count / shard.targets.length
          if (one <= budget) expect(shard.seconds).toBeLessThanOrEqual(budget)
        }
      }
    }
  })

  it('runs the longest recorded specs 10 times each within the CI budget', () => {
    const real = secondsPerSpec(
      JSON.parse(
        readFileSync(
          join(import.meta.dirname, '../.github/e2e-shard-durations.json'),
          'utf8',
        ),
      ),
    )
    const longest = [...real]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([file]) => `e2e/${file}`)

    const result = plan(longest, 10, 1500, real)

    expect(runsPerTarget(result)).toEqual(
      new Map(longest.map((path) => [path, 10])),
    )
    expect(result.shards.every((shard) => shard.seconds <= 1500)).toBe(true)
  })
})

describe('mergeReports', () => {
  it('chains suites and errors, sums counts, keeps the earliest start and longest run', () => {
    const merged = mergeReports([
      {
        config: { a: 1 },
        suites: [{ title: 'one' }],
        errors: [],
        stats: {
          startTime: '2026-12-25T10:00:00.000Z',
          duration: 100,
          expected: 2,
          unexpected: 1,
        },
      },
      {
        config: { a: 2 },
        suites: [{ title: 'two' }],
        errors: [{ message: 'x' }],
        stats: {
          startTime: '2026-12-25T09:00:00.000Z',
          duration: 300,
          expected: 3,
          unexpected: 0,
        },
      },
    ])

    expect(merged).toEqual({
      config: { a: 1 },
      suites: [{ title: 'one' }, { title: 'two' }],
      errors: [{ message: 'x' }],
      stats: {
        startTime: '2026-12-25T09:00:00.000Z',
        duration: 300,
        expected: 5,
        unexpected: 1,
      },
    })
  })

  it('makes an empty report of none', () => {
    expect(mergeReports([])).toEqual({
      config: {},
      suites: [],
      errors: [],
      stats: {},
    })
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
  /** @type {string[]} */
  let dirs = []

  afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
    dirs = []
  })

  const tempDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'burn-in-select-'))
    dirs.push(dir)
    return dir
  }

  /**
   * @param {string[]} targets
   * @param {number} budget
   * @param {{ listed?: object, exists?: (path: string) => boolean, realFs?: boolean }} [extra]
   */
  function run(targets, budget, extra = {}) {
    const dir = tempDir()
    const durationsPath = join(dir, 'durations.json')
    const listedPath = join(dir, 'listed.json')
    writeFileSync(durationsPath, JSON.stringify(DURATIONS))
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
      ['--count', '10', '--budget', String(budget), ...listedArgs, ...targets],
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

  it('writes one machine with every target when they fit', () => {
    const { code, log, output } = run([s(0), s(1)], 1500)

    expect(code).toBe(0)
    expect(output).toEqual([
      `targets=${s(0)} ${s(1)}`,
      'count=10',
      'has_targets=true',
      'shards=1',
      `matrix=[{"shard":1,"targets":"${s(0)} ${s(1)}","count":10}]`,
    ])
    expect(log).toEqual([
      'Burn-in plan: 2 specs × 10 ≈ 300.0 s on 1 machine(s), ≤ 1500 s each where one run fits',
      `  1/1: ×10 300.0 s ${s(0)} ${s(1)}`,
      `Burn-in targets: ${s(0)} ${s(1)}`,
    ])
  })

  it('logs and writes every machine of a split plan at the full count', () => {
    const { output, log } = run([s(0), s(9)], 405)

    expect(output.slice(1, 4)).toEqual([
      'count=10',
      'has_targets=true',
      'shards=4',
    ])
    expect(JSON.parse(output[4].slice('matrix='.length))).toEqual([
      { shard: 1, targets: s(9), count: 4 },
      { shard: 2, targets: s(9), count: 3 },
      { shard: 3, targets: s(9), count: 3 },
      { shard: 4, targets: s(0), count: 10 },
    ])
    expect(log.slice(0, 2)).toEqual([
      'Burn-in plan: 2 specs × 10 ≈ 1100.0 s on 4 machine(s), ≤ 405 s each where one run fits',
      `  1/4: ×4 400.0 s ${s(9)}`,
    ])
  })

  it('writes one empty machine when there is nothing to burn in', () => {
    const { output, log } = run([''], 1500)

    expect(output).toEqual([
      'targets=',
      'count=10',
      'has_targets=false',
      'shards=1',
      'matrix=[{"shard":1,"targets":"","count":10}]',
    ])
    expect(log.at(-1)).toBe('No burn-in targets')
  })

  it('skips a list of frame-budget-only specs as nothing to burn in', () => {
    const { code, output, log } = run([s(0), s(1)], 1500, {
      listed: LIST_REPORT,
    })

    expect(code).toBe(0)
    expect(output.slice(0, 3)).toEqual([
      'targets=',
      'count=10',
      'has_targets=false',
    ])
    expect(log).toEqual([
      `  no functional tests: ${s(0)} (frame-budget gates run in perf)`,
      `  no functional tests: ${s(1)} (frame-budget gates run in perf)`,
      'Burn-in plan: 0 specs × 10 ≈ 0.0 s on 0 machine(s), ≤ 1500 s each where one run fits',
      'No burn-in targets',
    ])
  })

  it('burns in the functional specs of a mixed list at the full count', () => {
    const { output, log } = run([s(0), s(2), s(3)], 1500, {
      listed: LIST_REPORT,
    })

    expect(output.slice(0, 3)).toEqual([
      `targets=${s(2)} ${s(3)}`,
      'count=10',
      'has_targets=true',
    ])
    expect(log[0]).toBe(
      `  no functional tests: ${s(0)} (frame-budget gates run in perf)`,
    )
    expect(log[1]).toBe(
      'Burn-in plan: 2 specs × 10 ≈ 700.0 s on 1 machine(s), ≤ 1500 s each where one run fits',
    )
  })

  it('keeps a path missing on disk so Playwright still fails it', () => {
    const { output } = run(['e2e/typo.spec.ts', s(0)], 1500, {
      listed: LIST_REPORT,
      exists: (path) => path !== 'e2e/typo.spec.ts',
    })

    expect(output[0]).toBe('targets=e2e/typo.spec.ts')
    expect(output[2]).toBe('has_targets=true')
  })

  it('checks the disk by default: a path that is not there stays', () => {
    const missing = join(tmpdir(), 'burn-in-select-nowhere.spec.ts')
    const { output, log } = run([missing], 1500, {
      listed: LIST_REPORT,
      realFs: true,
    })

    expect(output[0]).toBe(`targets=${missing}`)
    expect(log.join('\n')).not.toContain('no functional tests')
  })

  it('drops a path that is on disk but lists no test', () => {
    const present = join(tempDir(), 'present.spec.ts')
    writeFileSync(present, '')
    const { output, log } = run([present], 1500, {
      listed: LIST_REPORT,
      realFs: true,
    })

    expect(output.slice(0, 3)).toEqual([
      'targets=',
      'count=10',
      'has_targets=false',
    ])
    expect(log[0]).toBe(
      `  no functional tests: ${present} (frame-budget gates run in perf)`,
    )
  })

  it('rejects a list report with collection errors', () => {
    expect(() =>
      run([s(2)], 1500, {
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

  describe('merge-meta', () => {
    /**
     * @param {Record<string, { has?: string, outcome?: string, report?: object }>} legs
     * @param {number} shards
     * @param {{ flat?: boolean }} [layout] flat: the lone leg's files sit
     *   straight in `--in`, as `download-artifact` lays out one match
     */
    function merge(legs, shards, layout = {}) {
      const root = tempDir()
      const inDir = join(root, 'legs')
      const outDir = join(root, 'out')
      for (const [name, leg] of Object.entries(legs)) {
        const dir = layout.flat === true ? inDir : join(inDir, name)
        mkdirSync(dir, { recursive: true })
        if (leg.has !== undefined) {
          writeFileSync(join(dir, 'has_targets.txt'), `${leg.has}\n`)
        }
        if (leg.outcome !== undefined) {
          writeFileSync(join(dir, 'outcome.txt'), `${leg.outcome}\n`)
        }
        if (leg.report !== undefined) {
          writeFileSync(
            join(dir, 'burn-in-results.json'),
            JSON.stringify(leg.report),
          )
        }
      }
      /** @type {string[]} */
      const log = []
      const code = main(
        [
          'merge-meta',
          '--in',
          inDir,
          '--out',
          outDir,
          '--count',
          '10',
          '--shards',
          String(shards),
        ],
        { out: (line) => log.push(line), output: () => undefined },
      )
      const read = (/** @type {string} */ name) => {
        try {
          return readFileSync(join(outDir, name), 'utf8')
        } catch {
          return null
        }
      }
      return { code, log, read }
    }

    const report = (/** @type {string} */ title, unexpected = 0) => ({
      suites: [{ title }],
      stats: { expected: 1, unexpected },
    })

    it('is green when every machine with targets passed', () => {
      const { code, log, read } = merge(
        {
          'burn-in-meta-1': {
            has: 'true',
            outcome: 'success',
            report: report('a'),
          },
          'burn-in-meta-2': {
            has: 'true',
            outcome: 'success',
            report: report('b'),
          },
        },
        2,
      )

      expect(code).toBe(0)
      expect(read('has_targets.txt')).toBe('true\n')
      expect(read('count.txt')).toBe('10\n')
      expect(read('outcome.txt')).toBe('success\n')
      expect(JSON.parse(read('burn-in-results.json') ?? '{}')).toMatchObject({
        suites: [{ title: 'a' }, { title: 'b' }],
        stats: { expected: 2, unexpected: 0 },
      })
      expect(log).toEqual([
        'Burn-in meta: 2/2 machines reported, 2 with targets, 0 not green → success',
      ])
    })

    it('is red when one machine failed', () => {
      const { read } = merge(
        {
          'burn-in-meta-1': {
            has: 'true',
            outcome: 'success',
            report: report('a'),
          },
          'burn-in-meta-2': {
            has: 'true',
            outcome: 'failure',
            report: report('b', 1),
          },
        },
        2,
      )

      expect(read('outcome.txt')).toBe('failure\n')
      expect(JSON.parse(read('burn-in-results.json') ?? '{}').stats).toEqual({
        expected: 2,
        unexpected: 1,
      })
    })

    it('is red when a machine never reported', () => {
      const { read, log } = merge(
        { 'burn-in-meta-1': { has: 'true', outcome: 'success' } },
        3,
      )

      expect(read('outcome.txt')).toBe('failure\n')
      expect(read('burn-in-results.json')).toBeNull()
      expect(log[0]).toContain('1/3 machines reported')
    })

    it('writes no targets for one empty machine', () => {
      const { read } = merge(
        { 'burn-in-meta-1': { has: 'false', outcome: 'skipped' } },
        1,
      )

      expect(read('has_targets.txt')).toBe('false\n')
      expect(read('outcome.txt')).toBe('skipped\n')
      expect(read('status.txt')).toBe('no targets\n')
    })

    it('counts a lone artifact unpacked straight into --in as one machine', () => {
      const { read, log } = merge(
        {
          'burn-in-meta-1': {
            has: 'true',
            outcome: 'success',
            report: report('a'),
          },
        },
        1,
        { flat: true },
      )

      expect(read('has_targets.txt')).toBe('true\n')
      expect(read('outcome.txt')).toBe('success\n')
      expect(JSON.parse(read('burn-in-results.json') ?? '{}').suites).toEqual([
        { title: 'a' },
      ])
      expect(log).toEqual([
        'Burn-in meta: 1/1 machines reported, 1 with targets, 0 not green → success',
      ])
    })

    it('keeps a flat lone failure red', () => {
      const { read } = merge(
        { 'burn-in-meta-1': { has: 'true', outcome: 'failure' } },
        1,
        { flat: true },
      )

      expect(read('outcome.txt')).toBe('failure\n')
    })

    it('reads a flat lone empty machine as no targets', () => {
      const { read } = merge(
        { 'burn-in-meta-1': { has: 'false', outcome: 'skipped' } },
        1,
        { flat: true },
      )

      expect(read('has_targets.txt')).toBe('false\n')
      expect(read('outcome.txt')).toBe('skipped\n')
    })

    it('is red with nothing downloaded', () => {
      const { read } = merge({}, 1)

      expect(read('has_targets.txt')).toBe('false\n')
      expect(read('outcome.txt')).toBe('failure\n')
    })
  })
})
