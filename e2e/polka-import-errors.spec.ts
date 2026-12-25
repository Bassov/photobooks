import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { leftOutLink, makeBook, type FolderFile } from './fixtures/polkaImport'
import { trayTiles } from './fixtures/polkaPhotoPipeline'

// filmstrip's import errors by format on Polka (e2e-photos-perf-polka): a TIFF (`unsupported TIFF import error`), a
// corrupt WebP (`corrupt WebP decode error`) and a corrupt JPEG (`corrupt JPEG alone`, `valid + corrupt JPEG`) are
// each named in the tray's `Files not added`, under its reason; the photo beside them paints. The `import-errors
// panel` case: sixteen photos, two TIFFs and a corrupt WebP, the list grouped by reason, the sixteen in the tray.

test.use({ viewport: { width: 1440, height: 900 } })

/** `II*\0` and junk: a TIFF by its name and header, a format the browser never decodes. */
const TIFF = [...Buffer.from('II*\0fake', 'binary')]
/** SOI + APP0 fragment (the old `writeCorruptTruncatedJpeg`): a JPEG by its name, fails decode. */
const BROKEN_JPEG = [
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]
const bytes = (path: string) => [...readFileSync(path)]

const UNSUPPORTED = 'Not a photo format Polka reads'
const UNREADABLE = 'Could not be read'

/** The text of the tray's `Files not added` list, white space folded (`` without the link). */
async function notAdded(page: Page): Promise<string> {
  if ((await leftOutLink(page).count()) === 0) return ''
  await leftOutLink(page).click()
  const list = page.getByRole('dialog', { name: 'Files not added' })
  await expect(list).toBeVisible()
  const text = (await list.innerText()).replace(/\s+/g, ' ')
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  return text
}

/** The tray's painted tiles' file names, sorted. */
const painted = async (page: Page) =>
  (await trayTiles(page))
    .filter((t) => t.painted)
    .map((t) => t.name)
    .sort()

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

const CASES = [
  {
    file: 'scan.tiff',
    body: TIFF,
    reason: UNSUPPORTED,
    old: 'unsupported TIFF import error',
  },
  {
    file: 'sample-corrupt.webp',
    body: null,
    reason: UNREADABLE,
    old: 'corrupt WebP decode error',
  },
  {
    file: 'corrupt_truncated.jpg',
    body: BROKEN_JPEG,
    reason: UNREADABLE,
    old: 'valid + corrupt JPEG',
  },
] as const

for (const c of CASES) {
  test(`${c.file} beside a photo: the photo paints, ${c.file} is named under "${c.reason}" in Files not added (${c.old})`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const files: FolderFile[] = [
      ['DSCF0001.JPG', bytes(photoFixturePaths.sampleOrient6)],
      [c.file, c.body ?? bytes(photoFixturePaths.sampleCorruptWebp)],
    ]
    await makeBook(page, files)
    await expect.poll(() => painted(page)).toEqual(['DSCF0001.JPG'])
    await expect(leftOutLink(page)).toHaveText('1 not added', {
      timeout: 30_000,
    })
    const text = await notAdded(page)
    expect(text).toContain('1 file in Trip was not added')
    expect(text).toContain(`${c.reason} ${c.file}`)
  })
}

test('sixteen photos, two TIFFs and a corrupt WebP: the list names each under its reason, the sixteen paint (import-errors panel)', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const photo = bytes(photoFixturePaths.sampleOrient1Landscape)
  const good = Array.from(
    { length: 16 },
    (_, i) => `bulk-${String(i).padStart(2, '0')}.jpg`,
  )
  await makeBook(page, [
    ...good.map((n) => [n, photo] as const),
    ['scan-a.tiff', TIFF],
    ['scan-b.tiff', TIFF],
    ['sample-corrupt.webp', bytes(photoFixturePaths.sampleCorruptWebp)],
  ])
  await expect.poll(() => painted(page), { timeout: 30_000 }).toEqual(good)
  await expect(leftOutLink(page)).toHaveText('3 not added')
  const text = await notAdded(page)
  expect(text).toContain('3 files in Trip were not added')
  expect(text).toContain('The other 16 are in the tray.')
  expect(text).toContain(`${UNSUPPORTED} scan-a.tiff scan-b.tiff`)
  expect(text).toContain(`${UNREADABLE} sample-corrupt.webp`)
})

// burn-in run for #1445, never merged
