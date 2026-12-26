import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { polkaUrl } from './fixtures/polkaHost'
import { standInPng } from './fixtures/samplePhotos'

// ask-again-after-refused-access: a new visit where Chrome asks again for the library `My books` and the photo
// folder `Trip`. `My books` is allowed; the ask for `Trip` is refused. The tray then says the access was refused
// (the files are still there) and keeps `Allow access to Trip`; no photo is counted missing; `Check for new
// photos` asks Chrome again instead of saying there is nothing new; a later Allow reads the folder. Folders are
// OPFS directories behind the folder dialog's double; Chrome's asks are a double on `FileSystemHandle` (OPFS
// handles are always granted).

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
/** The folder dialog's next answers (a reload keeps them). */
const ANSWERS = 'pk-test-picker-answers'
/** The folders Chrome asks again for; an allowed one leaves the list. */
const ASK = 'pk-test-ask-again'
/** Set: the person refuses Chrome's ask for `Trip`. */
const REFUSE = 'pk-test-trip-refuse'
/** How many times Chrome asked about `Trip`. */
const ASKED = 'pk-test-trip-asked'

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
    ({ answersKey, askKey, refuseKey, askedKey }) => {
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
          if (this.name === 'Trip') {
            const n = Number(sessionStorage.getItem(askedKey) ?? '0')
            sessionStorage.setItem(askedKey, String(n + 1))
            if (sessionStorage.getItem(refuseKey) === '1') {
              return Promise.resolve('denied')
            }
          }
          sessionStorage.setItem(
            askKey,
            JSON.stringify(asks().filter((n) => n !== this.name)),
          )
          return Promise.resolve('granted')
        }
        return request ? request.call(this, d) : Promise.resolve('granted')
      }
    },
    {
      answersKey: ANSWERS,
      askKey: ASK,
      refuseKey: REFUSE,
      askedKey: ASKED,
    },
  )
}

const answerNext = (page: Page, answers: string[]) =>
  page.evaluate(
    ({ key, given }) => {
      sessionStorage.setItem(key, JSON.stringify(given))
    },
    { key: ANSWERS, given: answers },
  )

const tripAsks = (page: Page) =>
  page.evaluate((key) => Number(sessionStorage.getItem(key) ?? '0'), ASKED)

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
  getBookStoreSnapshot: () => { importRunning: boolean }
}

const importRunning = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    return a.getBookStoreSnapshot().importRunning
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => importRunning(page), { timeout: 30_000 }).toBe(false)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 30_000 })
}

/** The centre of `button` paints the button itself (nothing covers it). */
async function paintsOnTop(button: Locator) {
  const onTop = await button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })
  expect(onTop).toBe(true)
}

test('R1 a refused ask for Trip says so, keeps Allow access, counts nothing missing and asks again', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await doubles(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  // 1. the library My books, the photo folder Trip; the book is made
  await page.goto(polkaUrl())
  await answerNext(page, ['My books', 'Trip'])
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in My books' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(30))
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)

  // 2. close and open the browser: Chrome asks again for both folders; My books is allowed
  await page.keyboard.press('Control+s')
  await page.evaluate(
    ({ askKey, refuseKey }) => {
      sessionStorage.setItem(askKey, JSON.stringify(['My books', 'Trip']))
      sessionStorage.setItem(refuseKey, '1')
    },
    { askKey: ASK, refuseKey: REFUSE },
  )
  await page.reload()
  await page.getByRole('button', { name: 'Allow access to My books' }).click()
  await settled(page)

  // 3. Allow access to Trip, refused in Chrome's question
  const allow = tray(page).getByRole('button', {
    name: /Allow access to\s*Trip/,
  })
  await expect(allow).toBeVisible({ timeout: 30_000 })
  await allow.click()
  await expect.poll(() => tripAsks(page)).toBe(1)
  const notice = tray(page).locator('.pk-traynotice')
  await expect(notice).toContainText('Access to Trip was refused.')
  await expect(notice).toContainText('The files are still there.')
  // the button stays, painted and pressable
  await expect(allow).toBeVisible()
  await paintsOnTop(allow)
  // 4. nothing is missing, only not allowed
  await expect(page.getByText(/\d+ (photos )?missing/)).toHaveCount(0)

  // Check for new photos asks Chrome again; refused again, it says so, not "No new photos"
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Check for new photos' }).click()
  await expect.poll(() => tripAsks(page)).toBe(2)
  await expect(page.getByText(/No new photos in Trip/)).toHaveCount(0)
  await expect(notice).toContainText('Access to Trip was refused.')
  await expect(allow).toBeVisible()

  // asked once more and allowed: Trip is read, the notice and the button leave
  await page.evaluate((key) => {
    sessionStorage.removeItem(key)
  }, REFUSE)
  await allow.click()
  await expect.poll(() => tripAsks(page)).toBe(3)
  await expect(allow).toHaveCount(0, { timeout: 30_000 })
  await expect(notice).toHaveCount(0)
  await settled(page)
  await expect(page.getByText(/\d+ (photos )?missing/)).toHaveCount(0)
})
