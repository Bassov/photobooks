// Inventory of the agent rules (FV2-7): every agent-instruction file, its lines,
// one row per rule with a class from quality/rules-inventory.json, and the
// rules budget from quality/budgets.json.
//   node scripts/inventory-rules.mjs            rule table + file table
//   node scripts/inventory-rules.mjs --summary  file table only
//   node scripts/inventory-rules.mjs --check    exit 1 over budget, on unclassified or stale rows
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The instruction files plus the files they link as rules (RULES.md, openspec/config.yaml).
export const RULE_FILE_RX =
  /^(AGENTS\.md|CLAUDE\.md|\.claude\/(rules|skills|commands|agents)\/.+\.md|quality\/[^/]+\.md|docs\/agent-loop(\.md|\/.+\.md)|docs\/roadmap\/RULES\.md|openspec\/config\.yaml)$/
// The orchestrator ledger's set (photobooks-orch bin/ledger.py RULE_RX): the 469/869 history.
export const LEDGER_RX =
  /^(CLAUDE\.md|AGENTS\.md|docs\/agent-loop.*|docs\/roadmap\/RULES\.md|openspec\/config\.yaml|quality\/.*\.md|\.claude\/(skills|commands|agents|hooks)\/.*)$/
export const CLASSES = ['delete', 'script', 'judgement']
export const INVENTORY_PATH = 'quality/rules-inventory.json'
export const BUDGETS_PATH = 'quality/budgets.json'

/** Python splitlines() count: a last line without a newline still counts. */
export function lineCount(text) {
  if (text === '') return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

function slug(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  return words.slice(0, 6).join('-') || 'row'
}

const FENCE_RX = /^\s*(```|~~~)/
const HEADING_RX = /^#{1,6}(\s|$)/
const LIST_RX = /^\s*([-*+]|\d+[.)])\s+/
const TABLE_RX = /^\s*\|/
const TABLE_SEP_RX = /^\s*\|[\s:|-]+$/
const YAML_KEY_RX = /^\s*[\w-]+:\s*([|>][-+]?)?\s*$/

/**
 * Rule rows of one file: list items (with continuation lines), table body rows,
 * prose paragraphs, fenced blocks and front matter. Headings, blank lines and
 * table headers are not rules; in YAML, bare `key:` lines act as headings.
 */
export function parseRules(file, text) {
  const yaml = /\.ya?ml$/.test(file)
  const lines = text.split('\n')
  if (text.endsWith('\n')) lines.pop()
  const rows = []
  const seen = new Map()
  let cur = null
  let fence = null
  let tableRow = 0
  const open = (kind, line, raw) => {
    const label = kind === 'code' || kind === 'frontmatter' ? kind : raw
    const base = `${file}#${slug(label)}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    cur = {
      id: n === 1 ? base : `${base}-${String(n)}`,
      file,
      line,
      lines: 1,
      kind,
      text: raw.trim().slice(0, 80),
    }
    rows.push(cur)
  }
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (fence) {
      cur.lines++
      if (raw.trim().startsWith(fence)) {
        fence = null
        cur = null
      }
      continue
    }
    if (i === 0 && raw === '---' && !yaml) {
      open('frontmatter', 1, '---')
      fence = '---'
      continue
    }
    if (FENCE_RX.test(raw)) {
      open('code', i + 1, raw)
      fence = raw.trim().slice(0, 3)
      continue
    }
    if (
      raw.trim() === '' ||
      HEADING_RX.test(raw) ||
      (yaml && YAML_KEY_RX.test(raw))
    ) {
      cur = null
      tableRow = 0
      continue
    }
    if (TABLE_RX.test(raw)) {
      tableRow++
      cur = null
      if (tableRow > 1 && !TABLE_SEP_RX.test(raw))
        open('table', i + 1, raw.replace(/\|/g, ' '))
      continue
    }
    tableRow = 0
    const item = LIST_RX.exec(raw)
    if (item) open('item', i + 1, raw.slice(item[0].length))
    else if (cur) cur.lines++
    else open('paragraph', i + 1, raw)
  }
  return rows
}

/** Class per row: a per-row override, else the file default; reports gaps and stale overrides. */
export function classify(rows, inventory) {
  const files = inventory.files ?? {}
  const overrides = inventory.rules ?? {}
  const ids = new Set(rows.map((r) => r.id))
  const classified = rows.map((r) => {
    const cls = overrides[r.id] ?? files[r.file]
    return { ...r, class: CLASSES.includes(cls) ? cls : null }
  })
  return {
    rows: classified,
    unclassified: classified.filter((r) => r.class === null).map((r) => r.id),
    stale: Object.keys(overrides).filter((id) => !ids.has(id)),
  }
}

/** Fails when the rules' total lines exceed budgets.rules.maxLines. */
export function checkBudget(total, budgets) {
  const max = budgets.rules.maxLines
  const ok = total <= max
  return {
    ok,
    message: `rules: ${String(total)} lines, budget ${String(max)} (target ${String(budgets.rules.target)})${ok ? '' : ` — ${String(total - max)} over`}`,
  }
}

/** Files, rows and totals for a repo, given its tracked paths and a reader. */
export function inventory({ paths, readFile }) {
  const files = paths.filter((p) => RULE_FILE_RX.test(p)).sort()
  const texts = new Map(
    [...new Set([...files, ...paths.filter((p) => LEDGER_RX.test(p))])].map(
      (p) => [p, readFile(p)],
    ),
  )
  const sizes = files.map((file) => ({
    file,
    lines: lineCount(texts.get(file)),
  }))
  const ledgerFiles = paths.filter((p) => LEDGER_RX.test(p))
  return {
    files: sizes,
    total: sizes.reduce((s, f) => s + f.lines, 0),
    ledger: {
      files: ledgerFiles.length,
      lines: ledgerFiles.reduce((s, p) => s + lineCount(texts.get(p)), 0),
    },
    rows: files.flatMap((file) => parseRules(file, texts.get(file))),
  }
}

/** A plain-text table: columns padded to the widest cell. */
export function table(headers, body) {
  const width = headers.map((h, c) =>
    Math.max(h.length, ...body.map((r) => String(r[c]).length)),
  )
  const line = (cells) =>
    cells
      .map((v, c) => String(v).padEnd(width[c]))
      .join('  ')
      .trimEnd()
  return [
    line(headers),
    line(width.map((w) => '-'.repeat(w))),
    ...body.map(line),
  ].join('\n')
}

export function defaultIo(root) {
  return {
    listFiles: () =>
      execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
        .split('\n')
        .filter(Boolean),
    readFile: (p) => fs.readFileSync(path.join(root, p), 'utf8'),
  }
}

export function main({ argv, log, error, listFiles, readFile }) {
  const inv = inventory({ paths: listFiles(), readFile })
  const { rows, unclassified, stale } = classify(
    inv.rows,
    JSON.parse(readFile(INVENTORY_PATH)),
  )
  const budget = checkBudget(inv.total, JSON.parse(readFile(BUDGETS_PATH)))
  if (!argv.includes('--summary')) {
    const text = argv.includes('--text')
    log(
      table(
        ['rule', 'line', 'lines', 'class', ...(text ? ['text'] : [])],
        rows.map((r) => [
          r.id,
          r.line,
          r.lines,
          r.class ?? '?',
          ...(text ? [r.text] : []),
        ]),
      ),
    )
    log('')
  }
  const fileRows = inv.files.map(({ file, lines }) => {
    const mine = rows.filter((r) => r.file === file)
    const n = (cls) => mine.filter((r) => r.class === cls).length
    return [
      file,
      lines,
      mine.length,
      n('delete'),
      n('script'),
      n('judgement'),
      n(null),
    ]
  })
  const sum = (c) => fileRows.reduce((s, r) => s + r[c], 0)
  fileRows.push(['total', inv.total, sum(2), sum(3), sum(4), sum(5), sum(6)])
  log(
    table(
      ['file', 'lines', 'rules', 'delete', 'script', 'judgement', '?'],
      fileRows,
    ),
  )
  log(
    `ledger set (469 on 2 Nov, 869 on 7 Dec): ${String(inv.ledger.lines)} lines in ${String(inv.ledger.files)} files`,
  )
  log(budget.message)
  for (const id of unclassified) error(`unclassified: ${id}`)
  for (const id of stale) error(`stale override: ${id}`)
  if (!argv.includes('--check')) return 0
  return budget.ok && unclassified.length === 0 && stale.length === 0 ? 0 : 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main({
    argv: process.argv.slice(2),
    log: console.log,
    error: console.error,
    ...defaultIo(process.cwd()),
  })
}
