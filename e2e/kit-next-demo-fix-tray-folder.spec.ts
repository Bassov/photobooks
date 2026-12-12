import { expect, test, type Page } from '@playwright/test'

/** demo-tray-folder: the tray's folder menu in #/demo works on pages that pass it no handlers. `Check for new
 *  photos` notes `No new photos in <folder>`; `Change photo folder…` asks, and `Choose a folder…` puts the other
 *  sample folder's name on the folder button. */

const NEXT = '/uikit/next/'
const FOLDER = 'Thailand 2026'
// the other sample folder (`TRAY_FOLDERS[1]`, rd-demo-book: the sample's folder, a second copy)
const OTHER = 'Thailand 2026 (2)'

test.use({ viewport: { width: 1440, height: 900 } })

const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

const folderButton = (page: Page) =>
  page.locator('.pk-demo-part .pk-tray-folder')

async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toHaveAttribute(
    'data-place',
    place,
  )
  await expect(folderButton(page)).toHaveText(FOLDER)
}

async function menuRow(page: Page, name: string) {
  await folderButton(page).click()
  await page.getByRole('menuitem', { name }).click()
}

/** The note stands painted on top where it is: the topmost element at its centre is inside the toast. */
async function expectNoteOnTop(page: Page, text: string) {
  const note = page.locator('.pk-toasts .pk-toast').filter({ hasText: text })
  await expect(note).toBeVisible()
  const box = (await note.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
  const top = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('.pk-toast')?.textContent ?? '',
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  )
  expect(top).toContain(text)
  // above the tray, not over it
  const tray = (await page.locator('.pk-demo-part .pk-tray').boundingBox()) ?? {
    y: 0,
  }
  expect(box.height).toBeGreaterThan(0)
  expect(box.y + box.height).toBeLessThanOrEqual(tray.y)
}

for (const place of ['Spread', 'Cover']) {
  test(`${place}: Check for new photos notes that ${FOLDER} has nothing new`, async ({
    page,
  }) => {
    await open(page, place)
    await menuRow(page, 'Check for new photos')
    await expectNoteOnTop(page, `No new photos in ${FOLDER}`)
  })

  test(`${place}: Change photo folder… asks, and Choose a folder… shows the new folder on the tray`, async ({
    page,
  }) => {
    await open(page, place)
    await menuRow(page, 'Change photo folder…')
    const dialog = page.getByRole('dialog', {
      name: 'Change the photo folder?',
    })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(`photos of ${FOLDER}`)
    await dialog.getByRole('button', { name: 'Choose a folder…' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(folderButton(page)).toHaveText(OTHER)
    // the check now names the chosen folder
    await menuRow(page, 'Check for new photos')
    await expectNoteOnTop(page, `No new photos in ${OTHER}`)
  })
}

test('Spread: Cancel leaves the folder as it was', async ({ page }) => {
  await open(page, 'Spread')
  await menuRow(page, 'Change photo folder…')
  const dialog = page.getByRole('dialog', { name: 'Change the photo folder?' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(folderButton(page)).toHaveText(FOLDER)
})
