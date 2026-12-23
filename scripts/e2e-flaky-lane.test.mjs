import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  editedQuarantined,
  flakyGateVerdict,
  formatSummary,
  main,
  specOutcomes,
  splitPaths,
} from './e2e-flaky-lane.mjs'

const FAKE = 'e2e/fake-quarantined.spec.ts'
const OTHER = 'e2e/kit/other.spec.ts'

/** Playwright JSON report: one top-level suite per file, `file` rootDir-relative. */
const report = (root, files) => ({
  config: { rootDir: path.join(root, 'e2e') },
  suites: Object.entries(files).map(([file, statuses]) => ({
    file,
    specs: [],
    suites: [
      {
        title: 'describe',
        specs: statuses.map((status) => ({ tests: [{ status }] })),
      },
    ],
  })),
})

let dir
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-flaky-lane-'))
})
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

/** Run the CLI in-process; returns exit code + collected log lines. */
const run = (argv, extra = {}) => {
  const lines = []
  const code = main(argv, {
    cwd: dir,
    env: {},
    log: (line) => lines.push(line),
    ...extra,
  })
  return { code, out: lines.join('\n') }
}

describe('editedQuarantined', () => {
  it('keeps only quarantined specs the PR changes', () => {
    expect(
      editedQuarantined(
        [FAKE, OTHER],
        ['src/a.ts', `./${FAKE}`, 'e2e/x.spec.ts'],
      ),
    ).toEqual([FAKE])
  })

  it('is empty when no quarantined spec is touched', () => {
    expect(editedQuarantined([FAKE], ['src/a.ts'])).toEqual([])
    expect(editedQuarantined([], [FAKE])).toEqual([])
  })
})

describe('splitPaths', () => {
  it('splits on any whitespace and drops blanks', () => {
    expect(splitPaths(` ${FAKE}\n\n${OTHER} \n`)).toEqual([FAKE, OTHER])
    expect(splitPaths('')).toEqual([])
  })
})

describe('specOutcomes', () => {
  it('tallies passed and failed runs per spec file', () => {
    const rows = specOutcomes(
      report(dir, {
        'fake-quarantined.spec.ts': ['expected', 'unexpected', 'expected'],
        'kit/other.spec.ts': ['expected', 'skipped'],
      }),
      [FAKE, OTHER],
      dir,
    )
    expect(rows).toEqual([
      { spec: FAKE, passed: 2, failed: 1, result: 'fail' },
      { spec: OTHER, passed: 1, failed: 0, result: 'pass' },
    ])
  })

  it('counts a pass on retry (flaky status) as a failed run', () => {
    const [row] = specOutcomes(
      report(dir, { 'fake-quarantined.spec.ts': ['flaky'] }),
      [FAKE],
      dir,
    )
    expect(row).toEqual({ spec: FAKE, passed: 0, failed: 1, result: 'fail' })
  })

  it('marks specs absent from the report (or no report) as missing', () => {
    expect(specOutcomes(report(dir, {}), [FAKE], dir)).toEqual([
      { spec: FAKE, passed: 0, failed: 0, result: 'missing' },
    ])
    expect(specOutcomes(null, [FAKE], dir)[0]?.result).toBe('missing')
  })

  it('falls back to <cwd>/e2e when the report has no rootDir', () => {
    const { config: _config, ...bare } = report(dir, {
      'fake-quarantined.spec.ts': ['expected'],
    })
    expect(specOutcomes(bare, [FAKE], dir)[0]?.result).toBe('pass')
  })
})

describe('formatSummary', () => {
  it('renders one row per spec and flags edited specs as blocking', () => {
    const md = formatSummary(
      'Quarantined',
      [
        { spec: FAKE, passed: 0, failed: 1, result: 'fail' },
        { spec: OTHER, passed: 1, failed: 0, result: 'pass' },
      ],
      [FAKE],
    )
    expect(md).toContain('### Quarantined')
    expect(md).toContain('| Spec | Passed | Failed | Result | Blocking |')
    expect(md).toContain(
      `| \`${FAKE}\` | 0 | 1 | fail | yes (edited in this PR) |`,
    )
    expect(md).toContain(`| \`${OTHER}\` | 1 | 0 | pass | no |`)
  })
})

describe('flakyGateVerdict', () => {
  it('leaves integration green when a non-edited quarantined spec fails', () => {
    expect(
      flakyGateVerdict({
        resolveResult: 'success',
        flakyResult: 'failure',
        editedCount: 0,
      }),
    ).toEqual({
      ok: true,
      message:
        'e2e-flaky result=failure (report only: no quarantined spec edited)',
    })
  })

  it('blocks integration when the PR edits the failing quarantined spec', () => {
    const verdict = flakyGateVerdict({
      resolveResult: 'success',
      flakyResult: 'failure',
      editedCount: 1,
    })
    expect(verdict.ok).toBe(false)
    expect(verdict.message).toBe(
      'e2e-flaky job result=failure (need success: this PR edits 1 quarantined spec(s))',
    )
  })

  it('passes an edited quarantined spec proven green', () => {
    expect(
      flakyGateVerdict({
        resolveResult: 'success',
        flakyResult: 'success',
        editedCount: 2,
      }).ok,
    ).toBe(true)
  })

  it('blocks when the list cannot be resolved', () => {
    expect(
      flakyGateVerdict({
        resolveResult: 'failure',
        flakyResult: 'skipped',
        editedCount: 0,
      }),
    ).toEqual({
      ok: false,
      message: 'e2e-flaky-resolve job result=failure (need success)',
    })
  })
})

describe('main', () => {
  it('resolve writes the list, edited specs and repeat count', () => {
    const changed = path.join(dir, 'changed.txt')
    const output = path.join(dir, 'out.txt')
    fs.writeFileSync(changed, `src/a.ts\n${FAKE}\n`)
    const { code, out } = run(['resolve', '--changed', changed], {
      env: { GITHUB_OUTPUT: output },
      loadFlaky: () => [FAKE, OTHER],
      loadRepeat: () => 10,
    })
    expect(code).toBe(0)
    expect(out).toBe(`@flaky list count=2 edited=1 (${FAKE})`)
    expect(fs.readFileSync(output, 'utf8')).toBe(
      [
        'has_targets=true',
        'count=2',
        `specs=${FAKE} ${OTHER}`,
        `edited=${FAKE}`,
        'edited_count=1',
        'repeat=10',
        '',
      ].join('\n'),
    )
  })

  it('resolve reads the real gates (count from quality/gates.json) without a changed file', () => {
    const root = path.resolve(import.meta.dirname, '..')
    // the list is whatever main quarantines today: a quarantine PR adds an entry and must still pass
    const gates = JSON.parse(
      fs.readFileSync(path.join(root, 'quality/gates.json'), 'utf8'),
    )
    const want = gates.e2e.flakySpecs.length
    const { code, out } = run(['resolve'], { cwd: root })
    expect(code).toBe(0)
    expect(out).toBe(`@flaky list count=${String(want)} edited=0`)
  })

  it('report appends the table to the step summary and never fails', () => {
    const results = path.join(dir, 'results.json')
    const summary = path.join(dir, 'summary.md')
    fs.writeFileSync(
      results,
      JSON.stringify(
        report(dir, { 'fake-quarantined.spec.ts': ['unexpected'] }),
      ),
    )
    const { code } = run(
      [
        'report',
        '--results',
        results,
        '--specs',
        FAKE,
        '--title',
        'Quarantined',
      ],
      { env: { GITHUB_STEP_SUMMARY: summary } },
    )
    expect(code).toBe(0)
    expect(fs.readFileSync(summary, 'utf8')).toContain(
      `| \`${FAKE}\` | 0 | 1 | fail | no |`,
    )
  })

  it('report without a results file lists specs as missing', () => {
    const { code, out } = run([
      'report',
      '--results',
      path.join(dir, 'absent.json'),
      '--specs',
      FAKE,
      '--edited',
      FAKE,
    ])
    expect(code).toBe(0)
    expect(out).toContain(
      `| \`${FAKE}\` | 0 | 0 | missing | yes (edited in this PR) |`,
    )
  })

  it('gate exits 0 for a report-only failure and 1 for an edited one', () => {
    const base = ['gate', '--resolve-result', 'success', '--result', 'failure']
    expect(run([...base, '--edited-count', '0']).code).toBe(0)
    const blocked = run([...base, '--edited-count', '1'])
    expect(blocked.code).toBe(1)
    expect(blocked.out).toContain('need success: this PR edits 1')
  })

  it('gate treats a missing edited count as zero', () => {
    expect(
      run(['gate', '--resolve-result', 'success', '--result', 'skipped']).code,
    ).toBe(0)
  })

  it('prints usage and exits 2 on an unknown command', () => {
    expect(run(['nope'])).toEqual({
      code: 2,
      out: 'usage: e2e-flaky-lane.mjs resolve|report|gate [options]',
    })
  })
})
