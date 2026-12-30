import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { type FolderFile, folder, stubPicker } from './fixtures/polkaImport'
import { smoothJpeg } from './fixtures/polkaPhotoPipeline'

// editor-opens-without-the-network: what the choice of a photo folder needs before the editor shows (the folder
// walk's worker, the photo, head and cache workers, the cover's font) is in the HTTP cache before the click: on a
// connection where every request takes a second, the editor still opens within the choice's budget
// (`polka-first-photo-open.spec.ts`, 500 ms at 1x CPU).
//
// Nothing here uses `page.route`: Playwright turns the HTTP cache off while any route stands, and every file would
// come from the network. The demo photo host is blocked over CDP instead, and the second of latency is the
// browser's own network emulation, set once the start page is idle.

test.use({ viewport: { width: 1440, height: 900 } })

const LATENCY_MS = 1000
const BUDGET_MS = 500

declare global {
  interface Window {
    /** The choice's `pointerdown`, and the editor with its tray painted. */
    __slowOpen?: { chosen: number; usable: number }
  }
}

const photos = (n: number): FolderFile[] => {
  const jpeg = [...smoothJpeg(64, 48)]
  return Array.from(
    { length: n },
    (_, i) => [`p${String(i).padStart(3, '0')}.jpg`, jpeg] as const,
  )
}

/** Start with the library `Polka` chosen and the photo folder `Trip` ready; the HTTP cache stays on. */
async function startWithCache(page: Page, cdp: CDPSession) {
  await stubPicker(page, ['Polka', 'Trip'])
  await cdp.send('Network.enable')
  await cdp.send('Network.setBlockedURLs', {
    urls: ['https://polka-demo-photos.photobooks-bassov.workers.dev/*'],
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(40))
}

/** No resource request started for `quietMs`: the start page and what it fetches when idle are done. */
const idle = (page: Page, quietMs: number) =>
  page.evaluate(async (quietMs) => {
    let seen = -1
    for (;;) {
      const now = performance.getEntriesByType('resource').length
      if (now === seen) return
      seen = now
      await new Promise((r) => setTimeout(r, quietMs))
    }
  }, quietMs)

async function watchOpening(page: Page) {
  await page.evaluate(() => {
    const seen = { chosen: 0, usable: 0 }
    window.__slowOpen = seen
    document.addEventListener(
      'pointerdown',
      () => {
        if (seen.chosen === 0) seen.chosen = performance.now()
      },
      { capture: true },
    )
    const observer = new MutationObserver(() => {
      const editor =
        document.querySelector('main.po-root')?.getAttribute('data-surface') ===
          'editor' &&
        document.querySelector('.pk-frame-tray > .pk-tray') !== null
      if (editor) {
        observer.disconnect()
        requestAnimationFrame(() => {
          setTimeout(() => {
            seen.usable = performance.now()
          })
        })
      }
    })
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    })
  })
}

test.describe('frame-budget gates', () => {
  test(`polka: on a network of 1 s a request, the choice of a photo folder opens the editor within ${String(BUDGET_MS)} ms (editor-opens-without-the-network)`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const cdp = await page.context().newCDPSession(page)
    await startWithCache(page, cdp)
    await idle(page, 1000)

    // from here every request waits a second; what the HTTP cache holds does not
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: LATENCY_MS,
      downloadThroughput: -1,
      uploadThroughput: -1,
    })
    // what still went to the network, for the report (a cached file answers in a few ms)
    const fetched: string[] = []
    page.context().on('requestfinished', (request) => {
      if (request.timing().responseStart >= LATENCY_MS) {
        fetched.push(new URL(request.url()).pathname)
      }
    })
    await watchOpening(page)
    await page.getByRole('button', { name: 'Choose a photo folder…' }).click()

    await expect(page.locator('main.po-root')).toHaveAttribute(
      'data-surface',
      'editor',
      { timeout: 30_000 },
    )
    await expect
      .poll(async () => (await page.evaluate(() => window.__slowOpen))?.usable)
      .toBeGreaterThan(0)
    const seen = await page.evaluate(() => window.__slowOpen)
    const ms = (seen?.usable ?? 0) - (seen?.chosen ?? 0)
    test
      .info()
      .annotations.push(
        { type: 'choice-to-editor', description: `${ms.toFixed(0)} ms` },
        { type: 'page-network-after-click', description: fetched.join(' ') },
      )
    expect(seen?.chosen).toBeGreaterThan(0)
    expect(ms).toBeLessThan(BUDGET_MS)
    // none of the opening's workers, nor the cover's font, came over the network
    expect(fetched.filter((p) => /\.worker-|\.woff2$/.test(p))).toEqual([])
  })
})
