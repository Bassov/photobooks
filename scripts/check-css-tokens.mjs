#!/usr/bin/env node
/**
 * Fail when product CSS under src/ uses raw colors, font-sizes, or border-radii
 * outside the token files (docs/design.md Theme B). Product TS/TSX string and
 * template literals are scanned for raw colours too: book/output paths are
 * exempt, the remaining chrome hits are capped per file by the baseline.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { TS_COLOUR_BASELINE } from './check-css-tokens.baseline.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const ALLOWED_FILES = new Set([
  path.join(ROOT, 'styles', 'tokens.css'),
  path.join(ROOT, 'public', 'fonts', 'fonts.css'),
])

const COLOR_RE =
  /(?:^|[^-\w])(?:#[0-9a-fA-F]{3,8}\b|(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\()/g
const FONT_SIZE_RE = /font-size\s*:\s*[^;{}]*?\d+(?:\.\d+)?(?:px|rem|em)\b/gi
const RADIUS_RE = /border-radius\s*:\s*[^;{}]*?\d+(?:\.\d+)?(?:px|rem|em)\b/gi

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walkCss(dir) {
  /** @type {string[]} */
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name)
    const st = fs.statSync(abs)
    if (st.isDirectory()) out.push(...walkCss(abs))
    else if (name.endsWith('.css')) out.push(abs)
  }
  return out
}

/**
 * Strip comments so false positives in docs do not fail the gate.
 * @param {string} css
 */
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/**
 * @param {string} file
 * @param {string} css
 * @returns {{ rule: string, match: string }[]}
 */
export function findCssTokenViolations(file, css) {
  if (ALLOWED_FILES.has(path.resolve(file))) return []
  const body = stripComments(css)
  /** @type {{ rule: string, match: string }[]} */
  const hits = []
  for (const re of [
    ['color', COLOR_RE],
    ['font-size', FONT_SIZE_RE],
    ['border-radius', RADIUS_RE],
  ]) {
    const [rule, pattern] = re
    pattern.lastIndex = 0
    let m
    while ((m = pattern.exec(body)) !== null) {
      hits.push({ rule, match: m[0].trim() })
    }
  }
  return hits
}

/** Raw colour inside a TS string: #rgb(a), #rrggbb(aa) or a colour function. */
const TS_COLOR_RE =
  /(?:^|[^-\w&])(?:#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|(?:rgba?|hsla?|oklch|oklab)\s*\()/g

/**
 * Paths (posix, relative to the repo root) whose colours are book / photo
 * content or output, not UI chrome. A trailing `/` exempts the directory.
 * @type {ReadonlyArray<{ path: string, reason: string }>}
 */
export const TS_COLOUR_EXEMPT = [
  { path: 'src/core/pdf/', reason: 'PDF output paints the printed book' },
  { path: 'src/core/cover.ts', reason: 'cover colours are book content' },
  {
    path: 'src/polka/cover/colours.ts',
    reason: 'the cover cloth swatches are book content the user picks',
  },
  {
    path: 'src/core/ops/frameLook.ts',
    reason: 'frame looks are page content the user picks',
  },
  { path: 'src/render/', reason: 'spread painter draws book pages' },
  { path: 'src/site/book/', reason: 'site book reader paints the pages' },
  { path: 'src/site/export/', reason: 'site export writes the published book' },
  {
    path: 'src/site/renderSitePage.tsx',
    reason: 'published site page, not editor chrome',
  },
  { path: 'src/site/sampleSite.ts', reason: 'sample site content' },
  {
    path: 'src/site/siteModel.ts',
    reason: 'published book paper / endpaper / cover ink colours',
  },
  {
    path: 'src/derivatives/',
    reason: 'photo derivatives decode / encode pixels',
  },
]

/**
 * @param {string} rel posix path relative to the repo root
 * @returns {boolean}
 */
export function isTsColourExempt(rel) {
  return TS_COLOUR_EXEMPT.some((e) =>
    e.path.endsWith('/') ? rel.startsWith(e.path) : rel === e.path,
  )
}

/**
 * Product TS sources only: no declarations, tests or test helpers.
 * @param {string} rel posix path relative to the repo root
 * @returns {boolean}
 */
export function isProductTsSource(rel) {
  if (!/\.tsx?$/.test(rel) || rel.endsWith('.d.ts')) return false
  if (/\.(test|spec|bench|test-helpers)\.tsx?$/.test(rel)) return false
  return !/(^|\/)(testing|__tests__|__mocks__)\//.test(rel)
}

/**
 * Raw colours in string and template literals (comments and code are ignored).
 * @param {string} file
 * @param {string} source
 * @returns {string[]}
 */
export function findTsColourHits(file, source) {
  TS_COLOR_RE.lastIndex = 0
  if (!TS_COLOR_RE.test(source)) return []
  const sf = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    false,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  /** @type {string[]} */
  const hits = []
  /** @param {ts.Node} node */
  const visit = (node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      TS_COLOR_RE.lastIndex = 0
      let m
      while ((m = TS_COLOR_RE.exec(node.text)) !== null) {
        hits.push(m[0].replace(/^[^#a-z]/i, ''))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return hits
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walkTs(dir) {
  /** @type {string[]} */
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name)
    if (fs.statSync(abs).isDirectory()) out.push(...walkTs(abs))
    else if (/\.tsx?$/.test(name)) out.push(abs)
  }
  return out
}

/**
 * Raw colour counts per chrome TS file (exempt paths and tests skipped).
 * @param {string} root
 * @returns {Map<string, string[]>}
 */
export function countTsColours(root) {
  /** @type {Map<string, string[]>} */
  const counts = new Map()
  for (const abs of walkTs(path.join(root, 'src'))) {
    const rel = path.relative(root, abs).split(path.sep).join('/')
    if (!isProductTsSource(rel) || isTsColourExempt(rel)) continue
    const hits = findTsColourHits(rel, fs.readFileSync(abs, 'utf8'))
    if (hits.length > 0) counts.set(rel, hits)
  }
  return counts
}

/**
 * A chrome TS file fails when it holds more raw colours than its baseline
 * ceiling (0 when absent).
 * @param {string} root
 * @param {Readonly<Record<string, number>>} baseline
 * @returns {{ file: string, rule: string, match: string }[]}
 */
export function checkTsColours(root, baseline) {
  /** @type {{ file: string, rule: string, match: string }[]} */
  const violations = []
  for (const [file, hits] of countTsColours(root)) {
    const cap = baseline[file] ?? 0
    if (hits.length > cap) {
      violations.push({
        file,
        rule: 'ts-colour',
        match: `${hits.length} raw colours > baseline ${cap}: ${hits.join(', ')}`,
      })
    }
  }
  return violations
}

/**
 * Baseline entries above the current count: lower them (the count only goes down).
 * @param {string} root
 * @param {Readonly<Record<string, number>>} baseline
 * @returns {string[]}
 */
export function staleTsColourBaseline(root, baseline) {
  const counts = countTsColours(root)
  return Object.entries(baseline)
    .filter(([file, cap]) => (counts.get(file)?.length ?? 0) < cap)
    .map(([file, cap]) => `${file}: ${counts.get(file)?.length ?? 0} < ${cap}`)
}

/**
 * Light-theme `--muted-foreground` must stay ≥ WCAG AA on kit `--muted` (`#dcdcdc`).
 * Locked to kit v0.9.3 hex in `styles/tokens.css` / axe contrast gate.
 */
export const MUTED_FOREGROUND_LIGHT_AA = '#535152'

/**
 * Read the first `--muted-foreground:` hex from a CSS string (Theme B light block).
 * @param {string} css
 * @returns {string | null}
 */
export function readMutedForegroundLight(css) {
  const body = stripComments(css)
  const m = /--muted-foreground\s*:\s*(#[0-9a-fA-F]{3,8})\b/.exec(body)
  return m ? m[1].toLowerCase() : null
}

/**
 * @param {string} [root]
 * @returns {{ file: string, rule: string, match: string }[]}
 */
export function checkMutedForegroundAa(root = ROOT) {
  const tokensPath = path.join(root, 'styles', 'tokens.css')
  if (!fs.existsSync(tokensPath)) {
    return [
      {
        file: 'styles/tokens.css',
        rule: 'muted-foreground-aa',
        match: 'missing tokens.css',
      },
    ]
  }
  const hex = readMutedForegroundLight(fs.readFileSync(tokensPath, 'utf8'))
  if (hex == null) {
    return [
      {
        file: 'styles/tokens.css',
        rule: 'muted-foreground-aa',
        match: 'missing --muted-foreground',
      },
    ]
  }
  if (hex !== MUTED_FOREGROUND_LIGHT_AA) {
    return [
      {
        file: 'styles/tokens.css',
        rule: 'muted-foreground-aa',
        match: `expected ${MUTED_FOREGROUND_LIGHT_AA}, got ${hex}`,
      },
    ]
  }
  return []
}

/**
 * @param {string} [root]
 * @param {Readonly<Record<string, number>>} [baseline] TS colour ceilings
 */
export function checkCssTokens(root = ROOT, baseline = TS_COLOUR_BASELINE) {
  const src = path.join(root, 'src')
  /** @type {{ file: string, rule: string, match: string }[]} */
  const violations = []
  for (const file of walkCss(src)) {
    const css = fs.readFileSync(file, 'utf8')
    for (const hit of findCssTokenViolations(file, css)) {
      violations.push({
        file: path.relative(root, file),
        rule: hit.rule,
        match: hit.match,
      })
    }
  }
  violations.push(...checkMutedForegroundAa(root))
  violations.push(...checkTsColours(root, baseline))
  return violations
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  const violations = checkCssTokens()
  if (violations.length > 0) {
    console.error('check-css-tokens: raw values outside token files:')
    for (const v of violations) {
      console.error(`  ${v.file}: [${v.rule}] ${v.match}`)
    }
    process.exit(1)
  }
  for (const line of staleTsColourBaseline(ROOT, TS_COLOUR_BASELINE)) {
    console.log(`check-css-tokens: lower the baseline, ${line}`)
  }
  console.log('check-css-tokens: ok')
}
