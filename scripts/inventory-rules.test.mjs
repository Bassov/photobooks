import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  checkBudget,
  classify,
  defaultIo,
  inventory,
  lineCount,
  main,
  parseRules,
  table,
} from './inventory-rules.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function repo(files) {
  return {
    listFiles: () => Object.keys(files),
    readFile: (p) => {
      if (!(p in files)) throw new Error(`no ${p}`)
      return files[p]
    },
  }
}

function run(files, argv = []) {
  const out = []
  const err = []
  const code = main({
    argv,
    log: (s) => out.push(s),
    error: (s) => err.push(s),
    ...repo(files),
  })
  return { code, out: out.join('\n'), err }
}

const RULES_MD = [
  '# Title',
  '',
  '- Use workers.',
  '  more of it',
  '- Use workers.',
  '',
  'Prose line.',
  '',
].join('\n')

function fixture({
  maxLines = 7,
  rules = {},
  files = { 'AGENTS.md': 'judgement' },
} = {}) {
  return {
    'AGENTS.md': RULES_MD,
    'src/app.ts': 'x\n',
    'quality/rules-inventory.json': JSON.stringify({ files, rules }),
    'quality/budgets.json': JSON.stringify({ rules: { maxLines, target: 5 } }),
  }
}

describe('lineCount', () => {
  it.each([
    ['', 0],
    ['a', 1],
    ['a\n', 1],
    ['a\nb', 2],
    ['a\n\n', 2],
  ])('counts %j as %i lines', (text, n) => {
    expect(lineCount(text)).toBe(n)
  })
})

describe('parseRules', () => {
  it('makes one row per list item with its continuation lines, and one per paragraph', () => {
    const rows = parseRules('AGENTS.md', RULES_MD)

    expect(rows.map((r) => [r.id, r.line, r.lines, r.kind])).toEqual([
      ['AGENTS.md#use-workers', 3, 2, 'item'],
      ['AGENTS.md#use-workers-2', 5, 1, 'item'],
      ['AGENTS.md#prose-line', 7, 1, 'paragraph'],
    ])
  })

  it('skips table headers and separators and keeps body rows', () => {
    const rows = parseRules(
      'a.md',
      '| A | B |\n| --- | :-: |\n| one | two |\n\n| x |\n',
    )

    expect(rows.map((r) => r.id)).toEqual(['a.md#one-two'])
    expect(rows[0].kind).toBe('table')
  })

  it('counts a fenced block and front matter as one row each, whatever is inside', () => {
    const text = [
      '---',
      'name: x',
      '---',
      '1. Step one',
      '```',
      '- not a rule',
      '# nor this',
      '```',
      'after',
    ].join('\n')

    const rows = parseRules('s.md', text)

    expect(rows.map((r) => [r.id, r.lines])).toEqual([
      ['s.md#frontmatter', 3],
      ['s.md#step-one', 1],
      ['s.md#code', 4],
      ['s.md#after', 1],
    ])
  })

  it('treats bare YAML keys and comments as headings, list items as rules', () => {
    const text = [
      'rules:',
      '  proposal:',
      "    - 'Keep it short.'",
      '# note',
      'context: |',
      '  Language: en',
    ].join('\n')

    const rows = parseRules('openspec/config.yaml', text)

    expect(rows.map((r) => r.id)).toEqual([
      'openspec/config.yaml#keep-it-short',
      'openspec/config.yaml#language-en',
    ])
  })

  it('names a row without words "row" and a --- in a Markdown body a paragraph', () => {
    expect(parseRules('a.md', 'x\n\n!!!\n---\n').map((r) => r.id)).toEqual([
      'a.md#x',
      'a.md#row',
    ])
  })
})

describe('classify', () => {
  const rows = parseRules('AGENTS.md', RULES_MD)

  it('takes a row override over the file default', () => {
    const {
      rows: out,
      unclassified,
      stale,
    } = classify(rows, {
      files: { 'AGENTS.md': 'judgement' },
      rules: { 'AGENTS.md#use-workers-2': 'delete' },
    })

    expect(out.map((r) => r.class)).toEqual([
      'judgement',
      'delete',
      'judgement',
    ])
    expect(unclassified).toEqual([])
    expect(stale).toEqual([])
  })

  it('reports rows with no or an unknown class, and overrides that match no row', () => {
    const { unclassified, stale } = classify(rows, {
      rules: { 'AGENTS.md#prose-line': 'maybe', 'AGENTS.md#gone': 'delete' },
    })

    expect(unclassified).toEqual([
      'AGENTS.md#use-workers',
      'AGENTS.md#use-workers-2',
      'AGENTS.md#prose-line',
    ])
    expect(stale).toEqual(['AGENTS.md#gone'])
  })
})

describe('checkBudget', () => {
  const budgets = { rules: { maxLines: 500, target: 400 } }

  it('passes at the budget', () => {
    expect(checkBudget(500, budgets)).toEqual({
      ok: true,
      message: 'rules: 500 lines, budget 500 (target 400)',
    })
  })

  it('fails one line over', () => {
    expect(checkBudget(501, budgets)).toEqual({
      ok: false,
      message: 'rules: 501 lines, budget 500 (target 400) — 1 over',
    })
  })
})

describe('inventory', () => {
  it('counts only rule files, and the ledger set apart', () => {
    const inv = inventory({
      paths: [
        'AGENTS.md',
        '.claude/rules/a.md',
        '.claude/hooks/h.sh',
        'docs/other.md',
      ],
      readFile: (p) => (p === '.claude/hooks/h.sh' ? 'a\nb\nc\n' : 'one\n'),
    })

    expect(inv.files).toEqual([
      { file: '.claude/rules/a.md', lines: 1 },
      { file: 'AGENTS.md', lines: 1 },
    ])
    expect(inv.total).toBe(2)
    expect(inv.ledger).toEqual({ files: 2, lines: 4 })
  })
})

describe('table', () => {
  it('pads columns to the widest cell', () => {
    expect(table(['a', 'bb'], [['xyz', 1]])).toBe('a    bb\n---  --\nxyz  1')
  })
})

describe('main', () => {
  it('prints the rule table and the file table with totals', () => {
    const { code, out, err } = run(fixture(), ['--text'])

    expect(code).toBe(0)
    expect(err).toEqual([])
    expect(out).toMatch(
      /AGENTS\.md#use-workers-2\s+5\s+1\s+judgement\s+Use workers\./,
    )
    expect(out).toMatch(/total\s+7\s+3\s+0\s+0\s+3\s+0/)
    expect(out).toContain(
      'ledger set (469 on 2 Nov, 869 on 7 Dec): 7 lines in 1 files',
    )
  })

  it('prints only the file table with --summary', () => {
    const { out } = run(fixture(), ['--summary'])

    expect(out).not.toContain('AGENTS.md#use-workers')
    expect(out).toContain('rules: 7 lines, budget 7 (target 5)')
  })

  it('--check passes at the budget and fails one line over', () => {
    expect(run(fixture({ maxLines: 7 }), ['--check']).code).toBe(0)
    expect(run(fixture({ maxLines: 6 }), ['--check']).code).toBe(1)
  })

  it('--check fails on unclassified rows and on stale overrides; without --check it only reports', () => {
    const unclassified = fixture({ files: {} })
    const stale = fixture({ rules: { 'AGENTS.md#gone': 'delete' } })

    expect(run(unclassified, ['--check']).code).toBe(1)
    expect(run(stale, ['--check']).code).toBe(1)
    expect(run(unclassified).code).toBe(0)
    expect(run(unclassified).err).toContain(
      'unclassified: AGENTS.md#prose-line',
    )
    expect(run(stale).err).toEqual(['stale override: AGENTS.md#gone'])
  })
})

describe('defaultIo', () => {
  it('lists tracked files and reads them from the repo root', () => {
    const io = defaultIo(ROOT)

    expect(io.listFiles()).toContain('AGENTS.md')
    expect(io.readFile('CLAUDE.md')).toContain('@AGENTS.md')
  })
})
