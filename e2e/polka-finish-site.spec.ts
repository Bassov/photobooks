import type { Locator, Page, Route } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w6 §7 P41 (polka-finish-site), Musts N1–N12: the Finish sheet's Publish online and Save
// website to a folder in the product against the kit's `in-app-publish` IP01–IP08 and `static-export` SE01–SE07.
// A run is held or forced through the runs' seam (`__photobooksFinish.dispatch`, P42a) where a Must names a step;
// N3 and N5 publish for real to an in-memory bucket behind the R2 endpoint (nothing reaches Cloudflare), the
// hosting connected in Settings › Hosting; N7–N10 save for real into an OPFS folder that stands in for the
// `showDirectoryPicker` folder. N13 (a saved interface size) is dropped: the new tree has none (D8).

const TITLE = 'Thailand, summer 2026'
const HOST = 'photos.example.com'
const SITE = `https://${HOST}`
const BUCKET = 'thailand-books'
const ACCOUNT = '0f3a9c51e2b74d0a8c66f1e9d3b241c2'
const KEY = 'a'.repeat(28) + '9f2c'
const SECRET = 'b'.repeat(64)
const R2 = 'https://*.r2.cloudflarestorage.com/**'
const FOLDER = 'Sites'
const HALF = 0.5

/** The hosting summary the kit's sample shows (forced where no run reads it). */
const SUMMARY = {
  accountId: ACCOUNT,
  bucket: BUCKET,
  accessKeyTail: '9f2c',
  publicBaseUrl: SITE,
  status: null,
}

/** rd-finish 4.4's row card heights (the kit's `kit-next-finish-uploads` pins). */
const H = {
  rest: 73.5,
  twoLines: 91,
  folder: 130,
  run: 136.14,
  done: 163.13,
  siteDone: 164.13,
  failed: 120.25,
}
/** One more line of a sentence (IP01's two lines against IP02's one). */
const LINE = H.twoLines - H.rest

const ONLINE = `“${TITLE}” is at ${HOST}. Publishing again sends what changed.`
const GOES = `“${TITLE}” goes to ${HOST}`
const NONE =
  'Publishing sends the book to your own hosting. Connect it once in Settings.'
const WENT_UP =
  'Cloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.'
const KEY_REASON =
  'Cloudflare does not recognise the key. It may have been deleted or replaced.'
const INTO = `Goes into ${FOLDER}/dist and replaces the website saved there.`

interface SiteWindow {
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
  }
  __photobooksFinish?: {
    dispatch: Record<'pdf' | 'publish' | 'site', (event: object) => boolean>
  }
  __polkaFinish?: {
    rows: (rows: readonly object[] | null | undefined) => void
    hosting: (summary: object | null | undefined) => void
  }
  __polkaSettings?: {
    open: (section: string, back: string) => void
    close: () => void
  }
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const publish = (page: Page) => sheet(page).locator('.pk-out').nth(1)
const site = (page: Page) => sheet(page).locator('.pk-out').nth(2)
const button = (card: Locator, name: string | RegExp) =>
  card.getByRole('button', { name })
const bar = (card: Locator, name: string) =>
  card.getByRole('progressbar', { name })
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })
const settings = (page: Page) => page.locator('.po-settings')

/** An in-memory bucket behind the R2 endpoint (path style: /bucket/key); `key` answers a bad key. */
async function routeR2(page: Page): Promise<{ mode: 'ok' | 'key' }> {
  // Playwright aborts any routed URL ending in /favicon.ico: the site's ICO is dropped from the viewer bundle.
  await page.route('**/site-viewer.json', async (route) => {
    const response = await route.fetch()
    const manifest = (await response.json()) as { files: string[] }
    await route.fulfill({
      response,
      json: {
        ...manifest,
        files: manifest.files.filter((file) => !file.endsWith('.ico')),
      },
    })
  })
  const r2 = { mode: 'ok' as 'ok' | 'key' }
  const objects = new Map<string, Buffer>()
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, HEAD, PUT, DELETE',
    'access-control-allow-headers': '*',
    'access-control-expose-headers': 'ETag',
  }
  const answer = (route: Route, status: number, body: string | Buffer = '') =>
    route.fulfill({ status, headers, body })
  const s3Error = (code: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code></Error>`
  await page.route(R2, async (route) => {
    const request = route.request()
    const method = request.method()
    if (method === 'OPTIONS') {
      await answer(route, 204)
      return
    }
    const key = decodeURIComponent(new URL(request.url()).pathname)
      .split('/')
      .slice(2)
      .join('/')
    if (r2.mode === 'key') {
      await answer(route, 403, s3Error('InvalidAccessKeyId'))
    } else if (method === 'PUT') {
      objects.set(key, request.postDataBuffer() ?? Buffer.alloc(0))
      await answer(route, 200)
    } else if (method === 'DELETE') {
      objects.delete(key)
      await answer(route, 204)
    } else {
      const body = objects.get(key)
      await (body === undefined
        ? answer(route, 404, s3Error('NoSuchKey'))
        : answer(route, 200, body))
    }
  })
  return r2
}

async function sessionReady(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window as unknown as SiteWindow
        ).__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, titled as the kit's sample. */
async function openProduct(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await sessionReady(page)
  await page.evaluate((title) => {
    const api = (window as unknown as SiteWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests({ type: 'setTitle', title })
  }, TITLE)
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as SiteWindow).__polkaFinish !== undefined,
      ),
    )
    .toBe(true)
}

/** Finish, the check's rows forced empty; `hosting`: the summary forced (`undefined`: the kept one). */
async function openSheet(page: Page, hosting: object | null | undefined) {
  await page.evaluate((summary) => {
    const api = (window as unknown as SiteWindow).__polkaFinish
    if (!api) throw new Error('no finish seam')
    api.rows([])
    api.hosting(summary)
  }, hosting)
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // The sheet rises in (`pk-finish-rise`, scale 0.985 → 1): boxes read mid-rise are ~1 % short.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
}

async function closeSheet(page: Page) {
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheet(page)).toBeHidden()
}

/** A run's store driven through the runs' seam (a step held as the kit's scenario). */
async function drive(
  page: Page,
  run: 'pdf' | 'publish' | 'site',
  events: readonly object[],
) {
  await page.evaluate(
    ({ id, list }) => {
      const api = (window as unknown as SiteWindow).__photobooksFinish
      if (!api) throw new Error('no runs seam')
      for (const event of list) api.dispatch[id](event)
    },
    { id: run, list: events },
  )
}

const publishFailed = (page: Page, failure: object) =>
  drive(page, 'publish', [
    { type: 'start' },
    {
      type: 'failed',
      failure: { message: '', sent: 0, total: 0, ...failure },
    },
  ])

async function heightOf(loc: Locator): Promise<number> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b.height
}

async function expectHeight(loc: Locator, want: number, what: string) {
  const got = await heightOf(loc)
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(HALF)
}

/** Five right values in Settings › Hosting, `Connect`, Settings closed: the hosting is kept. With no key kept,
 *  Hosting opens on the setup way first (P45c, #1265): its link opens the keys way. */
async function connectHosting(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as SiteWindow).__polkaSettings?.open('Hosting', 'book')
  })
  await settings(page)
    .getByRole('link', {
      name: 'Already have a bucket? Enter its keys yourself',
    })
    .click()
  const field = (label: string) =>
    settings(page).getByRole('textbox', { name: label, exact: true })
  await field('Account ID').fill(ACCOUNT)
  await field('Bucket').fill(BUCKET)
  await field('Access key ID').fill(KEY)
  await settings(page).getByLabel('Secret access key').fill(SECRET)
  await field('Site address').fill(SITE)
  await field('Site address').press('Tab')
  await settings(page).getByRole('button', { name: 'Connect' }).click()
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as SiteWindow).__polkaSettings?.close()
  })
  await expect(settings(page)).toHaveCount(0)
}

/** `showDirectoryPicker` double → a fresh OPFS folder (`dist/notes.txt` in it when another program's). */
async function pickerGives(page: Page, foreign = false) {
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
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => Promise.resolve(folder),
      })
    },
    { name: FOLDER, foreign },
  )
}

/** The names in `Sites/dist` (null: no `dist`). */
const distNames = (page: Page) =>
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
      return names.sort()
    } catch {
      return null
    }
  }, FOLDER)

test.describe('polka Finish: Publish and the website (P41)', () => {
  test('N1 IP01–IP03: no hosting, a run that ends unconnected, hosting; Connect hosting opens Settings', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, null)
    await expect(publish(page)).toContainText(NONE)
    await expectHeight(publish(page), H.twoLines, 'IP01')
    await button(publish(page), 'Connect hosting').click()
    await expect(sheet(page)).toBeHidden()
    await expect(settings(page).locator('.pk-set-title')).toHaveText('Hosting')
    await page.evaluate(() => {
      ;(window as unknown as SiteWindow).__polkaSettings?.close()
    })

    await openSheet(page, SUMMARY)
    await expect(publish(page)).toContainText(GOES)
    await expectHeight(publish(page), H.rest, 'IP02')
    await publishFailed(page, { code: 'unconnected' })
    await expect(publish(page)).toContainText(NONE)
    await expect(button(publish(page), 'Connect hosting')).toBeVisible()
  })

  test('N2 IP04: Publish held at 64 % uploading', async ({ page }) => {
    await openProduct(page)
    await openSheet(page, SUMMARY)
    await drive(page, 'publish', [
      { type: 'start' },
      {
        type: 'progress',
        percent: 64,
        step: { phase: 'upload', done: 26, total: 40 },
      },
    ])
    await expect(bar(publish(page), 'Publish online')).toHaveAttribute(
      'aria-valuetext',
      'Uploading changed files, 64 %',
    )
    await expect(button(publish(page), /Publishing…/)).toBeVisible()
    await expectHeight(publish(page), H.run, 'IP04')
  })

  test('N3 IP05, N1 IP03: a real publish, the whole address copied for 2000 ms, Open site; then online', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await routeR2(page)
    // the context's route: `Open site` opens a new tab
    await context.route(`${SITE}/**`, (route) =>
      route.fulfill({ status: 200, body: 'site' }),
    )
    await openProduct(page)
    await connectHosting(page)
    await openSheet(page, undefined)
    await expect(publish(page)).toContainText(GOES)
    await button(publish(page), 'Publish').click()
    await expect(publish(page)).toContainText(
      'Published. Anyone with the link can open the book.',
      { timeout: 60_000 },
    )
    const line = publish(page).locator('.pk-cline-t')
    const shown = (await line.textContent()) ?? ''
    expect(shown.startsWith(`${HOST}/`)).toBe(true)
    await expect(publish(page)).toContainText(
      /\d+ changed files? uploaded, [\d.]+ [KMG]?B\. \d+ were already up to date\./,
    )
    const link = publish(page).locator('.pk-cline-a')
    const width = (await link.boundingBox())?.width
    await link.click()
    const t0 = Date.now()
    await expect(link).toContainText('Copied')
    expect((await link.boundingBox())?.width).toBe(width)
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(`https://${shown}`)
    await expect(link.locator('span').first()).toHaveText('Copy link', {
      timeout: 4000,
    })
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1900)

    const opened = context.waitForEvent('page')
    await button(publish(page), 'Open site').click()
    expect((await opened).url()).toBe(`${SITE}/`)

    await closeSheet(page)
    await openSheet(page, undefined)
    await expect(publish(page)).toContainText(ONLINE)
    await expectHeight(publish(page), H.twoLines, 'IP03')
  })

  test('N4 IP06: no answer with 12 of 40 sent; Try again starts again', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, SUMMARY)
    await publishFailed(page, { code: 'timeout', sent: 12, total: 40 })
    await expect(publish(page)).toContainText('Publishing did not finish')
    await expect(publish(page)).toContainText(WENT_UP)
    await expectHeight(publish(page), H.failed, 'IP06')
    await button(publish(page), 'Try again').click()
    // nothing is connected in this test: the retried run ends at once without hosting (IP01)
    await expect(button(publish(page), 'Connect hosting')).toBeVisible()
  })

  test('N5 IP07: a bad key; the bucket by its real name; Open Hosting settings', async ({
    page,
  }) => {
    const r2 = await routeR2(page)
    await openProduct(page)
    await connectHosting(page)
    r2.mode = 'key'
    await openSheet(page, undefined)
    await button(publish(page), 'Publish').click()
    await expect(publish(page)).toContainText(KEY_REASON, { timeout: 60_000 })
    await expectHeight(publish(page), H.failed, 'IP07')
    await button(publish(page), 'Open Hosting settings').click()
    await expect(sheet(page)).toBeHidden()
    await expect(settings(page).locator('.pk-set-title')).toHaveText('Hosting')
    await page.evaluate(() => {
      ;(window as unknown as SiteWindow).__polkaSettings?.close()
    })

    await openSheet(page, SUMMARY)
    await publishFailed(page, { code: 'bucket' })
    await expect(publish(page)).toContainText(
      `There is no bucket “${BUCKET}” in this account.`,
    )
    await expect(button(publish(page), 'Open Hosting settings')).toBeVisible()
  })

  test('N6 IP08, SE07: one upload at a time, the other button waits with its tooltip, still in the Tab order', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, SUMMARY)
    await drive(page, 'site', [{ type: 'start' }])
    const go = button(publish(page), 'Publish')
    await expect(go).toHaveAttribute('aria-disabled', 'true')
    await expect(go).not.toHaveAttribute('disabled')
    await go.focus()
    await expect(go).toBeFocused()
    await go.hover()
    await expect(page.getByRole('tooltip')).toHaveText(
      'Publishing waits until the website is saved',
    )
    await drive(page, 'site', [
      { type: 'failed', code: 'unknown', folder: FOLDER },
    ])
    await drive(page, 'publish', [{ type: 'start' }])
    // the website's failure stands: its Try again waits
    const again = button(site(page), 'Try again')
    await expect(again).toHaveAttribute('aria-disabled', 'true')
    await again.hover()
    await expect(page.getByRole('tooltip')).toHaveText(
      'Saving the website waits until the book is published',
    )
  })

  test('N7 SE01 → SE02: a closed picker changes nothing; a folder picked; reload keeps it', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, null)
    await expect(site(page)).toContainText('Nothing is uploaded.')
    await expectHeight(site(page), H.rest, 'SE01')
    await page.evaluate(() => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => Promise.reject(new DOMException('closed', 'AbortError')),
      })
    })
    await button(site(page), 'Choose folder…').click()
    await expect(site(page)).toContainText('Nothing is uploaded.')
    await pickerGives(page)
    await button(site(page), 'Choose folder…').click()
    await expect(site(page)).toContainText(INTO)
    await expect(site(page)).toContainText(`“${TITLE}” as it is now.`)
    await expect(button(site(page), 'Save website')).toBeVisible()
    // the kit's SE02 names two books before (its books sentence two lines); this library has none (one line)
    await expectHeight(site(page), H.folder - LINE, 'SE02')
    expect(await distNames(page)).toBeNull()

    await page.reload()
    await openProduct(page)
    await openSheet(page, null)
    await expect(site(page)).toContainText(INTO)
  })

  test('N8 SE03, SE04: a real save into the folder', async ({ page }) => {
    await openProduct(page)
    await openSheet(page, null)
    await pickerGives(page)
    await button(site(page), 'Choose folder…').click()
    await button(site(page), 'Save website').click()
    await expect(site(page)).toContainText(
      /1 book, \d+ files, [\d.]+ [KMG]?B in Sites\/dist/,
      { timeout: 60_000 },
    )
    await expect(site(page)).toContainText(
      'A browser opens it from a web server. On this computer, in the folder Sites, for example:',
    )
    await expect(site(page).locator('.pk-cline-t')).toHaveText('npx serve dist')
    await expect(site(page).getByRole('button')).toHaveCount(0)
    expect(await distNames(page)).toContain('index.html')
  })

  test('N9 SE05: another program’s folder is left as it is', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, null)
    await pickerGives(page, true)
    await button(site(page), 'Choose folder…').click()
    await button(site(page), 'Save website').click()
    await expect(site(page)).toContainText(
      `The folder dist in “${FOLDER}” is not a Polka website, so it was left as it is. Choose another folder.`,
      { timeout: 30_000 },
    )
    await expect(button(site(page), 'Choose folder…')).toBeVisible()
    expect(await distNames(page)).toEqual(['notes.txt'])
  })

  test('N10 SE06: access refused at the press', async ({ page }) => {
    await openProduct(page)
    await openSheet(page, null)
    await pickerGives(page)
    await button(site(page), 'Choose folder…').click()
    await page.evaluate(() => {
      Object.defineProperty(
        FileSystemDirectoryHandle.prototype,
        'requestPermission',
        {
          configurable: true,
          value: () => Promise.resolve('denied'),
        },
      )
    })
    await button(site(page), 'Save website').click()
    await expect(site(page)).toContainText(
      `Polka cannot write to “${FOLDER}”. Allow access to the folder and try again.`,
    )
    await expect(button(site(page), 'Try again')).toBeVisible()
    expect(await distNames(page)).toBeNull()
  })

  test('N11 FS06: a PDF runs beside a publish, both blocks', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, SUMMARY)
    await drive(page, 'pdf', [
      { type: 'start', sheets: 26 },
      { type: 'progress', painted: 13 },
    ])
    await drive(page, 'publish', [
      { type: 'start' },
      {
        type: 'progress',
        percent: 64,
        step: { phase: 'upload', done: 26, total: 40 },
      },
    ])
    await expect(
      sheet(page).getByRole('progressbar', { name: 'Print-ready PDF' }),
    ).toBeVisible()
    await expect(bar(publish(page), 'Publish online')).toBeVisible()
  })

  test('N12: the cards’ heights done, and the website’s running and failed', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, SUMMARY)
    await drive(page, 'publish', [
      { type: 'start' },
      {
        type: 'done',
        summary: {
          uploaded: 14,
          bytes: 3.2 * 1024 * 1024,
          removed: 0,
          unchanged: 186,
        },
        bookUrl: `${SITE}/books/thailand-summer-2026/`,
        homeUrl: `${SITE}/`,
      },
    ])
    await expect(publish(page)).toContainText(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date.',
    )
    await expectHeight(publish(page), H.done, 'IP05')
    await drive(page, 'site', [
      { type: 'start' },
      { type: 'progress', phase: 'write', percent: 85 },
    ])
    await expect(bar(site(page), 'Save website to a folder')).toHaveAttribute(
      'aria-valuetext',
      'Writing files, 85 %',
    )
    await expectHeight(site(page), H.run, 'SE03')
    await drive(page, 'site', [
      {
        type: 'done',
        summary: { books: 3, files: 214, bytes: 48.2 * 1024 * 1024 },
        folder: FOLDER,
      },
    ])
    await expect(site(page)).toContainText(
      '3 books, 214 files, 48.2 MB in Sites/dist',
    )
    await expectHeight(site(page), H.siteDone, 'SE04')
    await closeSheet(page)
    await openSheet(page, SUMMARY)
    await drive(page, 'site', [
      { type: 'start' },
      { type: 'failed', code: 'not-our-export', folder: 'Family' },
    ])
    await expectHeight(site(page), H.failed, 'SE05')
  })
})
