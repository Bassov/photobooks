import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { afterAll, describe, expect, it } from 'vitest'
import {
  BASELINE_FILE,
  COMPLEXITY_LIMIT,
  buildBaseline,
  complexityBaselinePlugin,
  distribution,
  formatBaselineModule,
  isKitSource,
  isProductSource,
  measureSource,
  measureTree,
  overLimit,
  run,
  shrinkable,
} from './check-complexity.mjs'
import { COMPLEXITY_BASELINE } from './complexity-baseline.mjs'

/**
 * A function of the given classic complexity (1 + one `if` per extra path).
 * @param {string} name
 * @param {number} complexity
 */
function fn(name, complexity) {
  const ifs = Array.from(
    { length: complexity - 1 },
    (_, i) => `  if (a === ${String(i)}) return ${String(i)}`,
  )
  return [
    `export function ${name}(a: number): number {`,
    ...ifs,
    '  return -1',
    '}',
  ].join('\n')
}

const LIMIT = 5

/**
 * Lint `source` as `rel` with the baseline rule at LIMIT.
 * @param {string} rel
 * @param {string} source
 * @param {Record<string, Record<string, number[]>>} baseline
 */
function lint(rel, source, baseline) {
  return new Linter({ cwd: '/repo' }).verify(
    source,
    [
      {
        files: ['**/*.ts'],
        languageOptions: { parser: tseslint.parser },
        plugins: { 'complexity-baseline': complexityBaselinePlugin },
        rules: {
          'complexity-baseline/baseline': ['error', { max: LIMIT, baseline }],
        },
      },
    ],
    `/repo/${rel}`,
  )
}

describe('complexity-baseline/baseline (ESLint rule)', () => {
  it('fails a new function over the limit', () => {
    const messages = lint('src/a.ts', fn('big', LIMIT + 1), {})
    expect(messages.map((m) => [m.line, m.message])).toEqual([
      [
        1,
        "Function 'big' has a complexity of 6. Maximum allowed for new code is 5: split it up.",
      ],
    ])
  })

  it('passes a new function at the limit', () => {
    expect(lint('src/a.ts', fn('ok', LIMIT), {})).toEqual([])
  })

  it('fails a baseline function that grows', () => {
    const source = `${fn('ok', 2)}\n${fn('big', 9)}`
    const messages = lint('src/a.ts', source, {
      'src/a.ts': { "Function 'big'": [8] },
    })
    expect(messages.map((m) => [m.line, m.message])).toEqual([
      [
        5,
        `Function 'big' has a complexity of 9, above its baseline 8 in ${BASELINE_FILE}: it may shrink, not grow. Split it up.`,
      ],
    ])
  })

  it('passes a baseline function that stays or shrinks', () => {
    const baseline = { 'src/a.ts': { "Function 'big'": [8] } }
    expect(lint('src/a.ts', fn('big', 8), baseline)).toEqual([])
    expect(lint('src/a.ts', fn('big', 7), baseline)).toEqual([])
  })

  it('does not lend a baseline entry to another file', () => {
    const messages = lint('src/b.ts', fn('big', 8), {
      'src/a.ts': { "Function 'big'": [8] },
    })
    expect(messages).toHaveLength(1)
  })
})

describe('overLimit', () => {
  const at = (/** @type {number[]} */ ...values) =>
    values.map((complexity) => ({ name: 'Arrow function', complexity }))

  it('pairs same-name functions largest first', () => {
    const allowed = { 'Arrow function': [20, 16] }
    expect(overLimit(at(16, 3, 20), allowed, LIMIT)).toEqual([])
    expect(overLimit(at(17, 20), allowed, LIMIT)).toEqual([
      { index: 0, cap: 16 },
    ])
  })

  it('flags one more over-limit function than the baseline lists', () => {
    expect(
      overLimit(at(20, 16, 6), { 'Arrow function': [20, 16] }, LIMIT),
    ).toEqual([{ index: 2, cap: null }])
  })
})

describe('shrinkable', () => {
  it('lists entries above today, including gone ones', () => {
    const found = [
      { name: "Function 'a'", complexity: 7, line: 1 },
      { name: "Function 'b'", complexity: 9, line: 2 },
    ]
    const allowed = {
      "Function 'a'": [9],
      "Function 'b'": [9],
      "Function 'c'": [8],
    }
    expect(shrinkable(found, allowed, LIMIT)).toEqual([
      "Function 'a': 7 < 9",
      "Function 'c': 0 < 8",
    ])
  })
})

describe('measureSource', () => {
  it('measures every function, TSX included', () => {
    const source = `export const A = (p: { x?: { y: number } }) => <b>{p.x?.y ?? 0}</b>\n${fn('f', 3)}`
    expect(measureSource('src/A.tsx', source)).toEqual([
      { name: "Arrow function 'A'", complexity: 3, line: 1 },
      { name: "Function 'f'", complexity: 3, line: 2 },
    ])
  })

  it('names anonymous functions by binding, key or enclosing function', () => {
    const source = [
      'export function Outer() { return [1].map((x) => x) }',
      'const o = { k: () => 1, m() { return 2 } }',
      'class C { f = () => 1 }',
      'const g = function () { return () => 3 }',
      'setTimeout(() => 4)',
    ].join('\n')
    expect(measureSource('src/a.ts', source).map((m) => m.name)).toEqual([
      "Arrow function in 'Outer'",
      "Function 'Outer'",
      "Method 'k'",
      "Method 'm'",
      "Method 'f'",
      "Class field initializer 'f'",
      "Arrow function in 'g'",
      "Function 'g'",
      'Arrow function',
    ])
  })

  it('throws on a parse error', () => {
    expect(() => measureSource('src/x.ts', 'const = ')).toThrow(
      /^src\/x\.ts:1: /,
    )
  })
})

describe('isProductSource', () => {
  it.each([
    ['src/a.ts', true],
    ['src/ui/B.tsx', true],
    ['src/a.d.ts', false],
    ['src/a.test.ts', false],
    ['src/a.spec.tsx', false],
    ['src/a.bench.ts', false],
    ['src/a.test-helpers.ts', false],
    ['src/x/testing/a.ts', false],
    ['src/x/__mocks__/a.ts', false],
    ['scripts/a.ts', false],
    ['src/a.css', false],
  ])('%s → %s', (rel, expected) => {
    expect(isProductSource(rel)).toBe(expected)
  })
})

describe('tree report', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'complexity-'))
  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })
  const big = COMPLEXITY_LIMIT + 2
  fs.mkdirSync(path.join(root, 'src', 'testing'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'src', 'a.ts'),
    `${fn('big', big)}\n${fn('small', 2)}`,
  )
  fs.writeFileSync(path.join(root, 'src', 'a.test.ts'), fn('t', big))
  fs.writeFileSync(path.join(root, 'src', 'testing', 'h.ts'), fn('h', big))

  it('measures product files only and builds the baseline', () => {
    const tree = measureTree(root)
    expect([...tree.keys()]).toEqual(['src/a.ts'])
    expect(distribution(tree, [1, 20])).toEqual({
      functions: 2,
      over: [
        { threshold: 1, count: 2 },
        { threshold: 20, count: 0 },
      ],
    })
    expect(buildBaseline(tree, COMPLEXITY_LIMIT)).toEqual({
      'src/a.ts': { "Function 'big'": [big] },
    })
  })

  it('prints the distribution and the entries to shrink', async () => {
    /** @type {string[]} */
    const lines = []
    const code = await run(
      [],
      root,
      { 'src/a.ts': { "Function 'big'": [big + 1] } },
      (l) => lines.push(l),
    )
    expect(code).toBe(0)
    expect(lines).toEqual([
      'complexity: 2 functions in src/** (tests excluded)',
      '  > 10: 1 (50.00 %)',
      '  > 12: 1 (50.00 %)',
      '  > 15: 1 (50.00 %)',
      '  > 20: 0 (0.00 %)',
      `complexity: shrink the baseline, src/a.ts Function 'big': ${String(big)} < ${String(big + 1)}`,
    ])
  })

  it('--write regenerates the baseline module', async () => {
    /** @type {string[]} */
    const lines = []
    await run(['--write'], root, {}, (l) => lines.push(l))
    expect(lines.at(-1)).toBe(`complexity: wrote ${BASELINE_FILE}`)
    const text = fs.readFileSync(path.join(root, BASELINE_FILE), 'utf8')
    expect(text).toBe(
      await formatBaselineModule(
        { 'src/a.ts': { "Function 'big'": [big] } },
        COMPLEXITY_LIMIT,
      ),
    )
    expect(text).toContain(
      `export const COMPLEXITY_BASELINE = { 'src/a.ts': { "Function 'big'": [${String(big)}] } }`,
    )
  })
})

describe('isKitSource', () => {
  it.each([
    ['uikit/src/a.ts', true],
    ['uikit/src/ui/B.tsx', true],
    ['uikit/src/a.d.ts', false],
    ['uikit/src/a.test.ts', false],
    ['uikit/src/x/__tests__/a.ts', false],
    ['uikit/src/shelf/site/shelf.ts', true],
    ['uikit/scripts/a.ts', false],
    ['uikit/vite.config.ts', false],
    ['src/a.ts', false],
  ])('%s → %s', (rel, expected) => {
    expect(isKitSource(rel)).toBe(expected)
  })
})

describe('tree report with the kit', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'complexity-kit-'))
  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })
  const big = COMPLEXITY_LIMIT + 3
  for (const dir of ['src', 'uikit/src/shelf']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true })
  }
  fs.writeFileSync(path.join(root, 'src', 'a.ts'), fn('small', 2))
  fs.writeFileSync(path.join(root, 'uikit/src/k.tsx'), fn('big', big))
  fs.writeFileSync(path.join(root, 'uikit/src/k.test.ts'), fn('t', big))
  fs.writeFileSync(path.join(root, 'uikit/src/shelf/s.ts'), fn('s', big))

  it('measures kit source next to src, shelf included, tests excluded', () => {
    expect(buildBaseline(measureTree(root), COMPLEXITY_LIMIT)).toEqual({
      'uikit/src/k.tsx': { "Function 'big'": [big] },
      'uikit/src/shelf/s.ts': { "Function 's'": [big] },
    })
  })

  it('prints a distribution per tree', async () => {
    /** @type {string[]} */
    const lines = []
    await run([], root, {}, (l) => lines.push(l))
    expect(lines).toEqual([
      'complexity: 1 functions in src/** (tests excluded)',
      '  > 10: 0 (0.00 %)',
      '  > 12: 0 (0.00 %)',
      '  > 15: 0 (0.00 %)',
      '  > 20: 0 (0.00 %)',
      'complexity: 2 functions in uikit/src/** (tests excluded)',
      '  > 10: 2 (100.00 %)',
      '  > 12: 2 (100.00 %)',
      '  > 15: 2 (100.00 %)',
      '  > 20: 0 (0.00 %)',
    ])
  })
})

describe('checked-in baseline', () => {
  it('lists only values above the limit, largest first', () => {
    const values = Object.values(COMPLEXITY_BASELINE).flatMap((file) =>
      Object.values(file),
    )
    expect(values.flat().every((v) => v > COMPLEXITY_LIMIT)).toBe(true)
    expect(
      values.every((v) => v.join() === [...v].sort((a, b) => b - a).join()),
    ).toBe(true)
  })
})
