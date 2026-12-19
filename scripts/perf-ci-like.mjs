/**
 * `pnpm perf:ci-like <spec>`: one spec's `frame-budget gates` as the CI perf lane runs them (.github/workflows/perf.yml):
 * pinned with `taskset` to the perf job's runner core count, the same Playwright config and project (`pnpm test:e2e`,
 * no extra Chromium flags: CI passes none), `CI=1 E2E_LANE=perf E2E_COVERAGE=0`, 3 runs, judged by perf-lane.mjs.
 * Prints each test's `perf-frames.json` note per run (e2e/perf/frames.ts). Reports and logs land in
 * `.cache/agent/perf-ci-like/`. `PERF_CI_CORES=<n>` overrides the core count (e.g. 2 for a slower-runner repro).
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GATE_TITLE, judge } from './perf-lane.mjs'

export const RUNS = 3
const OUT_DIR = '.cache/agent/perf-ci-like'

/**
 * vCPUs of GitHub's standard hosted Linux runners for public repositories (Bassov/photobooks is public):
 * docs.github.com, "About GitHub-hosted runners", standard runners table.
 */
const RUNNER_CORES = {
  'ubuntu-latest': 4,
  'ubuntu-24.04': 4,
  'ubuntu-22.04': 4,
}

/**
 * The perf job's core count from its `runs-on:` label.
 * @param {string} workflow perf.yml text
 * @param {string | undefined} override `PERF_CI_CORES`
 */
export function ciCores(workflow, override) {
  if (override) {
    const n = Number(override)
    if (!Number.isInteger(n) || n < 1)
      throw new Error(
        `PERF_CI_CORES must be a positive integer, got ${override}`,
      )
    return { cores: n, label: `PERF_CI_CORES=${override}` }
  }
  const job = /^ {2}perf:\n(?: {4}.*\n)*? {4}runs-on:\s*(\S+)/m.exec(workflow)
  const label = job?.[1]
  if (!label) throw new Error('perf.yml: no runs-on for the perf job')
  const cores = RUNNER_CORES[label]
  if (!cores)
    throw new Error(
      `perf.yml runs-on ${label}: core count unknown; set PERF_CI_CORES`,
    )
  return { cores, label }
}

/** `taskset` + `pnpm test:e2e` argv for one run, and its env additions. */
export function runCommand(spec, cores, run) {
  return {
    argv: [
      'taskset',
      '-c',
      `0-${String(cores - 1)}`,
      'pnpm',
      'test:e2e',
      spec,
      '-g',
      GATE_TITLE,
    ],
    env: {
      CI: '1',
      E2E_LANE: 'perf',
      E2E_COVERAGE: '0',
      PLAYWRIGHT_JSON_OUTPUT_NAME: `${OUT_DIR}/run-${String(run)}.json`,
    },
  }
}

/** Each test's `perf-frames.json` notes in a Playwright JSON report: `[{ key, status, notes }]`. */
export function frameNotes(report) {
  const out = []
  const walk = (suite, trail) => {
    const here = suite.title ? [...trail, suite.title] : trail
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? [])
        for (const r of test.results ?? [])
          out.push({
            key: [...here, spec.title].join(' › '),
            status: r.status,
            notes: (r.attachments ?? [])
              .filter((a) => a.name === 'perf-frames.json' && a.body)
              .map(
                (a) =>
                  JSON.parse(Buffer.from(a.body, 'base64').toString()).note,
              ),
          })
    for (const child of suite.suites ?? []) walk(child, here)
  }
  for (const suite of report.suites ?? []) walk(suite, [])
  return out
}

/** Summary lines for the runs' reports (null = a run that wrote no report). */
export function summary(reports, { cores, label }) {
  const lines = [
    `perf:ci-like on ${String(cores)} cores (${label}), ${String(reports.length)} runs`,
  ]
  reports.forEach((report, i) => {
    if (!report) {
      lines.push(`run ${String(i + 1)}: no report`)
      return
    }
    for (const t of frameNotes(report)) {
      lines.push(`run ${String(i + 1)} ${t.status}: ${t.key}`)
      for (const n of t.notes) lines.push(`  ${n}`)
    }
  })
  const present = reports.filter(Boolean)
  const verdict = judge(present)
  for (const n of verdict.notes) lines.push(`note: ${n}`)
  for (const p of verdict.problems) lines.push(`red: ${p}`)
  if (present.length < reports.length) lines.push('red: a run wrote no report')
  const pass = verdict.pass && present.length === reports.length
  lines.push(pass ? 'perf:ci-like ok' : 'perf:ci-like RED')
  return { pass, lines }
}

export function main(argv, cwd = process.cwd()) {
  const spec = argv[0]
  if (!spec) {
    console.error('usage: pnpm perf:ci-like <spec>')
    return 2
  }
  const workflow = fs.readFileSync(
    path.join(cwd, '.github/workflows/perf.yml'),
    'utf8',
  )
  const pin = ciCores(workflow, process.env.PERF_CI_CORES)
  fs.mkdirSync(path.join(cwd, OUT_DIR), { recursive: true })
  const reports = []
  for (let run = 1; run <= RUNS; run++) {
    const { argv: cmd, env } = runCommand(spec, pin.cores, run)
    const log = path.join(cwd, OUT_DIR, `run-${String(run)}.log`)
    const file = path.join(cwd, env.PLAYWRIGHT_JSON_OUTPUT_NAME)
    fs.rmSync(file, { force: true })
    console.log(`run ${String(run)}/${String(RUNS)}: ${cmd.join(' ')} > ${log}`)
    const res = spawnSync(cmd[0], cmd.slice(1), {
      cwd,
      env: { ...process.env, ...env },
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    })
    fs.writeFileSync(log, `${res.stdout ?? ''}${res.stderr ?? ''}`)
    if (res.error) throw res.error
    reports.push(
      fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null,
    )
  }
  const out = summary(reports, pin)
  for (const line of out.lines) console.log(line)
  return out.pass ? 0 : 1
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) process.exit(main(process.argv.slice(2)))
