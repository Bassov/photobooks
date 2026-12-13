import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { createBookViaLibrary } from './fixtures/createBookViaLibrary'
import { expect, test } from './fixtures/coverage'
import { dragPlaceFirstFilmstripItem } from './fixtures/dropAssetOnFrame'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { applyLayout } from './fixtures/layoutTiles'

test.beforeAll(() => {
  ensurePhotoFixtures()
})

/** OPFS books right after Ctrl+S, before the reload (failure dump only). */
let savedBeforeReload: unknown = null

/** Asset records, gallery and placements of every `book.json` in OPFS. */
function readSavedBooks(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const found: unknown[] = []
    const walk = async (dir: FileSystemDirectoryHandle): Promise<void> => {
      for await (const [name, handle] of (
        dir as unknown as {
          entries: () => AsyncIterable<[string, FileSystemHandle]>
        }
      ).entries()) {
        if (handle.kind === 'directory') {
          await walk(handle as FileSystemDirectoryHandle)
        } else if (name === 'book.json') {
          const file = await (handle as FileSystemFileHandle).getFile()
          const book = JSON.parse(await file.text()) as {
            assets?: unknown
            gallery?: unknown
            spreads?: { frames?: { assetId?: string }[] }[]
          }
          found.push({
            assets: book.assets,
            gallery: book.gallery,
            placed: book.spreads?.flatMap((spread) =>
              (spread.frames ?? []).flatMap((frame) =>
                frame.assetId === undefined ? [] : [frame.assetId],
              ),
            ),
          })
        }
      }
    }
    await walk(await navigator.storage.getDirectory())
    return found
  })
}

/**
 * On failure, print what the page knew (selection, inspector, folder access,
 * manifest dims) to the test stdout so a CI-only flake names its stage.
 */
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus) {
    return
  }
  const state = await page.evaluate(async () => {
    const manifest = await new Promise<unknown>((resolve) => {
      const open = indexedDB.open('photobooks-session')
      open.onerror = () => {
        resolve('open failed')
      }
      open.onsuccess = () => {
        const all = open.result
          .transaction('source-root-entry-index')
          .objectStore('source-root-entry-index')
          .getAll()
        all.onsuccess = () => {
          resolve(all.result)
        }
        all.onerror = () => {
          resolve('read failed')
        }
      }
    })
    const project = (
      window as unknown as {
        __photobooksProject?: {
          getPhotoRootSessionSnapshot: () => unknown
          getBookStoreSnapshot: () => {
            book: {
              id: string
              gallery: string[]
              assets: Record<string, unknown>
            }
            sessionMeta: Map<string, unknown>
            importRunning: boolean
          }
        }
      }
    ).__photobooksProject
    const frame = document.querySelector(
      '[data-testid="spread-frame"][data-filled="true"]',
    )
    const placedId = frame?.getAttribute('data-asset-id') ?? ''
    const store = project?.getBookStoreSnapshot()
    return {
      photoRoot: project?.getPhotoRootSessionSnapshot(),
      store: {
        bookId: store?.book.id,
        gallery: store?.book.gallery,
        record: store?.book.assets[placedId],
        sessionMeta: store?.sessionMeta.get(placedId),
        importRunning: store?.importRunning,
      },
      leaveCopies: Object.keys(localStorage)
        .filter((key) => key.startsWith('photobooks:leave-copy:'))
        .map((key) => {
          const copy = JSON.parse(localStorage.getItem(key) ?? '{}') as {
            assets?: Record<string, unknown>
          }
          return { key, record: copy.assets?.[placedId] }
        }),
      frameAttrs: frame?.getAttributeNames().map((name) => {
        return `${name}=${String(frame.getAttribute(name))}`
      }),
      panelROpen: document
        .querySelector('[data-testid="panel-r"]')
        ?.getAttribute('data-open'),
      inspectorPhoto:
        document.querySelector('[data-testid="inspector-photo"]') !== null,
      inspectorText: document
        .querySelector('[data-testid="inspector"]')
        ?.textContent.slice(0, 300),
      editorStatus: document.querySelector('[data-testid="editor-status"]')
        ?.textContent,
      manifest,
    }
  })
  const savedBooks = await readSavedBooks(page)
  console.log(
    `[reload-real-size diag] ${JSON.stringify({ ...state, savedBeforeReload, savedBooks })}`,
  )
})

/**
 * Real OPFS directory as the photo folder: its handle survives IDB structured
 * clone, so reload restores folder access and the cached thumbs hydrate.
 */
async function pickOpfsPhotoFolder(page: Page): Promise<void> {
  const base64 = readFileSync(photoFixturePaths.largeJpeg).toString('base64')
  await page.evaluate(async (data) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('reload-real-size', {
      create: true,
    })
    const handle = await dir.getFileHandle('large.jpg', { create: true })
    const writable = await handle.createWritable()
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    await writable.write(bytes)
    await writable.close()
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: () => Promise.resolve(dir),
    })
  }, base64)
  await page.getByTestId('film-add-folder').click()
}

function filledFrame(page: Page) {
  return page.locator('[data-testid="spread-frame"][data-filled="true"]')
}

async function expectSharpInspector(page: Page): Promise<void> {
  if (
    (await page.getByTestId('panel-r').getAttribute('data-open')) !== 'true'
  ) {
    await page.getByTestId('toggle-r').click()
  }
  await filledFrame(page).click()
  const photo = page.getByTestId('inspector-photo')
  await expect(photo.getByTestId('inspector-photo-px')).toHaveText(
    '6000 × 4000 px',
    { timeout: 30_000 },
  )
  const chip = photo.getByTestId('inspector-photo-dpi')
  await expect(chip).toHaveAttribute('data-color', 'success')
  const ppi = Number.parseInt((await chip.textContent()) ?? '', 10)
  expect(ppi).toBeGreaterThanOrEqual(200)
  // The chip paints in the success ink, not the low-res warn/error ink.
  const paint = await chip.evaluate((el) => {
    const s = getComputedStyle(el)
    const root = getComputedStyle(document.documentElement)
    const probe = document.createElement('span')
    probe.style.color = root.getPropertyValue('--badge-success-fg')
    probe.style.backgroundColor = root.getPropertyValue('--badge-success-bg')
    document.body.append(probe)
    const p = getComputedStyle(probe)
    const want = { bg: p.backgroundColor, color: p.color }
    probe.remove()
    return { got: { bg: s.backgroundColor, color: s.color }, want }
  })
  expect(paint.want.color).not.toBe('')
  expect(paint.got).toEqual(paint.want)
}

test('reload keeps a placed 24 MP photo at its real size, not the cached thumb size', async ({
  page,
}) => {
  test.setTimeout(240_000)
  savedBeforeReload = null
  await page.goto('/?testLibrary=1')
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
  page.once('dialog', (dialog) => {
    void dialog.accept('Reload real size')
  })
  await createBookViaLibrary(page)

  await pickOpfsPhotoFolder(page)
  await expect(page.getByTestId('filmstrip-thumb')).toHaveCount(1, {
    timeout: 60_000,
  })
  await expect(page.getByTestId('import-progress')).toBeHidden({
    timeout: 60_000,
  })
  await applyLayout(page, 'Full bleed', { restorePanel: true })
  await dragPlaceFirstFilmstripItem(page, 0)
  await expect(page.getByTestId('spread-frame-image')).toHaveCount(1, {
    timeout: 60_000,
  })
  await expectSharpInspector(page)

  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('editor-status')).toHaveText('Book saved', {
    timeout: 60_000,
  })
  savedBeforeReload = await readSavedBooks(page)
  await page.reload()
  await expect(page.getByTestId('editor-status')).toHaveText('Book restored', {
    timeout: 30_000,
  })
  // The cached thumb hydrates after reload (no fresh decode of the file).
  await expect(page.getByTestId('filmstrip-thumb')).toHaveCount(1, {
    timeout: 60_000,
  })
  await expect(page.getByTestId('spread-frame-image')).toHaveCount(1, {
    timeout: 60_000,
  })
  await expectSharpInspector(page)
})
