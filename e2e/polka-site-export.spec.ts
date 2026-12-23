import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { readDist, siteBookIds } from './fixtures/polkaPublish'
import { openFinishSheet, siteCard } from './fixtures/polkaHost'
import {
  openPolkaFixture,
  polkaExportToDone,
  useOpfsFolder,
} from './fixtures/siteExport'

// e2e-publish-polka, the old tree's `static-export` on Polka's Finish › Save website: E1 the disabled states (no
// folder: no Save website; a publish running: Save website waits and writes nothing), E2 every placed photo is
// written and a second save of the same book is byte-identical, E3 only published books go in, a draft stays out.
// The foreign `dist` case is `polka-finish-site` N9.

const BOOK_ID = 'painter-fixture'
// Solid colours of the four placed photos (`src/testFixtures/painterSourceFile.ts`).
const PHOTO_RGB = [
  [0x6b, 0x8f, 0x71],
  [0xc4, 0xa5, 0x74],
  [0x8a, 0x9a, 0x84],
  [0xd0, 0x7a, 0x5a],
] as const

test.use({ viewport: { width: 1440, height: 900 } })

interface FinishWindow {
  __photobooksFinish?: {
    dispatch: Record<'publish', (event: object) => boolean>
  }
}

/** path → SHA-256 of the bytes. */
function hashes(files: Map<string, Buffer>): Record<string, string> {
  return Object.fromEntries(
    [...files].map(([path, bytes]) => [
      path,
      createHash('sha256').update(bytes).digest('hex'),
    ]),
  )
}

/** Centre pixel of every image in `dist/assets/` of an OPFS folder. */
async function assetColors(page: Page, name: string): Promise<number[][]> {
  return page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle(name)
    const dist = await folder.getDirectoryHandle('dist')
    const assets = await dist.getDirectoryHandle('assets')
    const out: number[][] = []
    for await (const entry of (
      assets as unknown as { values: () => AsyncIterable<FileSystemFileHandle> }
    ).values()) {
      const bitmap = await createImageBitmap(await entry.getFile())
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d')
      context?.drawImage(bitmap, 0, 0)
      const pixel = context?.getImageData(
        Math.floor(bitmap.width / 2),
        Math.floor(bitmap.height / 2),
        1,
        1,
      ).data
      out.push([pixel?.[0] ?? -1, pixel?.[1] ?? -1, pixel?.[2] ?? -1])
    }
    return out
  }, name)
}

/** The names in `<name>/dist` (null: no `dist`). */
const distNames = (page: Page, name: string) =>
  page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle(name)
    try {
      const dist = await folder.getDirectoryHandle('dist')
      const names: string[] = []
      for await (const key of (
        dist as unknown as { keys: () => AsyncIterable<string> }
      ).keys()) {
        names.push(key)
      }
      return names
    } catch {
      return null
    }
  }, name)

test('E1: no folder, no Save website; a publish running, Save website waits and writes nothing', async ({
  page,
}) => {
  await openPolkaFixture(page)
  await useOpfsFolder(page, 'disabled')
  await openFinishSheet(page)
  const card = siteCard(page)
  await expect(
    card.getByRole('button', { name: 'Choose folder…' }),
  ).toBeVisible()
  await expect(card.getByRole('button', { name: 'Save website' })).toHaveCount(
    0,
  )

  await card.getByRole('button', { name: 'Choose folder…' }).click()
  const save = card.getByRole('button', { name: 'Save website' })
  await expect(save).toBeEnabled()
  await expect(card).toContainText('as it is now.')

  // a publish runs (held through the runs' seam): the website waits, still in the Tab order
  await page.evaluate(() => {
    const api = (window as unknown as FinishWindow).__photobooksFinish
    if (!api) throw new Error('no runs seam')
    api.dispatch.publish({ type: 'start' })
  })
  await expect(save).toHaveAttribute('aria-disabled', 'true')
  await save.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(save).toHaveAttribute('aria-disabled', 'true')
  await expect(card.getByRole('progressbar')).toHaveCount(0)
  expect(await distNames(page, 'disabled')).toBeNull()
})

test('E2: every placed photo is written; a second save of the same book is byte-identical', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openPolkaFixture(page)
  await useOpfsFolder(page, 'twice')

  await polkaExportToDone(page, true)
  const first = await readDist(page, 'twice')
  expect([...first.keys()]).toContain('index.html')
  expect(siteBookIds(first)).toEqual([BOOK_ID])
  const colors = await assetColors(page, 'twice')
  for (const rgb of PHOTO_RGB) {
    const near = colors.some((color) =>
      color.every((channel, i) => Math.abs(channel - (rgb[i] ?? 0)) <= 12),
    )
    expect(near, `dist/assets has rgb(${rgb.join(', ')})`).toBe(true)
  }

  // the folder is remembered: no picker the second time
  await polkaExportToDone(page, false)
  const second = await readDist(page, 'twice')

  expect(first.size).toBeGreaterThan(2)
  expect(hashes(second)).toEqual(hashes(first))
})

test('E3: only published books are saved, a draft stays out', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openPolkaFixture(page)
  const draftId = await page.evaluate(async (id) => {
    const api = window.__photobooksProject as unknown as {
      duplicateBookInLibrary: (
        id: string,
      ) => Promise<{ ok: boolean; value?: { id: string } }>
    }
    const copy = await api.duplicateBookInLibrary(id)
    if (!copy.ok || copy.value === undefined) throw new Error('no copy')
    return copy.value.id
  }, BOOK_ID)
  expect(draftId).not.toBe(BOOK_ID)
  await useOpfsFolder(page, 'library-site')

  await polkaExportToDone(page, true)
  expect(siteBookIds(await readDist(page, 'library-site'))).toEqual([BOOK_ID])

  // the draft holds a stored revision too (as a book set back to draft keeps it): its status alone keeps it out
  await page.evaluate(
    async ({ from, to }) => {
      const root = await navigator.storage.getDirectory()
      const books = await (
        await root.getDirectoryHandle('site-export-library')
      ).getDirectoryHandle('books')
      const source = await (
        await (
          await books.getDirectoryHandle(from)
        ).getFileHandle('published.json')
      ).getFile()
      const revision = JSON.parse(await source.text()) as {
        bookId: string
        book: { id: string }
      }
      revision.bookId = to
      revision.book.id = to
      const target = await (
        await books.getDirectoryHandle(to)
      ).getFileHandle('published.json', { create: true })
      const writable = await target.createWritable()
      await writable.write(JSON.stringify(revision))
      await writable.close()
      // …and its entry in library.json reads draft
      const library = await (
        await root.getDirectoryHandle('site-export-library')
      ).getFileHandle('library.json')
      const meta = JSON.parse(await (await library.getFile()).text()) as {
        books?: Record<string, { status: string }>
      }
      meta.books = { ...meta.books, [to]: { status: 'draft' } }
      const metaWritable = await library.createWritable()
      await metaWritable.write(JSON.stringify(meta))
      await metaWritable.close()
    },
    { from: BOOK_ID, to: draftId },
  )
  await polkaExportToDone(page, false)

  const ids = siteBookIds(await readDist(page, 'library-site'))
  expect(ids).toEqual([BOOK_ID])
  expect(ids).not.toContain(draftId)
})
