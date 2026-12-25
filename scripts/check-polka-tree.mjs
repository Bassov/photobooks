#!/usr/bin/env node
/**
 * Keep the trees `src/polka/` and `src/shelf/` clean (Designer Spec rd-prod-w0
 * §3.5, rd-prod-w8 §2 R2; docs/design.md "How the product reads the kit"). One
 * line per finding, `file:line: rule (detail)`, then `; fix: …` (what to edit).
 * To add a door line, edit `scripts/polka-tree.doors.mjs`; do not read this script.
 *
 * T1 door: only the doors import `uikit/`: `kit.ts` one `export *` per folder
 * of `uikit/src/ui/`; `kitStart.ts` one per folder of `uikit/src/start/` but
 * `start.closed`, then `start.extras`; each `doors.<key>.door` one per
 * `modules` entry, then its `picks`; all in order; a `cssDoors` file imports
 * only its sheets; `src/shelf/` imports no `src/polka/`, `src/ui/`, `src/editor/`.
 * T2 no Tailwind: no Tailwind packages or directives; every class starts with
 * `pk-`, `po-` or `is-` (`src/shelf/`: `ps-`, `pk-` or `is-`). T3 one size (D8):
 * no interface size machinery (a photo's crop zoom is book data, not a size).
 * T4 tokens: CSS `var(--x)` reads a kit token, `--pk-win-h` or a property of
 * its own file. T5 book face (D9): no
 * `--font-book`, `pk-book`, `Newsreader`. T6 closed door: the import closure of
 * every line of a door with an `allow` (type imports too) stays where `allow`
 * says below `uikit/src/`, never a `demo/` or `scenarios/` file. T3–T5 are the
 * polka tree's. Markdown files are not scanned (the tree's README names the rules).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { DOOR_LISTS } from './polka-tree.doors.mjs'
import { interfaceZooms } from './polka-tree-zoom.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** The door lists, repo-relative. */
export const DOORS_FILE = 'scripts/polka-tree.doors.mjs'
/**
 * @typedef {{ folders?: string[], modules?: string[], sheets?: string[], modulesOfDoors?: string[] }} Allow
 * @typedef {{ door: string, modules: string[], picks?: string[], allow: Allow | null, heldBack: Record<string, string> }} Door
 * @type {{ cssDoors: Record<string, string[]>, start: { door: string, closed: string[], extras: string[] }, doors: Record<string, Door> }}
 */
const DATA = DOOR_LISTS
/** Every module door of the data file by its key. */
export const DOOR_DATA = Object.freeze(DATA.doors)

export const TREE = 'src/polka'
export const KIT_TS = `${TREE}/kit.ts`
export const KIT_CSS = `${TREE}/kit.css`
/** The site's tree (Designer Spec rd-prod-w8 §2 R2): a bundle of its own, its door `kit.ts` + `kit.css`. */
export const SHELF_TREE = 'src/shelf'
export const SHELF_KIT_CSS = `${SHELF_TREE}/kit.css`
/** Each tree's stylesheet door with the kit sheets it may import. */
const CSS_DOORS = Object.freeze(DATA.cssDoors)
export const KIT_CSS_IMPORTS = Object.freeze(CSS_DOORS[KIT_CSS])
export const SHELF_KIT_CSS_IMPORTS = Object.freeze(CSS_DOORS[SHELF_KIT_CSS])
export const SHELF_CLASS_PREFIXES = Object.freeze(['ps-', 'pk-', 'is-'])
/** Where a `src/shelf` file's relative import may not land (R2). */
const SHELF_DENY_RE = /^src\/(?:polka|ui|editor)(?:\/|$)/
/** Files that may name the kit's book face (D9: empty until a wave's Spec names a place). */
export const BOOK_FACE_ALLOW = Object.freeze([])
export const CLASS_PREFIXES = Object.freeze(['pk-', 'po-', 'is-'])
export const TAILWIND_PACKAGES = Object.freeze([
  'tailwindcss',
  'tailwind-merge',
  'class-variance-authority',
  'clsx',
])
/** A token the kit sets at run time (not in tokens.css). */
export const RUNTIME_TOKENS = Object.freeze(['--pk-win-h'])

const SCANNED = /\.(ts|tsx|mts|js|mjs|jsx|css)$/
const SPECIFIER_RE =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|@import\s+(?:url\(\s*)?)(['"])([^'"\n]+)\1/g
const TW_DIRECTIVE_RE = /@(apply|tailwind|utility|theme)\b/g
const SIZE_CSS_RE = /--ui-scale\b|--app-(?:dvh|svh|vh|vw)\b|\bzoom\b/g
/** In TS/JS `zoom` is decided on the syntax tree (`interfaceZooms`): a crop's zoom is book data. */
const SIZE_TS_RE =
  /--ui-scale\b|--app-(?:dvh|svh|vh|vw)\b|\buiScale\b|\bscaledOverlay\w*/g
const BOOK_FACE_RE = /--font-book\b|pk-book\b|Newsreader/g
const VAR_RE = /var\(\s*(--[\w-]+)/g
const DECL_RE = /(--[\w-]+)\s*:/g

/** @param {string} folder */
export const doorLine = (folder) =>
  `export * from '../../uikit/src/ui/${folder}/${folder}'`
/** @param {string} mod a module of `uikit/src/`, no extension */
const kitLine = (mod) => `export * from '../../uikit/src/${mod}'`
/** @param {string} folder */
export const startDoorLine = (folder) => kitLine(`start/${folder}/${folder}`)

/** The second door: Start's parts (Designer Spec rd-prod-w1 §3). */
export const KIT_START_TS = DATA.start.door
/** Folders of `uikit/src/start/` that stay the kit's own. */
export const START_CLOSED = Object.freeze(DATA.start.closed)
/** Modules of `uikit/src/` the Start door opens after its folder lines, in this order. */
export const START_EXTRAS = Object.freeze(DATA.start.extras)

/** @param {string} s */
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * Where a closed door's closure may go below `uikit/src/`: whole folders, single
 * modules (any extension), the modules of other doors, stylesheets alone.
 * @param {Allow} allow
 */
function allowRe(allow) {
  const modules = [
    ...(allow.modules ?? []),
    ...(allow.modulesOfDoors ?? []).flatMap((k) => DOOR_DATA[k].modules),
  ]
  const below = [
    ...(allow.folders?.length ? [`(?:${allow.folders.join('|')})/`] : []),
    ...(modules.length ? [`(?:${modules.join('|')})\\.`] : []),
  ]
  const sheets = (allow.sheets ?? []).map(escapeRe)
  return new RegExp(
    [
      `^uikit/src/(?:${below.join('|')})`,
      ...(sheets.length ? [`^uikit/src/(?:${sheets.join('|')})$`] : []),
    ].join('|'),
  )
}
const ENTRIES = Object.entries(DOOR_DATA)
/** Each door file's key in the data file. @type {Record<string, string>} */
const DOOR_KEYS = Object.fromEntries(ENTRIES.map(([k, d]) => [d.door, k]))
/**
 * Doors whose lines' import closure stays in the kit's closed parts (T6), each
 * with where its closure may go below `uikit/src/` (no `demo/`, `scenarios/` anywhere).
 * @type {Record<string, RegExp>}
 */
const CLOSED_ALLOW = Object.fromEntries(
  ENTRIES.flatMap(([, d]) => (d.allow ? [[d.door, allowRe(d.allow)]] : [])),
)
export const CLOSED_DOORS = Object.freeze(Object.keys(CLOSED_ALLOW))
const CLOSED_DENY_RE = /(?:^|\/)(?:demo|scenarios)\//

/** Every door: the files that may import `uikit/` (besides the `kit.css` files). */
export const DOORS = Object.freeze([
  KIT_TS,
  KIT_START_TS,
  ...ENTRIES.map(([, d]) => d.door),
])

/**
 * The lines a door holds, in order, each with what a missing one is named.
 * @param {string} rel
 * @param {TreeContext} ctx
 * @returns {{ line: string, name: string }[] | null}
 */
function doorEntries(rel, ctx) {
  if (rel === KIT_TS) {
    return ctx.uiFolders.map((f) => ({
      line: doorLine(f),
      name: `uikit/src/ui/${f}`,
    }))
  }
  if (rel === KIT_START_TS) {
    return [
      ...ctx.startFolders.map((f) => ({
        line: startDoorLine(f),
        name: `uikit/src/start/${f}`,
      })),
      ...START_EXTRAS.map((m) => ({
        line: kitLine(m),
        name: `uikit/src/${m}`,
      })),
    ]
  }
  const door = DOOR_KEYS[rel] ? DOOR_DATA[DOOR_KEYS[rel]] : undefined
  if (!door) return null
  return [
    ...door.modules.map((m) => ({ line: kitLine(m), name: `uikit/src/${m}` })),
    ...(door.picks ?? []).map((line) => ({ line, name: line })),
  ]
}

const RESOLVE_SUFFIXES = Object.freeze([
  '',
  '.ts',
  '.tsx',
  '.d.ts',
  '/index.ts',
  '/index.tsx',
])

/**
 * The file a relative specifier names, repo-relative; null when none.
 * @param {string} root
 * @param {string} fromRel
 * @param {string} spec
 */
function resolveRelative(root, fromRel, spec) {
  const base = path.posix.join(
    path.posix.dirname(fromRel),
    spec.replace(/[?#].*$/, ''),
  )
  for (const s of RESOLVE_SUFFIXES) {
    const abs = path.join(root, base + s)
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return base + s
  }
  return null
}

/**
 * The import closure of one module (type imports, `export … from`,
 * `import()` and CSS `@import` too; packages are left out), repo-relative,
 * in visit order; a specifier that names no file is listed as `?<spec>`.
 * @param {string} root
 * @param {string} startRel
 * @returns {string[]}
 */
export function importClosure(root, startRel) {
  const seen = new Set([startRel])
  const queue = [startRel]
  while (queue.length > 0) {
    const rel = /** @type {string} */ (queue.shift())
    if (!SCANNED.test(rel)) continue
    const text = fs.readFileSync(path.join(root, rel), 'utf8')
    for (const m of text.matchAll(SPECIFIER_RE)) {
      const spec = m[2]
      if (!spec.startsWith('.')) continue
      const next = resolveRelative(root, rel, spec) ?? `?${spec} in ${rel}`
      if (seen.has(next)) continue
      seen.add(next)
      if (!next.startsWith('?')) queue.push(next)
    }
  }
  return [...seen]
}

/**
 * T6 closed door: every line of a closed door reaches only the kit's closed
 * parts. One finding per line, naming the first file it should not reach.
 * @param {string} root
 * @param {string} rel
 * @param {string} text
 * @returns {Finding[]}
 */
export function checkClosedDoor(root, rel, text) {
  /** @type {Finding[]} */
  const out = []
  /** @type {RegExp | undefined} a door not named in `CLOSED_ALLOW` allows nothing */
  const allow = CLOSED_ALLOW[rel]
  text.split('\n').forEach((line, i) => {
    const m = /^export \* from '([^']+)'$/.exec(line.trim())
    if (!m) return
    const start = resolveRelative(root, rel, m[1])
    const closure = start ? importClosure(root, start) : [`?${m[1]}`]
    const bad = closure.find(
      (f) => f.startsWith('?') || CLOSED_DENY_RE.test(f) || !allow?.test(f),
    )
    if (bad) {
      out.push({
        file: rel,
        line: i + 1,
        rule: 'T6 closed door',
        detail: `${m[1]} reaches ${bad}`,
      })
    }
  })
  return out
}

/**
 * @param {string} text
 * @param {number} index
 */
function lineAt(text, index) {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

/** Blank CSS comments, keeping offsets and newlines. @param {string} css */
function blankCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
}

/** @param {readonly string[]} prefixes @param {string} token */
const goodClass = (prefixes, token) => prefixes.some((p) => token.startsWith(p))

/**
 * Classes of a class string; a token holding a `${…}` hole is decided at run
 * time unless its static start is already a good prefix.
 * @param {readonly string[]} prefixes
 * @param {string} s
 */
function badClasses(prefixes, s) {
  return s
    .split(/\s+/)
    .filter(
      (t) => t !== '' && !t.startsWith('\u0000') && !goodClass(prefixes, t),
    )
}

/**
 * String literals of a `className={…}` expression: quoted strings and the
 * static parts of template literals (holes become `\u0000`, their own strings
 * are collected too).
 * @param {string} expr
 * @returns {string[]}
 */
function classStrings(expr) {
  /** @type {string[]} */
  const out = []
  for (let i = 0; i < expr.length; i++) {
    const q = expr[i]
    if (q === "'" || q === '"') {
      const end = expr.indexOf(q, i + 1)
      if (end < 0) break
      out.push(expr.slice(i + 1, end))
      i = end
    } else if (q === '`') {
      let s = ''
      let j = i + 1
      for (; j < expr.length && expr[j] !== '`'; j++) {
        if (expr[j] === '$' && expr[j + 1] === '{') {
          let depth = 1
          let k = j + 2
          for (; k < expr.length && depth > 0; k++) {
            if (expr[k] === '{') depth++
            else if (expr[k] === '}') depth--
          }
          out.push(...classStrings(expr.slice(j + 2, k - 1)))
          s += '\u0000'
          j = k - 1
        } else s += expr[j]
      }
      out.push(s)
      i = j
    }
  }
  return out
}

/**
 * @param {readonly string[]} prefixes
 * @param {string} text
 * @param {(index: number, detail: string) => void} report
 */
function scanClassNames(prefixes, text, report) {
  const re = /\bclassName\s*=\s*/g
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const start = re.lastIndex
    const c = text[start]
    /** @type {string[]} */
    let strings = []
    if (c === '"' || c === "'") {
      const end = text.indexOf(c, start + 1)
      strings = [text.slice(start + 1, end < 0 ? text.length : end)]
    } else if (c === '{') {
      let depth = 1
      let k = start + 1
      for (; k < text.length && depth > 0; k++) {
        if (text[k] === '{') depth++
        else if (text[k] === '}') depth--
      }
      strings = classStrings(text.slice(start + 1, k - 1))
    }
    for (const s of strings) {
      for (const bad of badClasses(prefixes, s)) report(m.index, `class ${bad}`)
    }
  }
}

/**
 * Class selectors in CSS: every class name in a rule's prelude (the text
 * before `{` that is not an at-rule).
 * @param {readonly string[]} prefixes
 * @param {string} css comments blanked
 * @param {(index: number, detail: string) => void} report
 */
function scanCssSelectors(prefixes, css, report) {
  const noStrings = css.replace(/(['"])(?:(?!\1)[^\\\n]|\\.)*\1/g, (s) =>
    s.replace(/[^\n]/g, ' '),
  )
  let from = 0
  for (let i = 0; i < noStrings.length; i++) {
    const ch = noStrings[i]
    if (ch === ';' || ch === '}') from = i + 1
    else if (ch === '{') {
      const prelude = noStrings.slice(from, i)
      if (!prelude.trim().startsWith('@')) {
        const re = /\.(-?[_a-zA-Z][\w-]*)/g
        for (let m = re.exec(prelude); m; m = re.exec(prelude)) {
          if (!goodClass(prefixes, m[1]))
            report(from + m.index, `selector .${m[1]}`)
        }
      }
      from = i + 1
    }
  }
}

/**
 * @typedef {{ uiFolders: readonly string[], startFolders: readonly string[], kitTokens: ReadonlySet<string> }} TreeContext
 * @typedef {{ file: string, line: number, rule: string, detail: string }} Finding
 */

/**
 * Findings for one file of the tree.
 * @param {string} rel repo-relative path, `/` separators
 * @param {string} text
 * @param {TreeContext} ctx
 * @returns {Finding[]}
 */
export function checkPolkaFile(rel, text, ctx) {
  /** @type {Finding[]} */
  const out = []
  if (!SCANNED.test(rel)) return out
  const shelf = rel.startsWith(`${SHELF_TREE}/`)
  const isCss = rel.endsWith('.css')
  const src = isCss ? blankCssComments(text) : text
  /** @param {string} rule @returns {(index: number, detail: string) => void} */
  const at = (rule) => (index, detail) =>
    out.push({ file: rel, line: lineAt(src, index), rule, detail })

  // T1 door + T2 packages: every import specifier
  for (let m = SPECIFIER_RE.exec(src); m; m = SPECIFIER_RE.exec(src)) {
    const spec = m[2]
    if (spec.includes('uikit/')) {
      const allowed = DOORS.includes(rel) || CSS_DOORS[rel]?.includes(spec)
      if (!allowed) at('T1 door')(m.index, spec)
    }
    if (
      shelf &&
      spec.startsWith('.') &&
      SHELF_DENY_RE.test(path.posix.join(path.posix.dirname(rel), spec))
    ) {
      at('T1 door')(m.index, `${spec} leaves the shelf tree`)
    }
    if (TAILWIND_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`))) {
      at('T2 no Tailwind')(m.index, spec)
    }
  }
  SPECIFIER_RE.lastIndex = 0

  const entries = doorEntries(rel, ctx)
  if (entries) {
    const expected = entries.map((e) => e.line)
    const lines = text.split('\n')
    /** @type {string[]} */
    const seen = []
    const present = new Set(lines.map((l) => l.trim()))
    /** @param {number} i @param {string} detail */
    const t1 = (i, detail) =>
      out.push({ file: rel, line: i + 1, rule: 'T1 door', detail })
    lines.forEach((line, i) => {
      const l = line.trim()
      if (l === '') return
      if (!expected.includes(l)) t1(i, `not a door line: ${l}`)
      else if (seen.includes(l)) t1(i, `twice: ${l}`)
      else {
        // the next door line the file holds (a missing one is reported once, below)
        const want = expected.find((e) => !seen.includes(e) && present.has(e))
        if (l !== want) t1(i, `out of folder order: ${l}`)
        seen.push(l)
      }
    })
    for (const e of entries) {
      if (!seen.includes(e.line)) t1(0, `no line for ${e.name}`)
    }
  }

  // T2 no Tailwind: directives, class names
  const prefixes = shelf ? SHELF_CLASS_PREFIXES : CLASS_PREFIXES
  if (isCss) {
    for (let m = TW_DIRECTIVE_RE.exec(src); m; m = TW_DIRECTIVE_RE.exec(src)) {
      at('T2 no Tailwind')(m.index, m[0])
    }
    TW_DIRECTIVE_RE.lastIndex = 0
    scanCssSelectors(prefixes, src, at('T2 no Tailwind'))
  } else {
    scanClassNames(prefixes, src, at('T2 no Tailwind'))
  }
  // T3–T5 are the polka tree's (Designer Spec rd-prod-w8 §3)
  if (shelf) return out

  // T3 one size: the size names, and in TS/JS a `zoom` that sits on a style
  const sizeRe = isCss ? SIZE_CSS_RE : SIZE_TS_RE
  const sizes = isCss ? [] : interfaceZooms(rel, src)
  for (let m = sizeRe.exec(src); m; m = sizeRe.exec(src)) {
    sizes.push({ index: m.index, detail: m[0] })
  }
  sizeRe.lastIndex = 0
  sizes.sort((a, b) => a.index - b.index)
  for (const s of sizes) at('T3 one size')(s.index, s.detail)

  // T4 tokens
  if (isCss) {
    const own = new Set()
    for (let m = DECL_RE.exec(src); m; m = DECL_RE.exec(src)) own.add(m[1])
    DECL_RE.lastIndex = 0
    for (let m = VAR_RE.exec(src); m; m = VAR_RE.exec(src)) {
      const name = m[1]
      if (
        !ctx.kitTokens.has(name) &&
        !RUNTIME_TOKENS.includes(name) &&
        !own.has(name)
      ) {
        at('T4 tokens')(m.index, name)
      }
    }
    VAR_RE.lastIndex = 0
  }

  // T5 book face
  if (!BOOK_FACE_ALLOW.includes(rel)) {
    for (let m = BOOK_FACE_RE.exec(src); m; m = BOOK_FACE_RE.exec(src)) {
      at('T5 book face')(m.index, m[0])
    }
    BOOK_FACE_RE.lastIndex = 0
  }
  return out
}

/**
 * Folders of `uikit/src/ui/` in folder (code unit) order.
 * @param {string} root
 */
export function readUiFolders(root) {
  return readFolders(path.join(root, 'uikit', 'src', 'ui'))
}

/**
 * Folders of `uikit/src/start/` but `demo` and `scenarios`, in folder order;
 * none when the kit has no Start.
 * @param {string} root
 */
export function readStartFolders(root) {
  const dir = path.join(root, 'uikit', 'src', 'start')
  if (!fs.existsSync(dir)) return []
  return readFolders(dir).filter((f) => !START_CLOSED.includes(f))
}

/** @param {string} dir */
function readFolders(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
}

/**
 * Custom properties declared in the kit's tokens file.
 * @param {string} root
 */
export function readKitTokens(root) {
  const css = blankCssComments(
    fs.readFileSync(
      path.join(root, 'uikit', 'src', 'styles', 'tokens.css'),
      'utf8',
    ),
  )
  const names = new Set()
  for (const m of css.matchAll(DECL_RE)) names.add(m[1])
  return names
}

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const abs = path.join(dir, d.name)
    return d.isDirectory() ? walk(abs) : [abs]
  })
}

/**
 * Findings over every file under `src/polka/` and `src/shelf/`.
 * @param {string} [root]
 * @returns {Finding[]}
 */
export function checkPolkaTree(root = ROOT) {
  const ctx = {
    uiFolders: readUiFolders(root),
    startFolders: readStartFolders(root),
    kitTokens: readKitTokens(root),
  }
  const files = [TREE, SHELF_TREE].flatMap((t) => walk(path.join(root, t)))
  const rels = files.map((f) =>
    path.relative(root, f).split(path.sep).join('/'),
  )
  /** @type {Finding[]} */
  const out = []
  // a missing door still owes its lines
  for (const door of DOORS) {
    if (!rels.includes(door)) out.push(...checkPolkaFile(door, '', ctx))
  }
  files.forEach((abs, i) => {
    const text = fs.readFileSync(abs, 'utf8')
    out.push(...checkPolkaFile(rels[i], text, ctx))
    if (CLOSED_DOORS.includes(rels[i])) {
      out.push(...checkClosedDoor(root, rels[i], text))
    }
  })
  return out
}

/** @param {Finding} f */
export const formatFinding = (f) =>
  `${f.file}:${f.line}: ${f.rule} (${f.detail})`

const KIT_MODULE_RE = /^export \* from '\.\.\/\.\.\/uikit\/src\/([^']+)'$/
/**
 * What to edit for a T1 or T6 finding: the data file's key and entry, or the
 * module that blocks a closed door; '' when there is no entry to name.
 * @param {Finding} f
 */
export function findingHint(f) {
  const key = f.file === KIT_START_TS ? 'start' : DOOR_KEYS[f.file]
  const at = key === 'start' ? 'start' : `doors.${key}`
  const json = `in ${DOORS_FILE}`
  if (f.rule === 'T6 closed door') {
    const [line, bad] = f.detail.split(' reaches ')
    const mod = line.replace(/^(?:\.\.\/)+uikit\/src\//, '')
    return `the first blocked module is ${bad}: open it in the kit (move it under an allowed folder, ${at}.allow ${json}), or add "${mod}" to ${at}.heldBack with a reason and drop its door line`
  }
  if (f.rule !== 'T1 door' || f.file === KIT_TS) return ''
  if (!key) {
    if (!f.detail.includes('uikit/') || f.file.endsWith('.css')) return ''
    return `import it from a door (src/polka/kit*.ts); to open a module, add it to doors.<key>.modules ${json}`
  }
  const [kind, line = ''] = f.detail.split(/: (.*)/s)
  /** @type {string | undefined} */
  const mod =
    KIT_MODULE_RE.exec(line)?.[1] ??
    /^no line for uikit\/src\/(.+)$/.exec(f.detail)?.[1]
  const list = key === 'start' ? 'start.extras' : `${at}.modules`
  const held = mod && DOOR_DATA[key]?.heldBack[mod]
  if (held) return `"${mod}" is held back (${at}.heldBack ${json}): ${held}`
  if (kind === 'not a door line') {
    return mod
      ? `add "${mod}" to ${list} ${json}`
      : `a door holds only the lines of ${list} and ${at}.picks ${json}`
  }
  if (kind === 'out of folder order')
    return `order the lines as ${list} ${json}`
  if (kind === 'twice') return 'drop the second line'
  return mod
    ? `add the line ${kitLine(mod)}, or drop "${mod}" from ${list} ${json}`
    : `add the line, or drop it from ${at}.picks ${json}`
}

export function main(root = ROOT) {
  const findings = checkPolkaTree(root)
  for (const f of findings) {
    const hint = findingHint(f)
    console.error(`${formatFinding(f)}${hint ? `; fix: ${hint}` : ''}`)
  }
  if (findings.length > 0) return 1
  console.log('OK check-polka-tree')
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main()
}
