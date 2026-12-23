import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  chooseFolder,
  settledWith,
  stageBook,
  trayTiles,
} from './fixtures/polkaPhotoPipeline'
import { PERF_BUDGETS } from './perf/budgets'
import {
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  type LoafScriptRow,
  waitFrames,
} from './perf/perfFixture'

// import-folder-loaf on Polka (e2e-photos-perf-polka): the first import of the QA folder (the kit's photos, a 24 MP
// JPEG and three small fixtures) from Start's `Choose a photo folder…` to the editor settled with every tile painted
// records no app-attributed long frame over 20 ms and at most one noise frame. The window opens before the click
// and closes once every tile paints, as the old one did around `Add folder…`.

test.use({ viewport: { width: 1440, height: 900 } })

const KIT_PHOTO_DIR = 'uikit/public/archive/photos/hi'

function qaFolderPaths(): string[] {
  ensurePhotoFixtures()
  return [
    ...readdirSync(KIT_PHOTO_DIR)
      .filter((name) => name.endsWith('.jpg'))
      .sort()
      .map((name) => join(KIT_PHOTO_DIR, name)),
    photoFixturePaths.largeJpeg,
    photoFixturePaths.samplePng,
    photoFixturePaths.metaLake,
    photoFixturePaths.metaHill,
  ]
}

/** Our bundle (same origin) owns at least one script of the frame. */
const attributedToApp = (row: LoafScriptRow, origin: string) =>
  row.scripts.some((script) => script.url.startsWith(origin))

test('the QA folder with a 24 MP photo: every photo a painted tile, none left out', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const paths = qaFolderPaths()
  await stageBook(
    page,
    paths.map((p) => readFileSync(p)),
    paths.map((p, i) => ({ name: basename(p), body: i })),
  )
  await chooseFolder(page)
  await settledWith(page, paths.length, 90_000)
  await expect
    .poll(
      async () =>
        (await trayTiles(page))
          .filter((t) => t.painted)
          .map((t) => t.name)
          .sort(),
      { timeout: 90_000 },
    )
    .toEqual(paths.map((p) => basename(p)).sort())
  await expect(page.getByRole('button', { name: /not added$/ })).toHaveCount(0)
})

test.describe('frame-budget gates', () => {
  test('polka: the first folder import with a 24 MP photo keeps app LoAF in budget (import-folder-loaf)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    // Gap (PR body, e2e-photos-perf-polka): Polka's first import records two app-attributed long frames (42 and
    // 89 ms locally, the making's show running). Marked to fail until they are gone; then drop the mark.
    test.fail(true, 'the first import of a folder has long frames on Polka')
    const paths = qaFolderPaths()
    await stageBook(
      page,
      paths.map((p) => readFileSync(p)),
      paths.map((p, i) => ({ name: basename(p), body: i })),
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await waitFrames(page, 4)

    await page.evaluate(browserBeginLoafScenarioWindow)
    await page.evaluate(browserStartLoafScripts)
    await chooseFolder(page)
    await settledWith(page, paths.length, 90_000)
    await expect
      .poll(
        async () => (await trayTiles(page)).filter((t) => !t.painted).length,
        { timeout: 90_000 },
      )
      .toBe(0)
    await waitFrames(page, 30)

    const origin = new URL(page.url()).origin
    const rows = await page.evaluate(browserTakeLoafScripts)
    const app = rows.filter((row) => attributedToApp(row, origin))
    testInfo.annotations.push({
      type: 'loaf-window',
      description: `entries=${String(rows.length)} app=${String(app.length)} blockingMs=[${rows
        .map(
          (r) =>
            `${String(r.blocking)}ms${attributedToApp(r, origin) ? '*' : ''}`,
        )
        .join(', ')}]`,
    })
    // same buckets as `assertNoLoafEntries`, restricted to frames our code ran in
    const real = app.filter(
      (row) => row.blocking > PERF_BUDGETS.loafNoiseBlockingMs,
    )
    const noise = app.filter(
      (row) =>
        row.blocking > 0 && row.blocking <= PERF_BUDGETS.loafNoiseBlockingMs,
    )
    expect(real.map((row) => row.blocking)).toHaveLength(
      PERF_BUDGETS.loafEntriesMax,
    )
    expect(noise.length).toBeLessThanOrEqual(PERF_BUDGETS.loafNoiseEntriesMax)
  })
})
