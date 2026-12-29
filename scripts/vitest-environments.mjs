// Splits the unit test files between two Vitest projects: `node` (no DOM)
// and `dom` (happy-dom). Building a DOM for every file costs about a quarter
// of the suite, and most files never touch one.
//
// A file runs in `node` only if its own text names no DOM or browser API
// (DOM_TOKENS) and it is not listed in DOM_BY_IMPORT. The check errs toward
// the DOM: a stray word only costs time, never a wrong environment.
// A new test that reaches the DOM only through what it imports fails in
// `node` with "window is not defined" or similar: add it to DOM_BY_IMPORT
// (or name the API it needs in the test).
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

/** Words that mean the file itself needs a DOM or another browser API. */
export const DOM_TOKENS =
  /document|window|@testing-library|HTML[A-Za-z]*Element|\bElement\b|navigator|localStorage|sessionStorage|indexedDB|requestAnimationFrame|getComputedStyle|DOMRect|ImageData|new Image|MouseEvent|KeyboardEvent|PointerEvent|DragEvent|DataTransfer|Clipboard|ResizeObserver|IntersectionObserver|matchMedia|react-dom|from 'react'|\.tsx'|location|happy-dom|DOMParser|CustomEvent|EventTarget|FileReader|createImageBitmap|OffscreenCanvas|Worker\b|postMessage|\bself\b/

/** Files whose imports reach the DOM (measured: each fails under `node`). */
export const DOM_BY_IMPORT = [
  'src/editor/importReadIndex.test.ts',
  'src/editor/layoutCatalog.test.ts',
  'src/editor/multiDrop.test.ts',
  'src/editor/projectSession.leaveLateEdit.test.ts',
  'src/editor/projectSession.phase.test.ts',
  'src/editor/projectSession.saveThrow.test.ts',
  'src/editor/relink/detect.test.ts',
  'src/editor/session/bookFromFolder.test.ts',
  'src/editor/upgradeSessionAssets.test.ts',
  'src/photo/assetPool.retry.test.ts',
  'src/polka/editor/design/menu/commands.test.ts',
  'src/polka/editor/layouts/useCustom.test.ts',
  'src/polka/editor/spread/placeOps.test.ts',
  'src/polka/sample/openSampleBook.test.ts',
  'src/polka/sample/placeMadeBook.test.ts',
  'src/polka/sample/sampleThumbs.test.ts',
  'src/testFixtures/painterFixture.test.ts',
]

/** Directories and file names of the unit suite (vite.config.ts `test.include`). */
const SUITE = [
  { dir: 'src', file: /\.(test|spec)\.tsx?$/ },
  { dir: 'scripts', file: /\.test\.mjs$/ },
  { dir: 'uikit/src', file: /\.test\.ts$/ },
]

/**
 * Whether a test file needs the DOM environment.
 * @param {string} file repository-relative path with `/`
 * @param {string} source the file's text
 * @returns {boolean}
 */
export function needsDom(file, source) {
  return (
    file.endsWith('.tsx') ||
    DOM_BY_IMPORT.includes(file) ||
    DOM_TOKENS.test(source)
  )
}

/**
 * Test files of the suite under `root`, repository-relative with `/`.
 * @param {string} root
 * @returns {string[]}
 */
export function suiteFiles(root) {
  return SUITE.flatMap(({ dir, file }) => {
    let names
    try {
      names = readdirSync(path.join(root, dir), { recursive: true })
    } catch {
      return []
    }
    return names
      .map((name) => `${dir}/${String(name).split(path.sep).join('/')}`)
      .filter((rel) => file.test(rel) && !rel.includes('/node_modules/'))
  }).sort()
}

/**
 * Test files under `root` that run without a DOM.
 * @param {string} root
 * @returns {string[]}
 */
export function nodeTestFiles(root) {
  return suiteFiles(root).filter(
    (file) => !needsDom(file, readFileSync(path.join(root, file), 'utf8')),
  )
}
