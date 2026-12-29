#!/usr/bin/env node
/**
 * The daily mutation finding: survivors of the nightly run in day-only files
 * (scripts/stryker-scope.mjs), on lines a commit brought since FINDING_SINCE,
 * each with the PR that brought its line (`git blame`). A PR's
 * `stryker-diff` no longer mutates those files, so this is where such a
 * survivor shows up instead of passing silently.
 * Usage: node scripts/stryker-daily-finding.mjs <mutation.json> <out.md>
 * Prints the number of findings; `stryker-full.yml` files it as an issue.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isRisky } from './stryker-scope.mjs'

/** The day PR mutation narrowed to RISKY; older lines had a PR run. */
export const FINDING_SINCE = '2026-12-29'
export const FINDING_TITLE = 'Daily mutation finding'
/** Rows in the issue body; GitHub caps a body at 65 536 characters. */
export const ROW_LIMIT = 300

const UNSCORED = new Set(['Survived', 'NoCoverage'])

/**
 * @typedef {{ status?: string, mutatorName?: string, location?: { start?: { line?: number } } }} Mutant
 * @typedef {Record<string, { mutants?: Mutant[] }>} FileMap
 * @typedef {{ file: string, line: number, mutator: string, status: string }} Survivor
 * @typedef {{ sha: string, time: number, summary: string }} Commit
 */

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
 * Survived / NoCoverage mutants of day-only files, sorted by file and line.
 * @param {FileMap} files
 * @param {string} root
 * @returns {Survivor[]}
 */
export function dayOnlySurvivors(files, root) {
  /** @type {Survivor[]} */
  const out = []
  for (const [key, entry] of Object.entries(files)) {
    const file = relativeFile(key, root)
    if (isRisky(file)) continue
    for (const mutant of entry.mutants ?? []) {
      const status = mutant.status ?? ''
      const line = mutant.location?.start?.line
      if (!UNSCORED.has(status) || typeof line !== 'number') continue
      out.push({ file, line, mutator: mutant.mutatorName ?? '', status })
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
}

/**
 * Final line → commit, from `git blame --porcelain`.
 * @param {string} text
 * @returns {Map<number, Commit>}
 */
export function parseBlame(text) {
  /** @type {Map<string, Commit>} */
  const commits = new Map()
  /** @type {Map<number, Commit>} */
  const lines = new Map()
  /** @type {Commit | undefined} */
  let current
  for (const row of text.split('\n')) {
    const head = /^([0-9a-f]{40}) \d+ (\d+)/.exec(row)
    if (head) {
      const sha = head[1]
      current = commits.get(sha)
      if (!current) {
        current = { sha, time: 0, summary: '' }
        commits.set(sha, current)
      }
      lines.set(Number(head[2]), current)
      continue
    }
    if (!current) continue
    if (row.startsWith('committer-time ')) {
      current.time = Number(row.slice('committer-time '.length))
    } else if (row.startsWith('summary ')) {
      current.summary = row.slice('summary '.length)
    }
  }
  return lines
}

/**
 * PR number of a squash-merge subject (`… (#123)`), or null.
 * @param {string} summary
 */
export function prOf(summary) {
  const match = /\(#(\d+)\)$/.exec(summary.trim())
  return match ? Number(match[1]) : null
}

/**
 * Survivors on lines committed at or after `since`, with their commit.
 * @param {Survivor[]} survivors
 * @param {(file: string) => Map<number, Commit>} blame
 * @param {string} since ISO date
 * @returns {(Survivor & { commit: Commit })[]}
 */
export function newSurvivors(survivors, blame, since) {
  const cutoff = Date.parse(since) / 1000
  /** @type {Map<string, Map<number, Commit>>} */
  const byFile = new Map()
  const out = []
  for (const survivor of survivors) {
    let lines = byFile.get(survivor.file)
    if (!lines) {
      lines = blame(survivor.file)
      byFile.set(survivor.file, lines)
    }
    const commit = lines.get(survivor.line)
    if (!commit || commit.time < cutoff) continue
    out.push({ ...survivor, commit })
  }
  return out
}

/**
 * Markdown body of the finding, grouped by the PR that brought each line.
 * @param {(Survivor & { commit: Commit })[]} rows
 * @param {{ since: string, runUrl?: string, limit?: number }} opts
 */
export function formatFinding(rows, opts) {
  const limit = opts.limit ?? ROW_LIMIT
  const lines = [
    `# ${FINDING_TITLE}`,
    '',
    `${String(rows.length)} mutant(s) of the nightly run survive in day-only files (\`scripts/stryker-scope.mjs\`) on lines brought since ${opts.since}. A PR's \`stryker-diff\` does not mutate these files: kill each with a test, or move its folder to \`RISKY\`.`,
  ]
  if (opts.runUrl) lines.push('', `Run: ${opts.runUrl}`)
  /** @type {Map<string, (Survivor & { commit: Commit })[]>} */
  const groups = new Map()
  for (const row of rows.slice(0, limit)) {
    const pr = prOf(row.commit.summary)
    const key =
      pr === null
        ? `Commit ${row.commit.sha.slice(0, 7)} ${row.commit.summary}`
        : `#${String(pr)} ${row.commit.summary}`
    const group = groups.get(key) ?? []
    group.push(row)
    groups.set(key, group)
  }
  for (const [key, group] of groups) {
    lines.push('', `## ${key}`, '')
    for (const row of group) {
      lines.push(
        `- \`${row.file}:${String(row.line)}\` ${row.mutator} (${row.status})`,
      )
    }
  }
  if (rows.length > limit) {
    lines.push('', `… and ${String(rows.length - limit)} more.`)
  }
  return `${lines.join('\n')}\n`
}

/**
 * @param {string} file
 * @returns {Map<number, Commit>}
 */
function gitBlame(file) {
  if (!fs.existsSync(file)) return new Map()
  const text = execFileSync('git', ['blame', '--porcelain', '--', file], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  return parseBlame(text)
}

/**
 * @param {string[]} argv
 * @param {{ root?: string, blame?: (file: string) => Map<number, Commit>, env?: Record<string, string | undefined>, write?: (s: string) => void }} [opts]
 */
export function main(argv, opts = {}) {
  const [reportPath, outPath] = argv
  if (!reportPath || !outPath) {
    throw new Error('usage: stryker-daily-finding.mjs <mutation.json> <out.md>')
  }
  const root = opts.root ?? process.cwd()
  const env = opts.env ?? process.env
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  const rows = newSurvivors(
    dayOnlySurvivors(report.files ?? {}, root),
    opts.blame ?? gitBlame,
    FINDING_SINCE,
  )
  fs.writeFileSync(
    outPath,
    formatFinding(rows, { since: FINDING_SINCE, runUrl: env.RUN_URL }),
  )
  ;(opts.write ?? ((s) => process.stdout.write(s)))(`${String(rows.length)}\n`)
  return rows.length
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main(process.argv.slice(2))
}
