import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// Round 98 (Designer parity rd-prod-w6 p1): M293, the website card after `Choose folder…` on a failure, as the
// kit's `static-export` "Failed, another folder" pressed; M294, the Finish check's ppi rows for a book made from a
// folder, as the kit's CheckList, agreeing with the tray's low-res count. The product's one print shop (Generic:
// under 200 ppi to look at, under 150 a shop may refuse) names the limits; the kit's sample shop says 150 / 100.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const siteCard = (page: Page) => sheet(page).locator('.pk-out').nth(2)
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

interface SessionApi {
  getSnapshot: () => {
    restorePending: boolean
    actionBusy: boolean
    bookId: string | null
  }
  getBookStoreSnapshot: () => {
    book: {
      assets: Record<string, { relativePath?: string }>
      spreads: { frames: { assetId?: string }[] }[]
    }
    importRunning: boolean
  }
}

/** The Finish sheet open and its rise over. */
async function openSheet(page: Page) {
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
}

/** `showDirectoryPicker` → the OPFS folder `name` made fresh (`dist/notes.txt` in it when another program's). */
async function pickerGives(page: Page, name: string, foreign: boolean) {
  await page.evaluate(
    async ({ name, foreign }) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(name, { recursive: true }).catch(() => undefined)
      const folder = await root.getDirectoryHandle(name, { create: true })
      if (foreign) {
        const dist = await folder.getDirectoryHandle('dist', { create: true })
        const file = await dist.getFileHandle('notes.txt', { create: true })
        const writable = await file.createWritable()
        await writable.write('mine')
        await writable.close()
      }
      window.__pickerCalls = 0
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => {
          window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
          return Promise.resolve(folder)
        },
      })
    },
    { name, foreign },
  )
}

/** Dark (ink) pixels along the middle line of `inner`, read from one clipped screenshot of `card`. */
async function inkAcross(card: Locator, inner: Locator) {
  const [c, i] = await Promise.all([card.boundingBox(), inner.boundingBox()])
  if (c === null || i === null) throw new Error('not visible')
  const points = Array.from({ length: Math.floor(i.width) }, (_, k) => ({
    x: i.x - c.x + k,
    y: i.y - c.y + i.height / 2,
  }))
  const rgb = (await pixelsAt(card, points)).map((p) => p.slice(0, 3))
  // the ground is the line's most common colour; ink stands well off it
  const seen = new Map<string, number>()
  for (const p of rgb) seen.set(p.join(), (seen.get(p.join()) ?? 0) + 1)
  const ground = [...seen].sort((a, b) => b[1] - a[1])[0]?.[0].split(',')
  const off = (p: number[]) =>
    p.reduce((sum, v, k) => sum + Math.abs(v - Number(ground?.[k])), 0)
  return rgb.filter((p) => off(p) > 90).length
}

/** The element painted at the middle of `inner` is in it (nothing covers it). */
const onTop = (inner: Locator) =>
  inner.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })

test('M293: Choose folder… after the website was not saved: the card says where it goes, the sheet open', async ({
  page,
}) => {
  await page.goto('/?testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window.__photobooksProject as unknown as SessionApi | undefined
        )?.getSnapshot()
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  await openSheet(page)
  // the book check's end puts its rows into the PDF card and moves the website card below it ~108 px down: a press
  // begun before that lands where the button was (CI: `Save website` lost, the card left at "Goes into Other/dist")
  await expect(
    sheet(page).locator('.pk-finish-check > li[data-kind="checking"]'),
  ).toHaveCount(0)
  await expect(sheet(page).locator('.pk-finish-check > li')).not.toHaveCount(0)
  const card = siteCard(page)
  // at rest, no folder chosen
  await expect(card).toContainText('Nothing is uploaded.')

  // first choose: another program's folder; Save website leaves it as it is
  await pickerGives(page, 'Other', true)
  await card.getByRole('button', { name: 'Choose folder…' }).click()
  await expect(card).toContainText('Goes into Other/dist')
  await card.getByRole('button', { name: 'Save website' }).click()
  await expect(card).toContainText(
    'The folder dist in “Other” is not a Polka website, so it was left as it is. Choose another folder.',
    { timeout: 30_000 },
  )

  // choose after the failure: the card changes at once, the sheet stays open
  await pickerGives(page, 'Sites', false)
  await card.getByRole('button', { name: 'Choose folder…' }).click()
  expect(await page.evaluate(() => window.__pickerCalls)).toBe(1)
  await expect(card).toContainText(
    'Goes into Sites/dist and replaces the website saved there.',
  )
  await expect(card).not.toContainText('The website was not saved')
  await expect(card.getByRole('link', { name: 'Change folder…' })).toBeVisible()
  const save = card.getByRole('button', { name: 'Save website' })
  await expect(save).toBeVisible()
  await expect(save).toBeFocused()
  await expect(card.getByRole('button')).toHaveCount(1)
  await expect(sheet(page)).toBeVisible()

  // paint: the new line, the link and the button are drawn (their words in ink) and nothing covers them
  const into = card.getByText('Goes into Sites/dist', { exact: false })
  const change = card.getByRole('link', { name: 'Change folder…' })
  for (const part of [into, change, save]) {
    expect(await onTop(part)).toBe(true)
    await expect.poll(() => inkAcross(card, part)).toBeGreaterThan(5)
  }

  // Change folder…: the card follows the folder picked again
  await pickerGives(page, 'Albums', false)
  await card.getByRole('link', { name: 'Change folder…' }).click()
  await expect(card).toContainText('Goes into Albums/dist')
})

type FileSpec = readonly [name: string, bytes: number[]]

/** Twelve photos, each its own colour: ten 3600 × 2400, `p11` and `p12` smaller (`MID`, `SMALL`). */
/** In its 118 × 157.3 mm frame (two-portraits, fill): 1080 px over 6.19 in ≈ 174 ppi; 120 × 80 ≈ 13 ppi. */
const MID = [1620, 1080] as const
const SMALL = [120, 80] as const
const GROUNDS = [
  '#c0392b',
  '#2e86c1',
  '#28b463',
  '#d4ac0d',
  '#8e44ad',
  '#16a085',
  '#d35400',
  '#2c3e50',
  '#7f8c8d',
  '#e84393',
  '#00b894',
  '#6c5ce7',
]
const nameOf = (i: number) => `p${String(i + 1).padStart(2, '0')}.png`
const twelve = (): FileSpec[] =>
  GROUNDS.map((ground, i) => {
    const [w, h] = i === 10 ? MID : i === 11 ? SMALL : [3600, 2400]
    return [nameOf(i), [...standInPng(w, h, ground)]] as const
  })

async function makeBook(page: Page, files: readonly FileSpec[]) {
  await page.addInitScript(() => {
    const given = ['Polka', 'Trip']
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = given[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) {
          throw new DOMException('closed', 'AbortError')
        }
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
    for (const [file, bytes] of files) {
      const handle = await dir.getFileHandle(file, { create: true })
      const writable = await handle.createWritable()
      await writable.write(new Uint8Array(bytes))
      await writable.close()
    }
  }, files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (
              window.__photobooksProject as unknown as SessionApi | undefined
            )?.getBookStoreSnapshot().importRunning,
        ),
      { timeout: 30_000 },
    )
    .toBe(false)
}

/** The 1-based index of the spread holding the photo `file`. */
const spreadOf = (page: Page, file: string) =>
  page.evaluate((file) => {
    const s = (
      window.__photobooksProject as unknown as SessionApi | undefined
    )?.getBookStoreSnapshot()
    if (!s) throw new Error('no test api')
    const id = Object.entries(s.book.assets).find(
      ([, a]) => a.relativePath?.split('/').pop() === file,
    )?.[0]
    return s.book.spreads.findIndex((sp) =>
      sp.frames.some((f) => f.assetId === id),
    )
  }, file)

test('M294: a book made from a folder: the check lists its low-res photos with their page and Show, as the tray counts them', async ({
  page,
}) => {
  await makeBook(page, twelve())
  await fillMadeBook(page, 12)
  const lowRes = tray(page).locator('.pk-tray-qlink')
  await expect(lowRes).toHaveText('2 low-res', { timeout: 30_000 })

  await openSheet(page)
  const rows = sheet(page).locator('.pk-finish-check > li')
  await expect(rows.first()).not.toContainText('Checking the book', {
    timeout: 30_000,
  })

  // the photos are laid one a page in name order: p11 on page 11, p12 on page 12 (spreads of two pages)
  expect(await spreadOf(page, nameOf(10))).toBe(Math.floor(11 / 2))
  expect(await spreadOf(page, nameOf(11))).toBe(Math.floor(12 / 2))

  // the photo under 150 ppi: a print shop may refuse it, its words in bold
  const refuse = rows.filter({ hasText: '1 photo under 150 ppi' })
  await expect(refuse).toHaveAttribute('data-kind', 'refuse')
  await expect(refuse.locator('.pk-finish-check-word')).toHaveText(
    'A print shop may refuse:',
  )
  await expect(refuse.locator('.pk-finish-check-t')).toHaveCSS(
    'font-weight',
    '600',
  )
  await expect(refuse.locator('.pk-finish-check-pages')).toHaveText('page 12')
  await expect(
    refuse.getByRole('link', { name: 'Show: 1 photo under 150 ppi' }),
  ).toBeVisible()

  // the photo under 200 ppi: to look at
  const look = rows.filter({ hasText: '1 photo under 200 ppi' })
  await expect(look).toHaveAttribute('data-kind', 'look')
  await expect(look.locator('.pk-finish-check-word')).toHaveText('To look at:')
  await expect(look.locator('.pk-finish-check-pages')).toHaveText('page 11')
  await expect(
    look.getByRole('link', { name: 'Show: 1 photo under 200 ppi' }),
  ).toBeVisible()

  // the tray's count is the rows' photos
  const counted = (await rows.allInnerTexts()).reduce(
    (n, text) => n + Number(/(\d+) photos? under \d+ ppi/.exec(text)?.[1] ?? 0),
    0,
  )
  expect(`${String(counted)} low-res`).toBe(await lowRes.innerText())
})
