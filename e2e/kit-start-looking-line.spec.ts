import { expect, test } from './fixtures/coverage'

// Start's line while a chosen folder is looked through (editor-opens-at-first-photo): the kit scenario
// A08 "Looking for photos", on the hidden page `start-looking`. The line reads in one flow under the button,
// the button is off, and it is read out as a status.

const A08 = `/uikit/#/full/start-looking?scenario=${encodeURIComponent('Looking for photos')}&still=1`

test.use({ viewport: { width: 1440, height: 900 } })

test('A08: the looking line reads in one flow under the off button, as a status', async ({
  page,
}) => {
  await page.goto(A08)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  const line = page.getByRole('status').filter({
    hasText:
      'Looking for photos in Trip. You can leave it: no book is made until a photo is found.',
  })
  await expect(line).toBeVisible()
  const button = page.getByRole('button', { name: 'Choose a photo folder…' })
  await expect(button).toBeDisabled()

  const lineBox = await line.boundingBox()
  const buttonBox = await button.boundingBox()
  expect(lineBox).not.toBeNull()
  expect(buttonBox).not.toBeNull()
  // under the button, at most two lines of text, wider than the button (not crushed)
  expect(lineBox?.y ?? 0).toBeGreaterThanOrEqual(
    (buttonBox?.y ?? 0) + (buttonBox?.height ?? 0),
  )
  expect(lineBox?.height ?? 0).toBeLessThanOrEqual(48)
  expect(lineBox?.width ?? 0).toBeGreaterThan(buttonBox?.width ?? 0)
})
