#!/usr/bin/env node
/**
 * Local B companion to the rig's `e2e-changed` gate: runs the existing e2e
 * specs that look up what the changed `src/` and `uikit/src/` hunks touch:
 * test ids, accessible names / texts (`name:…`) and CSS classes (`class:…`).
 * The rig selects only changed specs and their changed support files, so a
 * `src/` or kit diff that breaks an untouched spec was found by CI alone.
 *
 * Word signals come from hunk lines only (added, removed, context), never
 * whole files. The specs of the diff's `src/<a>/<b>/` areas count one more
 * (`area:…`), so an area's own specs rank first and a diff with no names
 * still selects them.
 *
 * Usage: `node scripts/e2e-related.mjs [--list] [--range <a>..<b>]`
 * (`--list` prints the selection without running; `--range` replays a past
 * diff and keeps specs changed in it). The local run selects what the CI
 * scope below selects (`localSelection`: the reach included), less the
 * specs e2e-changed runs, the flaky ones and the Owner's CI-only ones
 * (named), ranked (reached first, then word matches) and capped
 * (`E2E_RELATED_MAX`, default 12); it prints what falls over the cap and
 * why CI would run the full suite.
 *
 * CI scope (`integration` e2e on a PR): `node scripts/e2e-related.mjs
 * --scope [--base <ref> | --range <a>..<b> | --full] [--output <file>]`
 * selects the specs the diff changed plus every related spec (no cap), or
 * the full suite when the diff touches shared ground (`sharedGround`), and
 * appends `full`, `count`, `total`, `shards` and `specs` (exact Playwright
 * file filters) to `--output` (`$GITHUB_OUTPUT`). The full suite runs on
 * `main` (push, schedule, `workflow_dispatch`).
 *
 * A spec reaches product code through the app it opens, not through its
 * imports: the scope also walks each changed product file up its importers
 * (`reachOf`) to the components that render it, and selects the specs that
 * look up what those whole files produce (`reach:<file>`). A file that
 * reaches more than `MAX_REACH` files, or a product file no spec reaches,
 * runs the full suite, and the summary names why.
 *
 * Sunset: when the rig's own e2e-changed selection maps `src/` → specs,
 * delete this script and call the rig.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { delimiter, dirname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadFlakySpecPaths } from '@albasov/ts-agent-rig/e2e-flaky-list'
import { unitFilter } from './e2e-shard.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_MAX = 12
const SRC_FILE = /^(?:uikit\/)?src\/.*\.(?:ts|tsx|css)$/
const SRC_PATHS = ['src', 'uikit/src']
const PRODUCER =
  /\b(?:data-testid|testId|testid|dataTestId)['"]?\s*[:=]\s*\{?\s*(?:(['"])([^'"\n]+)\1|`([^`\n]*)`)/g
const BY_TEST_ID = /getByTestId\(\s*(?:(['"])([^'"\n]+)\1|`([^`\n]*)`)/g
const ATTR_SELECTOR = /\[data-testid(\^?)=\s*(['"]?)([^'"\]\n]+)\2\]/g
const IMPORT = /(?:from|import\()\s*['"](\.{1,2}\/[^'"]+)['"]/g
/**
 * A name or class more specs than this look up (`Rename`, `pk-topbar`) is
 * common: it ranks a spec but does not select one on its own.
 */
const COMMON = 5
/** Shortest accessible name or text worth matching. */
const MIN_NAME = 4
/** `aria-label="x"`, `title: 'x'`, `label={'x'}` … in source. */
const NAME_ATTR =
  /(?<![\w-])(?:aria-label|title|name|label|placeholder|alt)['"]?\s*[:=]\s*\{?\s*(['"`])([^'"`\n]+)\1/g
/** Spec-style lookups, in e2e specs and in the diff's own unit tests. */
const NAME_QUERY =
  /(?:(?<![\w-])(?:name|hasText)\s*:\s*|\b(?:get|query|find)(?:All)?By(?:Text|Label|Title|Placeholder|AltText)(?:Text)?\(\s*)(['"`])([^'"`\n]+)\1/g
/** JSX text between tags on one line: `<b>Save PDF</b>`. */
const JSX_TEXT = />([^<>{}\n]+)</g
/** A line that is JSX text alone: `  Save PDF`. */
const TEXT_LINE = /^\s*([A-Z][\w ,.'’…:!?-]* [\w ,.'’…:!?-]+)$/
const QUOTED = /(['"`])([^'"`\n]*)\1/g
const CLASS_TOKEN = /^-?[a-zA-Z_][\w-]*$/
/** Specs that open the kit (`/uikit/`) only, never the product. */
const KIT_SPEC = /(?:^|\/)kit-[^/]*\.spec\.ts$/
/** `.class` in a CSS selector or a spec locator string. */
const CLASS_SELECTOR =
  /(?<![\w.\/-])\.(-?[a-zA-Z_][\w-]*)|(?<=[a-z\]])\.(-?[a-zA-Z_][\w-]*-[\w-]*)/g
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/
/** Unit tests, their helpers and type declarations: never in the app. */
const TEST_ONLY =
  /(?:\.test\.[cm]?[jt]sx?|\.test-helpers\.[cm]?[jt]sx?|\.d\.ts)$|\/testing\//
/**
 * A relative module edge in product code: `from './x'`, `import './x.css'`,
 * `import('./x')`, `new URL('./x.worker.ts', import.meta.url)`, CSS
 * `@import './x.css'` (a Vite `?worker` / `?url` suffix is dropped).
 */
const SRC_IMPORT =
  /(?:\bfrom|\bimport\(?|\bnew URL\(|@import(?:\s+url\()?)\s*['"](\.{1,2}\/[^'"?]+)(?:\?[^'"]*)?['"]/g
/** `import type { A } from './a'`: no runtime edge. */
const TYPE_ONLY =
  /^\s*(?:import|export)\s+type\s+(?:\{[^}]*\}|\*(?:\s+as\s+\w+)?|\w+)\s+from\s*['"][^'"]+['"]/gm
/**
 * Files one changed product file may reach before the scope runs the full
 * suite: past ~200 files (`photo/assetPool.ts`) the reach selects nearly
 * every product spec anyway, and the full suite does not lean on the
 * import graph being complete.
 */
export const MAX_REACH = 200

/**
 * Splits a unified diff into the hunk lines (prefix stripped) of each
 * `src/**\/*.{ts,tsx,css}` or `uikit/src/**\/*.{ts,tsx,css}` file. Headers
 * are never hunk lines.
 * @param {string} diff
 * @returns {Map<string, string[]>}
 */
export function hunkLinesByFile(diff) {
  /** @type {Map<string, string[]>} */
  const out = new Map()
  let file = ''
  let inHunk = false
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      file = line.slice(line.lastIndexOf(' b/') + 3)
      inHunk = false
    } else if (line.startsWith('@@')) {
      inHunk = true
    } else if (inHunk && SRC_FILE.test(file) && /^[ +-]/.test(line)) {
      const lines = out.get(file) ?? []
      lines.push(line.slice(1))
      out.set(file, lines)
    }
  }
  return out
}

/**
 * A quoted value becomes an exact id; a template literal with `${` becomes
 * the prefix before it. Empty prefixes are dropped.
 * @param {string | undefined} quoted
 * @param {string | undefined} template
 * @returns {string | null} exact id, or `prefix*`
 */
function idOf(quoted, template) {
  if (quoted !== undefined) return quoted
  const cut = (template ?? '').indexOf('${')
  if (cut === -1) return template || null
  return cut > 0 ? `${(template ?? '').slice(0, cut)}*` : null
}

/**
 * Test ids produced by source lines: `data-testid="x"`, `testId: 'x'`,
 * `` data-testid={`x-${…}`} `` (→ `x-*`), CSS `[data-testid="x"]`.
 * @param {string[]} lines
 * @returns {Set<string>}
 */
export function extractSrcIds(lines) {
  const ids = new Set()
  for (const match of lines.join('\n').matchAll(PRODUCER)) {
    const id = idOf(match[2], match[3])
    if (id) ids.add(id)
  }
  return ids
}

/**
 * Test ids an e2e file looks up: `getByTestId('x')`, `` getByTestId(`x-${…}`) ``,
 * `[data-testid="x"]`, `[data-testid^="x"]` (prefix ids end with `*`).
 * @param {string} text
 * @returns {Set<string>}
 */
export function extractE2eRefs(text) {
  const refs = new Set()
  for (const match of text.matchAll(BY_TEST_ID)) {
    const id = idOf(match[2], match[3])
    if (id) refs.add(id)
  }
  for (const match of text.matchAll(ATTR_SELECTOR)) {
    const id = idOf(undefined, match[3])
    if (id) refs.add(match[1] === '^' && !id.endsWith('*') ? `${id}*` : id)
  }
  return refs
}

/**
 * @param {string} srcId
 * @param {string} ref
 */
function idMatches(srcId, ref) {
  const srcPrefix = srcId.endsWith('*') ? srcId.slice(0, -1) : null
  const refPrefix = ref.endsWith('*') ? ref.slice(0, -1) : null
  if (srcPrefix !== null && refPrefix !== null) {
    return srcPrefix.startsWith(refPrefix) || refPrefix.startsWith(srcPrefix)
  }
  if (srcPrefix !== null) return ref.startsWith(srcPrefix)
  if (refPrefix !== null) return srcId.startsWith(refPrefix)
  return srcId === ref
}

/**
 * @param {Set<string>} srcIds
 * @param {Set<string>} refs
 * @returns {string[]} the source ids some ref matches
 */
export function matchedIds(srcIds, refs) {
  return [...srcIds].filter((id) => [...refs].some((ref) => idMatches(id, ref)))
}

/**
 * A name worth matching: trimmed, ≥4 chars with a letter, no `${…}`, not a
 * path (`./x`, `@scope/x`, `a/b` without a space).
 * @param {string} raw
 * @returns {string | null}
 */
function nameOf(raw) {
  const name = raw.trim()
  if (name.length < MIN_NAME || !/[a-zA-Z]/.test(name)) return null
  if (name.includes('${') || /^[.@/~#]/.test(name)) return null
  if (name.includes('/') && !name.includes(' ')) return null
  return name
}

/**
 * @param {Iterable<RegExpMatchArray>} matches
 * @param {number} group
 * @param {Set<string>} into
 */
function addNames(matches, group, into) {
  for (const match of matches) {
    const name = nameOf(match[group] ?? '')
    if (name) into.add(name)
  }
}

/**
 * Accessible names and texts in source lines: `aria-label` / `title` /
 * `name` / `label` / `placeholder` / `alt` values, JSX text, and the
 * spec-style lookups of the diff's own unit tests (`{ name: 'Save PDF' }`,
 * `getByText('…')`).
 * @param {string[]} lines
 * @returns {Set<string>}
 */
export function extractSrcNames(lines) {
  const names = new Set()
  const text = lines.join('\n')
  addNames(text.matchAll(NAME_ATTR), 2, names)
  addNames(text.matchAll(NAME_QUERY), 2, names)
  addNames(text.matchAll(JSX_TEXT), 1, names)
  for (const line of lines) {
    const match = TEXT_LINE.exec(line)
    if (match) addNames([match], 1, names)
  }
  return names
}

/**
 * Names an e2e file looks elements up by: `name: '…'`, `hasText: '…'`,
 * `getByText` / `getByLabel` / `getByTitle` / `getByPlaceholder` /
 * `getByAltText` literals.
 * @param {string} text
 * @returns {Set<string>}
 */
export function extractE2eNames(text) {
  const names = new Set()
  addNames(text.matchAll(NAME_QUERY), 2, names)
  return names
}

/**
 * @param {string} text
 * @param {Set<string>} into
 */
function addSelectorClasses(text, into) {
  for (const match of text.matchAll(CLASS_SELECTOR)) {
    into.add(match[1] ?? match[2] ?? '')
  }
}

/**
 * CSS class names in source lines: the tokens of quoted strings on
 * `className` / `class` / `classList` lines, `.class` in quoted selectors,
 * and `.class` in the selector lines of a `.css` file (declarations,
 * which end in `;`, are skipped).
 * @param {string[]} lines
 * @param {boolean} [css] the lines are from a `.css` file
 * @returns {Set<string>}
 */
export function extractSrcClasses(lines, css = false) {
  const classes = new Set()
  for (const line of lines) {
    if (css) {
      if (!/;\s*$/.test(line) && !/^\s*\/?\*/.test(line)) {
        addSelectorClasses(line, classes)
      }
      continue
    }
    const onClassLine = /\bclass(?:Name|List)?\b/.test(line)
    for (const [, , value = ''] of line.matchAll(QUOTED)) {
      if (onClassLine) {
        for (const token of value.split(/\s+/)) {
          if (token.length >= 3 && CLASS_TOKEN.test(token)) classes.add(token)
        }
      }
      addSelectorClasses(value, classes)
    }
  }
  return classes
}

/**
 * `.class` selectors in the quoted strings of an e2e file.
 * @param {string} text
 * @returns {Set<string>}
 */
export function extractE2eClasses(text) {
  const classes = new Set()
  for (const [, , value = ''] of text.matchAll(QUOTED)) {
    addSelectorClasses(value, classes)
  }
  return classes
}

/**
 * @typedef {{ srcIds: Set<string>, names: Set<string>, classes: Set<string> }} Lookups
 */

/**
 * Test ids, names and classes of some files' hunk lines.
 * @param {[string, string[]][]} files
 * @returns {Lookups}
 */
function lookupsOf(files) {
  const all = files.flatMap(([, lines]) => lines)
  const classes = new Set()
  for (const [path, lines] of files) {
    for (const name of extractSrcClasses(lines, path.endsWith('.css'))) {
      classes.add(name)
    }
  }
  return {
    srcIds: extractSrcIds(all),
    names: extractSrcNames(all),
    classes,
  }
}

/**
 * Signals of a diff: test ids, names and classes from all its hunk lines;
 * the same from its `uikit/src` hunks alone (`kit`, all a kit spec can
 * see: the kit never imports `src/`); the areas (`src/<a>/<b>/` → `a/b`)
 * its files sit in.
 * @param {Map<string, string[]>} files hunk lines by file
 * @returns {Lookups & { kit: Lookups, areas: Set<string> }}
 */
export function diffSignals(files) {
  const areas = new Set()
  for (const path of files.keys()) {
    const area = /^src\/([\w-]+)\/([\w-]+)\//.exec(path)
    if (area) areas.add(`${area[1]}/${area[2]}`)
  }
  return {
    ...lookupsOf([...files]),
    kit: lookupsOf([...files].filter(([path]) => path.startsWith('uikit/'))),
    areas,
  }
}

/**
 * Whether a spec belongs to an area: its file is `<a>-<b>*.spec.ts`
 * (`polka/finish` → `e2e/polka-finish-sheet.spec.ts`), or it reaches a
 * support file named `<a><B>` (`site/export` → `e2e/fixtures/siteExport.ts`).
 * @param {string} spec
 * @param {Set<string>} reached repo paths the spec reaches through imports
 * @param {string} area
 */
export function specInArea(spec, reached, area) {
  const [a = '', b = ''] = area.split('/')
  const base = spec.slice(spec.lastIndexOf('/') + 1)
  if (base.startsWith(`${a}-${b}-`) || base === `${a}-${b}.spec.ts`) return true
  const stem = `${a}${b.charAt(0).toUpperCase()}${b.slice(1)}`
  return [...reached].some(
    (path) => path.endsWith(`/${stem}.ts`) || path.endsWith(`/${stem}.mjs`),
  )
}

/**
 * Relative imports of an e2e file, resolved to repo paths in `files`.
 * @param {string} path
 * @param {string} text
 * @param {Set<string>} files
 * @returns {string[]}
 */
export function resolveImports(path, text, files) {
  const out = []
  for (const match of text.matchAll(IMPORT)) {
    const base = normalize(join(dirname(path), match[1]))
    const stem = base.replace(/\.(?:m?js|ts)$/, '')
    const hit = [base, `${stem}.ts`, `${stem}.mjs`, `${base}/index.ts`].find(
      (candidate) => files.has(candidate),
    )
    if (hit) out.push(hit)
  }
  return out
}

/**
 * Whether a path is product code: a `src/` or `uikit/src/` `.ts` / `.tsx` /
 * `.css` file that is not a unit test, a test helper (`*.test-helpers.ts`,
 * `testing/`) or a type declaration.
 * @param {string} path
 */
export function isProduct(path) {
  return SRC_FILE.test(path) && !TEST_ONLY.test(path)
}

/**
 * Who imports each product file: relative value imports, side-effect CSS
 * imports, dynamic imports, worker URLs and CSS `@import` (type-only
 * imports carry no runtime edge).
 * @param {Map<string, string>} sources product files by path
 * @returns {Map<string, string[]>} importers by imported path
 */
export function importersOf(sources) {
  const paths = new Set(sources.keys())
  /** @type {Map<string, string[]>} */
  const importers = new Map()
  for (const [path, text] of sources) {
    for (const match of text.replace(TYPE_ONLY, '').matchAll(SRC_IMPORT)) {
      const base = normalize(join(dirname(path), match[1]))
      const stem = base.replace(/\.[cm]?jsx?$/, '')
      const hit = [
        base,
        `${stem}.ts`,
        `${stem}.tsx`,
        `${base}/index.ts`,
        `${base}/index.tsx`,
      ].find((candidate) => paths.has(candidate))
      if (hit === undefined || hit === path) continue
      const list = importers.get(hit) ?? []
      if (!list.includes(path)) list.push(path)
      importers.set(hit, list)
    }
  }
  return importers
}

/**
 * @param {Lookups} lookups
 */
function hasLookups({ srcIds, names, classes }) {
  return srcIds.size + names.size + classes.size > 0
}

/**
 * Whole-file lookups of product files (memoized by path).
 * @param {Map<string, string>} sources
 * @returns {(path: string) => Lookups}
 */
export function fileLookups(sources) {
  /** @type {Map<string, Lookups>} */
  const memo = new Map()
  return (path) => {
    let found = memo.get(path)
    if (found === undefined) {
      found = lookupsOf([[path, (sources.get(path) ?? '').split('\n')]])
      memo.set(path, found)
    }
    return found
  }
}

/**
 * The files a change of `start` shows through: `start`, then its importers,
 * walked up until a file that renders (a `.tsx` file with test ids, names
 * or classes): a spec sees a module or a style sheet only through the
 * components that use it.
 * @param {string} start
 * @param {Map<string, string[]>} importers
 * @param {(path: string) => boolean} renders whether the walk stops at a file
 * @returns {Set<string>}
 */
export function reachOf(start, importers, renders) {
  const reached = new Set([start])
  const queue = [start]
  while (queue.length > 0) {
    const current = /** @type {string} */ (queue.shift())
    if (renders(current)) continue
    for (const next of importers.get(current) ?? []) {
      if (!reached.has(next)) {
        reached.add(next)
        queue.push(next)
      }
    }
  }
  return reached
}

/**
 * @typedef {{
 *   path: string
 *   reached: Set<string>
 *   refs: Set<string>
 *   names: Set<string>
 *   classes: Set<string>
 * }} SpecLookups
 */

/**
 * What each spec looks up, with the support files it reaches through
 * relative imports.
 * @param {Map<string, string>} e2eFiles
 * @returns {SpecLookups[]} by path
 */
export function indexSpecs(e2eFiles) {
  const paths = new Set(e2eFiles.keys())
  /** @type {Map<string, { refs: Set<string>, names: Set<string>, classes: Set<string> }>} */
  const lookups = new Map()
  /** @type {Map<string, string[]>} */
  const imports = new Map()
  for (const [path, text] of e2eFiles) {
    lookups.set(path, {
      refs: extractE2eRefs(text),
      names: extractE2eNames(text),
      classes: extractE2eClasses(text),
    })
    imports.set(path, resolveImports(path, text, paths))
  }
  /** @type {SpecLookups[]} */
  const specs = []
  for (const path of [...paths].filter((p) => p.endsWith('.spec.ts')).sort()) {
    const reached = new Set([path])
    const queue = [path]
    const spec = {
      path,
      reached,
      refs: new Set(),
      names: new Set(),
      classes: new Set(),
    }
    while (queue.length > 0) {
      const current = /** @type {string} */ (queue.shift())
      const found = lookups.get(current)
      for (const key of /** @type {const} */ (['refs', 'names', 'classes'])) {
        for (const value of found?.[key] ?? []) spec[key].add(value)
      }
      for (const next of imports.get(current) ?? []) {
        if (!reached.has(next)) {
          reached.add(next)
          queue.push(next)
        }
      }
    }
    specs.push(spec)
  }
  return specs
}

/**
 * Ranks specs by the source ids, names (`name:…`) and classes (`class:…`)
 * they (or the support files they reach through relative imports) look up;
 * caps the list. A kit spec (`e2e/kit-*.spec.ts`) sees only the `kit`
 * lookups when given. A product spec in one of the diff's areas (`area:…`,
 * see `specInArea`) counts one more. A name or class more than `common`
 * specs look up does not select a spec on its own (`commonClasses` for
 * classes, default `common`). `index` is `indexSpecs(e2eFiles)`, when the
 * caller has it.
 * @param {{
 *   srcIds: Set<string>
 *   names?: Set<string>
 *   classes?: Set<string>
 *   kit?: Lookups
 *   areas?: Set<string>
 *   e2eFiles: Map<string, string>
 *   index?: SpecLookups[]
 *   skip?: Set<string>
 *   max?: number
 *   common?: number
 *   commonClasses?: number
 * }} input
 * @returns {{
 *   selected: { path: string, ids: string[] }[]
 *   dropped: { path: string, ids: string[] }[]
 *   skipped: string[]
 * }}
 */
export function selectRelated({
  srcIds,
  names = new Set(),
  classes = new Set(),
  kit,
  areas = new Set(),
  e2eFiles,
  index = indexSpecs(e2eFiles),
  skip = new Set(),
  max = DEFAULT_MAX,
  common = COMMON,
  commonClasses = common,
}) {
  const all = { srcIds, names, classes }
  /** @type {{ path: string, reasons: Set<string>, reached: Set<string>, kitSpec: boolean }[]} */
  const specs = []
  for (const found of index) {
    const kitSpec = kit !== undefined && KIT_SPEC.test(found.path)
    const from = kitSpec && kit ? kit : all
    const reasons = new Set([
      ...matchedIds(from.srcIds, found.refs),
      ...[...from.names]
        .filter((n) => found.names.has(n))
        .map((n) => `name:${n}`),
      ...[...from.classes]
        .filter((c) => found.classes.has(c))
        .map((c) => `class:${c}`),
    ])
    specs.push({ path: found.path, reasons, reached: found.reached, kitSpec })
  }
  for (const spec of specs) {
    if (spec.kitSpec) continue
    for (const area of areas) {
      if (specInArea(spec.path, spec.reached, area)) {
        spec.reasons.add(`area:${area}`)
      }
    }
  }
  /** @type {Map<string, number>} */
  const spread = new Map()
  for (const { reasons } of specs) {
    for (const reason of reasons) {
      spread.set(reason, (spread.get(reason) ?? 0) + 1)
    }
  }
  const selective = (/** @type {string} */ reason) => {
    const limit = reason.startsWith('name:')
      ? common
      : reason.startsWith('class:')
        ? commonClasses
        : Infinity
    return (spread.get(reason) ?? 0) <= limit
  }
  const ranked = []
  const skipped = []
  for (const { path, reasons } of specs) {
    if (![...reasons].some(selective)) continue
    if (skip.has(path)) skipped.push(path)
    else ranked.push({ path, ids: [...reasons].sort() })
  }
  ranked.sort(
    (a, b) => b.ids.length - a.ids.length || a.path.localeCompare(b.path),
  )
  return { selected: ranked.slice(0, max), dropped: ranked.slice(max), skipped }
}

/**
 * Paths whose change can move any spec (config, deps, app entries, global
 * CSS / tokens, e2e support files, this lane's workflow and scripts): the
 * CI scope runs the full suite.
 */
const SHARED_GROUND = [
  /^playwright\.config\.ts$/,
  /(?:^|\/)vite\.config\.ts$/,
  /(?:^|\/)tsconfig[\w.]*\.json$/,
  /(?:^|\/)package\.json$/,
  /^pnpm-(?:lock|workspace)\.yaml$/,
  /^\.nvmrc$/,
  /^(?:uikit\/)?[^/]+\.html$/,
  /^(?:uikit\/)?public\//,
  /^styles\//,
  /^uikit\/src\/styles\//,
  /^src\/editor\/editorChromeTokens\.ts$/,
  /^src\/(?:main|App)\.tsx$/,
  /^src\/testFixtures\//,
  /^quality\/gates\.json$/,
  /^\.github\/workflows\/integration\.yml$/,
  /^\.github\/actions\//,
  /^scripts\/e2e-[\w-]+\.mjs$/,
  /^e2e\/(?!.*\.spec\.ts$)/,
]

/** Shard count of the full suite (the `integration` matrix cap). */
export const MAX_SHARDS = 16

/**
 * Whether a changed path is shared ground (see `SHARED_GROUND`).
 * @param {string} path
 */
export function sharedGround(path) {
  return SHARED_GROUND.some((pattern) => pattern.test(path))
}

/**
 * Test ids, names and classes of several files, as one set of lookups.
 * @param {Lookups[]} list
 * @returns {Lookups}
 */
function unionLookups(list) {
  return {
    srcIds: new Set(list.flatMap(({ srcIds }) => [...srcIds])),
    names: new Set(list.flatMap(({ names }) => [...names])),
    classes: new Set(list.flatMap(({ classes }) => [...classes])),
  }
}

/**
 * The CI scope of a diff: the full suite when a changed path is shared
 * ground; else the specs it changed plus every spec `selectRelated` relates
 * to its hunks (no cap) and every spec that looks up what a changed product
 * file's reach (`reachOf`, whole files) produces (`reach:<file>`). A product
 * file that reaches more than `maxReach` files (`wide`), or that no spec
 * reaches (`unreached`), runs the full suite too; a `.ts` / `.css` file no
 * product file imports at runtime (types only, unused) is `idle`: named,
 * not run. `full` asks for the full suite (a run on `main`). Flaky specs
 * are left to their own lane; a file only a flaky spec reaches counts as
 * reached. A changed path that is not in `sources` (deleted, a unit test)
 * is not walked. `related` is the selection before the full-suite
 * decision; with `keepReach` it is built on shared ground too (the local
 * run ranks it; CI never asks), without it a shared-ground scope has none. `depth` is, by spec, the most lookups of
 * one changed file's reach the spec matches (a ranking input).
 * @param {{
 *   changed: string[]
 *   signals: ReturnType<typeof diffSignals>
 *   e2eFiles: Map<string, string>
 *   flaky: Set<string>
 *   sources?: Map<string, string>
 *   maxReach?: number
 *   full?: boolean
 *   keepReach?: boolean
 * }} input
 * @returns {{
 *   full: boolean
 *   shared: string[]
 *   wide: { path: string, reached: number }[]
 *   unreached: string[]
 *   idle: string[]
 *   specs: string[]
 *   selected: { path: string, ids: string[] }[]
 *   related?: { path: string, ids: string[] }[]
 *   depth?: Map<string, number>
 * }}
 */
export function scopeSpecs({
  changed,
  signals,
  e2eFiles,
  flaky,
  sources = new Map(),
  maxReach = MAX_REACH,
  full = false,
  keepReach = false,
}) {
  const specs = [...e2eFiles.keys()]
    .filter((path) => path.endsWith('.spec.ts') && !flaky.has(path))
    .sort()
  const shared = changed.filter(sharedGround)
  const early = full || shared.length > 0
  if (early && !keepReach) {
    return {
      full: true,
      shared,
      wide: [],
      unreached: [],
      idle: [],
      specs,
      selected: [],
    }
  }
  /** @type {Map<string, string[]>} */
  const reasons = new Map()
  for (const path of specs) {
    if (changed.includes(path)) reasons.set(path, ['changed'])
  }
  const related = selectRelated({
    ...signals,
    e2eFiles,
    skip: flaky,
    max: Infinity,
  })
  for (const { path, ids } of related.selected) {
    reasons.set(path, [...(reasons.get(path) ?? []), ...ids])
  }
  const importers = importersOf(sources)
  const lookups = fileLookups(sources)
  const index = indexSpecs(e2eFiles)
  /**
   * The specs that look up what some product files produce: ids and
   * classes always select (a class many specs look up is a screen they
   * open), names only when few specs share them.
   * @param {string[]} paths
   */
  const seenBy = (paths) =>
    selectRelated({
      ...unionLookups(paths.map(lookups)),
      kit: unionLookups(
        paths.filter((path) => path.startsWith('uikit/')).map(lookups),
      ),
      e2eFiles,
      index,
      skip: flaky,
      max: Infinity,
      commonClasses: Infinity,
    })
  /** @type {Map<string, boolean>} */
  const rendersMemo = new Map()
  /** A component some spec looks into: the reach stops there. */
  const renders = (/** @type {string} */ path) => {
    let found = rendersMemo.get(path)
    if (found === undefined) {
      const hit =
        path.endsWith('.tsx') && hasLookups(lookups(path))
          ? seenBy([path])
          : null
      found = hit !== null && hit.selected.length + hit.skipped.length > 0
      rendersMemo.set(path, found)
    }
    return found
  }
  /** @type {{ path: string, reached: number }[]} */
  const wide = []
  /** @type {Map<string, number>} */
  const depth = new Map()
  /** @type {string[]} */
  const unreached = []
  /** @type {string[]} */
  const idle = []
  for (const file of changed.filter((path) => sources.has(path))) {
    const reached = [...reachOf(file, importers, renders)]
    if (reached.length > maxReach) {
      wide.push({ path: file, reached: reached.length })
      continue
    }
    const hit = seenBy(reached)
    if (hit.selected.length + hit.skipped.length === 0) {
      const imported = (importers.get(file) ?? []).length > 0
      if (!imported && !file.endsWith('.tsx')) idle.push(file)
      else unreached.push(file)
    }
    for (const { path, ids } of hit.selected) {
      reasons.set(path, [...(reasons.get(path) ?? []), `reach:${file}`])
      depth.set(path, Math.max(depth.get(path) ?? 0, ids.length))
    }
  }
  const found = [...reasons]
    .map(([path, ids]) => ({ path, ids }))
    .sort((a, b) => a.path.localeCompare(b.path))
  if (early || wide.length > 0 || unreached.length > 0) {
    return {
      full: true,
      shared,
      wide,
      unreached,
      idle,
      specs,
      selected: [],
      related: found,
      depth,
    }
  }
  return {
    full: false,
    shared,
    wide,
    unreached,
    idle,
    specs,
    selected: found,
    related: found,
    depth,
  }
}

/**
 * Why a scope runs the full suite, as the CI summary names it.
 * @param {{ shared: string[], wide: { path: string, reached: number }[], unreached: string[] }} result
 * @returns {string[]}
 */
export function fullReasons({ shared, wide, unreached }) {
  return [
    ...(shared.length > 0 ? [`shared ground: ${shared.join(', ')}`] : []),
    ...wide.map(
      ({ path, reached }) =>
        `${path} reaches ${String(reached)} files (over ${String(MAX_REACH)})`,
    ),
    ...(unreached.length > 0
      ? [`no spec reaches ${unreached.join(', ')}`]
      : []),
  ]
}

/**
 * Specs the Owner keeps out of every local run (Q-63/65/67/68): CI only.
 */
export const CI_ONLY = new Set(['e2e/polka-thumbs-fling.spec.ts'])

/**
 * Whether a reason comes from the import graph or the diff's own specs
 * (`reach:<file>`, `changed`), not from words in the changed lines.
 * @param {string} id
 */
function structural(id) {
  return id === 'changed' || id.startsWith('reach:')
}

/**
 * A support file more than this share of the specs import (`coverage`)
 * says nothing about the flow a spec drives.
 */
const COMMON_SUPPORT = 0.25

/**
 * The support files a spec shares with the diff's own changed specs
 * (`kin:<file>`, direct relative imports): the changed spec drives the
 * changed flow through them (`polkaImport.ts`, `polkaPhotoPipeline.ts`), so
 * a spec that drives it the same way is the likelier to break. Files most
 * specs import do not count. A ranking input only: it selects no spec.
 * @param {string[]} changed
 * @param {Map<string, string>} e2eFiles
 * @returns {Map<string, string[]>} kin reasons by spec path
 */
export function kinOf(changed, e2eFiles) {
  const paths = new Set(e2eFiles.keys())
  const specs = [...paths].filter((path) => path.endsWith('.spec.ts'))
  /** @type {Map<string, string[]>} */
  const imports = new Map()
  /** @type {Map<string, number>} */
  const importedBy = new Map()
  for (const path of specs) {
    const direct = resolveImports(path, e2eFiles.get(path) ?? '', paths)
    imports.set(path, direct)
    for (const file of new Set(direct)) {
      importedBy.set(file, (importedBy.get(file) ?? 0) + 1)
    }
  }
  const shared = new Set(
    changed
      .filter((path) => imports.has(path))
      .flatMap((path) => imports.get(path) ?? [])
      .filter(
        (file) =>
          !file.endsWith('.spec.ts') &&
          (importedBy.get(file) ?? 0) <= specs.length * COMMON_SUPPORT,
      ),
  )
  /** @type {Map<string, string[]>} */
  const out = new Map()
  if (shared.size === 0) return out
  for (const [path, direct] of imports) {
    const kin = [...new Set(direct)]
      .filter((file) => shared.has(file))
      .map((file) => `kin:${file}`)
    if (kin.length > 0) out.set(path, kin)
  }
  return out
}

/**
 * The local related run: the CI scope's selection (`scopeSpecs`, reach
 * included), ranked and capped. Specs reached from a changed file (or
 * changed in a replayed range) come first, then the word matches; within
 * each, more word signals (common names and classes count here, though
 * they select no spec on their own, and so does `kinOf`), then the
 * scope's `depth` (how much of a reach the spec looks into), then more
 * changed files reaching the spec, then the path. `skip` (flaky, the specs
 * e2e-changed runs) and `ciOnly` specs are named, never run.
 * @param {{
 *   changed: string[]
 *   signals: ReturnType<typeof diffSignals>
 *   e2eFiles: Map<string, string>
 *   sources?: Map<string, string>
 *   skip?: Set<string>
 *   ciOnly?: Set<string>
 *   max?: number
 * }} input
 * @returns {{
 *   selected: { path: string, ids: string[] }[]
 *   dropped: { path: string, ids: string[] }[]
 *   skipped: string[]
 *   ciOnly: string[]
 *   full: boolean
 *   why: string[]
 * }}
 */
export function localSelection({
  changed,
  signals,
  e2eFiles,
  sources = new Map(),
  skip = new Set(),
  ciOnly = CI_ONLY,
  max = DEFAULT_MAX,
}) {
  const scope = scopeSpecs({
    changed,
    signals,
    e2eFiles,
    flaky: new Set(),
    sources,
    keepReach: true,
  })
  const words = selectRelated({
    ...signals,
    e2eFiles,
    max: Infinity,
    common: Infinity,
  })
  const wordIds = kinOf(changed, e2eFiles)
  for (const { path, ids } of words.selected) {
    wordIds.set(path, [...ids, ...(wordIds.get(path) ?? [])])
  }
  const ranked = (scope.related ?? []).map(({ path, ids }) => {
    const all = [...new Set([...ids, ...(wordIds.get(path) ?? [])])].sort()
    const reach = all.filter(structural).length
    const depth = scope.depth?.get(path) ?? 0
    return { path, ids: all, reach, depth, words: all.length - reach }
  })
  ranked.sort(
    (a, b) =>
      Number(b.reach > 0) - Number(a.reach > 0) ||
      b.words - a.words ||
      b.depth - a.depth ||
      b.reach - a.reach ||
      a.path.localeCompare(b.path),
  )
  const run = []
  const skipped = []
  const kept = []
  for (const { path, ids } of ranked) {
    if (skip.has(path)) skipped.push(path)
    else if (ciOnly.has(path)) kept.push(path)
    else run.push({ path, ids })
  }
  return {
    selected: run.slice(0, max),
    dropped: run.slice(max),
    skipped,
    ciOnly: kept,
    full: scope.full,
    why: scope.full ? fullReasons(scope) : [],
  }
}

/**
 * Shards for a selection: its recorded seconds over the full suite's, in
 * sixteenths, rounded up; at least 1, at most one per spec and `MAX_SHARDS`.
 * A spec with no record weighs the mean recorded spec.
 * @param {string[]} selected repo paths
 * @param {string[]} all repo paths of the full suite
 * @param {Record<string, number>} durations seconds by `file:line` (testDir-relative)
 */
export function shardCount(selected, all, durations) {
  if (selected.length === 0) return 1
  /** @type {Map<string, number>} */
  const perSpec = new Map()
  for (const [location, seconds] of Object.entries(durations)) {
    const spec = `e2e/${location.slice(0, location.lastIndexOf(':'))}`
    perSpec.set(spec, (perSpec.get(spec) ?? 0) + seconds)
  }
  const recorded = all.filter((path) => perSpec.has(path))
  const mean =
    recorded.length > 0
      ? recorded.reduce((sum, path) => sum + (perSpec.get(path) ?? 0), 0) /
        recorded.length
      : 1
  const seconds = (/** @type {string[]} */ paths) =>
    paths.reduce((sum, path) => sum + (perSpec.get(path) ?? mean), 0)
  const wanted = Math.ceil((seconds(selected) / seconds(all)) * MAX_SHARDS)
  return Math.max(1, Math.min(wanted, selected.length, MAX_SHARDS))
}

/**
 * `--scope`: the CI selection, summary to stdout, step outputs to
 * `--output`.
 * @param {string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @param {{
 *   git: (args: string[]) => string[]
 *   readFile: (path: string) => string
 *   loadFlaky: () => string[]
 *   write: (text: string) => void
 *   appendOutput?: (path: string, text: string) => void
 * }} io
 * @returns {number} exit code
 */
function scope(argv, env, io) {
  const { git, readFile, write } = io
  const value = (/** @type {string} */ name) => {
    const at = argv.indexOf(name)
    return at === -1 ? undefined : argv[at + 1]
  }
  const out = (/** @type {string[]} */ args) => git(args).join('\n')
  const lines = (/** @type {string[]} */ args) =>
    out(args).split('\n').filter(Boolean)
  const flaky = new Set(io.loadFlaky())
  const e2eFiles = new Map()
  for (const path of lines(['ls-files', '--', 'e2e'])) {
    if (/\.(?:ts|mjs)$/.test(path) && !path.includes('burn-in-fixtures/')) {
      e2eFiles.set(path, readFile(path))
    }
  }
  let result
  if (argv.includes('--full')) {
    result = scopeSpecs({
      changed: [],
      signals: diffSignals(new Map()),
      e2eFiles,
      flaky,
      full: true,
    })
  } else {
    const range =
      value('--range') ??
      out([
        'merge-base',
        value('--base') ?? env.STRYKER_DIFF_BASE ?? 'origin/main',
        'HEAD',
      ]).trim()
    const changed = lines(['diff', '--name-only', '--no-renames', range])
    const diff = out(['diff', '-U3', range, '--', ...SRC_PATHS])
    const sources = new Map()
    for (const path of lines(['ls-files', '--', ...SRC_PATHS])) {
      if (isProduct(path)) sources.set(path, readFile(path))
    }
    result = scopeSpecs({
      changed,
      signals: diffSignals(hunkLinesByFile(diff)),
      e2eFiles,
      flaky,
      sources,
    })
  }
  const { full, shared, wide, unreached, idle, specs, selected } = result
  const total = specs.length
  const paths = full ? specs : selected.map((s) => s.path)
  const durations = JSON.parse(readFile('.github/e2e-shard-durations.json'))
  const shards = full ? MAX_SHARDS : shardCount(paths, specs, durations)
  const filters = full
    ? []
    : paths.map((path) => unitFilter(path.slice('e2e/'.length)))
  const outputs = [
    `full=${String(full)}`,
    `count=${String(paths.length)}`,
    `total=${String(total)}`,
    `shards=${JSON.stringify(Array.from({ length: shards }, (_, i) => i + 1))}`,
    `specs=${filters.join(' ')}`,
  ]
  if (full) {
    const why = fullReasons({ shared, wide, unreached })
    write(
      `e2e-scope: full suite, ${String(total)} specs in ${String(shards)} shards (${why.length > 0 ? why.join('; ') : 'full run'})\n`,
    )
  } else {
    write(
      `e2e-scope: ${String(paths.length)} of ${String(total)} specs in ${String(shards)} shard(s)\n`,
    )
    for (const { path, ids } of selected) {
      write(`  ${path} (${ids.join(', ')})\n`)
    }
  }
  if (idle.length > 0) {
    write(
      `e2e-scope: no runtime importer, no spec to run: ${idle.join(', ')}\n`,
    )
  }
  const target = value('--output')
  if (target) {
    const append =
      io.appendOutput ??
      ((/** @type {string} */ path, /** @type {string} */ text) => {
        appendFileSync(path, text)
      })
    append(target, `${outputs.join('\n')}\n`)
  }
  return 0
}

/**
 * @param {string | undefined} raw
 */
export function parseMax(raw) {
  const value = Number(raw)
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_MAX
}

/**
 * @param {string[]} args
 * @returns {string[]}
 */
function defaultGit(args) {
  const result = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  if (result.status !== 0)
    throw new Error(`git ${args.join(' ')}: ${result.stderr.trim()}`)
  return [result.stdout]
}

/** Over-the-cap rows printed with their reasons; the rest by count. */
const DROPPED_ROWS = 20

/**
 * A spec row: its word signals counted and named, then the changed files
 * that reach it (`via reach:…`).
 * @param {{ path: string, ids: string[] }} spec
 */
function selectionRow({ path, ids }) {
  const words = ids.filter((id) => !id.startsWith('reach:'))
  const reach = ids.filter((id) => id.startsWith('reach:'))
  const via = reach.length > 0 ? `via ${reach.join(', ')}` : ''
  if (words.length === 0) return `  ${path} (${via})`
  return `  ${path} (${String(words.length)}: ${words.join(', ')})${via ? ` ${via}` : ''}`
}

/**
 * @param {{
 *   selected: { path: string, ids: string[] }[]
 *   dropped: { path: string, ids: string[] }[]
 *   skipped: string[]
 *   ciOnly?: string[]
 * }} result
 * @returns {string}
 */
export function formatSelection({ selected, dropped, skipped, ciOnly = [] }) {
  const lines = [
    `related-e2e: selected ${String(selected.length)}`,
    ...selected.map(selectionRow),
  ]
  if (dropped.length > 0) {
    lines.push(
      `related-e2e: dropped ${String(dropped.length)} over the cap`,
      ...dropped.slice(0, DROPPED_ROWS).map(selectionRow),
    )
    if (dropped.length > DROPPED_ROWS) {
      lines.push(
        `  … ${String(dropped.length - DROPPED_ROWS)} more (CI runs them; E2E_RELATED_MAX raises the cap)`,
      )
    }
  }
  if (skipped.length > 0) {
    lines.push(
      `related-e2e: skipped ${String(skipped.length)} (flaky or changed)`,
    )
    lines.push(...skipped.map((path) => `  ${path}`))
  }
  if (ciOnly.length > 0) {
    lines.push(
      `related-e2e: CI only ${String(ciOnly.length)} (the Owner keeps them out of local runs)`,
      ...ciOnly.map((path) => `  ${path}`),
    )
  }
  return `${lines.join('\n')}\n`
}

/**
 * @param {string[]} [argv]
 * @param {NodeJS.ProcessEnv} [env]
 * @param {{
 *   git?: (args: string[]) => string[]
 *   readFile?: (path: string) => string
 *   loadFlaky?: () => string[]
 *   spawn?: typeof spawnSync
 *   writeLog?: (text: string) => void
 *   write?: (text: string) => void
 *   now?: () => number
 *   appendOutput?: (path: string, text: string) => void
 * }} [io]
 * @returns {number} exit code
 */
export function main(argv = process.argv.slice(2), env = process.env, io = {}) {
  const git = io.git ?? defaultGit
  const readFile =
    io.readFile ?? ((path) => readFileSync(join(ROOT, path), 'utf8'))
  const loadFlaky = io.loadFlaky ?? (() => loadFlakySpecPaths({ root: ROOT }))
  const spawn = io.spawn ?? spawnSync
  const write = io.write ?? ((text) => process.stdout.write(text))
  if (argv.includes('--scope')) {
    return scope(argv, env, {
      git,
      readFile,
      loadFlaky,
      write,
      appendOutput: io.appendOutput,
    })
  }
  const rangeAt = argv.indexOf('--range')
  const range = rangeAt === -1 ? null : argv[rangeAt + 1]
  const listOnly = argv.includes('--list')

  const out = (/** @type {string[]} */ args) => git(args).join('\n')
  const lines = (/** @type {string[]} */ args) =>
    out(args).split('\n').filter(Boolean)
  let diff
  /** @type {string[]} */
  let changed
  /** @type {string[]} */
  const untrackedSrc = []
  const skip = new Set(loadFlaky())
  if (range) {
    diff = out(['diff', '-U3', range, '--', ...SRC_PATHS])
    changed = lines(['diff', '--name-only', '--no-renames', range])
  } else {
    const base = out([
      'merge-base',
      env.STRYKER_DIFF_BASE ?? 'origin/main',
      'HEAD',
    ]).trim()
    diff = out(['diff', '-U3', base, '--', ...SRC_PATHS])
    for (const path of lines([
      'ls-files',
      '--others',
      '--exclude-standard',
      '--',
      ...SRC_PATHS,
    ])) {
      untrackedSrc.push(path)
      const added = readFile(path)
        .split('\n')
        .map((line) => `+${line}`)
      diff += `\ndiff --git a/${path} b/${path}\n@@ new @@\n${added.join('\n')}\n`
    }
    changed = [
      ...lines(['diff', '--name-only', '--no-renames', base]),
      ...untrackedSrc,
    ]
    for (const path of lines(['diff', '--name-only', base, '--', 'e2e']))
      skip.add(path)
    for (const path of lines([
      'ls-files',
      '--others',
      '--exclude-standard',
      '--',
      'e2e',
    ])) {
      skip.add(path)
      changed.push(path)
    }
  }

  const signals = diffSignals(hunkLinesByFile(diff))
  const { srcIds } = signals
  const e2eFiles = new Map()
  for (const path of lines(['ls-files', '--', 'e2e'])) {
    if (/\.(?:ts|mjs)$/.test(path) && !path.includes('burn-in-fixtures/')) {
      e2eFiles.set(path, readFile(path))
    }
  }
  const sources = new Map()
  for (const path of new Set([
    ...lines(['ls-files', '--', ...SRC_PATHS]),
    ...untrackedSrc,
  ])) {
    if (!isProduct(path)) continue
    try {
      sources.set(path, readFile(path))
    } catch {
      // deleted in the working tree, not yet in the index: nothing to walk
    }
  }
  const selection = localSelection({
    changed,
    signals,
    e2eFiles,
    sources,
    skip,
    max: parseMax(env.E2E_RELATED_MAX),
  })
  write(`related-e2e: ${String(srcIds.size)} changed test id(s)\n`)
  write(
    `related-e2e: ${String(signals.names.size)} name(s), ${String(signals.classes.size)} class(es), ${String(signals.areas.size)} area(s)\n`,
  )
  if (selection.full) {
    write(
      `related-e2e: CI runs the full suite (${selection.why.length > 0 ? selection.why.join('; ') : 'full run'})\n`,
    )
  }
  write(formatSelection(selection))
  if (listOnly) return 0
  if (selection.selected.length === 0) {
    write('related-e2e: no targets\n')
    return 0
  }

  const wrapper = join(
    dirname(
      fileURLToPath(import.meta.resolve('@albasov/ts-agent-rig/package.json')),
    ),
    'src',
    'with-playwright-env.mjs',
  )
  const now = io.now ?? Date.now
  const startedAt = now()
  const result = spawn(
    process.execPath,
    [
      wrapper,
      'playwright',
      'test',
      '--project=chromium',
      '--workers=1',
      '--pass-with-no-tests',
      ...selection.selected.map((s) => s.path),
      '--reporter=dot',
    ],
    {
      cwd: ROOT,
      encoding: 'utf8',
      env: {
        ...env,
        PATH: [join(ROOT, 'node_modules', '.bin'), env.PATH ?? ''].join(
          delimiter,
        ),
      },
      maxBuffer: 256 * 1024 * 1024,
    },
  )
  const log = `${result.stdout ?? ''}${result.stderr ?? ''}`
  const writeLog =
    io.writeLog ??
    ((text) => {
      const dir = join(ROOT, '.cache', 'checks')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'e2e-related.log'), text)
    })
  writeLog(log)
  const n = String(selection.selected.length)
  const took = `${((now() - startedAt) / 1000).toFixed(1)}s`
  if (result.status === 0) {
    write(`related-e2e: ${n} passed (${took})\n`)
    return 0
  }
  write(`${log.trimEnd().split('\n').slice(-40).join('\n')}\n`)
  write(
    `related-e2e: ${n} failed (exit ${String(result.status)}, ${took}); full log: .cache/checks/e2e-related.log\n`,
  )
  return 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(main())
}
