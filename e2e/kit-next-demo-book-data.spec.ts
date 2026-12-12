import type { Page, Request } from '@playwright/test'
import { fileSize, photoSrc } from '../uikit/next/src/sample/photos'
import { BASE } from '../uikit/next/src/sample/thailand.data'
import { expect, test } from './fixtures/coverage'
import { SAMPLE_ORIGIN } from './fixtures/samplePhotos'

/* Check 2 of Designer Spec rd-demo-book 5: the fixture answers the sample host, so a kit page makes no request
   that leaves the machine, and an address outside the data fails the test. */

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function openTray(page: Page) {
  await page.goto(`${NEXT}#/full/editor-shell-filmstrip`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('img').first()).toBeVisible()
}

/** Loads `src` as a picture in the page; resolves to its natural size, or null when it fails. */
const loadPicture = (page: Page, src: string) =>
  page.evaluate(
    (s) =>
      new Promise<{ w: number; h: number } | null>((done) => {
        const img = new Image()
        img.onload = () => {
          done({ w: img.naturalWidth, h: img.naturalHeight })
        }
        img.onerror = () => {
          done(null)
        }
        img.src = s
      }),
    src,
  )

const isLocal = (url: string) => {
  const u = new URL(url)
  return (
    ['data:', 'blob:'].includes(u.protocol) ||
    ['127.0.0.1', 'localhost'].includes(u.hostname)
  )
}

test('a kit page with the tray makes no request that leaves the machine', async ({
  page,
  context,
}) => {
  const requests: Request[] = []
  context.on('request', (r) => requests.push(r))
  await openTray(page)
  const pictures = [photoSrc('01', 160), photoSrc('87', 3840)]
  const sizes = await Promise.all(pictures.map((s) => loadPicture(page, s)))
  expect(sizes).toEqual([fileSize('01', 160), fileSize('87', 3840)])

  // the tray's strip is one row: its tiles (the sample's at 160) load at once (Designer Spec rd-demo-book 2), so
  // the host is asked for exactly what the page draws and the two pictures above
  const imgs = page.locator('img')
  await expect
    .poll(() =>
      imgs.evaluateAll((els) =>
        els.every((e) => (e as HTMLImageElement).complete),
      ),
    )
    .toBe(true)
  const drawn = await imgs.evaluateAll((els) =>
    els.map((e) => (e as HTMLImageElement).src),
  )
  const remote = requests.filter((r) => !isLocal(r.url()))
  const asked = [...new Set(remote.map((r) => r.url()))].sort()
  const want = [
    ...new Set([...drawn.filter((u) => !isLocal(u)), ...pictures]),
  ].sort()
  expect(want.length).toBeGreaterThan(pictures.length)
  expect(asked).toEqual(want)
  const answered = await Promise.all(
    remote.map(
      async (r) => (await r.response())?.headers()['x-sample-stand-in'],
    ),
  )
  expect(answered.every((a) => a === '1')).toBe(true)
  expect(remote.every((r) => r.url().startsWith(SAMPLE_ORIGIN))).toBe(true)
})

test('an address on the host outside the data fails the test', async ({
  page,
  sampleHost,
}) => {
  test.fail(
    true,
    'the fixture fails a test that asks the host for an unknown file',
  )
  await openTray(page)
  const stray = `${BASE}92-160.webp`
  expect(await loadPicture(page, stray)).toBeNull()
  expect(sampleHost.stray).toEqual([stray])
})
