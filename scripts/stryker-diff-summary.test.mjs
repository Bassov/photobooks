import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FAIL_HINT,
  LOG,
  REPORT,
  SLOW_HINT,
  initialRunLines,
  main,
  relativeFile,
  summaryLines,
  tailLines,
  timedOutMs,
} from './stryker-diff-summary.mjs'

const ROOT = '/repo'
const HEAD_FAIL = `stryker-diff: FAIL, exit 1 (full log: ${LOG})`
const HEAD_OK = `stryker-diff: OK (full log: ${LOG})`

/**
 * @param {string} status
 * @param {number} line
 * @param {string} [mutatorName]
 */
function mutant(status, line, mutatorName = 'ConditionalExpression') {
  return { status, mutatorName, location: { start: { line, column: 1 } } }
}

/** Fixture 1: every mutant killed or timed out. */
const PASSING_REPORT = {
  files: {
    'src/core/a.ts': {
      mutants: [
        mutant('Killed', 3),
        mutant('Killed', 4),
        mutant('Timeout', 9),
        mutant('Ignored', 12),
      ],
    },
  },
}

/** Fixture 2: survivors and NoCoverage, one key absolute. */
const SURVIVOR_REPORT = {
  files: {
    '/repo/src/project/bookStore.ts': {
      mutants: [
        mutant('Killed', 10),
        mutant('Survived', 42, 'BooleanLiteral'),
        mutant('Killed', 11),
        mutant('NoCoverage', 7, 'BlockStatement'),
      ],
    },
    'src/core/a.ts': {
      mutants: [
        mutant('Survived', 5),
        mutant('Killed', 6),
        mutant('Killed', 8),
      ],
    },
  },
}

/** Fixture 3: Stryker's log of an initial run whose test timed out. */
const TIMED_OUT_LOG = [
  '\u001b[32mOK\u001b[39m typecheck',
  'Stryker mutate (1 range(s) / 1 file(s)):',
  'src/project/session/editJournalSession.ts:10-30',
  '12:00:01 (4242) INFO DryRunExecutor Starting initial test run (vitest test runner with "perTest" coverage analysis). This may take a while.',
  '12:04:10 (4242) \u001b[31mERROR\u001b[39m DryRunExecutor One or more tests failed in the initial test run:',
  '\tsrc/project/session/editJournalSession.test.ts > editJournalSession > replays the journal after a reload',
  '\t\tError: Test timed out in 5000ms.',
  'If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".',
  '12:04:10 (4242) ERROR Stryker There were failed tests in the initial test run.',
  '',
].join('\n')

describe('summaryLines', () => {
  it('fixture 1: a passing report prints the score at or over the break', () => {
    expect(
      summaryLines({
        gateExit: 0,
        report: PASSING_REPORT,
        log: 'Stryker mutate (1 range(s) / 1 file(s)):\nsrc/core/a.ts:1-20\n',
        breakAt: 85,
        root: ROOT,
      }),
    ).toEqual([
      HEAD_OK,
      'score 100.00% >= break 85 (detected 3, survived 0, NoCoverage 0)',
      'NoCoverage 0 (allowed 0)',
    ])
  })

  it('fixture 2: survivors and NoCoverage print by file:line, sorted', () => {
    expect(
      summaryLines({
        gateExit: 1,
        report: SURVIVOR_REPORT,
        log: null,
        breakAt: 85,
        root: ROOT,
      }),
    ).toEqual([
      HEAD_FAIL,
      'score 57.14% < break 85 (detected 4, survived 2, NoCoverage 1)',
      'NoCoverage 1 (allowed 0): a test must reach each line below',
      'src/core/a.ts:5 ConditionalExpression Survived',
      'src/project/bookStore.ts:7 BlockStatement NoCoverage',
      'src/project/bookStore.ts:42 BooleanLiteral Survived',
    ])
  })

  it('fixture 3: a timed-out initial run prints the test, the time and the hint', () => {
    expect(
      summaryLines({
        gateExit: 1,
        report: null,
        log: TIMED_OUT_LOG,
        breakAt: 85,
        root: ROOT,
      }),
    ).toEqual([
      HEAD_FAIL,
      'initial test run failed: 1 test(s), no mutant was run',
      'test: src/project/session/editJournalSession.test.ts > editJournalSession > replays the journal after a reload',
      '  timed out in 5000 ms',
      SLOW_HINT,
    ])
  })

  it('prefers the log over a stale report when the initial run failed', () => {
    const lines = summaryLines({
      gateExit: 1,
      report: SURVIVOR_REPORT,
      log: TIMED_OUT_LOG,
      breakAt: 85,
      root: ROOT,
    })
    expect(lines[1]).toBe(
      'initial test run failed: 1 test(s), no mutant was run',
    )
  })

  it('caps the mutant list at 10 and the output at 15 lines', () => {
    const many = Array.from({ length: 30 }, (_, i) => mutant('Survived', i + 1))
    const lines = summaryLines({
      gateExit: 1,
      report: { files: { 'src/core/b.ts': { mutants: many } } },
      log: null,
      breakAt: 85,
      root: ROOT,
    })
    expect(lines).toHaveLength(14)
    expect(lines[1]).toBe(
      'score 0.00% < break 85 (detected 0, survived 30, NoCoverage 0)',
    )
    expect(lines[3]).toBe('src/core/b.ts:1 ConditionalExpression Survived')
    expect(lines[12]).toBe('src/core/b.ts:10 ConditionalExpression Survived')
    expect(lines[13]).toBe(
      `… +20 more: grep '"Survived"\\|"NoCoverage"' ${REPORT}`,
    )
  })

  it('says n/a when no mutant is scored, and fills in missing fields', () => {
    expect(
      summaryLines({
        gateExit: null,
        report: {
          files: {
            'src/c.ts': {
              mutants: [{ status: 'Survived' }, { status: 'CompileError' }],
            },
            'src/d.ts': {},
            'src/e.ts': { mutants: [{}] },
          },
        },
        log: null,
        breakAt: 85,
        root: ROOT,
      }).slice(0, 4),
    ).toEqual([
      `stryker-diff summary (full log: ${LOG})`,
      'score 0.00% < break 85 (detected 0, survived 1, NoCoverage 0)',
      'NoCoverage 0 (allowed 0)',
      'src/c.ts:0 ? Survived',
    ])
    expect(
      summaryLines({
        gateExit: 0,
        report: {},
        log: null,
        breakAt: 85,
        root: ROOT,
      })[1],
    ).toBe('score n/a: no scored mutant (detected 0, survived 0, NoCoverage 0)')
  })

  it('without report or initial-run failure prints the end of the log', () => {
    expect(
      summaryLines({
        gateExit: 0,
        report: null,
        log: 'a\n\nNo mutable src files changed vs origin/main; skipping Stryker.\n',
        breakAt: 85,
        root: ROOT,
      }),
    ).toEqual([
      HEAD_OK,
      `no mutation report at ${REPORT}; log ends:`,
      'a',
      'No mutable src files changed vs origin/main; skipping Stryker.',
    ])
    expect(
      summaryLines({
        gateExit: 2,
        report: null,
        log: null,
        breakAt: 85,
        root: ROOT,
      }),
    ).toEqual([
      `stryker-diff: FAIL, exit 2 (full log: ${LOG})`,
      `no mutation report at ${REPORT} and no log at ${LOG}`,
    ])
  })
})

describe('initialRunLines', () => {
  it('prints the first failing assertion and the plain hint', () => {
    const log = [
      '12:00:01 (1) ERROR DryRunExecutor One or more tests failed in the initial test run:',
      '\ta.test.ts > adds',
      '',
      '\t\tAssertionError: expected 1 to be 2 // Object.is equality',
      '\t\t- Expected',
    ].join('\n')
    expect(initialRunLines(log)).toEqual([
      'initial test run failed: 1 test(s), no mutant was run',
      'test: a.test.ts > adds',
      '  AssertionError: expected 1 to be 2 // Object.is equality',
      FAIL_HINT,
    ])
  })

  it('lists at most 3 failed tests and clips long lines', () => {
    const names = ['t1', 't2', 't3', 't4'].flatMap((n) => [
      `\t${n}`,
      '\t\tboom',
    ])
    const long = `\t${'x'.repeat(300)}`
    const lines = initialRunLines(
      [
        'One or more tests failed in the initial test run:',
        long,
        '\t\tTest timed out in 20 ms',
        ...names,
      ].join('\n'),
    )
    expect(lines).toEqual([
      'initial test run failed: 5 test(s), no mutant was run',
      `test: ${'x'.repeat(193)}…`,
      '  timed out in 20 ms',
      'test: t1',
      '  boom',
      'test: t2',
      '  boom',
      `… +2 more in ${LOG}`,
      SLOW_HINT,
    ])
    expect(lines?.[1]).toHaveLength(200)
  })

  it('reads an initial-run error and a dry-run timeout', () => {
    expect(
      initialRunLines(
        'x ERROR One or more tests resulted in an error:\n\tSyntaxError: bad\n',
      ),
    ).toEqual(['initial test run error: SyntaxError: bad', FAIL_HINT])
    expect(
      initialRunLines('x ERROR One or more tests resulted in an error:'),
    ).toEqual(['initial test run error: ', FAIL_HINT])
    expect(
      initialRunLines('12:00:00 (1) ERROR Initial test run timed out!'),
    ).toEqual([
      'initial test run timed out (dryRunTimeoutMinutes in stryker.config.mjs)',
      SLOW_HINT,
    ])
    expect(initialRunLines('all good')).toBeNull()
  })
})

describe('helpers', () => {
  it('timedOutMs reads the vitest timeout', () => {
    expect(timedOutMs('Error: Test timed out in 5000ms.')).toBe(5000)
    expect(timedOutMs('Hook TIMED OUT IN 30 ms')).toBe(30)
    expect(timedOutMs('expected 1')).toBeNull()
  })

  it('tailLines keeps the last non-blank lines without colour', () => {
    expect(tailLines('a\n\u001b[31mb\u001b[39m  \n\n c\n', 2)).toEqual([
      'b',
      ' c',
    ])
  })

  it('relativeFile makes report keys repo-relative', () => {
    expect(relativeFile('/repo/src/a.ts', '/repo')).toBe('src/a.ts')
    expect(relativeFile('src/a.ts', '/repo')).toBe('src/a.ts')
  })
})

describe('main', () => {
  /** @type {string[]} */
  const dirs = []
  afterEach(() => {
    for (const dir of dirs.splice(0))
      fs.rmSync(dir, { recursive: true, force: true })
  })

  /** @param {Record<string, string>} files */
  function tree(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stryker-summary-'))
    dirs.push(dir)
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
      fs.writeFileSync(path.join(dir, rel), text)
    }
    return dir
  }

  /** @param {string[]} argv @param {string} root */
  function run(argv, root) {
    let out = ''
    const code = main(argv, { root, write: (t) => (out += t) })
    return { code, out }
  }

  const gates = JSON.stringify({ stryker: { diffThresholds: { break: 85 } } })

  it('prints the report against the break from quality/gates.json and keeps the gate exit', () => {
    const root = tree({
      'quality/gates.json': gates,
      [REPORT]: JSON.stringify(SURVIVOR_REPORT),
    })
    const { code, out } = run(['--gate-exit', '1'], root)
    expect(code).toBe(1)
    expect(out.split('\n')).toHaveLength(6 + 1)
    expect(out).toContain('src/core/a.ts:5 ConditionalExpression Survived\n')
    expect(out).toContain('< break 85 ')
  })

  it('reads --report / --log paths, defaults the exit to 0 and the break to 0', () => {
    const root = tree({
      'r.json': JSON.stringify(PASSING_REPORT),
      'l.log': 'ok',
    })
    expect(run(['--report', 'r.json', '--log', 'l.log'], root)).toEqual({
      code: 0,
      out: `stryker-diff summary (full log: ${LOG})\nscore 100.00% >= break 0 (detected 3, survived 0, NoCoverage 0)\nNoCoverage 0 (allowed 0)\n`,
    })
  })

  it('treats a non-numeric gate exit as a failure', () => {
    const root = tree({})
    expect(run(['--gate-exit', 'x'], root).code).toBe(1)
    // A flag without its value is no gate exit at all.
    expect(run(['--gate-exit'], root).code).toBe(0)
  })

  it('never changes the gate exit when the summary itself breaks', () => {
    const root = tree({ [REPORT]: '{not json' })
    const { code, out } = run(['--gate-exit', '0'], root)
    expect(code).toBe(0)
    expect(out).toMatch(
      /^stryker-diff summary failed: SyntaxError: .* \(full log: /,
    )
    expect(out.trim().split('\n')).toHaveLength(1)
  })
})
