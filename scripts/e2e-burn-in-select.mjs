#!/usr/bin/env node
/**
 * Burn-in target selection under a time budget (CI `e2e-burn-in` job).
 *
 * The burn-in runs every target `count` times on one worker, so its length
 * is about `sum(spec seconds) × count`. Spec seconds = the sum of that spec's
 * locations in `.github/e2e-shard-durations.json` (keys `<file>:<line>`,
 * relative to `e2e/`); a spec with no record weighs the p90 spec time.
 *
 * - Estimated total ≤ budget: every target at the resolved count, in the
 *   given order (nothing changes).
 * - Over budget: targets ranked by changed lines (most first, ties by path),
 *   kept while the running total stays ≤ budget; the rest are logged as
 *   `dropped:`. At least one spec stays: when the top spec alone is over the
 *   budget, the repeat count drops to what fits (never below 2).
 *
 * Usage: `node scripts/e2e-burn-in-select.mjs --count <n> --budget <s>
 * --numstat <git diff --numstat file> [--output <GITHUB_OUTPUT>] <target>...`
 * writes `targets`, `count` and `has_targets` as `key=value` lines.
 */
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DURATIONS_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '../.github/e2e-shard-durations.json',
)

/** Lowest repeat count a reduced burn-in still runs. */
export const MIN_COUNT = 2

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
 * Changed lines per path from `git diff --numstat` output (binary = 0).
 * @param {string} numstat
 * @returns {Map<string, number>}
 */
export function changedLines(numstat) {
  /** @type {Map<string, number>} */
  const lines = new Map()
  for (const row of numstat.split('\n')) {
    const [added, deleted, path] = row.split('\t')
    if (path === undefined) continue
    const n = (Number(added) || 0) + (Number(deleted) || 0)
    lines.set(path, (lines.get(path) ?? 0) + n)
  }
  return lines
}

/**
 * @typedef {{ path: string, seconds: number }} Estimate
 * @typedef {{
 *   targets: string[],
 *   count: number,
 *   kept: Estimate[],
 *   dropped: (Estimate & { lines: number })[],
 *   total: number,
 *   estimated: number,
 *   capped: boolean,
 * }} Selection
 */

/**
 * @param {{
 *   targets: string[],
 *   count: number,
 *   budget: number,
 *   specSeconds: Map<string, number>,
 *   lines: Map<string, number>,
 * }} input
 * @returns {Selection}
 */
export function selectBurnIn({ targets, count, budget, specSeconds, lines }) {
  const fallback = p90(specSeconds)
  const estimate = (/** @type {string} */ path) => ({
    path,
    seconds: specSeconds.get(path.replace(/^e2e\//, '')) ?? fallback,
  })
  const all = targets.map(estimate)
  const total = all.reduce((sum, spec) => sum + spec.seconds * count, 0)
  if (total <= budget) {
    return {
      targets,
      count,
      kept: all,
      dropped: [],
      total,
      estimated: total,
      capped: false,
    }
  }
  const ranked = all
    .map((spec) => ({ ...spec, lines: lines.get(spec.path) ?? 0 }))
    .sort((a, b) => b.lines - a.lines || (a.path < b.path ? -1 : 1))
  const top = ranked[0]
  const topCount = Math.min(
    count,
    Math.max(MIN_COUNT, Math.floor(budget / top.seconds)),
  )
  let sum = top.seconds * topCount
  let keep = 1
  while (
    keep < ranked.length &&
    sum + ranked[keep].seconds * topCount <= budget
  ) {
    sum += ranked[keep].seconds * topCount
    keep += 1
  }
  const kept = ranked
    .slice(0, keep)
    .map(({ path, seconds }) => ({ path, seconds }))
  return {
    targets: kept.map((spec) => spec.path),
    count: topCount,
    kept,
    dropped: ranked.slice(keep),
    total: sum,
    estimated: total,
    capped: true,
  }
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
 * @param {string[]} argv
 * @param {{
 *   out: (line: string) => void,
 *   output: (line: string) => void,
 *   durationsPath?: string,
 * }} io
 * @returns {number} exit code
 */
export function main(argv, io) {
  const rest = [...argv]
  const count = Number(option(rest, '--count'))
  const budget = Number(option(rest, '--budget'))
  const numstat = readFileSync(option(rest, '--numstat'), 'utf8')
  const targets = rest.filter((arg) => arg.length > 0)
  const durations = JSON.parse(
    readFileSync(io.durationsPath ?? DURATIONS_PATH, 'utf8'),
  )
  const result = selectBurnIn({
    targets,
    count,
    budget,
    specSeconds: secondsPerSpec(durations),
    lines: changedLines(numstat),
  })
  if (result.capped) {
    io.out(
      `Burn-in budget: ${String(targets.length)} targets × ${String(count)} ≈ ${fmt(result.estimated)} s > ${String(budget)} s; most changed lines first`,
    )
    if (result.count < count) {
      io.out(
        `Burn-in count lowered: ${String(count)} → ${String(result.count)} (top spec ${fmt(result.kept[0].seconds)} s)`,
      )
    }
    for (const spec of result.kept) {
      io.out(`  kept: ${spec.path} ${fmt(spec.seconds)} s`)
    }
    for (const spec of result.dropped) {
      io.out(`  dropped: ${String(spec.lines)} ${spec.path}`)
    }
  }
  io.out(
    `Burn-in estimate: ${fmt(result.total)} s (${String(result.targets.length)} specs × ${String(result.count)})`,
  )
  const joined = result.targets.join(' ')
  io.output(`targets=${joined}`)
  io.output(`count=${String(result.count)}`)
  io.output(`has_targets=${String(result.targets.length > 0)}`)
  io.out(
    result.targets.length > 0
      ? `Burn-in targets: ${joined}`
      : 'No burn-in targets',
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
