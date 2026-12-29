#!/usr/bin/env node
/**
 * Local `check:fast` unit step (pre-push and the A loop): Vitest runs only the
 * tests related to the diff vs the merge-base with origin/main, with fewer
 * fast-check runs. CI runs the full suite (`pnpm test:coverage`) instead.
 */
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import * as fc from 'fast-check'

export const BASE_REF = 'origin/main'
export const LOCAL_FC_NUM_RUNS = '25'

const REPORT_ARGS = ['--coverage', '--reporter=dot', '--silent']
// A partial run cannot meet the global thresholds; patch-coverage still gates
// the changed lines from the same lcov, and CI keeps the thresholds.
const NO_GLOBAL_THRESHOLDS = [
  'lines',
  'functions',
  'statements',
  'branches',
].map((k) => `--coverage.thresholds.${k}=0`)

/**
 * Vitest workers for the local run: the CPUs the host load leaves free, at
 * most Vitest's own default (CPUs − 1) and at least a quarter of the CPUs
 * (min 1). On a loaded host every extra worker slows each test, so 5 s test
 * and 1 s `findBy` timeouts fire; the floor keeps a full run finishing.
 * @param {number} cpus `os.availableParallelism()`
 * @param {number} load1 1-minute load average
 * @returns {number}
 */
export function localMaxWorkers(cpus, load1) {
  const most = Math.max(1, cpus - 1)
  const least = Math.max(1, Math.floor(cpus / 4))
  return Math.min(most, Math.max(least, Math.floor(cpus - load1)))
}

/**
 * @param {string | null} base merge-base SHA, or null for the full suite
 * @param {number} maxWorkers
 * @returns {string[]}
 */
export function vitestArgv(base, maxWorkers) {
  const run = ['pnpm', 'exec', 'vitest', 'run', `--maxWorkers=${maxWorkers}`]
  if (base === null) return [...run, ...REPORT_ARGS]
  return [
    ...run,
    '--changed',
    base,
    '--passWithNoTests',
    ...NO_GLOBAL_THRESHOLDS,
    ...REPORT_ARGS,
  ]
}

/**
 * Global fast-check numRuns for the Vitest setup file: the local `FC_NUM_RUNS`
 * outside CI, else no override (CI keeps each test's own numRuns).
 * @param {NodeJS.ProcessEnv} env
 * @returns {number | undefined}
 */
export function localFcNumRuns(env) {
  if (env.CI) return undefined
  const n = Number(env.FC_NUM_RUNS)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

/**
 * Vitest setup hook: applies `localFcNumRuns` as the fast-check default.
 * Explicit per-test `numRuns` still win.
 * @param {NodeJS.ProcessEnv} env
 * @param {(p: { numRuns: number }) => void} [configure]
 * @returns {number | undefined}
 */
export function configureLocalFcNumRuns(env, configure = fc.configureGlobal) {
  const numRuns = localFcNumRuns(env)
  if (numRuns !== undefined) configure({ numRuns })
  return numRuns
}

/**
 * @param {typeof spawnSync} spawn
 * @param {string} ref
 * @returns {string | null}
 */
export function mergeBase(spawn, ref) {
  const r = spawn('git', ['merge-base', 'HEAD', ref], { encoding: 'utf8' })
  const sha = r.status === 0 ? String(r.stdout).trim() : ''
  return sha === '' ? null : sha
}

/**
 * @param {{ env?: NodeJS.ProcessEnv, spawn?: typeof spawnSync, write?: (s: string) => void, cpus?: number, load1?: number }} [io]
 * @returns {number}
 */
export function main(io = {}) {
  const env = io.env ?? process.env
  const spawn = io.spawn ?? spawnSync
  const write = io.write ?? ((s) => process.stderr.write(s))
  const workers = localMaxWorkers(
    io.cpus ?? os.availableParallelism(),
    io.load1 ?? os.loadavg()[0],
  )
  // UNIT_CHANGED_BASE: another ref to diff against (e.g. after origin/main moved).
  const ref = env.UNIT_CHANGED_BASE || BASE_REF
  const base = mergeBase(spawn, ref)
  if (base === null) {
    write(`unit-changed: no merge-base with ${ref}; running the full suite\n`)
  }
  const [cmd, ...args] = vitestArgv(base, workers)
  const r = spawn(cmd, args, {
    env: { ...env, FC_NUM_RUNS: env.FC_NUM_RUNS ?? LOCAL_FC_NUM_RUNS },
    stdio: 'inherit',
  })
  return r.status ?? 1
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main()
}
