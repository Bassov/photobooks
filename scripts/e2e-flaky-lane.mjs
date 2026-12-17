#!/usr/bin/env node
/**
 * Quarantine lane for proven-flaky e2e specs (`quality/gates.json`
 * `e2e.flakySpecs`, filed by the orchestrator's flaky journal).
 *
 * - `resolve`: writes `has_targets`, `count`, `edited`, `edited_count` and
 *   `repeat` to GITHUB_OUTPUT. `edited` = quarantined specs this PR changes.
 * - `report`: per-spec pass/fail table from a Playwright JSON report, appended
 *   to GITHUB_STEP_SUMMARY. Never fails: a quarantined spec is report only.
 * - `gate`: the `integration` verdict for the flaky jobs. A red `e2e-flaky`
 *   blocks only when the PR edits a quarantined spec (the fix PR must prove it
 *   green with a blocking repeat run); otherwise it is report only.
 *
 * Retries never count as a fix: a Playwright `flaky` status (failed, then
 * passed on retry) is a failed run here.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { loadGates } from '@albasov/ts-agent-rig/load-gates'
import {
  loadFlakySpecPaths,
  normalizeFlakyPath,
} from '@albasov/ts-agent-rig/e2e-flaky-list'

/**
 * Quarantined specs that the change set touches.
 * @param {string[]} flakyPaths repo-relative `e2e/**\/*.spec.ts`
 * @param {string[]} changedPaths repo-relative paths changed by the PR
 * @returns {string[]}
 */
export function editedQuarantined(flakyPaths, changedPaths) {
  const changed = new Set(
    changedPaths.map(normalizeFlakyPath).filter((p) => p.length > 0),
  )
  return flakyPaths.map(normalizeFlakyPath).filter((p) => changed.has(p))
}

/**
 * @param {string} text newline / whitespace separated paths
 * @returns {string[]}
 */
export function splitPaths(text) {
  return text.split(/\s+/).filter((p) => p.length > 0)
}

/**
 * @typedef {{ status?: string }} JsonTest
 * @typedef {{ tests?: JsonTest[] }} JsonSpec
 * @typedef {{ file?: string, specs?: JsonSpec[], suites?: JsonSuite[] }} JsonSuite
 * @typedef {{ config?: { rootDir?: string }, suites?: JsonSuite[] }} JsonReport
 */

/**
 * Repo-relative path of a report file entry (`suite.file` is rootDir-relative).
 * @param {string} file
 * @param {string | undefined} rootDir
 * @param {string} cwd
 */
function repoPath(file, rootDir, cwd) {
  const abs = rootDir
    ? path.resolve(rootDir, file)
    : path.resolve(cwd, 'e2e', file)
  return normalizeFlakyPath(path.relative(cwd, abs))
}

/**
 * @param {JsonSuite} suite
 * @param {{ passed: number, failed: number }} tally
 */
function tallySuite(suite, tally) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      if (test.status === 'expected') tally.passed += 1
      else if (test.status === 'unexpected' || test.status === 'flaky') {
        tally.failed += 1
      }
    }
  }
  for (const child of suite.suites ?? []) tallySuite(child, tally)
}

/**
 * Per-spec pass/fail runs. Listed specs absent from the report are `missing`.
 * @param {JsonReport | null} report
 * @param {string[]} specs repo-relative quarantined specs
 * @param {string} [cwd]
 * @returns {{ spec: string, passed: number, failed: number, result: 'pass' | 'fail' | 'missing' }[]}
 */
export function specOutcomes(report, specs, cwd = process.cwd()) {
  /** @type {Map<string, { passed: number, failed: number }>} */
  const tallies = new Map()
  for (const suite of report?.suites ?? []) {
    if (!suite.file) continue
    const key = repoPath(suite.file, report?.config?.rootDir, cwd)
    const tally = tallies.get(key) ?? { passed: 0, failed: 0 }
    tallySuite(suite, tally)
    tallies.set(key, tally)
  }
  return specs.map(normalizeFlakyPath).map((spec) => {
    const tally = tallies.get(spec)
    if (!tally || tally.passed + tally.failed === 0) {
      return { spec, passed: 0, failed: 0, result: 'missing' }
    }
    const result = tally.failed > 0 ? 'fail' : 'pass'
    return { spec, ...tally, result }
  })
}

/**
 * @param {string} title
 * @param {ReturnType<typeof specOutcomes>} rows
 * @param {string[]} edited
 */
export function formatSummary(title, rows, edited) {
  const blocking = new Set(edited.map(normalizeFlakyPath))
  const lines = [
    `### ${title}`,
    '',
    '| Spec | Passed | Failed | Result | Blocking |',
    '| --- | ---: | ---: | --- | --- |',
    ...rows.map(
      (r) =>
        `| \`${r.spec}\` | ${r.passed} | ${r.failed} | ${r.result} | ${
          blocking.has(r.spec) ? 'yes (edited in this PR)' : 'no'
        } |`,
    ),
    '',
  ]
  return `${lines.join('\n')}\n`
}

/**
 * `integration` verdict for the flaky jobs.
 * @param {{ resolveResult: string, flakyResult: string, editedCount: number }} input
 * @returns {{ ok: boolean, message: string }}
 */
export function flakyGateVerdict({ resolveResult, flakyResult, editedCount }) {
  if (resolveResult !== 'success') {
    return {
      ok: false,
      message: `e2e-flaky-resolve job result=${resolveResult} (need success)`,
    }
  }
  if (editedCount > 0) {
    return flakyResult === 'success'
      ? {
          ok: true,
          message: `e2e-flaky result=success (${editedCount} edited quarantined spec(s) proven green)`,
        }
      : {
          ok: false,
          message: `e2e-flaky job result=${flakyResult} (need success: this PR edits ${editedCount} quarantined spec(s))`,
        }
  }
  return {
    ok: true,
    message: `e2e-flaky result=${flakyResult} (report only: no quarantined spec edited)`,
  }
}

/**
 * @param {string} file
 * @param {Record<string, string | number | boolean>} values
 */
function writeOutputs(file, values) {
  const text = Object.entries(values)
    .map(([key, value]) => `${key}=${value}\n`)
    .join('')
  appendFileSync(file, text)
}

/**
 * @param {string[]} argv
 * @param {{
 *   env?: Record<string, string | undefined>,
 *   cwd?: string,
 *   log?: (line: string) => void,
 *   loadFlaky?: () => string[],
 *   loadRepeat?: () => number,
 * }} [io]
 * @returns {number} exit code
 */
export function main(argv, io = {}) {
  const env = io.env ?? process.env
  const cwd = io.cwd ?? process.cwd()
  const log = io.log ?? ((line) => console.log(line))
  const [command, ...rest] = argv
  const { values } = parseArgs({
    args: rest,
    options: {
      changed: { type: 'string' },
      results: { type: 'string' },
      specs: { type: 'string', default: '' },
      edited: { type: 'string', default: '' },
      title: { type: 'string', default: 'e2e-flaky' },
      result: { type: 'string', default: '' },
      'resolve-result': { type: 'string', default: '' },
      'edited-count': { type: 'string', default: '0' },
    },
  })

  if (command === 'resolve') {
    const flaky = (io.loadFlaky ?? (() => loadFlakySpecPaths({ root: cwd })))()
    const changed =
      values.changed && existsSync(values.changed)
        ? splitPaths(readFileSync(values.changed, 'utf8'))
        : []
    const edited = editedQuarantined(flaky, changed)
    const repeat = (
      io.loadRepeat ?? (() => loadGates({ root: cwd }).e2e.burnInDefault)
    )()
    const outputs = {
      has_targets: flaky.length > 0,
      count: flaky.length,
      specs: flaky.join(' '),
      edited: edited.join(' '),
      edited_count: edited.length,
      repeat,
    }
    if (env.GITHUB_OUTPUT) writeOutputs(env.GITHUB_OUTPUT, outputs)
    log(
      `@flaky list count=${flaky.length} edited=${edited.length}${
        edited.length > 0 ? ` (${edited.join(', ')})` : ''
      }`,
    )
    return 0
  }

  if (command === 'report') {
    const file = values.results ?? ''
    const report =
      file && existsSync(file)
        ? /** @type {JsonReport} */ (JSON.parse(readFileSync(file, 'utf8')))
        : null
    const rows = specOutcomes(report, splitPaths(values.specs), cwd)
    const markdown = formatSummary(
      values.title,
      rows,
      splitPaths(values.edited),
    )
    if (env.GITHUB_STEP_SUMMARY)
      appendFileSync(env.GITHUB_STEP_SUMMARY, markdown)
    log(markdown)
    return 0
  }

  if (command === 'gate') {
    const verdict = flakyGateVerdict({
      resolveResult: values['resolve-result'],
      flakyResult: values.result,
      editedCount: Number(values['edited-count']) || 0,
    })
    log(verdict.message)
    return verdict.ok ? 0 : 1
  }

  log('usage: e2e-flaky-lane.mjs resolve|report|gate [options]')
  return 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  process.exitCode = main(process.argv.slice(2))
}
