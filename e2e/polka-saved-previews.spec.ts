import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// saved-previews-are-shown: a new visit where Chrome asks again for both the library `My books` and the photo
// folder `Trip`. `Allow access to My books` opens the book while `Trip` still waits; the tray says "The pages are
// shown from saved previews." — so every frame, left and right pages and the offset photo on Pages 2–3 included,
// paints its saved preview, and no photo is counted missing. Folders are OPFS directories behind the folder
// dialog's double; Chrome's asks are a double on `FileSystemHandle` (OPFS handles are always granted).

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
/** The folder dialog's next answers (a reload keeps them). */
const ANSWERS = 'pk-test-picker-answers'
/** Set: a new visit, Chrome asks again for `My books` and `Trip`; allowing `My books` clears its own mark. */
const ASK = 'pk-test-ask-again'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

/** `count` photos `p01.png`…, each its own strong colour. */
const photos = (count: number): FileSpec[] =>
  Array.from({ length: count }, (_, i) => {
    const level = (i * 47) % 200
    const ground = `#${[200 - level, 40 + level / 2, 30 + level]
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')}`
    return [
      `p${String(i + 1).padStart(2, '0')}.png`,
      [...standInPng(600, 400, ground)],
    ] as const
  })

async function doubles(page: Page) {
  await page.addInitScript(
    ({ answersKey, askKey }) => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const queue = JSON.parse(
            sessionStorage.getItem(answersKey) ?? '[]',
          ) as string[]
          const answer = queue.shift()
          sessionStorage.setItem(answersKey, JSON.stringify(queue))
          if (answer === undefined) {
            throw new DOMException('closed', 'AbortError')
          }
          const root = await navigator.storage.getDirectory()
          return root.getDirectoryHandle(answer, { create: true })
        },
      })
      type Ask = (d?: unknown) => Promise<PermissionState>
      const proto = FileSystemHandle.prototype as unknown as {
        queryPermission?: Ask
        requestPermission?: Ask
      }
      const query = proto.queryPermission
      const request = proto.requestPermission
      const asks = () =>
        JSON.parse(sessionStorage.getItem(askKey) ?? '[]') as string[]
      const asked = (handle: FileSystemHandle) =>
        handle.kind === 'directory' && asks().includes(handle.name)
      proto.queryPermission = function (this: FileSystemHandle, d) {
        if (asked(this)) return Promise.resolve('prompt')
        return query ? query.call(this, d) : Promise.resolve('granted')
      }
      proto.requestPermission = function (this: FileSystemHandle, d) {
        if (asked(this)) {
          // the person allows the library; Trip's question is not answered here
          if (this.name !== 'My books') return Promise.resolve('prompt')
          sessionStorage.setItem(
            askKey,
            JSON.stringify(asks().filter((n) => n !== this.name)),
          )
          return Promise.resolve('granted')
        }
        return request ? request.call(this, d) : Promise.resolve('granted')
      }
    },
    { answersKey: ANSWERS, askKey: ASK },
  )
}

const answerNext = (page: Page, answers: string[]) =>
  page.evaluate(
    ({ key, given }) => {
      sessionStorage.setItem(key, JSON.stringify(given))
    },
    { key: ANSWERS, given: answers },
  )

async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      spreads: {
        id: string
        templateId?: string
        frames: { id: string; assetId?: string }[]
      }[]
    }
    importRunning: boolean
  }
}

const snapshot = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    return a.getBookStoreSnapshot()
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await snapshot(page)).importRunning, {
      timeout: 30_000,
    })
    .toBe(false)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 30_000 })
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })

async function openSpread(page: Page, label: string) {
  await page.getByRole('group', { name: label, exact: true }).dblclick()
  await expect(bar(page)).toBeVisible({ timeout: 15_000 })
}

test('S1 before Trip is allowed again, every frame of the book paints its saved preview and none is missing', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await doubles(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await answerNext(page, ['My books', 'Trip'])
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in My books' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(30))
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  // a folder's book starts empty: the tray's fill lays the 30 out
  await fillMadeBook(page, 30)

  await openSpread(page, 'Pages 2–3')
  await bar(page).getByRole('radio', { name: 'Offset pair' }).click()
  await expect
    .poll(async () => (await snapshot(page)).book.spreads[1]?.templateId)
    .toMatch(/offset/)
  await page.keyboard.press('Escape')

  // close and open the browser: Chrome asks again for both folders
  await page.keyboard.press('Control+s')
  await page.evaluate((key) => {
    sessionStorage.setItem(key, JSON.stringify(['My books', 'Trip']))
  }, ASK)
  await page.reload()
  await page.getByRole('button', { name: 'Allow access to My books' }).click()
  await settled(page)
  await expect(tray(page).locator('.pk-traynotice')).toContainText(
    'The pages are shown from saved previews.',
  )
  await expect(
    tray(page).getByRole('button', { name: 'Allow access to Trip' }),
  ).toBeVisible()

  // every frame paints its saved preview: the offset pair on 2–3, one per page after it, left and right
  for (const [label, frames] of FRAMES) {
    await framesPaintPhotos(page, label, frames)
  }
  // nothing is missing, only not yet allowed
  await expect(page.getByText(/\d+ (photos )?missing/)).toHaveCount(0)
})

/** Frame centres in a whole-book cell, as shares of its box: left page, right page. */
const FRAMES: [label: string, frames: { x: number; y: number }[]][] = [
  // Offset pair: one frame high on the left page, one low on the right
  [
    'Pages 2–3',
    [
      { x: 0.25, y: 0.36 },
      { x: 0.75, y: 0.64 },
    ],
  ],
  [
    'Pages 4–5',
    [
      { x: 0.25, y: 0.5 },
      { x: 0.75, y: 0.5 },
    ],
  ],
  [
    'Pages 6–7',
    [
      { x: 0.25, y: 0.5 },
      { x: 0.75, y: 0.5 },
    ],
  ],
]

/** Each frame of the cell `label` paints a photo: around its centre, a 3 × 3 patch in colour (paper, an empty or
 *  missing frame's grey box and the chrome are near-grey; every stand-in here is coloured, chroma 36 or more). */
async function framesPaintPhotos(
  page: Page,
  label: string,
  frames: { x: number; y: number }[],
) {
  const cell = page.getByRole('group', { name: label, exact: true })
  await expect(cell).toBeVisible({ timeout: 30_000 })
  for (const [i, frame] of frames.entries()) {
    await expect
      .poll(
        async () => {
          const box = await cell.boundingBox()
          const [w, h] = [box?.width ?? 0, box?.height ?? 0]
          const points = [-6, 0, 6].flatMap((dx) =>
            [-6, 0, 6].map((dy) => ({
              x: Math.round(frame.x * w + dx),
              y: Math.round(frame.y * h + dy),
            })),
          )
          const px = await pixelsAt(cell, points)
          return px.filter(
            ([r = 0, g = 0, b = 0]) =>
              Math.max(r, g, b) - Math.min(r, g, b) > 20,
          ).length
        },
        {
          timeout: 30_000,
          message: `${label}: ${i === 0 ? 'left' : 'right'} frame paints a photo`,
        },
      )
      .toBe(9)
  }
}
