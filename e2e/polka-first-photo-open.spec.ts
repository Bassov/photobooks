import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf, startBook, tray } from './fixtures/polkaImport'
import { smoothJpeg } from './fixtures/polkaPhotoPipeline'

// editor-opens-at-first-photo: a book made from a chosen folder opens at the folder's first photo; the walk goes on
// behind the editor and hands its files over in portions, the tray's count rising with them (photos, never all
// files, never going down). A folder with no photo leaves no book.

test.use({ viewport: { width: 1440, height: 900 } })

declare global {
  interface Window {
    /** When the choice was pressed, when the editor stood, and the tray's reading counts seen. */
    __firstPhoto?: { chosen: number; usable: number; counts: string[] }
  }
}

/**
 * The OPFS folder `Trip` gets `photos` copies of one small JPEG (`p00001.jpg`…) and `others` text files, `perDir`
 * files to a subfolder, written in the page in parallel (a folder of thousands in seconds).
 */
async function bigFolder(
  page: Page,
  {
    photos,
    others,
    perDir,
  }: { photos: number; others: number; perDir: number },
) {
  const jpeg = smoothJpeg(64, 48).toString('base64')
  await page.evaluate(
    async ({ photos, others, perDir, jpeg }) => {
      const body = Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0))
      const text = new TextEncoder().encode('notes')
      const root = await navigator.storage.getDirectory()
      const trip = await root.getDirectoryHandle('Trip', { create: true })
      const names = [
        ...Array.from(
          { length: photos },
          (_, i) => `p${String(i).padStart(5, '0')}.jpg`,
        ),
        ...Array.from(
          { length: others },
          (_, i) => `n${String(i).padStart(5, '0')}.txt`,
        ),
      ]
      const dirs = new Map<number, FileSystemDirectoryHandle>()
      const dirOf = async (i: number) => {
        const n = Math.floor(i / perDir)
        let dir = dirs.get(n)
        if (dir === undefined) {
          dir = await trip.getDirectoryHandle(`d${String(n)}`, {
            create: true,
          })
          dirs.set(n, dir)
        }
        return dir
      }
      for (let i = 0; i < names.length; i += 1) await dirOf(i)
      let next = 0
      const lane = async () => {
        while (next < names.length) {
          const i = next
          next += 1
          const name = names[i] ?? ''
          const dir = await dirOf(i)
          const handle = await dir.getFileHandle(name, { create: true })
          const writable = await handle.createWritable()
          await writable.write(name.endsWith('.jpg') ? body : text)
          await writable.close()
        }
      }
      await Promise.all(Array.from({ length: 32 }, lane))
    },
    { photos, others, perDir, jpeg },
  )
}

/** Watch the choice: when `Choose a photo folder…` is pressed, when the editor with its tray has painted a frame,
 *  and every `N of M` the tray's reading line shows. */
async function watchOpening(page: Page) {
  await page.evaluate(() => {
    const seen = { chosen: 0, usable: 0, counts: [] as string[] }
    window.__firstPhoto = seen
    document.addEventListener(
      'pointerdown',
      () => {
        if (seen.chosen === 0) seen.chosen = performance.now()
      },
      { capture: true },
    )
    let standing = false
    new MutationObserver(() => {
      const editor =
        document.querySelector('main.po-root')?.getAttribute('data-surface') ===
          'editor' &&
        document.querySelector('.pk-frame-tray > .pk-tray') !== null
      if (editor && !standing) {
        standing = true
        requestAnimationFrame(() => {
          setTimeout(() => {
            seen.usable = performance.now()
          })
        })
      }
      const line = document.querySelector('.pk-frame-tray .pk-tray-l2')
      const count = /(\d+) of (\d+)/.exec(line?.textContent ?? '')?.[0]
      if (count !== undefined && seen.counts.at(-1) !== count) {
        seen.counts.push(count)
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
  })
}

const choose = (page: Page) =>
  page.getByRole('button', { name: 'Choose a photo folder…' }).click()

const opening = (page: Page) => page.evaluate(() => window.__firstPhoto ?? null)

async function openedWithin(page: Page, budgetMs: number) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(async () => (await opening(page))?.usable ?? 0)
    .toBeGreaterThan(0)
  const seen = await opening(page)
  const ms = (seen?.usable ?? 0) - (seen?.chosen ?? 0)
  test.info().annotations.push({
    type: 'choice-to-editor',
    description: `${ms.toFixed(0)} ms`,
  })
  expect(seen?.chosen).toBeGreaterThan(0)
  expect(ms).toBeLessThan(budgetMs)
}

/** The tray's reading totals as they were shown, in order. */
const totals = (counts: readonly string[]) =>
  counts.map((c) => Number(c.split(' of ')[1]))

test('a folder of 1,500 photos among 2,300 files: the editor opens while it is walked, the count only rises, every photo lands', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await startBook(page, [])
  await bigFolder(page, { photos: 1500, others: 800, perDir: 400 })
  await watchOpening(page)

  await choose(page)
  await openedWithin(page, 5_000)

  await expect
    .poll(
      async () => {
        const b = await bookOf(page).catch(() => null)
        return b !== null && !b.importRunning ? b.gallery.length : -1
      },
      { timeout: 200_000 },
    )
    .toBe(1500)
  const { names } = await bookOf(page)
  expect(new Set(Object.values(names)).size).toBe(1500)
  expect(Object.values(names).every((n) => n.endsWith('.jpg'))).toBe(true)
  const shown = totals((await opening(page))?.counts ?? [])
  expect(shown.length).toBeGreaterThan(0)
  expect(shown).toEqual([...shown].sort((a, b) => a - b))
  // photos only, never all files
  expect(Math.max(...shown)).toBe(1500)
  await expect(
    tray(page).locator('.pk-tray-l2', { hasText: 'Reading photos' }),
  ).toHaveCount(0)
})

test('one photo after thousands of other files: the book opens with that photo', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await startBook(page, [])
  await bigFolder(page, { photos: 0, others: 3000, perDir: 1000 })
  await bigFolder(page, { photos: 1, others: 0, perDir: 1 })
  await choose(page)

  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 60_000 },
  )
  await expect
    .poll(
      async () => {
        const b = await bookOf(page).catch(() => null)
        return b !== null && !b.importRunning ? b.gallery.length : -1
      },
      { timeout: 120_000 },
    )
    .toBe(1)
})

test('a folder of thousands of files and no photo: "No photos", and no book is made', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await startBook(page, [])
  await bigFolder(page, { photos: 0, others: 2000, perDir: 500 })
  await choose(page)

  await expect(
    page.getByRole('heading', { name: 'No photos in Trip.' }),
  ).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('main.po-root')).not.toHaveAttribute(
    'data-surface',
    'editor',
  )
  await page.getByRole('link', { name: 'Back to your books' }).click()
  // with no book made, Start is still the first run's second step
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
})

test.describe('frame-budget gates', () => {
  for (const { throttle, budgetMs } of [
    { throttle: 1, budgetMs: 500 },
    { throttle: 4, budgetMs: 1000 },
  ]) {
    test(`polka: 12,300 files (8,333 photos), the choice to a usable editor within ${String(budgetMs)} ms at ${String(throttle)}x CPU (editor-opens-at-first-photo)`, async ({
      page,
    }) => {
      test.setTimeout(300_000)
      await startBook(page, [])
      await bigFolder(page, { photos: 8333, others: 3967, perDir: 2500 })
      await watchOpening(page)
      // rate 1 is no throttle
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })

      await choose(page)
      await openedWithin(page, budgetMs)
    })
  }
})
