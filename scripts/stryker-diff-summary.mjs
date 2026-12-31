#!/usr/bin/env node
/**
 * Why `stryker-diff` passed or failed, in at most 15 lines: the score vs the
 * diff break, the NoCoverage count and the Survived / NoCoverage mutants by
 * `file:line`, or, without a report, the initial test run's failure from the
 * gate's log. Runs after the gate (`pnpm stryker:diff`, the CI "Mutation
 * summary" step) and exits with the gate's exit code (`--gate-exit`, default 0).
 * Usage: node scripts/stryker-diff-summary.mjs [--gate-exit N] [--report P] [--log P]
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const REPORT = 'reports/mutation/mutation.json'
export const LOG = '.cache/checks/stryker-diff.log'
export const GATES = 'quality/gates.json'
/** The output never grows past this many lines. */
export const MAX_LINES = 15
/** Mutants listed by `file:line`. */
export const MUTANT_LIMIT = 10
/** Failed tests of the initial run listed by name. */
export const TEST_LIMIT = 3
/** Characters kept of one log line. */
export const LINE_CHARS = 200

export const SLOW_HINT =
  'hint: a test slow under mutation needs a cheaper fixture or its own commented timeout (it(name, fn, ms) with a why comment).'
export const FAIL_HINT =
  'hint: the test fails in the Stryker sandbox only; run it alone with vitest, then fix the test or its fixture.'

const UNSCORED = new Set(['Survived', 'NoCoverage'])
const DETECTED = new Set(['Killed', 'Timeout'])

/**
 * @typedef {{ status?: string, mutatorName?: string, location?: { start?: { line?: number } } }} Mutant
 * @typedef {Record<string, { mutants?: Mutant[] }>} FileMap
 * @typedef {{ name: string, message: string }} FailedTest
 */

/** @param {string} text */
export function stripAnsi(text) {
  return text.replace(
    new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'),
    '',
  )
}

/** @param {string} line */
function clip(line) {
  return line.length > LINE_CHARS ? `${line.slice(0, LINE_CHARS - 1)}…` : line
}

/**
 * Repo-relative `/` path of a report key (Stryker may write absolute ones).
 * @param {string} key
 * @param {string} root
 */
export function relativeFile(key, root) {
  const rel = path.isAbsolute(key) ? path.relative(root, key) : key
  return rel.split(path.sep).join('/')
}

/**
 * Status counts and the unscored mutants (sorted by file, then line).
 * @param {FileMap} files
 * @param {string} root
 */
export function readMutants(files, root) {
  let detected = 0
  let survived = 0
  let noCoverage = 0
  /** @type {{ file: string, line: number, mutator: string, status: string }[]} */
  const unscored = []
  for (const [key, entry] of Object.entries(files)) {
    for (const mutant of entry.mutants ?? []) {
      const status = mutant.status ?? ''
      if (DETECTED.has(status)) detected += 1
      if (status === 'Survived') survived += 1
      if (status === 'NoCoverage') noCoverage += 1
      if (!UNSCORED.has(status)) continue
      unscored.push({
        file: relativeFile(key, root),
        line: mutant.location?.start?.line ?? 0,
        mutator: mutant.mutatorName ?? '?',
        status,
      })
    }
  }
  unscored.sort((a, b) =>
    a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1,
  )
  return { detected, survived, noCoverage, unscored }
}

/**
 * Lines for a mutation report.
 * @param {{ files?: FileMap }} report
 * @param {number} breakAt
 * @param {string} root
 */
export function reportLines(report, breakAt, root) {
  const { detected, survived, noCoverage, unscored } = readMutants(
    report.files ?? {},
    root,
  )
  const valid = detected + survived + noCoverage
  const counts = `detected ${String(detected)}, survived ${String(survived)}, NoCoverage ${String(noCoverage)}`
  /** @type {string[]} */
  const lines = []
  if (valid === 0) {
    lines.push(`score n/a: no scored mutant (${counts})`)
  } else {
    const score = (detected / valid) * 100
    const verdict = score >= breakAt ? '>=' : '<'
    lines.push(
      `score ${score.toFixed(2)}% ${verdict} break ${String(breakAt)} (${counts})`,
    )
  }
  lines.push(
    noCoverage === 0
      ? 'NoCoverage 0 (allowed 0)'
      : `NoCoverage ${String(noCoverage)} (allowed 0): a test must reach each line below`,
  )
  for (const m of unscored.slice(0, MUTANT_LIMIT)) {
    lines.push(`${m.file}:${String(m.line)} ${m.mutator} ${m.status}`)
  }
  if (unscored.length > MUTANT_LIMIT) {
    lines.push(
      `… +${String(unscored.length - MUTANT_LIMIT)} more: grep '"Survived"\\|"NoCoverage"' ${REPORT}`,
    )
  }
  return lines
}

const LOG_PREFIX = /^\d\d:\d\d:\d\d \(\d+\) /
const FAILED_RUN = 'One or more tests failed in the initial test run:'
const ERROR_RUN = 'One or more tests resulted in an error:'
const TIMED_OUT_RUN = 'Initial test run timed out!'

/**
 * Failed tests listed under Stryker's initial-run error: each name on a
 * one-tab line, its failure message on the two-tab line(s) below.
 * @param {string[]} lines
 * @param {number} from index after the marker line
 * @returns {FailedTest[]}
 */
export function failedTests(lines, from) {
  /** @type {FailedTest[]} */
  const out = []
  for (const line of lines.slice(from)) {
    if (LOG_PREFIX.test(line)) break
    if (/^\t[^\t]/.test(line)) {
      out.push({ name: line.trim(), message: '' })
      continue
    }
    const last = out.at(-1)
    if (last && last.message === '' && line.trim() !== '') {
      last.message = line.trim()
    }
  }
  return out
}

/** @param {string} message */
export function timedOutMs(message) {
  const match = /timed out in (\d+)\s*ms/i.exec(message)
  return match ? Number(match[1]) : null
}

/**
 * Lines for the initial test run's failure in the log, or null when the log
 * holds none.
 * @param {string} log
 * @returns {string[] | null}
 */
export function initialRunLines(log) {
  const lines = stripAnsi(log).split('\n')
  const failedAt = lines.findIndex((l) => l.includes(FAILED_RUN))
  if (failedAt !== -1) {
    const tests = failedTests(lines, failedAt + 1)
    const out = [
      `initial test run failed: ${String(tests.length)} test(s), no mutant was run`,
    ]
    let slow = false
    for (const t of tests.slice(0, TEST_LIMIT)) {
      const ms = timedOutMs(t.message)
      if (ms !== null) slow = true
      out.push(clip(`test: ${t.name}`))
      out.push(
        clip(
          ms === null ? `  ${t.message}` : `  timed out in ${String(ms)} ms`,
        ),
      )
    }
    if (tests.length > TEST_LIMIT) {
      out.push(`… +${String(tests.length - TEST_LIMIT)} more in ${LOG}`)
    }
    out.push(slow ? SLOW_HINT : FAIL_HINT)
    return out
  }
  const errorAt = lines.findIndex((l) => l.includes(ERROR_RUN))
  if (errorAt !== -1) {
    const message = (lines[errorAt + 1] ?? '').trim()
    return [clip(`initial test run error: ${message}`), FAIL_HINT]
  }
  if (lines.some((l) => l.includes(TIMED_OUT_RUN))) {
    return [
      'initial test run timed out (dryRunTimeoutMinutes in stryker.config.mjs)',
      SLOW_HINT,
    ]
  }
  return null
}

/**
 * The last non-blank lines of the log (a skip, a planner error), for a run
 * with neither a report nor an initial-run failure.
 * @param {string} log
 * @param {number} count
 */
export function tailLines(log, count) {
  return stripAnsi(log)
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== '')
    .slice(-count)
    .map(clip)
}

/**
 * The summary, at most MAX_LINES lines.
 * @param {{
 *   gateExit: number | null
 *   report: { files?: FileMap } | null
 *   log: string | null
 *   breakAt: number
 *   root: string
 * }} input
 */
export function summaryLines(input) {
  const head =
    input.gateExit === null
      ? `stryker-diff summary (full log: ${LOG})`
      : input.gateExit === 0
        ? `stryker-diff: OK (full log: ${LOG})`
        : `stryker-diff: FAIL, exit ${String(input.gateExit)} (full log: ${LOG})`
  const fromLog = input.log === null ? null : initialRunLines(input.log)
  /** @type {string[]} */
  let body
  if (fromLog !== null) body = fromLog
  else if (input.report !== null)
    body = reportLines(input.report, input.breakAt, input.root)
  else if (input.log !== null)
    body = [
      `no mutation report at ${REPORT}; log ends:`,
      ...tailLines(input.log, 5),
    ]
  else body = [`no mutation report at ${REPORT} and no log at ${LOG}`]
  return [head, ...body].slice(0, MAX_LINES)
}

/**
 * @param {string} file
 * @returns {string | null}
 */
function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
}

/**
 * @param {string[]} argv
 * @param {string} name
 */
function flag(argv, name) {
  const at = argv.indexOf(name)
  return at === -1 ? null : (argv[at + 1] ?? null)
}

/**
 * @param {string[]} argv
 * @param {{ root?: string, write?: (text: string) => void }} [opts]
 * @returns {number} the gate's exit code, unchanged
 */
export function main(argv, opts = {}) {
  const root = opts.root ?? process.cwd()
  const write = opts.write ?? ((text) => process.stdout.write(text))
  const exitArg = flag(argv, '--gate-exit')
  // A non-numeric code still means the gate failed.
  const gateExit =
    exitArg === null
      ? null
      : Number.isInteger(Number(exitArg))
        ? Number(exitArg)
        : 1
  try {
    const reportText = readText(
      path.join(root, flag(argv, '--report') ?? REPORT),
    )
    const log = readText(path.join(root, flag(argv, '--log') ?? LOG))
    const gates = JSON.parse(readText(path.join(root, GATES)) ?? '{}')
    const lines = summaryLines({
      gateExit,
      report: reportText === null ? null : JSON.parse(reportText),
      log,
      breakAt: gates.stryker?.diffThresholds?.break ?? 0,
      root,
    })
    write(`${lines.join('\n')}\n`)
  } catch (error) {
    // The summary never changes the gate's verdict, even when it breaks.
    write(`stryker-diff summary failed: ${String(error)} (full log: ${LOG})\n`)
  }
  return gateExit ?? 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exit(main(process.argv.slice(2)))
}
