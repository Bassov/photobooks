import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const spawn = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', () => ({ spawnSync: spawn }))

const { RUNS, ciCores, frameNotes, main, runCommand, summary } =
  await import('./perf-ci-like.mjs')

const PERF_YML = fs.readFileSync(
  path.join(import.meta.dirname, '..', '.github/workflows/perf.yml'),
  'utf8',
)

const body = (note) => Buffer.from(JSON.stringify({ note })).toString('base64')

function report(status, notes = ['kit wheel run: median frame 17.0 ms']) {
  return {
    suites: [
      {
        title: 'kit-shelf-frames.spec.ts',
        suites: [
          {
            title: 'kit shelf frame-budget gates',
            specs: [
              {
                title: 'P1',
                tests: [
                  {
                    results: [
                      {
                        status,
                        errors: [],
                        attachments: [
                          ...notes.map((n) => ({
                            name: 'perf-frames.json',
                            body: body(n),
                          })),
                          { name: 'trace', path: '/x/trace.zip' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  }
}

describe('ciCores', () => {
  it('reads the perf job runner from perf.yml', () => {
    expect(ciCores(PERF_YML, undefined)).toEqual({
      cores: 4,
      label: 'ubuntu-latest',
    })
  })

  it('takes PERF_CI_CORES over the workflow', () => {
    expect(ciCores(PERF_YML, '2')).toEqual({
      cores: 2,
      label: 'PERF_CI_CORES=2',
    })
    expect(() => ciCores(PERF_YML, '0')).toThrow(/positive integer/)
    expect(() => ciCores(PERF_YML, 'two')).toThrow(/positive integer/)
  })

  it('refuses a runner it cannot size and a job with no runs-on', () => {
    const big = PERF_YML.replace(
      'runs-on: ubuntu-latest',
      'runs-on: ubuntu-latest-8-cores',
    )
    expect(() => ciCores(big, undefined)).toThrow(/core count unknown/)
    expect(() => ciCores('jobs:\n  other:\n    runs-on: x\n', '')).toThrow(
      /no runs-on/,
    )
  })
})

describe('runCommand', () => {
  it('pins the CI lane run of one spec to the cores', () => {
    expect(runCommand('e2e/a.spec.ts', 4, 2)).toEqual({
      argv: [
        'taskset',
        '-c',
        '0-3',
        'pnpm',
        'test:e2e',
        'e2e/a.spec.ts',
        '-g',
        'frame-budget gates',
      ],
      env: {
        CI: '1',
        E2E_LANE: 'perf',
        E2E_COVERAGE: '0',
        PLAYWRIGHT_JSON_OUTPUT_NAME: '.cache/agent/perf-ci-like/run-2.json',
      },
    })
  })
})

describe('frameNotes and summary', () => {
  it('lists each test result with its perf-frames notes', () => {
    expect(frameNotes(report('passed', ['a', 'b']))).toEqual([
      {
        key: 'kit-shelf-frames.spec.ts › kit shelf frame-budget gates › P1',
        status: 'passed',
        notes: ['a', 'b'],
      },
    ])
    expect(frameNotes({})).toEqual([])
  })

  it('passes three green runs', () => {
    const out = summary(
      [report('passed'), report('passed'), report('passed')],
      { cores: 4, label: 'ubuntu-latest' },
    )
    expect(out.pass).toBe(true)
    expect(out.lines[0]).toBe('perf:ci-like on 4 cores (ubuntu-latest), 3 runs')
    expect(out.lines).toContain('  kit wheel run: median frame 17.0 ms')
    expect(out.lines.at(-1)).toBe('perf:ci-like ok')
  })

  it('tolerates one failed run as the lane does, and is red on two or a missing report', () => {
    const pin = { cores: 4, label: 'x' }
    const one = summary(
      [report('failed'), report('passed'), report('passed')],
      pin,
    )
    expect(one.pass).toBe(true)
    expect(one.lines.some((l) => l.startsWith('note: '))).toBe(true)
    const two = summary(
      [report('failed'), report('timedOut'), report('passed')],
      pin,
    )
    expect(two.pass).toBe(false)
    expect(two.lines.some((l) => l.startsWith('red: '))).toBe(true)
    const missing = summary([report('passed'), null, report('passed')], pin)
    expect(missing.pass).toBe(false)
    expect(missing.lines).toContain('run 2: no report')
    expect(missing.lines).toContain('red: a run wrote no report')
    expect(missing.lines.at(-1)).toBe('perf:ci-like RED')
  })
})

describe('main', () => {
  const dirs = []
  afterEach(() => {
    spawn.mockReset()
    vi.restoreAllMocks()
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true })
  })

  function repo() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-ci-like-'))
    dirs.push(dir)
    fs.mkdirSync(path.join(dir, '.github/workflows'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.github/workflows/perf.yml'), PERF_YML)
    return dir
  }

  it('needs a spec', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(main([])).toBe(2)
  })

  it('runs the spec three times pinned and prints the summary', () => {
    const dir = repo()
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    spawn.mockImplementation((cmd, args, opts) => {
      const out = path.join(dir, opts.env.PLAYWRIGHT_JSON_OUTPUT_NAME)
      fs.writeFileSync(out, JSON.stringify(report('passed')))
      return { stdout: `${cmd} ${args.join(' ')}\n`, stderr: '' }
    })
    expect(main(['e2e/kit-shelf-frames.spec.ts'], dir)).toBe(0)
    expect(spawn).toHaveBeenCalledTimes(RUNS)
    expect(spawn.mock.calls[0]?.slice(0, 2)).toEqual([
      'taskset',
      [
        '-c',
        '0-3',
        'pnpm',
        'test:e2e',
        'e2e/kit-shelf-frames.spec.ts',
        '-g',
        'frame-budget gates',
      ],
    ])
    expect(
      fs.readFileSync(
        path.join(dir, '.cache/agent/perf-ci-like/run-1.log'),
        'utf8',
      ),
    ).toContain('taskset -c 0-3')
    expect(log).toHaveBeenCalledWith('perf:ci-like ok')
  })

  it('is red when a run writes no report, and throws when taskset cannot start', () => {
    const dir = repo()
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    spawn.mockReturnValue({ stdout: undefined, stderr: undefined })
    expect(main(['e2e/a.spec.ts'], dir)).toBe(1)
    spawn.mockReturnValue({ error: new Error('spawn taskset ENOENT') })
    expect(() => main(['e2e/a.spec.ts'], dir)).toThrow(/ENOENT/)
  })
})
