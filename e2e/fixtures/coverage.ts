import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test as base, expect } from '@playwright/test'
import {
  type CoverageMap,
  type CoveragePayload,
  mergeCoverage,
  readPageCoverage,
} from './coverageMerge'
import {
  createPhotoNet,
  type PhotoNet,
  type PhotoNetHost,
  SAMPLE_ORIGIN,
  standInFor,
} from './samplePhotos'

const COVERAGE_DIR = path.resolve(process.cwd(), '.nyc_output')

/**
 * Auto fixture: after each test, merge Istanbul `window.__coverage__`
 * (injected when the Playwright webServer built with VITE_COVERAGE=1) into the
 * worker's map; the worker writes one `.nyc_output/e2e-worker-*.json` on
 * teardown (also after a failed test restarts the worker).
 * Specs import `test`/`expect` from this module instead of `@playwright/test`.
 */
export const test = base.extend<
  {
    collectCoverage: null
    sampleHost: { stray: string[] }
    pictureFade: boolean
    photoNet: PhotoNet
    photoNetHost: PhotoNetHost
  },
  { workerCoverage: CoverageMap }
>({
  /**
   * Option (Designer Spec rd-demo-book-1 6): a kit spec gets
   * `window.__pkStillPictures = true`, so a picture shows the moment its
   * stand-in answers, unless it says `test.use({ pictureFade: true })`.
   */
  pictureFade: [false, { option: true }],
  photoNetHost: [
    // eslint-disable-next-line no-empty-pattern -- Playwright fixtures require a destructured first argument
    async ({}, use) => {
      await use(createPhotoNet())
    },
    { scope: 'test' },
  ],
  /** The sample host's network for this test (`hold` / `release` / `fail` / `ok`; `samplePhotos.ts`). */
  photoNet: [
    async ({ photoNetHost }, use) => {
      await use(photoNetHost)
    },
    { scope: 'test' },
  ],
  /**
   * Auto fixture (Designer Spec rd-demo-book 3): in a kit spec (`kit-*`, the
   * only specs that open `/uikit/`), the sample book's host is routed for the
   * whole context and every file of `PHOTOS` × `WIDTHS` is answered with a
   * stand-in (`samplePhotos.ts`), so no spec reaches the host. Any other
   * address there is answered 404 and fails the test in teardown. Prod specs
   * are not routed: routing turns off the HTTP cache their perf gates see.
   */
  sampleHost: [
    async ({ context, pictureFade, photoNetHost }, use, testInfo) => {
      const sample = { stray: [] as string[] }
      if (!path.basename(testInfo.file).startsWith('kit-')) {
        await use(sample)
        return
      }
      if (!pictureFade) {
        await context.addInitScript(() => {
          ;(window as { __pkStillPictures?: boolean }).__pkStillPictures = true
        })
      }
      await context.route(`${SAMPLE_ORIGIN}/**`, (route) => {
        const url = route.request().url()
        const png = standInFor(url)
        if (png === null) {
          sample.stray.push(url)
          return route.fulfill({ status: 404, body: '' })
        }
        const answer = () =>
          route.fulfill({
            status: 200,
            contentType: 'image/png',
            headers: {
              'access-control-allow-origin': '*',
              'cache-control': 'public, max-age=31536000, immutable',
              'x-sample-stand-in': '1',
            },
            body: png,
          })
        return photoNetHost.handle(url, answer, () => route.abort('failed'))
      })
      await use(sample)
      expect(
        sample.stray,
        'requests to the sample host outside PHOTOS × WIDTHS',
      ).toEqual([])
    },
    { auto: true },
  ],
  workerCoverage: [
    // eslint-disable-next-line no-empty-pattern -- Playwright fixtures require a destructured first argument
    async ({}, use, workerInfo) => {
      const map: CoverageMap = {}
      await use(map)
      if (Object.keys(map).length === 0) return
      mkdirSync(COVERAGE_DIR, { recursive: true })
      writeFileSync(
        path.join(
          COVERAGE_DIR,
          `e2e-worker-${String(workerInfo.workerIndex)}-${String(process.pid)}.json`,
        ),
        JSON.stringify(map),
      )
    },
    { scope: 'worker' },
  ],
  collectCoverage: [
    async ({ page, workerCoverage }, use) => {
      await use(null)
      const json = await page
        .evaluate(readPageCoverage, Object.keys(workerCoverage))
        .catch(() => null)
      if (json === null) return
      mergeCoverage(workerCoverage, JSON.parse(json) as CoveragePayload)
    },
    { auto: true },
  ],
})

export { expect }
