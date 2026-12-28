/* `pnpm agent library <name> [--no-open] [--headless] [--url http://127.0.0.1:5173]`: makes the test library
   `name` (`test-library.mjs`, cached in `.cache/test-library/<name>/`), then opens Polka on it in Playwright's
   Chromium: the library and photo folders are written into the browser's own storage (OPFS), each book's photo
   folder is remembered as the app remembers a chosen folder (IndexedDB), and `Choose the library folder…` is
   answered with the library folder. No server at `--url`: a Vite dev server is started there for the run.
   `openTestLibrary(page, name)` is the same for an e2e spec. OPFS cannot set a file's mtime, so the books written
   there carry the mtime each photo got on writing; the files on disk are the seeded ones. */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { buildLibrary, LIBRARY_NAMES, sha256 } from './test-library.mjs'

export const DEFAULT_URL = 'http://127.0.0.1:5173'
/** Photos sent to the page per call (base64 inside one CDP message). */
export const PHOTO_CHUNK = 250
/** The app's IndexedDB (`src/project/session/idb.ts`): a rename there fails the per-name e2e specs. */
const SESSION_DB = 'photobooks-session'
const ROOT_HANDLES = 'source-root-handles'
const BOOK_ROOTS = 'book-photo-roots'

const photosFolder = (folder) => `${folder} photos`

/** In the page: the library and photo folders of `folder` removed from OPFS. */
async function clearFolders({ folder, photos }) {
  const root = await navigator.storage.getDirectory()
  for (const name of [folder, photos]) {
    await root.removeEntry(name, { recursive: true }).catch(() => undefined)
  }
}

/** In the page: photo files written into `<photos>/<dir>/<file>`; each one's `lastModified` back. */
async function writePhotos({ photos, entries }) {
  const root = await navigator.storage.getDirectory()
  const top = await root.getDirectoryHandle(photos, { create: true })
  return Promise.all(
    entries.map(async ({ dir, file, b64 }) => {
      const at = await top.getDirectoryHandle(dir, { create: true })
      const handle = await at.getFileHandle(file, { create: true })
      const out = await handle.createWritable()
      await out.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))
      await out.close()
      return {
        key: `${dir}/${file}`,
        mtimeMs: (await handle.getFile()).lastModified,
      }
    }),
  )
}

/** In the page: the library files written, each book's photo folder remembered, the folder picker answered. */
async function writeLibrary({ folder, photos, files, roots, db, stores }) {
  const root = await navigator.storage.getDirectory()
  const lib = await root.getDirectoryHandle(folder, { create: true })
  for (const { path: rel, text } of files) {
    const parts = rel.split('/')
    let at = lib
    for (const part of parts.slice(0, -1))
      at = await at.getDirectoryHandle(part, { create: true })
    const out = await (
      await at.getFileHandle(parts.at(-1), { create: true })
    ).createWritable()
    await out.write(text)
    await out.close()
  }
  if (roots.length > 0) {
    const top = await root.getDirectoryHandle(photos)
    // the handles first: an await inside the transaction ends it
    const handles = await Promise.all(
      roots.map((r) => top.getDirectoryHandle(r.dir)),
    )
    const idb = await new Promise((done, fail) => {
      const open = indexedDB.open(db)
      open.onsuccess = () => done(open.result)
      open.onerror = () => fail(open.error)
    })
    const missing = stores.filter((s) => !idb.objectStoreNames.contains(s))
    if (missing.length > 0) {
      idb.close()
      throw new Error(
        `test library: no IndexedDB store ${missing.join(', ')} in ${db}`,
      )
    }
    const tx = idb.transaction(stores, 'readwrite')
    for (const [i, r] of roots.entries()) {
      tx.objectStore(stores[0]).put(handles[i], r.rootId)
      tx.objectStore(stores[1]).put(
        { sourceRootId: r.rootId, label: r.dir },
        r.bookId,
      )
    }
    await new Promise((done, fail) => {
      tx.oncomplete = () => done(undefined)
      tx.onerror = () => fail(tx.error)
    })
    idb.close()
  }
  Object.defineProperty(window, 'showDirectoryPicker', {
    configurable: true,
    writable: true,
    value: () => Promise.resolve(lib),
  })
}

/** A book's JSON with each photo's `mtimeMs` as the page wrote it (`mtimes[<dir>/<file>]`). */
export function withPageMtimes(text, dirOfRoot, mtimes) {
  const doc = JSON.parse(text)
  for (const asset of Object.values(doc.assets ?? {})) {
    const key = `${dirOfRoot[asset.sourceRootId] ?? ''}/${asset.relativePath ?? ''}`
    if (mtimes[key] !== undefined) asset.mtimeMs = mtimes[key]
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}

/** The library made by `buildLibrary` written into the page's OPFS and IndexedDB (the app is on its welcome). */
export async function seedLibrary(page, { dir, manifest }) {
  const folder = manifest.folder
  const photos = photosFolder(folder)
  await page.evaluate(clearFolders, { folder, photos })
  const photoPaths = Object.keys(manifest.files).filter((p) =>
    p.startsWith('photos/'),
  )
  const mtimes = {}
  for (let i = 0; i < photoPaths.length; i += PHOTO_CHUNK) {
    const entries = photoPaths.slice(i, i + PHOTO_CHUNK).map((p) => {
      const [, bookDir, file] = p.split('/')
      return {
        dir: bookDir,
        file,
        b64: fs.readFileSync(path.join(dir, p)).toString('base64'),
      }
    })
    for (const { key, mtimeMs } of await page.evaluate(writePhotos, {
      photos,
      entries,
    })) {
      mtimes[key] = mtimeMs
    }
  }
  const roots = manifest.roots ?? []
  const dirOfRoot = Object.fromEntries(roots.map((r) => [r.rootId, r.dir]))
  const files = Object.keys(manifest.files)
    .filter((p) => p.startsWith('library/'))
    .map((p) => {
      const text = fs.readFileSync(path.join(dir, p), 'utf8')
      return {
        path: p.slice('library/'.length),
        text:
          roots.length > 0 && p.endsWith('/book.json')
            ? withPageMtimes(text, dirOfRoot, mtimes)
            : text,
      }
    })
  await page.evaluate(writeLibrary, {
    folder,
    photos,
    files,
    roots,
    db: SESSION_DB,
    stores: [ROOT_HANDLES, BOOK_ROOTS],
  })
}

/**
 * Polka at `url` (`/` of the page's base URL when absent) open on the test library `name`, its shelf listed.
 * `makeMs`: making or reading the cached library; `openMs`: from the page load to the listed shelf.
 */
export async function openTestLibrary(
  page,
  name,
  { url = '/', cacheDir, root } = {},
) {
  const built = buildLibrary(name, {
    ...(cacheDir ? { cacheDir } : {}),
    ...(root ? { root } : {}),
  })
  const started = performance.now()
  await page.goto(url)
  const choose = page.getByRole('button', {
    name: 'Choose the library folder…',
  })
  await choose.waitFor({ timeout: 30_000 })
  await seedLibrary(page, built)
  await choose.click()
  await page
    .getByRole('heading', { name: 'Your books' })
    .waitFor({ timeout: 60_000 })
  await page.waitForFunction(
    (count) => {
      const grid = document.querySelector('.pk-bookgrid')
      return (
        grid !== null &&
        grid.getAttribute('aria-busy') === null &&
        grid.querySelectorAll('.pk-book-title').length === count
      )
    },
    built.manifest.books.length,
    { timeout: 60_000 },
  )
  return {
    manifest: built.manifest,
    dir: built.dir,
    fresh: built.fresh,
    makeMs: built.ms,
    openMs: performance.now() - started,
  }
}

/** One hash of every file of a library: two runs that print the same one wrote the same bytes. */
export const libraryHash = (manifest) =>
  sha256(
    Object.entries(manifest.files)
      .map(([p, h]) => `${p} ${h}`)
      .join('\n'),
  )

export function parseArgs(args) {
  const out = { name: undefined, open: true, headless: false, url: DEFAULT_URL }
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--no-open') out.open = false
    else if (arg === '--headless') out.headless = true
    else if (arg === '--url') {
      i += 1
      if (args[i] === undefined) throw new Error('--url: expected a URL')
      out.url = args[i]
    } else if (arg.startsWith('--')) throw new Error(`unknown option ${arg}`)
    else if (out.name === undefined) out.name = arg
    else throw new Error(`unexpected argument ${arg}`)
  }
  if (out.name === undefined || !LIBRARY_NAMES.includes(out.name)) {
    throw new Error(
      `usage: pnpm agent library <${LIBRARY_NAMES.join('|')}> [--no-open] [--headless] [--url URL]`,
    )
  }
  return out
}

async function reachable(url, fetchImpl) {
  try {
    return (await fetchImpl(url)).ok
  } catch {
    return false
  }
}

/** A Vite dev server at `url` unless one answers there; `stop()` ends the one started. */
export async function ensureServer(
  url,
  { fetchImpl = fetch, spawnImpl = spawn, waitMs = 60_000 } = {},
) {
  if (await reachable(url, fetchImpl))
    return { started: false, stop: () => undefined }
  const { hostname, port } = new URL(url)
  const child = spawnImpl(
    'pnpm',
    ['exec', 'vite', '--host', hostname, '--port', port, '--strictPort'],
    {
      stdio: 'ignore',
    },
  )
  const until = Date.now() + waitMs
  while (!(await reachable(url, fetchImpl))) {
    if (Date.now() > until) {
      child.kill()
      throw new Error(`no dev server at ${url} after ${String(waitMs)} ms`)
    }
    await new Promise((done) => setTimeout(done, 500))
  }
  return { started: true, stop: () => child.kill() }
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

/** The command: make (or read) the library, print its counts, times and hash, open it unless `--no-open`. */
export async function runCli({ args, chromium, log, serve = ensureServer }) {
  const options = parseArgs(args)
  const built = buildLibrary(options.name)
  const { manifest } = built
  const photos = manifest.books.reduce((n, b) => n + b.photos, 0)
  log(
    `${options.name}: ${String(manifest.books.length)} books, ${String(photos)} photos, ` +
      `${String(Object.keys(manifest.files).length)} files; ${built.fresh ? 'made' : 'cached'} in ${seconds(built.ms)}`,
  )
  log(`folder: ${built.dir}`)
  log(`hash: ${libraryHash(manifest)}`)
  if (!options.open) return 0
  const server = await serve(options.url)
  const browser = await chromium.launch({ headless: options.headless })
  try {
    const page = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage()
    const opened = await openTestLibrary(page, options.name, {
      url: options.url,
    })
    log(
      `opened Polka on ${options.name} in ${seconds(opened.openMs)} (${options.url})`,
    )
    if (!options.headless) {
      log('close the browser window to end')
      await page.waitForEvent('close', { timeout: 0 })
    }
  } finally {
    await browser.close()
    server.stop()
  }
  return 0
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const { chromium } = await import('@playwright/test')
  runCli({
    args: process.argv.slice(2),
    chromium,
    log: (line) => console.log(line),
  }).then(
    (code) => {
      process.exitCode = code
    },
    (error) => {
      console.error(error instanceof Error ? error.message : error)
      process.exitCode = 1
    },
  )
}
