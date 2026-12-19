#!/usr/bin/env node
/**
 * Gate on the merged e2e lcov (CI `integration` job, "Merge e2e coverage").
 *
 * A PR runs only the e2e specs its diff relates to (e2e-scope). Kit specs
 * (`e2e/kit-*`) drive `/uikit/`, which the coverage build does not
 * instrument, so a scope made only of them merges an empty lcov. That is
 * not a failure: the step writes `upload=false` and Codecov is skipped.
 * Any other empty lcov fails: a scope with a product spec, the full suite
 * (`full=true`, push to main / schedule / dispatch), or no scope at all.
 *
 * Usage: `node scripts/e2e-coverage-gate.mjs --lcov <file> --full <bool>
 * --specs "<e2e-scope specs>" [--output <GITHUB_OUTPUT>]`; `--specs` takes the
 * e2e-scope filters (`/e2e/kit-a\.spec\.ts$`, optionally with `:<line>`).
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const KIT_FILTER = /^\/e2e\/kit-[^/]+$/

/**
 * @param {string} specs space-separated e2e-scope filters
 * @returns {boolean} true when every filter is a kit spec (and there is one)
 */
export function kitOnlyScope(specs) {
  const filters = specs.split(/\s+/).filter((filter) => filter.length > 0)
  return (
    filters.length > 0 && filters.every((filter) => KIT_FILTER.test(filter))
  )
}

/**
 * @param {{ lcov: string, full: boolean, specs: string }} input
 *   lcov = the merged lcov text ('' when missing)
 * @returns {{ ok: boolean, upload: boolean, reason: string }}
 */
export function coverageGate({ lcov, full, specs }) {
  if (lcov.trim().length > 0) {
    return { ok: true, upload: true, reason: 'e2e coverage present' }
  }
  if (full) {
    return {
      ok: false,
      upload: false,
      reason: 'empty e2e coverage on the full suite',
    }
  }
  if (kitOnlyScope(specs)) {
    return {
      ok: true,
      upload: false,
      reason:
        'empty e2e coverage from a kit-only scope (no instrumented source); Codecov upload skipped',
    }
  }
  return {
    ok: false,
    upload: false,
    reason: 'empty e2e coverage on a scope with product specs',
  }
}

/**
 * @param {string[]} argv
 * @param {string} name
 * @returns {string}
 */
function option(argv, name) {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}

/**
 * @param {string[]} argv
 * @param {{ out: (line: string) => void, output: (line: string) => void }} io
 * @returns {number} exit code
 */
export function main(argv, io) {
  const path = option(argv, '--lcov')
  const lcov = path && existsSync(path) ? readFileSync(path, 'utf8') : ''
  const result = coverageGate({
    lcov,
    full: option(argv, '--full') === 'true',
    specs: option(argv, '--specs'),
  })
  io.output(`upload=${String(result.upload)}`)
  io.out(`e2e-coverage-gate: ${result.reason}`)
  return result.ok ? 0 : 1
}

/**
 * `main` with console output and `--output` appended as `key=value` lines.
 * @param {string[]} argv
 * @returns {number} exit code
 */
export function cli(argv) {
  const outputPath = option(argv, '--output')
  return main(argv, {
    out: (line) => {
      console.log(line)
    },
    output: (line) => {
      if (outputPath) appendFileSync(outputPath, `${line}\n`)
    },
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = cli(process.argv.slice(2))
}
