import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { standInPng } from './fixtures/samplePhotos'

// T-66: the question before a photo leaves the book says nothing false of its file. A file deleted from the photo
// folder is not in it, as the missing files list says: the question does not say it "stays in" the folder, from the
// list's cross or from the strip; several photos with one missing say nothing of their files. A book is made from an
// OPFS photo folder behind the folder dialog's double (as `polka-missing-files.spec.ts`).

declare global {
  interface Window {
    __pickerCalls?: number
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

const GROUNDS = ['#c0392b', '#2e86c1', '#28b463', '#d4ac0d', '#8e44ad']
const FILES = GROUNDS.map(
  (ground, i) =>
    [
      `p${String(i + 1).padStart(2, '0')}.png`,
      [...standInPng(1200, 800, ground)],
    ] as const,
)

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      assets: Record<string, { relativePath?: string }>
      spreads: { frames: { assetId?: string }[] }[]
    }
    importRunning: boolean
  }
}

/** The placed photos, in the book's order: their ids and file names. */
const placed = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    const ids = [
      ...new Set(
        book.spreads.flatMap((s) =>
          s.frames.flatMap((f) => (f.assetId ? [f.assetId] : [])),
        ),
      ),
    ]
    return ids.map((id) => ({
      id,
      name: book.assets[id]?.relativePath?.split('/').pop() ?? id,
    }))
  })

const importRunning = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    return a?.getBookStoreSnapshot().importRunning ?? true
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const link = (page: Page) =>
  tray(page).getByRole('button', { name: /missing$/ })
const review = (page: Page) =>
  page.getByRole('dialog', { name: 'Missing files' })
const ask = (page: Page) => page.getByRole('alertdialog')

async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => importRunning(page), { timeout: 30_000 }).toBe(false)
}

/** `/`, the library `Polka`, a book from the OPFS folder `Trip`, filled with `Fill empty frames`; then its first placed photo's file is deleted from
 *  disk and the book opened again: that photo is missing. */
async function bookWithOneGone(page: Page) {
  await page.addInitScript(() => {
    const answers = ['Polka', 'Trip']
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = answers[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) throw new DOMException('closed', 'AbortError')
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  })
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('Trip', { create: true })
    for (const [name, bytes] of files) {
      const writable = await (
        await dir.getFileHandle(name, { create: true })
      ).createWritable()
      await writable.write(new Uint8Array(bytes))
      await writable.close()
    }
  }, FILES)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  // the book from a folder starts empty: the person fills its frames (new-book-starts-empty)
  await fillMadeBook(page, FILES.length)
  const photos = await placed(page)
  const [gone, kept] = photos
  if (gone === undefined || kept === undefined)
    throw new Error('fewer than two placed photos')
  await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    await (await root.getDirectoryHandle('Trip')).removeEntry(name)
  }, gone.name)
  await page.keyboard.press('Control+s')
  await page.reload()
  await settled(page)
  await expect(link(page)).toHaveText('1 missing')
  return { gone, kept }
}

test('T-66 the list’s cross on a missing photo: the question says its file is not in the folder, not that it stays', async ({
  page,
}) => {
  const { gone } = await bookWithOneGone(page)
  await link(page).click()
  await expect(review(page).locator('b')).toHaveText('1 photo is not in Trip')
  await review(page)
    .getByRole('button', { name: `Remove ${gone.name} from the book` })
    .click()
  await expect(ask(page)).toContainText('Remove this photo from the book?')
  await expect(ask(page)).toContainText(
    'That frame will be empty. The file is not in Trip.',
  )
  await expect(ask(page)).not.toContainText('stays in')
})

test('T-66 the strip: the missing photo alone says its file is not in the folder; with a photo that is there, nothing of the files', async ({
  page,
}) => {
  const { gone, kept } = await bookWithOneGone(page)
  // the missing photo alone, picked and removed with Delete
  await tile(page, gone.id).click({ modifiers: ['ControlOrMeta'] })
  await page.keyboard.press('Delete')
  await expect(ask(page)).toContainText('Remove this photo from the book?')
  await expect(ask(page)).toContainText('The file is not in Trip.')
  await expect(ask(page)).not.toContainText('stays in')
  await ask(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(ask(page)).toHaveCount(0)

  // with a photo whose file is there: neither "stay" nor "not in"
  await tile(page, kept.id).click({ modifiers: ['ControlOrMeta'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('2 selected')
  await page.keyboard.press('Delete')
  await expect(ask(page)).toContainText('Remove 2 photos from the book?')
  await expect(ask(page)).toContainText('frames will be empty.')
  await expect(ask(page)).not.toContainText('stay in')
  await expect(ask(page)).not.toContainText('not in Trip')
  await ask(page).getByRole('button', { name: 'Cancel' }).click()

  // the photo whose file is there, alone: its file stays in the folder. Cancel unpicks the tiles, so one
  // Ctrl-click picks it alone (the tray counts picks only from two on)
  await expect(ask(page)).toHaveCount(0)
  await tile(page, kept.id).click({ modifiers: ['ControlOrMeta'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveCount(0)
  await page.keyboard.press('Delete')
  await expect(ask(page)).toContainText('The file stays in Trip.')
})
