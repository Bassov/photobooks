import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { pixelsAt } from './fixtures/paintProbe'
import {
  answerNext,
  bookOf,
  decodedTiles,
  folder,
  leftOutLink,
  makeBook,
  placedIds,
  saveAndReload,
  settled,
  tray,
  type FolderFile,
} from './fixtures/polkaImport'
import { standInPng } from './fixtures/samplePhotos'

// filmstrip-appledouble-skip on Polka (e2e-import-polka): the files a Mac leaves in a folder (`._` AppleDouble,
// `.DS_Store`, hidden folders) never become tray tiles nor files `not added`; a broken JPEG is a file `not added`
// across reloads, its two neighbours decoded tiles.

test.use({ viewport: { width: 1440, height: 900 } })

/** macOS AppleDouble header (magic 0x00051607) padded like a real `._` file. */
function appleDouble(): number[] {
  const bytes = Buffer.alloc(4096)
  Buffer.from([0x00, 0x05, 0x16, 0x07, 0x00, 0x02, 0x00, 0x00]).copy(bytes)
  bytes.write('Mac OS X        ', 8, 'ascii')
  return [...bytes]
}

/** SOI + APP0 fragment: a JPEG by its name, fails decode. */
const BROKEN_JPEG = [
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]

const jpeg = (): number[] => [...readFileSync(photoFixturePaths.sampleOrient6)]

const REAL = ['DSCF0001.JPG', 'DSCF0002.JPG', 'DSCF0003.JPG']
/** Every name a `not added` list could hold here. */
const CANDIDATES = [
  'broken.jpg',
  '._DSCF0001.JPG',
  '._DSCF0002.JPG',
  '._DSCF0004.jpg',
  '.DS_Store',
  'DSCF0009.JPG',
]

/** The names of the files `N not added` lists (none without the link). */
async function notAdded(page: Page): Promise<string[]> {
  if ((await leftOutLink(page).count()) === 0) return []
  await leftOutLink(page).click()
  const list = page.getByRole('dialog', { name: 'Files not added' })
  await expect(list).toBeVisible()
  const text = (await list.textContent()) ?? ''
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  return CANDIDATES.filter((n) => text.includes(n))
}

/** `Change photo folder…` in the tray's folder menu, confirmed: the folder dialog answers next. */
async function changeFolder(page: Page) {
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Change photo folder…' }).click()
  await page
    .getByRole('dialog', { name: 'Change the photo folder?' })
    .getByRole('button', { name: 'Choose a folder…' })
    .click()
}

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

test('AppleDouble, .DS_Store and hidden-folder files never become tiles or files not added', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const photo = jpeg()
  const mac = appleDouble()
  const files: FolderFile[] = [
    ...REAL.map((n) => [n, photo] as const),
    ['._DSCF0001.JPG', mac],
    ['._DSCF0002.JPG', mac],
    ['trip/._DSCF0004.jpg', mac],
    ['.DS_Store', mac],
    ['.Trashes/DSCF0009.JPG', photo],
  ]
  await makeBook(page, files, ['Trip'])
  const expected = { names: REAL, gray: 0 }
  await expect.poll(() => decodedTiles(page)).toEqual(expected)
  expect(await notAdded(page)).toEqual([])

  for (let reload = 0; reload < 2; reload += 1) {
    await saveAndReload(page)
    await expect
      .poll(() => decodedTiles(page), { timeout: 30_000 })
      .toEqual(expected)
    expect(await notAdded(page)).toEqual([])
  }

  // the same folder chosen again: nothing new, nothing left out, every tile decoded
  await answerNext(page, ['Trip'])
  await changeFolder(page)
  await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(1)
  await settled(page)
  await expect
    .poll(() => decodedTiles(page), { timeout: 30_000 })
    .toEqual(expected)
  expect(await notAdded(page)).toEqual([])
})

/** A tile's own ground painted at 60 % of its box: the photo itself, or (placed) about 60 % white over it. */
async function paints(page: Page, id: string, ground: string) {
  const el = tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
  const box = await el.boundingBox()
  const [px] = await pixelsAt(el, [
    { x: (box?.width ?? 0) * 0.6, y: (box?.height ?? 0) * 0.6 },
  ])
  const want = [1, 3, 5].map((at) => parseInt(ground.slice(at, at + 2), 16))
  const faded = want.map((v) => v + (255 - v) * 0.6)
  const near = (c: number[]) =>
    c.every((v, i) => Math.abs(v - (px?.[i] ?? -99)) <= 12)
  return near(want) || near(faded) ? 'painted' : JSON.stringify(px)
}

test('a change of photo folder paints every new photo and lists its broken JPEG as not added', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await makeBook(
    page,
    [
      ['DSCF0001.JPG', jpeg()],
      ['DSCF0002.JPG', jpeg()],
    ],
    ['Other'],
  )
  await expect.poll(() => decodedTiles(page)).toMatchObject({ gray: 0 })
  const grounds: Record<string, string> = {
    'q1.png': '#c0392b',
    'q2.png': '#2e86c1',
    'q3.png': '#28b463',
  }
  await folder(page, 'Other', [
    ...Object.entries(grounds).map(
      ([n, g]) => [n, [...standInPng(1200, 800, g)]] as const,
    ),
    ['q4.jpg', jpeg()],
    ['broken.jpg', BROKEN_JPEG],
  ])

  await answerNext(page, ['Other'])
  await changeFolder(page)
  await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(1)
  await settled(page)
  const fresh = async () => {
    const { names } = await bookOf(page)
    return Object.keys(names).filter((id) => (names[id] ?? '') in grounds)
  }
  await expect.poll(async () => (await fresh()).length).toBe(3)
  for (const id of await fresh()) {
    const { names } = await bookOf(page)
    await expect
      .poll(() => paints(page, id, grounds[names[id] ?? ''] ?? ''), {
        timeout: 30_000,
      })
      .toBe('painted')
  }
  // a JPEG off the spreads: its decode waits for no filmstrip window
  const { names } = await bookOf(page)
  const q4 = Object.keys(names).find((id) => names[id] === 'q4.jpg') ?? ''
  await expect
    .poll(
      () =>
        tray(page)
          .locator(`.pk-tray-strip [data-photo="${q4}"] img`)
          .evaluateAll((els) =>
            els.some((el) => {
              const img = el as HTMLImageElement
              return img.complete && img.naturalWidth > 0
            }),
          ),
      { timeout: 30_000 },
    )
    .toBe(true)
  await expect
    .poll(() => notAdded(page), { timeout: 30_000 })
    .toContain('broken.jpg')
})

test('a broken JPEG stays a file not added after reloads; its neighbours decode', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const photo = jpeg()
  await makeBook(page, [
    ['DSCF0001.JPG', photo],
    ['DSCF0002.JPG', photo],
    ['broken.jpg', BROKEN_JPEG],
  ])
  // Start's making places every photo it reads, and a photo placed before its first decode stays in its frame
  // (`discardFailedImport`, #1083, "bad data never unplaces"): the broken file keeps its tile, undecoded, beside
  // the two decoded ones (the old filmstrip placed nothing, so it dropped the tile; PR body `Gaps`)
  const { names } = await bookOf(page)
  const broken = Object.keys(names).find((id) => names[id] === 'broken.jpg')
  const check = async () => {
    await expect
      .poll(() => decodedTiles(page), { timeout: 30_000 })
      .toEqual({
        names: ['DSCF0001.JPG', 'DSCF0002.JPG', 'broken.jpg'],
        gray: 1,
      })
    expect(await placedIds(page)).toContain(broken)
    await expect
      .poll(() => notAdded(page), { timeout: 30_000 })
      .toEqual(['broken.jpg'])
  }
  await check()
  for (let reload = 0; reload < 2; reload += 1) {
    await saveAndReload(page)
    await check()
  }
})
