import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SPLIT_BY_TEST,
  assignShards,
  coverageGaps,
  durationsFromLog,
  listedTests,
  main,
  measuredLoads,
  mergeDurations,
  parseShard,
  planShards,
  secondsPerLocation,
  shardUnits,
  testsPerFile,
  testsPerLocation,
  unitFilter,
} from './e2e-shard.mjs'

/**
 * Playwright JSON report: one top-level suite per file with its first spec
 * (title `t1`) at line 1 and the rest in a describe `group` at lines 2, 3, …
 * (titles `t2`, `t3`, …); each spec lists tests (one per project) as arrays
 * of result durations (ms).
 * @param {Record<string, number[][][]>} files
 */
function report(files) {
  /** @param {number[][]} tests @param {number} line */
  const spec = (tests, line) => ({
    title: `t${String(line)}`,
    line,
    tests: tests.map((durations) => ({
      results: durations.map((duration) => ({ duration })),
    })),
  })
  return {
    suites: Object.entries(files).map(([file, specs]) => ({
      title: file,
      file,
      specs: specs.slice(0, 1).map((tests) => spec(tests, 1)),
      suites: [
        {
          title: 'group',
          specs: specs.slice(1).map((tests, i) => spec(tests, i + 2)),
        },
      ],
    })),
  }
}

/**
 * Listed tests of one file, each `[title path, line]`, 0 s.
 * @param {string} file
 * @param {[string[], number][]} tests
 */
function listed(file, tests) {
  return tests.map(([titles, line]) => ({
    file,
    location: `${file}:${String(line)}`,
    titles,
    seconds: 0,
  }))
}

/**
 * The tests a shard runs, matched as Playwright matches `--test-list` /
 * `--test-list-invert` lines: same file, title path starting with the
 * line's parts.
 * @param {{ lines: string[], skip: string[] }} shard
 * @param {{ file: string, titles: string[] }[]} tests
 */
function ran(shard, tests) {
  /** @param {string} line @param {{ file: string, titles: string[] }} test */
  const matches = (line, test) => {
    const [file, ...titles] = line.split('›').map((part) => part.trim())
    return (
      file === test.file &&
      titles.length <= test.titles.length &&
      titles.every((title, i) => test.titles[i] === title)
    )
  }
  return tests.filter(
    (test) =>
      shard.lines.some((line) => matches(line, test)) &&
      !shard.skip.some((line) => matches(line, test)),
  )
}

/** One spec with one 0 ms test per entry. */
const one = [[[0]]]

describe('testsPerLocation / testsPerFile', () => {
  const listing = report({
    'a.spec.ts': [[[1], [2]], [[3]]],
    'dir/b.spec.ts': [[[1]]],
  })

  it('counts the tests of each spec location, nested describes included', () => {
    expect([...testsPerLocation(listing)]).toEqual([
      ['a.spec.ts:1', 2],
      ['a.spec.ts:2', 1],
      ['dir/b.spec.ts:1', 1],
    ])
  })

  it('sums the locations per file', () => {
    expect([...testsPerFile(listing)]).toEqual([
      ['a.spec.ts', 3],
      ['dir/b.spec.ts', 1],
    ])
  })

  it('treats a report without suites as empty', () => {
    expect(testsPerFile({ suites: [] }).size).toBe(0)
  })
})

describe('secondsPerLocation', () => {
  it('sums every attempt per location in tenths of a second, sorted', () => {
    const seconds = secondsPerLocation(
      report({ 'z.spec.ts': [[[1000]]], 'a.spec.ts': [[[1234, 2000], [550]]] }),
    )

    expect(seconds).toEqual({ 'a.spec.ts:1': 3.8, 'z.spec.ts:1': 1 })
    expect(Object.keys(seconds)).toEqual(['a.spec.ts:1', 'z.spec.ts:1'])
  })
})

describe('SPLIT_BY_TEST', () => {
  it.each([
    ['site-reader-gl.spec.ts', true],
    ['dir/kit-personal-site-reader-gl.spec.ts', true],
    ['reader-gl.spec.ts', true],
    ['kit-next-demo-walk-every-control.spec.ts', true],
    ['site-reader.spec.ts', false],
    ['reader-gl.spec.ts.bak', false],
    ['kit-next-demo-walk.spec.ts', false],
  ])('%s → %s', (file, expected) => {
    expect(SPLIT_BY_TEST.test(file)).toBe(expected)
  })
})

describe('listedTests', () => {
  it('lists each test with its location, title path and seconds', () => {
    expect(
      listedTests(report({ 'a.spec.ts': [[[1500, 500]], [[250]]] })),
    ).toEqual([
      {
        file: 'a.spec.ts',
        location: 'a.spec.ts:1',
        titles: ['t1'],
        seconds: 2,
      },
      {
        file: 'a.spec.ts',
        location: 'a.spec.ts:2',
        titles: ['group', 't2'],
        seconds: 0.25,
      },
    ])
  })
})

/** @param {Map<string, { weight: number }>} units */
const weightsOf = (units) =>
  [...units].map(([key, { weight }]) => [key, weight])

describe('shardUnits', () => {
  it('weighs a file by its recorded locations, a moved location by its file, a new file by the mean', () => {
    const tests = [
      ...listed('known.spec.ts', [
        [['a'], 1],
        [['b'], 1],
        [['c'], 9],
        [['moved'], 30],
      ]),
      ...listed('new.spec.ts', [
        [['x'], 1],
        [['y'], 2],
      ]),
    ]

    const units = shardUnits(tests, {
      'known.spec.ts:1': 10,
      'known.spec.ts:9': 20,
      'gone.spec.ts:1': 500,
    })

    // known: 3 recorded tests, 30 s → 10 s for the moved one; the mean of
    // the listed records is 30 s / 3 tests.
    expect(weightsOf(units)).toEqual([
      ['known.spec.ts', 40],
      ['new.spec.ts', 20],
    ])
    expect(units.get('known.spec.ts')).toEqual({
      weight: 40,
      line: 'known.spec.ts',
    })
  })

  it('weighs each test 1 s when nothing listed has a record', () => {
    const units = shardUnits(listed('new.spec.ts', [[['x'], 1]]), {})

    expect(units.get('new.spec.ts')?.weight).toBe(1)
  })

  it('makes each test of a split file a unit, its location spread evenly over its tests', () => {
    const units = shardUnits(
      listed('site-reader-gl.spec.ts', [
        [['d', 'one'], 5],
        [['d', 'two'], 5],
        [['d', 'three'], 40],
      ]),
      { 'site-reader-gl.spec.ts:5': 90 },
    )

    expect(weightsOf(units)).toEqual([
      ['site-reader-gl.spec.ts › d › one', 45],
      ['site-reader-gl.spec.ts › d › two', 45],
      ['site-reader-gl.spec.ts › d › three', 45],
    ])
    expect(units.get('site-reader-gl.spec.ts › d › one')).toEqual({
      weight: 45,
      line: 'site-reader-gl.spec.ts › d › one',
    })
  })

  it('keeps the tests of a split file that a line cannot name in one unit of the whole file', () => {
    const units = shardUnits(
      listed('reader-gl.spec.ts', [
        [['Settings'], 1],
        [['Settings', 'inner'], 2],
        [['Settings › Hosting'], 3],
        [[' padded'], 4],
        [['two\nlines'], 6],
        [['plain'], 5],
      ]),
      {},
    )

    expect(weightsOf(units)).toEqual([
      ['reader-gl.spec.ts', 4],
      ['reader-gl.spec.ts › Settings › inner', 1],
      ['reader-gl.spec.ts › plain', 1],
    ])
    expect(units.get('reader-gl.spec.ts')).toEqual({
      weight: 4,
      line: 'reader-gl.spec.ts',
      rest: 'reader-gl.spec.ts',
    })
  })
})

describe('planShards', () => {
  const tests = [
    ...listed('reader-gl.spec.ts', [
      [['Settings › Hosting'], 1],
      [['a'], 2],
      [['b'], 3],
      [['c'], 4],
    ]),
    ...listed('other.spec.ts', [[['x'], 1]]),
  ]
  const durations = {
    'reader-gl.spec.ts:1': 50,
    'reader-gl.spec.ts:2': 40,
    'reader-gl.spec.ts:3': 30,
    'reader-gl.spec.ts:4': 20,
    'other.spec.ts:1': 10,
  }

  it('skips, on the shard that runs a split file whole, the tests named on other shards', () => {
    const shards = planShards(tests, durations, 2)

    // rest 50 → 0; a 40 → 1; b 30 → 1 (70); c 20 → 0 (70); x 10 → 0 (80).
    expect(shards).toEqual([
      {
        load: 80,
        lines: ['other.spec.ts', 'reader-gl.spec.ts', 'reader-gl.spec.ts › c'],
        skip: ['reader-gl.spec.ts › a', 'reader-gl.spec.ts › b'],
      },
      {
        load: 70,
        lines: ['reader-gl.spec.ts › a', 'reader-gl.spec.ts › b'],
        skip: [],
      },
    ])
  })

  it('runs every listed test on exactly one shard', () => {
    for (const n of [1, 2, 3, 5]) {
      const shards = planShards(tests, durations, n)
      const runs = shards.flatMap((shard) => ran(shard, tests))

      expect(runs).toHaveLength(tests.length)
      expect(new Set(runs).size).toBe(tests.length)
    }
  })
})

describe('measuredLoads', () => {
  it('sums the measured seconds of the tests each shard names', () => {
    const shards = [
      { load: 0, lines: ['a.spec.ts', 'gl.spec.ts'], skip: ['gl.spec.ts › y'] },
      { load: 0, lines: ['gl.spec.ts › y'], skip: [] },
    ]
    const measured = [
      { file: 'a.spec.ts', location: 'a.spec.ts:1', titles: ['t'], seconds: 2 },
      {
        file: 'gl.spec.ts',
        location: 'gl.spec.ts:1',
        titles: ['x'],
        seconds: 3,
      },
      {
        file: 'gl.spec.ts',
        location: 'gl.spec.ts:2',
        titles: ['y'],
        seconds: 7,
      },
      {
        file: 'new.spec.ts',
        location: 'new.spec.ts:1',
        titles: ['z'],
        seconds: 9,
      },
    ]

    expect(measuredLoads(shards, measured)).toEqual([5, 7])
  })
})

describe('mergeDurations', () => {
  it('replaces the measured files, keeps the others that exist and sorts', () => {
    const merged = mergeDurations(
      {
        'b.spec.ts:1': 1,
        'b.spec.ts:7': 2,
        'kept.spec.ts:3': 3,
        'gone.spec.ts:1': 4,
      },
      { 'b.spec.ts:2': 5, 'a.spec.ts:1': 6 },
      (file) => file !== 'gone.spec.ts',
    )

    expect(Object.entries(merged)).toEqual([
      ['a.spec.ts:1', 6],
      ['b.spec.ts:2', 5],
      ['kept.spec.ts:3', 3],
    ])
  })
})

describe('durationsFromLog', () => {
  it('reads the e2e-duration lines of a gh run log', () => {
    const log = [
      'integration\tShard plan\t2026-12-31T10:00:00.1Z e2e-duration dir/a.spec.ts:12 3.4',
      'integration\tShard plan\t2026-12-31T10:00:00.2Z e2e-duration b.spec.ts:1 10',
      'integration\tShard plan\t2026-12-31T10:00:00.3Z shard 1/2: planned 1 s',
      'not-e2e-duration c.spec.ts:1 4',
    ].join('\n')

    expect(durationsFromLog(log)).toEqual({
      'dir/a.spec.ts:12': 3.4,
      'b.spec.ts:1': 10,
    })
  })
})

describe('assignShards', () => {
  it('puts the longest units first on the least-loaded shard', () => {
    const weights = new Map([
      ['a.spec.ts', 1],
      ['b.spec.ts', 8],
      ['c.spec.ts', 5],
      ['d.spec.ts', 4],
      ['e.spec.ts', 2],
    ])

    // b 8 → 0; c 5 → 1; d 4 → 1 (9); e 2 → 0 (10); a 1 → 1 (10).
    expect(assignShards(weights, 2)).toEqual([
      { units: ['b.spec.ts', 'e.spec.ts'], load: 10 },
      { units: ['a.spec.ts', 'c.spec.ts', 'd.spec.ts'], load: 10 },
    ])
  })

  it('breaks weight ties by name and shard ties by index, whatever the input order', () => {
    const forward = new Map([
      ['a.spec.ts', 3],
      ['b.spec.ts', 3],
      ['c.spec.ts', 3],
    ])
    const backward = new Map([...forward].reverse())

    expect(assignShards(forward, 2).map((shard) => shard.units)).toEqual([
      ['a.spec.ts', 'c.spec.ts'],
      ['b.spec.ts'],
    ])
    expect(assignShards(backward, 2)).toEqual(assignShards(forward, 2))
  })

  it('places every unit exactly once', () => {
    const weights = new Map(
      Array.from({ length: 23 }, (_, i) => [`f${String(i)}.spec.ts`, i % 7]),
    )

    const shards = assignShards(weights, 5)

    expect(shards.flatMap((shard) => shard.units).sort()).toEqual(
      [...weights.keys()].sort(),
    )
  })

  it.each([
    [1, 2, '1 units for 2 shards'],
    [1, 0, '1 units for 0 shards'],
  ])('refuses %i unit(s) for %i shards', (units, n, message) => {
    const weights = new Map(
      Array.from({ length: units }, (_, i) => [`f${String(i)}`, 1]),
    )

    expect(() => assignShards(weights, n)).toThrow(message)
  })
})

describe('unitFilter', () => {
  it('anchors the path under e2e/ and escapes regex characters', () => {
    const filter = new RegExp(unitFilter('dir/a.b(1).spec.ts'))

    expect(unitFilter('a.spec.ts')).toBe('/e2e/a\\.spec\\.ts$')
    expect(filter.test('/repo/e2e/dir/a.b(1).spec.ts')).toBe(true)
    expect(filter.test('/repo/e2e/dir/aXb(1).spec.ts')).toBe(false)
    expect(filter.test('/repo/e2e/xdir/a.b(1).spec.ts')).toBe(false)
    expect(filter.test('/repo/e2e/dir/a.b(1).spec.ts.bak')).toBe(false)
  })

  it('keeps the line of a spec location after the file regex', () => {
    expect(unitFilter('dir/gl.spec.ts:593')).toBe(
      '/e2e/dir/gl\\.spec\\.ts$:593',
    )
  })
})

describe('parseShard', () => {
  it('reads <i>/<n>', () => {
    expect(parseShard('3/10')).toEqual({ index: 3, total: 10 })
  })

  it.each(['0/2', '3/2', '1', 'a/b', '1/2/3'])('rejects %s', (value) => {
    expect(() => parseShard(value)).toThrow('--shard must be <i>/<n>')
  })
})

describe('coverageGaps', () => {
  it('lists missing files, count mismatches and unlisted files', () => {
    const listed = new Map([
      ['a.spec.ts', 2],
      ['b.spec.ts', 1],
      ['c.spec.ts', 3],
    ])
    const reported = new Map([
      ['a.spec.ts', 2],
      ['c.spec.ts', 1],
      ['x.spec.ts', 4],
    ])

    expect(coverageGaps(listed, reported)).toEqual([
      'b.spec.ts: listed 1, reported 0',
      'c.spec.ts: listed 3, reported 1',
      'x.spec.ts: listed 0, reported 4',
    ])
  })
})

describe('main', () => {
  /** @type {string} */
  let dir = ''
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  /** @param {Record<string, unknown>} files */
  function setup(files) {
    dir = mkdtempSync(join(tmpdir(), 'e2e-shard-'))
    for (const [name, value] of Object.entries(files)) {
      writeFileSync(join(dir, name), JSON.stringify(value))
    }
    /** @type {string[]} */
    const lines = []
    return {
      lines,
      io: {
        out: (/** @type {string} */ line) => lines.push(line),
        durationsPath: join(dir, 'durations.json'),
      },
    }
  }

  const listing = report({
    'a.spec.ts': one,
    'b.spec.ts': [[[0]], [[0]]],
    'c.spec.ts': one,
  })

  /** @param {string} shard */
  const pick = (shard) => [
    'pick',
    '--list',
    join(dir, 'list.json'),
    '--shard',
    shard,
  ]

  it('pick prints the test list of one shard', () => {
    const { lines, io } = setup({
      'list.json': listing,
      'durations.json': {
        'a.spec.ts:1': 9,
        'b.spec.ts:1': 2,
        'b.spec.ts:2': 2,
        'c.spec.ts:1': 4,
      },
    })

    const first = main(pick('1/2'), io)
    const firstLines = lines.splice(0)
    const second = main(
      ['pick', '--shard', '2/2', '--list', join(dir, 'list.json')],
      io,
    )

    expect([first, second]).toEqual([0, 0])
    expect(firstLines).toEqual(['a.spec.ts'])
    expect(lines).toEqual(['b.spec.ts', 'c.spec.ts'])
  })

  it('pick spreads the tests of a reader-gl file over shards', () => {
    const { lines, io } = setup({
      'list.json': report({
        'site-reader-gl.spec.ts': [[[0]], [[0]]],
        'a.spec.ts': one,
      }),
      'durations.json': {
        'site-reader-gl.spec.ts:1': 100,
        'site-reader-gl.spec.ts:2': 100,
        'a.spec.ts:1': 2,
      },
    })

    main(pick('2/3'), io)
    const second = lines.splice(0)
    main([...pick('2/3'), '--skip'], io)

    // Equal weights go by name: `… › group › t2` to shard 1, `… › t1` here.
    expect(second).toEqual(['site-reader-gl.spec.ts › t1'])
    expect(lines).toEqual([])
  })

  it('pick --skip names the tests other shards run from a file this shard runs whole', () => {
    const gl = report({ 'site-reader-gl.spec.ts': [[[0]], [[0]]] })
    gl.suites[0].specs[0].title = 'Settings › Hosting'
    const { lines, io } = setup({
      'list.json': gl,
      'durations.json': {
        'site-reader-gl.spec.ts:1': 100,
        'site-reader-gl.spec.ts:2': 50,
      },
    })

    main([...pick('1/2'), '--skip'], io)
    const skip = lines.splice(0)
    main(pick('1/2'), io)

    expect(lines).toEqual(['site-reader-gl.spec.ts'])
    expect(skip).toEqual(['site-reader-gl.spec.ts › group › t2'])
  })

  it('pick reads the committed durations file by default', () => {
    const { lines, io } = setup({
      'list.json': report({
        'zz-unrecorded-a.spec.ts': [[[0], [0]]],
        'zz-unrecorded-b.spec.ts': one,
      }),
    })

    const code = main(pick('2/2'), { out: io.out })

    expect(code).toBe(0)
    expect(lines).toEqual(['zz-unrecorded-b.spec.ts'])
  })

  it('verify passes when the report has every listed test', () => {
    const { lines, io } = setup({
      'list.json': listing,
      'report.json': listing,
    })

    const code = main(
      [
        'verify',
        '--list',
        join(dir, 'list.json'),
        '--report',
        join(dir, 'report.json'),
      ],
      io,
    )

    expect(code).toBe(0)
    expect(lines).toEqual(['e2e shards cover all 3 listed files'])
  })

  it('verify fails and names the file a shard dropped', () => {
    const { lines, io } = setup({
      'list.json': listing,
      'report.json': report({ 'a.spec.ts': one, 'b.spec.ts': [[[0]], [[0]]] }),
    })

    const code = main(
      [
        'verify',
        '--list',
        join(dir, 'list.json'),
        '--report',
        join(dir, 'report.json'),
      ],
      io,
    )

    expect(code).toBe(1)
    expect(lines).toEqual([
      'c.spec.ts: listed 1, reported 0',
      'e2e shards: 1 file(s) differ from the listing',
    ])
  })

  it('record writes the durations file from a report', () => {
    const { lines, io } = setup({
      'report.json': report({
        'b.spec.ts': [[[1500]]],
        'a.spec.ts': [[[200]]],
      }),
    })

    const code = main(['record', '--report', join(dir, 'report.json')], io)

    expect(code).toBe(0)
    expect(lines).toEqual(['wrote 2 locations (2 measured)'])
    expect(readFileSync(io.durationsPath, 'utf8')).toBe(
      '{\n  "a.spec.ts:1": 0.2,\n  "b.spec.ts:1": 1.5\n}\n',
    )
  })

  it('record --log merges the logged durations into the recorded ones', () => {
    const { lines, io } = setup({
      'durations.json': {
        'a.spec.ts:1': 9,
        'kept.spec.ts:1': 3,
        'gone.spec.ts:1': 4,
      },
    })
    writeFileSync(
      join(dir, 'ci.log'),
      'job\tstep\t2026-12-31T00:00:00Z e2e-duration a.spec.ts:5 1.5\n',
    )

    const code = main(['record', '--log', join(dir, 'ci.log')], {
      ...io,
      exists: (file) => file !== 'gone.spec.ts',
    })

    expect(code).toBe(0)
    expect(lines).toEqual(['wrote 2 locations (1 measured)'])
    expect(JSON.parse(readFileSync(io.durationsPath, 'utf8'))).toEqual({
      'a.spec.ts:5': 1.5,
      'kept.spec.ts:1': 3,
    })
  })

  it('record keeps only the records whose spec file is in e2e/ by default', () => {
    const { io } = setup({
      'durations.json': {
        'zz-no-such-file.spec.ts:1': 4,
        'burn-in-smoke.spec.ts:3': 0.1,
      },
      'report.json': report({ 'a.spec.ts': [[[200]]] }),
    })

    main(['record', '--report', join(dir, 'report.json')], io)

    expect(JSON.parse(readFileSync(io.durationsPath, 'utf8'))).toEqual({
      'a.spec.ts:1': 0.2,
      'burn-in-smoke.spec.ts:3': 0.1,
    })
  })

  it('plan prints planned and measured seconds per shard, then the durations', () => {
    const { lines, io } = setup({
      'list.json': listing,
      'durations.json': {
        'a.spec.ts:1': 9,
        'b.spec.ts:1': 2,
        'b.spec.ts:2': 2,
        'c.spec.ts:1': 4,
      },
      'report.json': report({
        'a.spec.ts': [[[3000]]],
        'b.spec.ts': [[[1000]], [[1000]]],
        'c.spec.ts': [[[6000]]],
      }),
    })

    const code = main(
      [
        'plan',
        '--list',
        join(dir, 'list.json'),
        '--report',
        join(dir, 'report.json'),
        '--shards',
        '2',
      ],
      io,
    )

    expect(code).toBe(0)
    expect(lines).toEqual([
      'shard 1/2: planned 9 s, measured 3 s',
      'shard 2/2: planned 8 s, measured 8 s',
      'longest measured 8 s, mean 5.5 s',
      'e2e-duration a.spec.ts:1 3',
      'e2e-duration b.spec.ts:1 1',
      'e2e-duration b.spec.ts:2 1',
      'e2e-duration c.spec.ts:1 6',
    ])
  })

  it('runs as a command and sets the exit code', async () => {
    setup({ 'list.json': listing, 'report.json': listing })
    const argv = process.argv
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    process.argv = [
      argv[0],
      join(process.cwd(), 'scripts/e2e-shard.mjs'),
      'verify',
      '--list',
      join(dir, 'list.json'),
      '--report',
      join(dir, 'report.json'),
    ]

    try {
      vi.resetModules()
      await import('./e2e-shard.mjs')

      expect(log).toHaveBeenCalledWith('e2e shards cover all 3 listed files')
      expect(process.exitCode).toBe(0)
    } finally {
      process.argv = argv
      process.exitCode = undefined
      log.mockRestore()
    }
  })

  it('rejects a missing option value and an unknown command', () => {
    const { io } = setup({})

    expect(() => main(['pick', '--shard'], io)).toThrow(
      'missing --shard <value>',
    )
    expect(() => main(['verify'], io)).toThrow('missing --list <value>')
    expect(() => main(['split'], io)).toThrow(
      'usage: e2e-shard.mjs pick|plan|verify|record (got split)',
    )
  })
})
