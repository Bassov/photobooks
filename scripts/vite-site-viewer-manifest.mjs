/**
 * Emit `site-viewer.json`: the built site viewer (the `site` entry chunk,
 * its static imports, CSS and assets) so Export site can copy it into
 * `dist/viewer/` without guessing hashed file names.
 */

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const SITE_VIEWER_MANIFEST = 'site-viewer.json'

/**
 * @typedef {{
 *   type: 'chunk' | 'asset'
 *   fileName: string
 *   name?: string
 *   isEntry?: boolean
 *   imports?: readonly string[]
 *   dynamicImports?: readonly string[]
 *   viteMetadata?: { importedCss: Set<string>, importedAssets: Set<string> }
 * }} BundleItem
 */

/** The UI fonts stylesheet in `public/`; its faces sit next to it. */
export const SITE_FONTS_CSS = 'fonts/fonts.css'

/** Faces every page preloads (as `site.html` does): Latin upright. */
const PRELOAD_FACE = /-latin-wght-normal\.woff2$/

/** The kit's public dir (rooted at the Vite root): the chrome face's files live in its `fonts/`. */
export const KIT_PUBLIC_DIR = 'uikit/public'

/**
 * The chrome faces (Schibsted Grotesk, `--font-ui` and `--font-mono`; the
 * reader's title face Newsreader, upright and italic, with its licence, M295;
 * Latin and Latin Extended, no Cyrillic): emitted from the kit's public dir
 * next to the book faces, so the site serves them from `viewer/fonts/`.
 */
export const CHROME_FACES = [
  'fonts/OFL-Newsreader.txt',
  'fonts/newsreader-latin-ext-opsz-italic.woff2',
  'fonts/newsreader-latin-ext-opsz-normal.woff2',
  'fonts/newsreader-latin-opsz-italic.woff2',
  'fonts/newsreader-latin-opsz-normal.woff2',
  'fonts/schibsted-grotesk-latin-ext-wght-normal.woff2',
  'fonts/schibsted-grotesk-latin-wght-normal.woff2',
]

/**
 * The tab's icons of `public/`, as `index.html` links them: bundle path →
 * `public/` name. Emitted under `icons/` and the ICO renamed, so the export
 * never fetches a `…/favicon.ico` URL (Chromium request interception, as in
 * the e2e routes, fails those); the site writes them at its root under their
 * `public/` names. No `site.webmanifest` or `icon-192/512`: a person's site is
 * not an app to install (Designer decision, rd-prod-w8 P49a).
 * @type {Readonly<Record<string, string>>}
 */
export const SITE_ICONS = {
  'icons/apple-touch-icon.png': 'apple-touch-icon.png',
  'icons/favicon-48.ico': 'favicon.ico',
  'icons/favicon.svg': 'favicon.svg',
}

/** `url('./x')` / `url(x)` in the fonts stylesheet. */
const FONT_URL = /url\((['"]?)(?:\.\/)?([^'")/]+)\1\)/g

/**
 * @typedef {{ css: string, files: string[], preload: string[] }} SiteFonts
 */

/**
 * UI fonts of the exported site from the text of `fonts/fonts.css`: the
 * stylesheet plus the faces it points at, and the faces to preload.
 * @param {string} css
 * @returns {SiteFonts}
 */
export function siteFonts(css) {
  const dir = SITE_FONTS_CSS.slice(0, SITE_FONTS_CSS.lastIndexOf('/') + 1)
  const files = [
    ...new Set([...css.matchAll(FONT_URL)].map((match) => `${dir}${match[2]}`)),
  ].sort()
  return {
    css: SITE_FONTS_CSS,
    files,
    preload: files.filter((file) => PRELOAD_FACE.test(file)),
  }
}

/**
 * Dynamic imports an exported page never makes: it carries its data, so the
 * sample shell and the perf hooks never load.
 */
const PAGE_NEVER_LOADS = new Set(['sampleShell', 'exposePerf'])

/**
 * Viewer manifest from an output bundle: `entry` and `css` are among
 * `files`; files are sorted. Lazy chunks (the home's GL books) are copied
 * with their CSS but not linked; `PAGE_NEVER_LOADS` chunks are left out.
 * The fonts stylesheet links first; its faces, the chrome face and the
 * tab's icons are copied as they are.
 * @param {Record<string, BundleItem>} bundle
 * @param {string} entryName
 * @param {SiteFonts} fonts
 * @returns {{ entry: string, css: string[], preload: string[], files: string[] }}
 */
export function siteViewerManifest(bundle, entryName, fonts) {
  const entry = Object.values(bundle).find(
    (item) => item.type === 'chunk' && item.isEntry && item.name === entryName,
  )
  if (entry === undefined) {
    throw new Error(`No "${entryName}" entry chunk in the bundle`)
  }
  /** @type {Set<string>} */
  const files = new Set()
  /** @type {string[]} */
  const css = []
  /** @type {string[]} */
  const lazy = []
  /**
   * @param {string} fileName
   * @param {boolean} linked the page links its CSS (static closure of the entry)
   */
  const visit = (fileName, linked) => {
    if (files.has(fileName)) return
    files.add(fileName)
    const chunk = bundle[fileName]
    for (const imported of chunk?.imports ?? []) visit(imported, linked)
    for (const imported of chunk?.dynamicImports ?? []) {
      const name = bundle[imported]?.name ?? ''
      if (!PAGE_NEVER_LOADS.has(name)) lazy.push(imported)
    }
    for (const sheet of chunk?.viteMetadata?.importedCss ?? []) {
      if (linked && !css.includes(sheet)) css.push(sheet)
      files.add(sheet)
    }
    for (const asset of chunk?.viteMetadata?.importedAssets ?? []) {
      files.add(asset)
    }
  }
  visit(entry.fileName, true)
  for (let next = lazy.shift(); next !== undefined; next = lazy.shift()) {
    visit(next, false)
  }
  for (const file of [
    fonts.css,
    ...fonts.files,
    ...CHROME_FACES,
    ...Object.keys(SITE_ICONS),
  ]) {
    files.add(file)
  }
  return {
    entry: entry.fileName,
    css: [fonts.css, ...css],
    preload: fonts.preload,
    files: [...files].sort(),
  }
}

/**
 * @param {string} entryName rollup input name of the site viewer
 * @returns {import('vite').Plugin}
 */
export function siteViewerManifestPlugin(entryName) {
  let publicDir = ''
  let root = ''
  return {
    name: 'photobooks-site-viewer-manifest',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
      root = config.root
    },
    async generateBundle(_options, bundle) {
      const fonts = siteFonts(
        await readFile(join(publicDir, SITE_FONTS_CSS), 'utf8'),
      )
      for (const face of CHROME_FACES) {
        this.emitFile({
          type: 'asset',
          fileName: face,
          source: await readFile(join(root, KIT_PUBLIC_DIR, face)),
        })
      }
      for (const [fileName, name] of Object.entries(SITE_ICONS)) {
        this.emitFile({
          type: 'asset',
          fileName,
          source: await readFile(join(publicDir, name)),
        })
      }
      this.emitFile({
        type: 'asset',
        fileName: SITE_VIEWER_MANIFEST,
        source: `${JSON.stringify(siteViewerManifest(/** @type {Record<string, BundleItem>} */ (/** @type {unknown} */ (bundle)), entryName, fonts))}\n`,
      })
    },
  }
}
