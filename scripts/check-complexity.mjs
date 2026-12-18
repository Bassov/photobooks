#!/usr/bin/env node
/**
 * Complexity limit for product and kit code (src/**, uikit/src/**; tests excluded).
 *
 * `complexityBaselinePlugin` wraps ESLint's core `complexity` rule: a function
 * above `COMPLEXITY_LIMIT` fails `pnpm lint` unless `complexity-baseline.mjs`
 * lists it (file + function name) at a value it does not exceed. A listed
 * function may shrink, never grow; a new function may not go over the limit.
 *
 * CLI (`pnpm complexity:report`): prints today's distribution and the baseline
 * entries that can shrink; `--write` regenerates the baseline from the tree.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Linter } from 'eslint'
import { builtinRules } from 'eslint/use-at-your-own-risk'
import * as prettier from 'prettier'
import tseslint from 'typescript-eslint'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** New or changed functions in src/** may not go above this (classic variant). */
export const COMPLEXITY_LIMIT = 15

export const BASELINE_FILE = 'scripts/complexity-baseline.mjs'

/** ESLint globs of the product code the limit applies to. */
export const PRODUCT_FILES = ['src/**/*.{ts,tsx}']
export const PRODUCT_IGNORES = [
  'src/**/*.d.ts',
  'src/**/*.{test,spec,bench}.{ts,tsx}',
  'src/**/*.test-helpers.ts',
  'src/**/{testing,__tests__,__mocks__}/**',
]

/** ESLint globs of the kit source: the same limit and baseline, tests excluded as in src. */
export const KIT_FILES = ['uikit/src/**/*.{ts,tsx}']
export const KIT_IGNORES = PRODUCT_IGNORES.map((glob) => `uikit/${glob}`)
/** fv2-kit-shelf-split splits mountShelf; drop this ignore after it merges. */
export const KIT_SHELF_IGNORE = 'uikit/src/shelf/**'

/**
 * Same set as PRODUCT_FILES minus PRODUCT_IGNORES, for the CLI walk.
 * @param {string} rel posix path relative to the repo root
 */
export function isProductSource(rel) {
  if (!rel.startsWith('src/') || !/\.tsx?$/.test(rel)) return false
  if (rel.endsWith('.d.ts')) return false
  if (/\.(test|spec|bench)\.tsx?$/.test(rel)) return false
  if (rel.endsWith('.test-helpers.ts')) return false
  return !/\/(testing|__tests__|__mocks__)\//.test(rel)
}

/**
 * Same set as KIT_FILES minus KIT_IGNORES and KIT_SHELF_IGNORE, for the CLI walk.
 * @param {string} rel posix path relative to the repo root
 */
export function isKitSource(rel) {
  if (!rel.startsWith('uikit/src/') || rel.startsWith('uikit/src/shelf/')) {
    return false
  }
  return isProductSource(rel.slice('uikit/'.length))
}

/** The trees the limit covers: CLI walk roots and their report labels. */
const SOURCES = [
  { label: 'src/**', dir: 'src', accept: isProductSource },
  { label: 'uikit/src/**', dir: 'uikit/src', accept: isKitSource },
]

/**
 * @typedef {{ name: string, complexity: number, line: number }} Measure
 * @typedef {Readonly<Record<string, readonly number[]>>} FileBaseline
 * @typedef {Readonly<Record<string, FileBaseline>>} Baseline
 */

const coreComplexity = builtinRules.get('complexity')

/**
 * @param {any} parent the function's parent node
 * @returns {string | null} the binding or key a function is assigned to
 */
function ownName(parent) {
  const key =
    parent?.type === 'VariableDeclarator'
      ? parent.id
      : parent?.type === 'Property' || parent?.type === 'PropertyDefinition'
        ? parent.key
        : null
  return key?.type === 'Identifier' ? key.name : null
}

/**
 * Core names anonymous functions only by kind ("Arrow function"): add the
 * binding they are assigned to, else the nearest named enclosing function, so
 * baseline keys tell them apart.
 * @param {string} name core's name, e.g. "Arrow function" or "Function 'f'"
 * @param {any} node the function node
 */
export function displayName(name, node) {
  if (name.includes("'")) return name
  const own = ownName(node.parent)
  if (own !== null) return `${name} '${own}'`
  for (let p = node.parent; p; p = p.parent) {
    if (!/Function/.test(p.type)) continue
    const outer = p.id?.name ?? ownName(p.parent)
    if (outer) return `${name} in '${outer}'`
  }
  return name
}

/**
 * Listeners that run core `complexity` at max 0 (every function reports) and
 * hand the file's functions to `onFile` when the program's code path ends.
 * @param {import('eslint').Rule.RuleContext} context
 * @param {(found: (Measure & { node: import('eslint').Rule.Node })[]) => void} onFile
 * @returns {import('eslint').Rule.RuleListener}
 */
function measuring(context, onFile) {
  /** @type {(Measure & { node: import('eslint').Rule.Node })[]} */
  const found = []
  const listeners = /** @type {import('eslint').Rule.RuleModule} */ (
    coreComplexity
  ).create(
    /** @type {import('eslint').Rule.RuleContext} */ (
      /** @type {unknown} */ ({
        sourceCode: context.sourceCode,
        options: [0],
        /** @param {{ node: import('eslint').Rule.Node, data: { name: string, complexity: number } }} d */
        report: (d) => {
          found.push({
            node: d.node,
            name: displayName(d.data.name, d.node),
            complexity: d.data.complexity,
            line: d.node.loc?.start.line ?? 0,
          })
        },
      })
    ),
  )
  const coreEnd =
    /** @type {(codePath: { origin: string }, node: unknown) => void} */ (
      listeners.onCodePathEnd
    )
  return {
    ...listeners,
    /** @param {{ origin: string }} codePath @param {unknown} node */
    onCodePathEnd(codePath, node) {
      coreEnd(codePath, node)
      if (codePath.origin === 'program') onFile(found)
    },
  }
}

/**
 * Pair a name's over-limit functions with its baseline values, both largest
 * first: each function must stay at or below its partner, and there may be no
 * more of them than baseline values.
 * @param {readonly { name: string, complexity: number }[]} found every function in a file
 * @param {FileBaseline} allowed the file's baseline (name → values)
 * @param {number} limit
 * @returns {{ index: number, cap: number | null }[]} offenders (cap null = not in the baseline)
 */
export function overLimit(found, allowed, limit) {
  /** @type {Map<string, number[]>} */
  const byName = new Map()
  found.forEach((f, index) => {
    if (f.complexity <= limit) return
    byName.set(f.name, [...(byName.get(f.name) ?? []), index])
  })
  /** @type {{ index: number, cap: number | null }[]} */
  const out = []
  for (const [name, indices] of byName) {
    const caps = [...(allowed[name] ?? [])].sort((a, b) => b - a)
    indices
      .sort((a, b) => found[b].complexity - found[a].complexity)
      .forEach((index, k) => {
        const cap = k < caps.length ? caps[k] : null
        if (cap === null || found[index].complexity > cap) {
          out.push({ index, cap })
        }
      })
  }
  return out.sort((a, b) => a.index - b.index)
}

/**
 * Baseline entries that are above today's values: shrink them.
 * @param {readonly Measure[]} found every function in a file
 * @param {FileBaseline} allowed
 * @param {number} limit
 * @returns {string[]} `name: current < baseline` lines (current 0 = gone or under the limit)
 */
export function shrinkable(found, allowed, limit) {
  /** @type {string[]} */
  const out = []
  for (const [name, values] of Object.entries(allowed)) {
    const current = found
      .filter((f) => f.name === name && f.complexity > limit)
      .map((f) => f.complexity)
      .sort((a, b) => b - a)
    ;[...values]
      .sort((a, b) => b - a)
      .forEach((cap, k) => {
        const now = current[k] ?? 0
        if (now < cap) out.push(`${name}: ${now} < ${cap}`)
      })
  }
  return out
}

/** @type {import('eslint').Rule.RuleModule} */
const baselineRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Core complexity with a per-function baseline: new functions stay under the limit, listed ones do not grow',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: { type: 'integer', minimum: 0 },
          baseline: { type: 'object' },
        },
        required: ['max', 'baseline'],
        additionalProperties: false,
      },
    ],
    messages: {
      newOverLimit:
        '{{name}} has a complexity of {{complexity}}. Maximum allowed for new code is {{max}}: split it up.',
      grown:
        '{{name}} has a complexity of {{complexity}}, above its baseline {{cap}} in ' +
        BASELINE_FILE +
        ': it may shrink, not grow. Split it up.',
    },
  },
  create(context) {
    const { max, baseline } =
      /** @type {{ max: number, baseline: Baseline }} */ (context.options[0])
    const rel = path
      .relative(context.cwd, path.resolve(context.cwd, context.filename))
      .split(path.sep)
      .join('/')
    return measuring(context, (found) => {
      for (const { index, cap } of overLimit(found, baseline[rel] ?? {}, max)) {
        const f = found[index]
        context.report({
          node: f.node,
          loc: f.node.loc?.start ?? { line: f.line, column: 0 },
          messageId: cap === null ? 'newOverLimit' : 'grown',
          data: {
            name: f.name,
            complexity: String(f.complexity),
            max: String(max),
            cap: String(cap),
          },
        })
      }
    })
  },
}

/** Local ESLint plugin: rule `baseline`. */
export const complexityBaselinePlugin = {
  meta: { name: 'complexity-baseline' },
  rules: { baseline: baselineRule },
}

/**
 * Every function's complexity in one source file.
 * @param {string} rel posix path (decides TS vs TSX)
 * @param {string} source
 * @returns {Measure[]}
 */
export function measureSource(rel, source) {
  /** @type {Measure[]} */
  const out = []
  const linter = new Linter()
  const messages = linter.verify(
    source,
    [
      {
        files: ['**/*.{ts,tsx}'],
        languageOptions: { parser: tseslint.parser },
        plugins: {
          m: {
            rules: {
              measure: {
                create: (context) =>
                  measuring(context, (found) => {
                    for (const { name, complexity, line } of found) {
                      out.push({ name, complexity, line })
                    }
                  }),
              },
            },
          },
        },
        rules: { 'm/measure': 'error' },
      },
    ],
    rel,
  )
  const fatal = messages.find((m) => m.fatal)
  if (fatal) throw new Error(`${rel}:${fatal.line}: ${fatal.message}`)
  return out
}

/**
 * @param {string} dir absolute
 * @returns {string[]} absolute paths
 */
function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const abs = path.join(dir, e.name)
    return e.isDirectory() ? walk(abs) : [abs]
  })
}

/**
 * @param {string} root
 * @returns {Map<string, Measure[]>} product and kit file → its functions
 */
export function measureTree(root) {
  /** @type {Map<string, Measure[]>} */
  const out = new Map()
  for (const { dir, accept } of SOURCES) {
    for (const abs of walk(path.join(root, dir)).sort()) {
      const rel = path.relative(root, abs).split(path.sep).join('/')
      if (!accept(rel)) continue
      out.set(rel, measureSource(rel, fs.readFileSync(abs, 'utf8')))
    }
  }
  return out
}

/**
 * @param {Map<string, readonly Measure[]>} tree
 * @param {readonly number[]} thresholds
 * @returns {{ functions: number, over: { threshold: number, count: number }[] }}
 */
export function distribution(tree, thresholds) {
  const all = [...tree.values()].flat()
  return {
    functions: all.length,
    over: thresholds.map((threshold) => ({
      threshold,
      count: all.filter((f) => f.complexity > threshold).length,
    })),
  }
}

/**
 * @param {Map<string, readonly Measure[]>} tree
 * @param {number} limit
 * @returns {Baseline}
 */
export function buildBaseline(tree, limit) {
  /** @type {Record<string, Record<string, number[]>>} */
  const out = {}
  for (const [rel, found] of tree) {
    for (const f of found) {
      if (f.complexity <= limit) continue
      const file = (out[rel] ??= {})
      file[f.name] = [...(file[f.name] ?? []), f.complexity].sort(
        (a, b) => b - a,
      )
    }
  }
  return out
}

/**
 * @param {Baseline} baseline
 * @param {number} limit
 * @returns {Promise<string>} the baseline module, prettier-formatted
 */
export async function formatBaselineModule(baseline, limit) {
  const count = Object.values(baseline)
    .flatMap((file) => Object.values(file))
    .flat().length
  const text = [
    '/**',
    ` * Functions in src/** and uikit/src/** above the complexity limit (${String(limit)})`,
    ' * when it landed: file → function name → values. `pnpm lint` fails when one grows or',
    ' * a function not listed here goes over the limit. Lower or drop an entry when',
    ' * its function shrinks (`pnpm complexity:report` lists them); never raise one.',
    ` * Generated by \`pnpm complexity:report --write\` (${String(count)} functions).`,
    ' * @type {Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>}',
    ' */',
    `export const COMPLEXITY_BASELINE = ${JSON.stringify(baseline)}`,
    '',
  ].join('\n')
  return prettier.format(text, { ...PRETTIER_OPTIONS, parser: 'babel' })
}

/** Mirrors the repo .prettierrc so --write output passes format:check. */
const PRETTIER_OPTIONS = {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
}

/**
 * @param {readonly string[]} argv
 * @param {string} root
 * @param {Baseline} baseline
 * @param {(line: string) => void} log
 * @returns {Promise<number>} exit code
 */
export async function run(argv, root, baseline, log) {
  const tree = measureTree(root)
  for (const { label, accept } of SOURCES) {
    const part = new Map([...tree].filter(([rel]) => accept(rel)))
    if (part.size === 0) continue
    const { functions, over } = distribution(part, [10, 12, 15, 20])
    log(
      `complexity: ${String(functions)} functions in ${label} (tests excluded)`,
    )
    for (const { threshold, count } of over) {
      const share = (100 * count) / Math.max(functions, 1)
      log(`  > ${String(threshold)}: ${String(count)} (${share.toFixed(2)} %)`)
    }
  }
  if (argv.includes('--write')) {
    const next = buildBaseline(tree, COMPLEXITY_LIMIT)
    fs.mkdirSync(path.join(root, path.dirname(BASELINE_FILE)), {
      recursive: true,
    })
    fs.writeFileSync(
      path.join(root, BASELINE_FILE),
      await formatBaselineModule(next, COMPLEXITY_LIMIT),
    )
    log(`complexity: wrote ${BASELINE_FILE}`)
    return 0
  }
  for (const [rel, allowed] of Object.entries(baseline)) {
    for (const line of shrinkable(
      tree.get(rel) ?? [],
      allowed,
      COMPLEXITY_LIMIT,
    )) {
      log(`complexity: shrink the baseline, ${rel} ${line}`)
    }
  }
  return 0
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { COMPLEXITY_BASELINE } = await import('./complexity-baseline.mjs')
  process.exitCode = await run(
    process.argv.slice(2),
    ROOT,
    COMPLEXITY_BASELINE,
    (l) => {
      console.log(l)
    },
  )
}
