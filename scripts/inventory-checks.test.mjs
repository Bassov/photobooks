import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { format } from 'prettier'
import { afterEach, describe, expect, it } from 'vitest'
import {
  aggregate,
  collect,
  defaultIo,
  fileCache,
  jobKey,
  lintRules,
  main,
  minutes,
  parseWorkflow,
  runSide,
  staticChecks,
} from './inventory-checks.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRATCH = path.join(ROOT, '.cache/agent/inventory-checks-test')

const INTEGRATION = [
  'name: integration',
  'on:',
  '  pull_request:',
  'jobs:',
  '  e2e:',
  "    name: 'e2e (${{ matrix.shard }})'",
  '    strategy:',
  '      matrix:',
  '        shard: [1, 2]',
  '  integration:',
  '    needs: e2e',
  '    steps:',
  '      - name: inner',
  '',
].join('\n')
const LINT = 'name: lint\njobs:\n  lint:\n    runs-on: x\n'

function job(name, conclusion = 'success', min = 1, failedSteps = []) {
  return { name, conclusion, minutes: min, failedSteps }
}

function run(workflow, side, createdAt, jobs, { branch, conclusion } = {}) {
  const failed = jobs?.some((j) => j.conclusion === 'failure')
  return {
    workflow,
    side,
    branch: branch ?? (side === 'pr' ? 'feat/a' : 'main'),
    createdAt,
    conclusion: conclusion ?? (failed ? 'failure' : 'success'),
    jobs,
  }
}

describe('parseWorkflow', () => {
  it('reads the workflow name and each job with its display name, lines and matrix', () => {
    expect(
      parseWorkflow('.github/workflows/integration.yml', INTEGRATION),
    ).toEqual({
      file: '.github/workflows/integration.yml',
      name: 'integration',
      lines: 13,
      jobs: [
        {
          id: 'e2e',
          name: 'e2e (${{ matrix.shard }})',
          lines: 5,
          matrix: true,
        },
        { id: 'integration', name: 'integration', lines: 4, matrix: false },
      ],
    })
  })

  it('falls back to the file name and ends a job at the next top-level key', () => {
    const w = parseWorkflow(
      '.github/workflows/x.yaml',
      'jobs:\n  a:\n    runs-on: x\nenv:\n  B: 1\n',
    )

    expect(w.name).toBe('x')
    expect(w.jobs).toEqual([{ id: 'a', name: 'a', lines: 2, matrix: false }])
  })
})

describe('jobKey', () => {
  it.each([
    ['e2e (3/16)', 'integration / e2e'],
    ['ci-comment / ci-comment', 'integration / ci-comment'],
    ['e2e (${{ matrix.shard }})', 'integration / e2e'],
    ['integration', 'integration / integration'],
  ])('keys %j as %j', (name, key) => {
    expect(jobKey('integration', name)).toBe(key)
  })
})

describe('minutes', () => {
  it('measures minutes, and 0 for an unset or reversed span', () => {
    expect(minutes('2026-12-01T10:00:00Z', '2026-12-01T10:01:30Z')).toBe(1.5)
    expect(minutes('0001-01-01T00:00:00Z', '2026-12-01T10:00:00Z')).toBe(0)
    expect(minutes('2026-12-01T10:00:00Z', '2026-12-01T09:00:00Z')).toBe(0)
  })
})

describe('lintRules', () => {
  it('counts rules switched on, letting a later off win', () => {
    const config = [
      { rules: { a: 'error', b: ['warn', {}], c: 2 } },
      [{ rules: { c: 'off' } }, { files: ['x'] }],
      { rules: { d: 0, b: ['off'] } },
    ]

    expect(lintRules(config)).toBe(1)
  })
})

describe('staticChecks', () => {
  it('lists workflows, gates and check scripts with lines and a total', () => {
    const files = {
      '.github/workflows/integration.yml': INTEGRATION,
      '.github/workflows/lint.yml': LINT,
      '.github/README.md': 'x\n',
      'quality/gates.json': JSON.stringify(
        { checks: { core: [{ name: 'lint', argv: ['pnpm', 'lint'] }] } },
        null,
        2,
      ),
      'eslint.config.js': 'a\nb\n',
      'scripts/check-x.mjs': 'a\nb\nc\n',
      'scripts/check-x.test.mjs': 'a\n',
      'scripts/other.mjs': 'a\n',
    }

    const s = staticChecks({
      paths: Object.keys(files),
      readFile: (p) => files[p],
      eslintRules: 7,
    })

    expect(s.workflows.map((w) => w.name)).toEqual(['integration', 'lint'])
    expect(s.gates).toEqual([
      { group: 'core', name: 'lint', argv: 'pnpm lint' },
    ])
    expect(s.scripts).toEqual([
      { path: 'scripts/check-x.mjs', lines: 3, test: false },
      { path: 'scripts/check-x.test.mjs', lines: 1, test: true },
    ])
    expect(s.eslint).toEqual({ file: 'eslint.config.js', lines: 2, rules: 7 })
    expect(s.lines).toEqual({
      workflows: 17,
      eslint: 2,
      gates: 13,
      scripts: 3,
      total: 35,
      scriptTests: 1,
    })
  })

  it('takes a gates file without checks as no gates', () => {
    const files = { 'quality/gates.json': '{}', 'eslint.config.js': '' }

    expect(
      staticChecks({ paths: [], readFile: (p) => files[p], eslintRules: 0 })
        .gates,
    ).toEqual([])
  })
})

describe('runSide', () => {
  it.each([
    [{ event: 'pull_request', headBranch: 'feat/a' }, 'pr'],
    [{ event: 'push', headBranch: 'main' }, 'main'],
    [{ event: 'schedule', headBranch: 'main' }, 'main'],
    [{ event: 'push', headBranch: 'dependabot/x' }, 'other'],
  ])('classifies %j as %s', (r, side) => {
    expect(runSide(r)).toBe(side)
  })
})

describe('aggregate', () => {
  it('splits PR failures into PR-only and ones main also had within 24 h, once per run', () => {
    const runs = [
      run('ci', 'pr', '2026-12-01T10:00:00Z', [
        job('e2e (1/2)', 'failure', 2, ['test']),
        job('e2e (2/2)', 'failure', 3, ['test']),
      ]),
      run('ci', 'main', '2026-12-01T20:00:00Z', [
        job('e2e (1/2)', 'failure', 1),
      ]),
      run(
        'ci',
        'pr',
        '2026-12-05T10:00:00Z',
        [job('e2e (1/2)', 'failure', 1)],
        { branch: 'feat/b' },
      ),
      run(
        'ci',
        'pr',
        '2026-12-05T11:00:00Z',
        [job('lint', 'success', 4), job('comment', 'skipped', 0)],
        { branch: 'feat/b' },
      ),
      run('ci', 'other', '2026-12-05T11:00:00Z', [job('lint', 'failure', 1)], {
        branch: 'dependabot/x',
      }),
    ]

    const { workflows, jobs, perPr } = aggregate(runs)

    expect(workflows).toEqual([
      {
        workflow: 'ci',
        runs: 5,
        viewed: 5,
        minutes: 12,
        prFailures: 2,
        prOnlyFailures: 1,
        mainFailures: 1,
      },
    ])
    expect(jobs).toEqual([
      {
        key: 'ci / e2e',
        jobs: 4,
        sample: 1,
        minutes: 7,
        prFailures: 2,
        prOnlyFailures: 1,
        mainFailures: 1,
        failedSteps: { test: 2 },
      },
      {
        key: 'ci / lint',
        jobs: 2,
        sample: 1,
        minutes: 5,
        prFailures: 0,
        prOnlyFailures: 0,
        mainFailures: 0,
        failedSteps: {},
      },
    ])
    expect(perPr).toEqual({ prs: 2, median: 5, p90: 5, mean: 5 })
  })

  it('scales a sampled workflow by runs / viewed and counts its failures from every run', () => {
    const runs = [
      run('it', 'pr', '2026-12-01T10:00:00Z', [job('e2e (1/2)', 'success', 6)]),
      run('it', 'pr', '2026-12-01T11:00:00Z', null, {
        branch: 'feat/b',
        conclusion: 'failure',
      }),
      run('solo', 'pr', '2026-12-01T12:00:00Z', null, { branch: 'feat/c' }),
    ]

    const { workflows, jobs, perPr } = aggregate(runs)

    expect(workflows).toEqual([
      {
        workflow: 'it',
        runs: 2,
        viewed: 1,
        minutes: 12,
        prFailures: 1,
        prOnlyFailures: 1,
        mainFailures: 0,
      },
      {
        workflow: 'solo',
        runs: 1,
        viewed: 0,
        minutes: 0,
        prFailures: 0,
        prOnlyFailures: 0,
        mainFailures: 0,
      },
    ])
    expect(jobs).toEqual([
      {
        key: 'it / e2e',
        jobs: 1,
        sample: 0.5,
        minutes: 12,
        prFailures: 0,
        prOnlyFailures: 0,
        mainFailures: 0,
        failedSteps: {},
      },
    ])
    expect(perPr).toEqual({ prs: 3, median: 6, p90: 6, mean: 4 })
  })

  it('gives zeros for no runs', () => {
    expect(aggregate([])).toEqual({
      workflows: [],
      jobs: [],
      perPr: { prs: 0, median: 0, p90: 0, mean: 0 },
    })
  })
})

function fakeGh(days, views) {
  const calls = []
  const gh = (args) => {
    calls.push(args.join(' '))
    if (args[1] === 'list')
      return Promise.resolve(JSON.stringify(days[args[3]] ?? []))
    return Promise.resolve(JSON.stringify({ jobs: views[args[2]] }))
  }
  return { gh, calls }
}

const WORKFLOWS = [
  parseWorkflow('.github/workflows/integration.yml', INTEGRATION),
  parseWorkflow('.github/workflows/lint.yml', LINT),
]
const LIST =
  'databaseId,workflowName,headBranch,event,conclusion,status,startedAt,updatedAt,createdAt'

function listed(id, workflowName, conclusion, extra = {}) {
  return {
    databaseId: id,
    workflowName,
    headBranch: 'feat/a',
    event: 'pull_request',
    conclusion,
    status: 'completed',
    startedAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:06:00Z',
    createdAt: '2026-12-02T10:00:00Z',
    ...extra,
  }
}

function viewed(name, conclusion, steps) {
  return {
    name,
    conclusion,
    startedAt: '2026-12-02T10:00:00Z',
    completedAt: '2026-12-02T10:10:00Z',
    steps,
  }
}

describe('collect', () => {
  it('lists runs per day and times a run without a matrix job by the run itself', async () => {
    const days = {
      '2026-12-02': [
        listed(2, 'lint', 'success'),
        listed(3, 'lint', 'failure'),
        listed(4, 'lint', null, { status: 'in_progress' }),
        listed(5, 'Dependabot Updates', 'success'),
      ],
    }
    const { gh, calls } = fakeGh(days, {})

    const got = await collect({
      gh,
      workflows: WORKFLOWS,
      days: 1,
      to: '2026-12-02',
      cache: new Map(),
    })

    expect(calls).toEqual([
      `run list --created 2026-12-02 --limit 1000 --json ${LIST}`,
    ])
    expect(got).toMatchObject({
      listed: 4,
      viewed: 0,
      fetched: 0,
      truncated: [],
    })
    expect(
      got.runs.map((r) => [r.workflow, r.side, r.conclusion, r.jobs]),
    ).toEqual([
      ['lint', 'pr', 'success', [job('lint', 'success', 6, [])]],
      ['lint', 'pr', 'failure', [job('lint', 'failure', 6, [])]],
    ])
  })

  it('reads a day at the list cap again as two half days, and marks it truncated only if a half is capped too', async () => {
    const capped = (from) =>
      Array.from({ length: 1000 }, (_, i) =>
        listed(from + i, 'other', 'success'),
      )
    const days = {
      '2026-12-02': capped(0),
      '2026-12-02T00:00:00Z..2026-12-02T11:59:59Z': [
        listed(1, 'lint', 'success'),
      ],
      '2026-12-02T12:00:00Z..2026-12-02T23:59:59Z': [
        listed(2, 'lint', 'success'),
      ],
      '2026-12-01': capped(0),
      '2026-12-01T00:00:00Z..2026-12-01T11:59:59Z': capped(5000),
    }
    const { gh, calls } = fakeGh(days, {})

    const got = await collect({
      gh,
      workflows: WORKFLOWS,
      days: 2,
      to: '2026-12-02',
      cache: new Map(),
    })

    expect(calls.map((c) => c.split(' ')[3])).toEqual([
      '2026-12-02',
      '2026-12-02T00:00:00Z..2026-12-02T11:59:59Z',
      '2026-12-02T12:00:00Z..2026-12-02T23:59:59Z',
      '2026-12-01',
      '2026-12-01T00:00:00Z..2026-12-01T11:59:59Z',
      '2026-12-01T12:00:00Z..2026-12-01T23:59:59Z',
    ])
    expect(got.listed).toBe(1002)
    expect(got.truncated).toEqual(['2026-12-01'])
    expect(got.runs).toHaveLength(2)
  })

  it('views matrix runs from the cache first, then failed ones, up to maxViews', async () => {
    const days = {
      '2026-12-02': [
        listed(10, 'integration', 'success'),
        listed(11, 'integration', 'failure'),
        listed(12, 'integration', 'success'),
        listed(13, 'integration', 'success'),
      ],
    }
    const views = {
      10: [],
      11: [
        viewed('e2e (1/2)', 'failure', [
          { name: 'test', conclusion: 'failure' },
          { name: 'setup', conclusion: 'success' },
        ]),
      ],
      12: [viewed('e2e (1/2)', 'success')],
    }
    const { gh, calls } = fakeGh(days, views)
    const cache = new Map([[13, [job('e2e (2/2)', 'success', 4)]]])

    const got = await collect({
      gh,
      workflows: WORKFLOWS,
      days: 1,
      to: '2026-12-02',
      cache,
      maxViews: 2,
    })

    expect(calls.slice(1)).toEqual([
      'run view 11 --json jobs',
      'run view 10 --json jobs',
    ])
    expect(got).toMatchObject({ viewed: 3, fetched: 2 })
    expect(got.runs.map((r) => r.jobs)).toEqual([
      [],
      [job('e2e (1/2)', 'failure', 10, ['test'])],
      null,
      [job('e2e (2/2)', 'success', 4)],
    ])
    expect(cache.get(11)).toEqual([job('e2e (1/2)', 'failure', 10, ['test'])])
  })
})

describe('fileCache', () => {
  afterEach(() => {
    fs.rmSync(SCRATCH, { recursive: true, force: true })
  })

  it('round-trips a value by id and misses an unknown id', () => {
    const cache = fileCache(SCRATCH)

    cache.set(7, [job('a')])

    expect(cache.get(7)).toEqual([job('a')])
    expect(cache.get(8)).toBeUndefined()
  })
})

function memoryIo(files, gh) {
  const written = {}
  return {
    written,
    io: {
      listFiles: () => Promise.resolve(Object.keys(files)),
      readFile: (p) => written[p] ?? files[p],
      writeFile: (p, text) => {
        written[p] = text
      },
      loadEslint: () => Promise.resolve([{ rules: { a: 'error' } }]),
      gh,
      cache: new Map(),
      today: () => '2026-12-03',
    },
  }
}

const SNAPSHOT = {
  ci: {
    window: { from: '2026-11-05', to: '2026-12-02', days: 28 },
    runs: 3,
    viewed: 1,
    truncated: ['2026-12-01'],
    workflows: [
      {
        workflow: 'ci',
        runs: 3,
        viewed: 1,
        minutes: 10,
        prFailures: 1,
        prOnlyFailures: 1,
        mainFailures: 0,
      },
    ],
    jobs: [
      {
        key: 'ci / e2e',
        jobs: 2,
        sample: 0.5,
        minutes: 9,
        prFailures: 1,
        prOnlyFailures: 1,
        mainFailures: 0,
        failedSteps: {},
      },
      {
        key: 'ci / lint',
        jobs: 1,
        sample: 1,
        minutes: 1,
        prFailures: 0,
        prOnlyFailures: 0,
        mainFailures: 0,
        failedSteps: {},
      },
    ],
    perPr: { prs: 1, median: 10, p90: 10, mean: 10 },
  },
}

function repoFiles() {
  return {
    '.github/workflows/lint.yml': LINT,
    'quality/gates.json': '{"checks":{}}',
    'eslint.config.js': 'x\n',
    'quality/budgets.json': JSON.stringify({
      checkLines: { maxLines: 100 },
      ciMinutesPerPr: { max: 20 },
    }),
    'quality/checks-inventory.json': JSON.stringify(SNAPSHOT),
  }
}

describe('main', () => {
  it('prints the static checks, the CI tables from the snapshot and the budgets', async () => {
    const out = []
    const { io } = memoryIo(repoFiles())

    expect(await main({ argv: [], log: (s) => out.push(s), io })).toBe(0)

    const text = out.join('\n')
    expect(text).toMatch(/\.github\/workflows\/lint\.yml\s+lint\s+4/)
    expect(text).toContain('eslint rules on: 1 in eslint.config.js')
    expect(text).toContain(
      'check lines: 6 = workflows 4 + eslint 1 + gates.json 1 + scripts/check-* 0 (their tests 0)',
    )
    expect(text).toContain(
      'CI 2026-11-05..2026-12-02: 3 completed runs, 1 matrix runs viewed; days at the 1000-run cap: 2026-12-01',
    )
    expect(text).toMatch(/^ci\s+3\s+1\s+10\s+1\s+1\s+0$/m)
    expect(text).toMatch(
      /0 PR-only catches \(deletion candidates\):\njob\s+runs[^\n]*\n-[^\n]*\nci \/ lint\s+1\s+1\s+1\s+0\s+0\s+0$/m,
    )
    expect(text).toContain(
      'CI minutes per PR: median 10, p90 10, mean 10 over 1 PR branches',
    )
    expect(text).toContain('budget check lines: 6 / 100')
    expect(text).toContain('budget CI minutes per PR (median): 10 / 20')
  })

  it('--refresh collects up to yesterday over --days and writes the snapshot it prints', async () => {
    const out = []
    const { gh, calls } = fakeGh(
      {
        '2026-12-02': [
          listed(2, 'lint', 'success'),
          listed(3, 'integration', 'success'),
          listed(4, 'integration', 'success'),
        ],
      },
      { 3: [viewed('e2e (1/2)', 'success')] },
    )
    const files = {
      ...repoFiles(),
      '.github/workflows/integration.yml': INTEGRATION,
      'quality/budgets.json': '{}',
    }
    const { io, written } = memoryIo(files, gh)

    await main({
      argv: ['--refresh', '--days', '2', '--max-views', '1'],
      log: (s) => out.push(s),
      io,
    })

    expect(calls.map((c) => c.split(' ').slice(0, 4).join(' '))).toEqual([
      'run list --created 2026-12-02',
      'run list --created 2026-12-01',
      'run view 3 --json',
    ])
    const text = written['quality/checks-inventory.json']
    expect(text).toBe(await format(text, { parser: 'json' }))
    const snap = JSON.parse(text)
    expect(snap.ci.window).toEqual({
      from: '2026-12-01',
      to: '2026-12-02',
      days: 2,
    })
    expect(snap.ci.jobs.map((j) => [j.key, j.minutes, j.sample])).toEqual([
      ['integration / e2e', 20, 0.5],
      ['lint / lint', 6, 1],
    ])
    expect(out.join('\n')).toContain(
      'CI 2026-12-01..2026-12-02: 3 completed runs, 1 matrix runs viewed\n',
    )
    expect(out.join('\n')).not.toContain('budget')
  })

  it('takes --to for the window end', async () => {
    const { gh, calls } = fakeGh({}, {})
    const { io } = memoryIo(repoFiles(), gh)

    await main({
      argv: ['--refresh', '--days', '1', '--to', '2026-11-30'],
      log: () => undefined,
      io,
    })

    expect(calls).toEqual([
      `run list --created 2026-11-30 --limit 1000 --json ${LIST}`,
    ])
  })
})

describe('defaultIo', () => {
  it(
    'reads the repo: tracked files, the lint config, gh and today',
    { timeout: 120_000 },
    async () => {
      const io = defaultIo(ROOT)

      expect(await io.listFiles()).toContain('eslint.config.js')
      expect(lintRules(await io.loadEslint())).toBeGreaterThan(10)
      expect(io.readFile('quality/gates.json')).toContain('"checks"')
      expect(io.today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      await expect(io.gh(['--definitely-not-a-flag'])).rejects.toThrow()
    },
  )

  it('writes a file under the root', () => {
    const io = defaultIo(ROOT)
    fs.mkdirSync(SCRATCH, { recursive: true })

    io.writeFile('.cache/agent/inventory-checks-test/out.txt', 'hi')

    expect(fs.readFileSync(path.join(SCRATCH, 'out.txt'), 'utf8')).toBe('hi')
    fs.rmSync(SCRATCH, { recursive: true, force: true })
  })
})
