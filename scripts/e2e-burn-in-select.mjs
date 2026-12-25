#!/usr/bin/env node
/**
 * Burn-in plan (CI `e2e-burn-in-scope` → `e2e-burn-in` matrix).
 *
 * Every target runs `count` times, on one worker per machine, so a machine's
 * length is about `sum(spec seconds × repeats)`. Spec seconds = the sum of
 * that spec's locations in `.github/e2e-shard-durations.json` (keys
 * `<file>:<line>`, relative to `e2e/`); a spec with no record weighs the p90
 * spec time.
 *
 * The count is never lowered and no target is dropped: when the targets do
 * not fit one machine's budget they are split over more machines
 * (`planBurnIn`). A spec whose `count` runs alone are over the budget gets
 * machines of its own, its repeats split between them (10 → 4 + 3 + 3): the
 * spec still runs `count` times in all. More than `MAX_BURN_IN_SHARDS`
 * machines fails the plan, naming the size.
 *
 * - `--listed <file>` (the `playwright test --list --reporter=json` report of
 *   the targets in the burn-in's `functional` lane): a target that exists but
 *   lists no test holds only `frame-budget gates` describes, which perf.yml
 *   repeats on its own; it is logged as `no functional tests:` and left out.
 *   A target that is not on disk stays, so Playwright still fails it with
 *   "No tests found" (a typo or a stale path is not silently green).
 *
 * Usage: `node scripts/e2e-burn-in-select.mjs --count <n> --budget <s>
 * [--listed <json>] [--output <GITHUB_OUTPUT>] <target>...`
 * writes `targets`, `count`, `has_targets`, `shards` and `matrix` (JSON
 * `[{ shard, targets, count }]`, one entry with no targets when there is
 * nothing to burn in, so the matrix job still reports) as `key=value` lines.
 *
 * `node scripts/e2e-burn-in-select.mjs merge-meta --in <dir> --out <dir>
 * --count <n> --shards <n>` folds the machines' `burn-in-meta-<shard>/`
 * folders (`has_targets.txt`, `outcome.txt`, `burn-in-results.json`) into
 * one: targets if any machine had some; success only when every machine
 * with targets succeeded and all `--shards` reported; the reports' suites
 * and stats summed.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DURATIONS_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '../.github/e2e-shard-durations.json',
)

/** Most burn-in machines one PR may ask for. */
export const MAX_BURN_IN_SHARDS = 64

/**
 * Seconds per spec file (testDir-relative) from per-location durations.
 * @param {Record<string, number>} durations
 * @returns {Map<string, number>}
 */
export function secondsPerSpec(durations) {
  /** @type {Map<string, number>} */
  const sums = new Map()
  for (const [location, seconds] of Object.entries(durations)) {
    const file = location.slice(0, location.lastIndexOf(':'))
    sums.set(file, (sums.get(file) ?? 0) + seconds)
  }
  return sums
}

/**
 * Nearest-rank 90th percentile of the spec times (0 when there are none).
 * @param {Map<string, number>} specSeconds
 */
export function p90(specSeconds) {
  const sorted = [...specSeconds.values()].sort((a, b) => a - b)
  if (sorted.length === 0) return 0
  return sorted[Math.ceil(sorted.length * 0.9) - 1]
}

/**
 * @typedef {{ file?: string, specs?: unknown[], suites?: ListSuite[] }} ListSuite
 * @typedef {{ suites?: ListSuite[], errors?: { message?: string }[] }} ListReport
 */

/**
 * Spec files (testDir-relative) with at least one listed test.
 * @param {ListReport} report a `playwright test --list --reporter=json` report
 * @returns {Set<string>}
 */
export function listedFiles(report) {
  const errors = report.errors ?? []
  if (errors.length > 0) {
    throw new Error(
      `playwright --list reported errors: ${errors.map((e) => e.message ?? '').join('; ')}`,
    )
  }
  /** @type {Set<string>} */
  const files = new Set()
  /** @param {ListSuite[]} suites */
  const walk = (suites) => {
    for (const suite of suites) {
      if (suite.file !== undefined && (suite.specs ?? []).length > 0) {
        files.add(suite.file)
      }
      walk(suite.suites ?? [])
    }
  }
  walk(report.suites ?? [])
  return files
}

/**
 * Splits targets into those the functional lane runs and existing specs
 * that list no test there (frame-budget gates only). A path missing on disk
 * is kept, so the burn-in still fails on it.
 * @param {string[]} targets
 * @param {Set<string>} listed testDir-relative files with listed tests
 * @param {(path: string) => boolean} exists
 */
export function functionalTargets(targets, listed, exists) {
  /** @type {string[]} */
  const kept = []
  /** @type {string[]} */
  const perfOnly = []
  for (const path of targets) {
    if (listed.has(path.replace(/^e2e\//, '')) || !exists(path)) kept.push(path)
    else perfOnly.push(path)
  }
  return { kept, perfOnly }
}

/**
 * `count` repeats in `parts` near-equal shares, larger first (10, 3 → 4 3 3).
 * @param {number} count
 * @param {number} parts
 * @returns {number[]}
 */
export function splitCount(count, parts) {
  const base = Math.floor(count / parts)
  const extra = count % parts
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0))
}

/**
 * @typedef {{ shard: number, targets: string[], count: number, seconds: number }} Shard
 */

/**
 * Whole specs (each at most `budget` at `count`) on the fewest machines
 * that keep every machine within `budget`: longest first, each onto the
 * least loaded machine; one more machine while one is over.
 * @param {{ path: string, seconds: number }[]} specs
 * @param {number} count
 * @param {number} budget
 * @returns {{ targets: string[], count: number, seconds: number }[]}
 */
function packWhole(specs, count, budget) {
  if (specs.length === 0) return []
  const order = new Map(specs.map((spec, i) => [spec.path, i]))
  const total = specs.reduce((sum, spec) => sum + spec.seconds * count, 0)
  const longest = [...specs].sort(
    (a, b) => b.seconds - a.seconds || (a.path < b.path ? -1 : 1),
  )
  for (let n = Math.max(1, Math.ceil(total / budget)); ; n += 1) {
    const bins = Array.from({ length: n }, () => ({
      targets: /** @type {string[]} */ ([]),
      count,
      seconds: 0,
    }))
    for (const spec of longest) {
      const bin = bins.reduce((low, b) => (b.seconds < low.seconds ? b : low))
      bin.targets.push(spec.path)
      bin.seconds += spec.seconds * count
    }
    if (n >= specs.length || bins.every((bin) => bin.seconds <= budget)) {
      for (const bin of bins) {
        bin.targets.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
      }
      return bins.filter((bin) => bin.targets.length > 0)
    }
  }
}

/**
 * The burn-in machines: every target `count` times in all, each machine
 * within `budget` seconds where one spec's single run allows it.
 * @param {{
 *   targets: string[],
 *   count: number,
 *   budget: number,
 *   specSeconds: Map<string, number>,
 * }} input
 * @returns {{ count: number, shards: Shard[], total: number }}
 */
export function planBurnIn({ targets, count, budget, specSeconds }) {
  const fallback = p90(specSeconds)
  const seconds = (/** @type {string} */ path) =>
    specSeconds.get(path.replace(/^e2e\//, '')) ?? fallback
  /** @type {{ targets: string[], count: number, seconds: number }[]} */
  const solo = []
  /** @type {{ path: string, seconds: number }[]} */
  const whole = []
  for (const path of targets) {
    const one = seconds(path)
    if (one * count <= budget) {
      whole.push({ path, seconds: one })
      continue
    }
    // Most runs one machine holds (at least one): fewest machines, each
    // within budget.
    const perMachine = Math.max(1, Math.floor(budget / one))
    for (const share of splitCount(count, Math.ceil(count / perMachine))) {
      solo.push({ targets: [path], count: share, seconds: one * share })
    }
  }
  const shards = [...solo, ...packWhole(whole, count, budget)].map(
    (shard, i) => ({ shard: i + 1, ...shard }),
  )
  if (shards.length > MAX_BURN_IN_SHARDS) {
    throw new Error(
      `burn-in needs ${String(shards.length)} machines (over ${String(MAX_BURN_IN_SHARDS)}) for ${String(targets.length)} specs × ${String(count)}: split the PR`,
    )
  }
  const total = shards.reduce((sum, shard) => sum + shard.seconds, 0)
  return { count, shards, total }
}

/** @param {number} seconds */
const fmt = (seconds) => seconds.toFixed(1)

/**
 * @param {string[]} argv
 * @param {string} name
 */
function option(argv, name) {
  const at = argv.indexOf(name)
  const value = at >= 0 ? argv[at + 1] : undefined
  if (value === undefined) throw new Error(`missing ${name} <value>`)
  argv.splice(at, 2)
  return value
}

/**
 * @typedef {{
 *   config?: unknown,
 *   suites?: unknown[],
 *   errors?: unknown[],
 *   stats?: Record<string, unknown>,
 * }} JsonReport
 */

/**
 * One Playwright JSON report from the machines' reports: suites and errors
 * in machine order, counts summed, the earliest start and longest duration.
 * @param {JsonReport[]} reports
 * @returns {JsonReport}
 */
export function mergeReports(reports) {
  /** @type {Record<string, unknown>} */
  const stats = {}
  for (const report of reports) {
    for (const [key, value] of Object.entries(report.stats ?? {})) {
      const prior = stats[key]
      if (typeof value === 'number') {
        stats[key] =
          key === 'duration'
            ? Math.max(Number(prior ?? 0), value)
            : Number(prior ?? 0) + value
      } else if (key === 'startTime' && typeof value === 'string') {
        stats[key] = typeof prior === 'string' && prior < value ? prior : value
      }
    }
  }
  return {
    config: reports[0]?.config ?? {},
    suites: reports.flatMap((report) => report.suites ?? []),
    errors: reports.flatMap((report) => report.errors ?? []),
    stats,
  }
}

/**
 * `merge-meta`: the machines' burn-in meta folders as one.
 * @param {string[]} argv
 * @param {{ out: (line: string) => void }} io
 * @returns {number} exit code
 */
function mergeMeta(argv, io) {
  const rest = [...argv]
  const inDir = option(rest, '--in')
  const outDir = option(rest, '--out')
  const count = option(rest, '--count')
  const shards = Number(option(rest, '--shards'))
  const read = (/** @type {string} */ path) =>
    existsSync(path) ? readFileSync(path, 'utf8').trim() : ''
  // `download-artifact` with `pattern:` unpacks a lone match straight into
  // `--in` (no per-artifact subfolder): that folder is then the one machine.
  const flat = existsSync(join(inDir, 'has_targets.txt'))
  const legs = flat
    ? [inDir]
    : existsSync(inDir)
      ? readdirSync(inDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(inDir, entry.name))
          .sort()
      : []
  const busy = legs.filter(
    (leg) => read(join(leg, 'has_targets.txt')) === 'true',
  )
  const failed = busy.filter(
    (leg) => read(join(leg, 'outcome.txt')) !== 'success',
  )
  const hasTargets = busy.length > 0
  const outcome = !hasTargets
    ? legs.length === shards
      ? 'skipped'
      : 'failure'
    : failed.length === 0 && legs.length === shards
      ? 'success'
      : 'failure'
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'has_targets.txt'), `${String(hasTargets)}\n`)
  writeFileSync(join(outDir, 'count.txt'), `${count}\n`)
  writeFileSync(join(outDir, 'outcome.txt'), `${outcome}\n`)
  if (!hasTargets) writeFileSync(join(outDir, 'status.txt'), 'no targets\n')
  const reports = busy
    .map((leg) => join(leg, 'burn-in-results.json'))
    .filter((path) => existsSync(path))
    .map(
      (path) =>
        /** @type {JsonReport} */ (JSON.parse(readFileSync(path, 'utf8'))),
    )
  if (reports.length > 0) {
    writeFileSync(
      join(outDir, 'burn-in-results.json'),
      JSON.stringify(mergeReports(reports)),
    )
  }
  io.out(
    `Burn-in meta: ${String(legs.length)}/${String(shards)} machines reported, ${String(busy.length)} with targets, ${String(failed.length)} not green → ${outcome}`,
  )
  return 0
}

/**
 * @param {string[]} argv
 * @param {{
 *   out: (line: string) => void,
 *   output: (line: string) => void,
 *   durationsPath?: string,
 *   exists?: (path: string) => boolean,
 * }} io
 * @returns {number} exit code
 */
export function main(argv, io) {
  if (argv[0] === 'merge-meta') return mergeMeta(argv.slice(1), io)
  const rest = [...argv]
  const count = Number(option(rest, '--count'))
  const budget = Number(option(rest, '--budget'))
  const listedPath = rest.includes('--listed')
    ? option(rest, '--listed')
    : undefined
  let targets = rest.filter((arg) => arg.length > 0)
  if (listedPath !== undefined) {
    const split = functionalTargets(
      targets,
      listedFiles(JSON.parse(readFileSync(listedPath, 'utf8'))),
      io.exists ?? existsSync,
    )
    for (const path of split.perfOnly) {
      io.out(`  no functional tests: ${path} (frame-budget gates run in perf)`)
    }
    targets = split.kept
  }
  const durations = JSON.parse(
    readFileSync(io.durationsPath ?? DURATIONS_PATH, 'utf8'),
  )
  const plan = planBurnIn({
    targets,
    count,
    budget,
    specSeconds: secondsPerSpec(durations),
  })
  io.out(
    `Burn-in plan: ${String(targets.length)} specs × ${String(count)} ≈ ${fmt(plan.total)} s on ${String(plan.shards.length)} machine(s), ≤ ${String(budget)} s each where one run fits`,
  )
  for (const shard of plan.shards) {
    io.out(
      `  ${String(shard.shard)}/${String(plan.shards.length)}: ×${String(shard.count)} ${fmt(shard.seconds)} s ${shard.targets.join(' ')}`,
    )
  }
  const matrix =
    plan.shards.length > 0
      ? plan.shards.map((shard) => ({
          shard: shard.shard,
          targets: shard.targets.join(' '),
          count: shard.count,
        }))
      : [{ shard: 1, targets: '', count }]
  const joined = targets.join(' ')
  io.output(`targets=${joined}`)
  io.output(`count=${String(count)}`)
  io.output(`has_targets=${String(targets.length > 0)}`)
  io.output(`shards=${String(matrix.length)}`)
  io.output(`matrix=${JSON.stringify(matrix)}`)
  io.out(
    targets.length > 0 ? `Burn-in targets: ${joined}` : 'No burn-in targets',
  )
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--output')
  const outputPath = at >= 0 ? args.splice(at, 2)[1] : undefined
  process.exitCode = main(args, {
    out: (line) => {
      console.log(line)
    },
    output: (line) => {
      if (outputPath === undefined) console.log(line)
      else appendFileSync(outputPath, `${line}\n`)
    },
  })
}
