import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FINDING_SINCE,
  FINDING_TITLE,
  ROW_LIMIT,
  dayOnlySurvivors,
  formatFinding,
  main,
  newSurvivors,
  parseBlame,
  prOf,
  relativeFile,
} from './stryker-daily-finding.mjs'

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)
const NEW = Date.parse('2027-01-02') / 1000
const OLD = Date.parse('2026-11-01') / 1000

/**
 * @param {string} status
 * @param {number} line
 * @param {string} [mutatorName]
 */
const mutant = (status, line, mutatorName = 'BooleanLiteral') => ({
  status,
  mutatorName,
  location: { start: { line } },
})

describe('relativeFile', () => {
  it('keeps a relative key and strips the root of an absolute one', () => {
    expect(relativeFile('src/a.ts', '/repo')).toBe('src/a.ts')
    expect(relativeFile('/repo/src/a.ts', '/repo')).toBe('src/a.ts')
  })
})

describe('dayOnlySurvivors', () => {
  it('keeps Survived and NoCoverage of day-only files, sorted', () => {
    const files = {
      'src/polka/plan/PlanHost.tsx': {
        mutants: [
          mutant('Survived', 9),
          mutant('Killed', 3),
          mutant('NoCoverage', 4, 'ArrowFunction'),
          { status: 'Survived' },
        ],
      },
      '/repo/src/editor/editorKeymap.ts': { mutants: [mutant('Survived', 2)] },
      'src/core/cover.ts': { mutants: [mutant('Survived', 1)] },
      'src/render/SpreadView.tsx': {},
    }
    expect(dayOnlySurvivors(files, '/repo')).toEqual([
      {
        file: 'src/editor/editorKeymap.ts',
        line: 2,
        mutator: 'BooleanLiteral',
        status: 'Survived',
      },
      {
        file: 'src/polka/plan/PlanHost.tsx',
        line: 4,
        mutator: 'ArrowFunction',
        status: 'NoCoverage',
      },
      {
        file: 'src/polka/plan/PlanHost.tsx',
        line: 9,
        mutator: 'BooleanLiteral',
        status: 'Survived',
      },
    ])
  })

  it('reads a mutant without a name or status as nothing', () => {
    const files = {
      'src/lib/clamp.ts': {
        mutants: [
          { location: { start: { line: 1 } } },
          { status: 'Survived', location: { start: { line: 5 } } },
        ],
      },
    }
    expect(dayOnlySurvivors(files, '/repo')).toEqual([
      { file: 'src/lib/clamp.ts', line: 5, mutator: '', status: 'Survived' },
    ])
  })
})

describe('parseBlame', () => {
  it('maps each final line to its commit', () => {
    const text = [
      `${SHA_A} 1 1 2`,
      'author A',
      `committer-time ${String(NEW)}`,
      'summary fix(x): one (#12)',
      'filename src/a.ts',
      '\tline one',
      `${SHA_A} 2 2`,
      '\tline two',
      `${SHA_B} 7 3 1`,
      `committer-time ${String(OLD)}`,
      'summary chore: old',
      '\tline three',
      '',
    ].join('\n')
    const lines = parseBlame(text)
    expect(lines.get(1)).toEqual({
      sha: SHA_A,
      time: NEW,
      summary: 'fix(x): one (#12)',
    })
    expect(lines.get(2)).toBe(lines.get(1))
    expect(lines.get(3)).toEqual({
      sha: SHA_B,
      time: OLD,
      summary: 'chore: old',
    })
    expect(lines.size).toBe(3)
  })

  it('ignores headers before the first commit line', () => {
    expect(parseBlame('summary stray\ncommitter-time 5\n').size).toBe(0)
  })
})

describe('prOf', () => {
  it('reads the squash-merge number at the end of the subject', () => {
    expect(prOf('fix(x): one (#1547)')).toBe(1547)
    expect(prOf('fix(x): one (#1547) ')).toBe(1547)
    expect(prOf('Revert (#12) thing')).toBeNull()
    expect(prOf('chore: no pr')).toBeNull()
  })
})

describe('newSurvivors', () => {
  it('keeps lines committed on or after the day, blaming each file once', () => {
    const atDay = Date.parse('2026-12-29') / 1000
    const newCommit = { sha: SHA_A, time: atDay, summary: 's (#1)' }
    const oldCommit = { sha: SHA_B, time: atDay - 1, summary: 'old' }
    /** @type {string[]} */
    const blamed = []
    const blame = (/** @type {string} */ file) => {
      blamed.push(file)
      return new Map([
        [1, newCommit],
        [2, oldCommit],
      ])
    }
    const base = { mutator: 'M', status: 'Survived' }
    const rows = newSurvivors(
      [
        { ...base, file: 'src/a.ts', line: 1 },
        { ...base, file: 'src/a.ts', line: 2 },
        { ...base, file: 'src/a.ts', line: 3 },
        { ...base, file: 'src/b.ts', line: 1 },
      ],
      blame,
      '2026-12-29',
    )
    expect(rows).toEqual([
      { ...base, file: 'src/a.ts', line: 1, commit: newCommit },
      { ...base, file: 'src/b.ts', line: 1, commit: newCommit },
    ])
    expect(blamed).toEqual(['src/a.ts', 'src/b.ts'])
  })
})

describe('formatFinding', () => {
  const pr = { sha: SHA_A, time: NEW, summary: 'feat(x): thing (#7)' }
  const direct = { sha: SHA_B, time: NEW, summary: 'chore: direct' }
  const row = (/** @type {number} */ line, commit = pr) => ({
    file: 'src/polka/a.tsx',
    line,
    mutator: 'ConditionalExpression',
    status: 'Survived',
    commit,
  })

  it('groups the rows by the PR that brought them', () => {
    expect(
      formatFinding([row(3), row(5, direct), row(8)], {
        since: '2026-12-29',
        runUrl: 'https://run/1',
      }),
    ).toBe(
      [
        `# ${FINDING_TITLE}`,
        '',
        "3 mutant(s) of the nightly run survive in day-only files (`scripts/stryker-scope.mjs`) on lines brought since 2026-12-29. A PR's `stryker-diff` does not mutate these files: kill each with a test, or move its folder to `RISKY`.",
        '',
        'Run: https://run/1',
        '',
        '## #7 feat(x): thing (#7)',
        '',
        '- `src/polka/a.tsx:3` ConditionalExpression (Survived)',
        '- `src/polka/a.tsx:8` ConditionalExpression (Survived)',
        '',
        '## Commit bbbbbbb chore: direct',
        '',
        '- `src/polka/a.tsx:5` ConditionalExpression (Survived)',
        '',
      ].join('\n'),
    )
  })

  it('cuts the list at the limit and counts the rest', () => {
    const text = formatFinding([row(1), row(2), row(3)], {
      since: 'd',
      limit: 2,
    })
    expect(text).not.toContain('Run:')
    expect(text).toContain('a.tsx:2')
    expect(text).not.toContain('a.tsx:3')
    expect(text.endsWith('\n… and 1 more.\n')).toBe(true)
  })

  it('keeps the default limit under the issue body cap', () => {
    const rows = Array.from({ length: ROW_LIMIT + 5 }, (_, i) => row(i + 1))
    const text = formatFinding(rows, { since: 'd' })
    expect(text.length).toBeLessThan(65_536)
    expect(text).toContain('… and 5 more.')
  })
})

describe('main', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-finding-'))
  const report = path.join(dir, 'mutation.json')
  const out = path.join(dir, 'finding.md')

  it('writes the finding of a day-only survivor and prints its count', () => {
    fs.writeFileSync(
      report,
      JSON.stringify({
        files: {
          'src/polka/a.tsx': { mutants: [mutant('Survived', 2)] },
          'src/core/b.ts': { mutants: [mutant('Survived', 2)] },
        },
      }),
    )
    let printed = ''
    const count = main([report, out], {
      root: '/repo',
      env: { RUN_URL: 'https://run/9' },
      blame: () =>
        new Map([[2, { sha: SHA_A, time: NEW, summary: 'feat: a (#3)' }]]),
      write: (s) => {
        printed += s
      },
    })
    expect(count).toBe(1)
    expect(printed).toBe('1\n')
    const text = fs.readFileSync(out, 'utf8')
    expect(text).toContain(`since ${FINDING_SINCE}`)
    expect(text).toContain('Run: https://run/9')
    expect(text).toContain('## #3 feat: a (#3)')
    expect(text).toContain('`src/polka/a.tsx:2`')
    expect(text).not.toContain('src/core/b.ts')
  })

  it('blames with git: an old line and a missing file are no finding', () => {
    fs.writeFileSync(
      report,
      JSON.stringify({
        files: {
          'src/main.tsx': { mutants: [mutant('Survived', 1)] },
          'src/gone/away.ts': { mutants: [mutant('Survived', 1)] },
        },
      }),
    )
    let printed = ''
    const count = main([report, out], {
      env: {},
      write: (s) => {
        printed += s
      },
    })
    expect(count).toBe(0)
    expect(printed).toBe('0\n')
    expect(fs.readFileSync(out, 'utf8')).toContain('0 mutant(s)')
  })

  it('reads a report without files as empty', () => {
    fs.writeFileSync(report, '{}')
    expect(main([report, out], { env: {}, write: () => {} })).toBe(0)
  })

  it('asks for both paths', () => {
    expect(() => main([report])).toThrow('usage:')
  })
})
