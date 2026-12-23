import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  openProduct,
  openSettings,
  openSpread,
  pop,
  settled,
} from './fixtures/polkaBookSettings'
import { expectSaved } from './fixtures/polkaSaving'

/* shortcuts-after-a-select: after a pick the focus stays on the Select's trigger, and a closed trigger keeps only the
   keys its list uses (letters, arrows, Home, End, Space, Enter, Escape, Tab). Ctrl/Cmd Z, Shift Z and S pressed right
   after the pick, with no click between, reach the editor: in Design's Master select, in Book settings' Page size,
   and in the cover's Cover material. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }

/** The whole book in the store, as JSON (compared before and after a step). */
const bookJson = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    return JSON.stringify(api.getBookStoreSnapshot().book)
  })

const valueOf = async (trigger: Locator) =>
  ((await trigger.locator('.pk-select-value').textContent()) ?? '')
    .replace(/\s+/g, ' ')
    .trim()

/** Records whether each Ctrl/Cmd S keydown reached a handler that took it (the editor's save). */
async function watchSaveKey(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __saveKeys: boolean[] }
    w.__saveKeys = []
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')
        w.__saveKeys.push(e.defaultPrevented)
    })
  })
}
const saveKeys = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __saveKeys: boolean[] }).__saveKeys,
  )

/** Picks, in the Select `trigger`, the first option that is not its value now; returns the value picked. */
async function pickOther(page: Page, trigger: Locator): Promise<string> {
  const was = await valueOf(trigger)
  await trigger.click()
  const list = page.getByRole('listbox')
  await settled(page.locator('.pk-select-pop'))
  const names = (await list.getByRole('option').allTextContents()).map((t) =>
    t.replace(/\s+/g, ' ').trim(),
  )
  const index = names.findIndex((n) => n !== was && n !== '')
  expect(index).toBeGreaterThanOrEqual(0)
  await list.getByRole('option').nth(index).click()
  await expect(list).toHaveCount(0)
  await expect(trigger).toBeFocused()
  return valueOf(trigger)
}

/** A pick in `trigger`, then Ctrl Z, Ctrl Shift Z and Ctrl S with the focus left on the trigger. */
async function shortcutsAfterPick(page: Page, trigger: Locator) {
  await watchSaveKey(page)
  const was = await valueOf(trigger)
  const before = await bookJson(page)
  const picked = await pickOther(page, trigger)
  expect(picked).not.toBe(was)
  const after = await bookJson(page)
  expect(after).not.toBe(before)

  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(() => valueOf(trigger)).toBe(was)
  await expect.poll(() => bookJson(page)).toBe(before)
  await expect(trigger).toBeFocused()

  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect.poll(() => valueOf(trigger)).toBe(picked)
  await expect.poll(() => bookJson(page)).toBe(after)
  await expect(trigger).toBeFocused()

  await page.keyboard.press('ControlOrMeta+s')
  expect(await saveKeys(page)).toEqual([true])
  await expectSaved(page)
  await expect(trigger).toBeFocused()
}

test('Design: Ctrl Z, Ctrl Shift Z, Ctrl S right after a pick in the Master select', async ({
  page,
}) => {
  await openProduct(page, SIZE)
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  await openSpread(page, 3)
  const design = page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
  await design.click()
  await expect(design).toBeChecked()
  const inspector = page.getByRole('complementary', { name: 'Inspector' })
  await expect(inspector.locator('h2')).toHaveText('Spread')
  await shortcutsAfterPick(
    page,
    inspector.locator('.pk-insp-master .pk-select-btn'),
  )
})

test('Settings: Ctrl Z, Ctrl Shift Z, Ctrl S right after a pick in Page size', async ({
  page,
}) => {
  await openProduct(page, SIZE)
  await openSettings(page)
  await shortcutsAfterPick(
    page,
    pop(page).getByRole('button', { name: /Page size/ }),
  )
})

test('Cover: Ctrl Z, Ctrl Shift Z, Ctrl S right after a pick in Cover material', async ({
  page,
}) => {
  await openProduct(page, SIZE)
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await openSettings(page)
  await shortcutsAfterPick(
    page,
    pop(page).getByRole('button', { name: /Cover material$/ }),
  )
})

test('the browser check: a master pick, Ctrl Z at once takes it back; V on the same select changes no tool', async ({
  page,
}) => {
  await openProduct(page, SIZE)
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  await openSpread(page, 3)
  const design = page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
  await design.click()
  await expect(design).toBeChecked()
  const inspector = page.getByRole('complementary', { name: 'Inspector' })
  await expect(inspector.locator('h2')).toHaveText('Spread')
  const tool = (name: 'Select' | 'Frame') =>
    page.locator('.pk-spreadbar').getByRole('radio', { name, exact: true })
  // the Frame tool on, so a V that reached the editor would show
  await page.mouse.click(2, 450)
  await page.keyboard.press('f')
  await expect(tool('Frame')).toBeChecked()

  const trigger = inspector.locator('.pk-insp-master .pk-select-btn')
  const was = await valueOf(trigger)
  expect(await pickOther(page, trigger)).not.toBe(was)
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(() => valueOf(trigger)).toBe(was)
  await expect(trigger).toBeFocused()

  await page.keyboard.press('v')
  await expect(tool('Frame')).toBeChecked()
  await expect(tool('Select')).not.toBeChecked()
  await expect.poll(() => valueOf(trigger)).toBe(was)
})
