/**
 * The one list of where a PR's mutation run (`stryker-diff`) looks.
 *
 * RISKY: code that can lose a user's data — saving, import, the photo folder,
 * publishing, print, and the document's operations (`src/core/`). A changed
 * file there is mutated on every PR.
 * DAY_ONLY: everything else; the nightly `stryker-full` mutates it, and a
 * survivor there lands in the daily finding (scripts/stryker-daily-finding.mjs)
 * with the PR that brought its line.
 *
 * An entry ending in `/` is a folder, any other entry one file. The longest
 * matching entry wins, so a risky file may sit in a day-only folder. A file
 * that no entry matches is risky: a new top folder of `src/` is mutated on
 * every PR until someone lists it.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const RISKY = Object.freeze([
  // The document, its operations, and the store and history that hold it.
  'src/core/',
  'src/editor/bookStore.ts',
  'src/editor/bookHistory.ts',
  // Saving: the library on disk and the stores that write `library.json`.
  'src/project/',
  'src/editor/projectSession.ts',
  'src/editor/session/',
  'src/editor/folderManifestWrite.ts',
  'src/editor/installEditorSaveShortcut.ts',
  'src/editor/libraryFieldStore.ts',
  'src/editor/savedTemplates.ts',
  'src/editor/siteSettingsStore.ts',
  'src/polka/settings/libraryModel.ts',
  // Import and the photo folder.
  'src/assets/',
  'src/editor/importPhotos.ts',
  'src/editor/importBodyReads.ts',
  'src/editor/runChromeImport.ts',
  'src/editor/seedLibraryImport.ts',
  'src/editor/upgradeSessionAssets.ts',
  'src/editor/enqueueScannedGalleryList.ts',
  'src/editor/jpegHeadPass.ts',
  'src/editor/readMissingDates.ts',
  'src/editor/photoRootSession.ts',
  'src/editor/relink/',
  'src/photo/directoryHandleFromFiles.ts',
  'src/polka/editor/missing/',
  // Publishing.
  'src/publish/',
  'src/worker/',
  'src/site/export/',
  'src/editor/export/',
  'src/editor/publish/',
  'src/editor/hosting/',
  'src/polka/finish/',
  'src/polka/settings/hostingModel.ts',
  'src/polka/settings/sections/Hosting.tsx',
  // Print.
  'src/editor/print/',
  'src/editor/finish/',
  'src/editor/printProfilesStore.ts',
  'src/editor/printProfileDraft.ts',
])

export const DAY_ONLY = Object.freeze([
  'src/derivatives/',
  'src/editor/',
  'src/fonts/',
  'src/lib/',
  'src/perf/',
  'src/photo/',
  'src/polka/',
  'src/render/',
  'src/shelf/',
  'src/site/',
  'src/testFixtures/',
  'src/forgetUiChoice.ts',
  'src/main.tsx',
  'src/treeChunk.ts',
])

/** Env var the PR workflow sets so `stryker.config.mjs` mutates RISKY only. */
export const PR_SCOPE_ENV = 'STRYKER_PR_SCOPE'

/**
 * True when `env` asks for the PR scope (`STRYKER_PR_SCOPE=risky`).
 * @param {Record<string, string | undefined>} env
 */
export function wantsPrScope(env) {
  return env[PR_SCOPE_ENV] === 'risky'
}

/**
 * Children of `src/`, folders with a trailing `/`.
 * @param {string} srcDir
 */
export function srcTopEntries(srcDir) {
  return readdirSync(srcDir, { withFileTypes: true }).map((dirent) =>
    dirent.isDirectory() ? `${dirent.name}/` : dirent.name,
  )
}

/**
 * @param {string} file
 * @param {string} entry
 */
function entryMatches(file, entry) {
  return entry.endsWith('/') ? file.startsWith(entry) : file === entry
}

/**
 * The longest entry of `entries` that matches `file`, or '' for none.
 * @param {string} file
 * @param {readonly string[]} entries
 */
function longestMatch(file, entries) {
  let best = ''
  for (const entry of entries) {
    if (entry.length > best.length && entryMatches(file, entry)) best = entry
  }
  return best
}

/**
 * True when a PR's mutation run mutates `file` (repo-relative, `/`).
 * @param {string} file
 * @param {{ risky?: readonly string[], dayOnly?: readonly string[] }} [lists]
 */
export function isRisky(file, lists = {}) {
  const risky = longestMatch(file, lists.risky ?? RISKY)
  const dayOnly = longestMatch(file, lists.dayOnly ?? DAY_ONLY)
  return risky.length >= dayOnly.length
}

/**
 * Include globs for one entry.
 * @param {string} entry
 */
function entryGlob(entry) {
  return entry.endsWith('/') ? `${entry}**/*.{ts,tsx}` : entry
}

/**
 * `mutate` for a PR run: the base excludes (`!…`) plus one include per RISKY
 * entry and per top entry of `src/` that neither list names. Day-only files
 * match no include, so the rig's diff planner skips them.
 * @param {readonly string[]} baseMutate `stryker.config.mjs` mutate
 * @param {readonly string[]} srcTopEntries `src/` children, folders with a trailing `/`
 * @param {{ risky?: readonly string[], dayOnly?: readonly string[] }} [lists]
 */
export function riskyMutate(baseMutate, srcTopEntries, lists = {}) {
  const risky = lists.risky ?? RISKY
  const dayOnly = lists.dayOnly ?? DAY_ONLY
  const listed = new Set([...risky, ...dayOnly])
  const unlisted = srcTopEntries
    .map((name) => `src/${name}`)
    .filter((entry) => !listed.has(entry))
    .filter((entry) => entry.endsWith('/') || /\.tsx?$/.test(entry))
  const includes = [...risky, ...unlisted].map(entryGlob)
  const bangs = baseMutate.filter((pattern) => pattern.startsWith('!'))
  return [...includes, ...bangs]
}

/**
 * Stryker's reading of `mutate`: patterns in order, the last match decides.
 * @param {string} file
 * @param {readonly string[]} patterns
 */
export function inMutate(file, patterns) {
  let covered = false
  for (const pattern of patterns) {
    const bang = pattern.startsWith('!')
    if (path.matchesGlob(file, bang ? pattern.slice(1) : pattern)) {
      covered = !bang
    }
  }
  return covered
}

/**
 * The one line the PR check prints about its scope.
 * @param {readonly string[]} riskyChanged
 * @param {string} base
 */
export function scopeLine(riskyChanged, base) {
  if (riskyChanged.length === 0) {
    return `stryker-diff: no risky file changed vs ${base}; this PR's files are left to the nightly stryker-full (scripts/stryker-scope.mjs).`
  }
  return `stryker-diff: ${String(riskyChanged.length)} risky file(s) changed vs ${base}: ${riskyChanged.join(', ')}`
}

/**
 * CLI: `node scripts/stryker-scope.mjs [base]` prints `scopeLine` for the
 * files changed vs `base` (default `origin/main`) under the PR scope.
 * @param {string[]} argv
 * @param {{ changed?: (base: string) => string[], mutate?: readonly string[], write?: (s: string) => void }} [opts]
 */
export async function main(argv, opts = {}) {
  const base = argv[0] ?? 'origin/main'
  const changed = (opts.changed ?? gitChanged)(base)
  const mutate =
    opts.mutate ??
    riskyMutate(
      (await import('../stryker.config.mjs')).default.mutate,
      srcTopEntries(path.join(import.meta.dirname, '..', 'src')),
    )
  const risky = changed.filter((file) => inMutate(file, mutate)).sort()
  ;(opts.write ?? ((s) => process.stdout.write(s)))(
    `${scopeLine(risky, base)}\n`,
  )
  return risky
}

/** @param {string} base */
function gitChanged(base) {
  return execFileSync(
    'git',
    ['diff', '--name-only', '--diff-filter=ACMR', base],
    { encoding: 'utf8' },
  )
    .split('\n')
    .filter(Boolean)
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  // No top-level await: main imports stryker.config.mjs, which imports this
  // module, and an unsettled await here would deadlock that cycle.
  void main(process.argv.slice(2))
}
