import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { topAt } from './fixtures/paintProbe'

// craft-selection-masters: the Masters tab is a context of the editor
// selection. A cover picked on Pages cannot ride into Masters; master frames
// and Book settings from the page-number hint keep the tab.

test.use({ viewport: { width: 1440, height: 900 } })

const inspector = (page: Page) => page.getByTestId('inspector-panel')

test('Book settings from the master hint keeps Masters; Pages shows no stale cover', async ({
  page,
}) => {
  await page.goto('/?fixture=painter&parent=a')
  await page.getByTestId('cover-list-item').click()
  await expect(page.getByTestId('cover-sheet')).toBeVisible()

  await page.getByTestId('left-tab-masters').click()
  await expect(inspector(page)).toHaveAttribute('data-inspector-view', 'master')
  // Newly impossible: the cover no longer stays selected under Masters.
  await expect(page.getByTestId('cover-sheet')).toHaveCount(0)
  const [onMaster = []] = await topAt(
    page.getByTestId('masters-canvas').getByTestId('spread-view'),
  )
  expect(onMaster).toContain('masters-canvas')
  const masterFrame = page
    .getByTestId('masters-canvas')
    .locator('button.spread-frame')
    .first()
  await masterFrame.click()
  await expect(inspector(page)).toHaveAttribute('data-inspector-view', 'frame')
  await expect(page.getByTestId('left-tab-masters')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  // The hint lives in the master inspector: Esc drops the frame.
  await page.keyboard.press('Escape')
  await expect(inspector(page)).toHaveAttribute('data-inspector-view', 'master')
  // The painter fixture's master has no page numbers: Show reveals the hint.
  await page.getByTestId('master-pn-toggle').click()
  await page.getByTestId('master-pn-book-settings').click()

  await expect(inspector(page)).toHaveAttribute('data-inspector-view', 'book')
  await expect(page.getByTestId('left-tab-masters')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByTestId('masters-panel')).toBeVisible()

  await page.getByTestId('left-tab-pages').click()
  await expect(page.getByTestId('masters-canvas')).toHaveCount(0)
  await expect(page.getByTestId('cover-list-item')).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.getByTestId('cover-sheet')).toHaveCount(0)
  await expect(inspector(page)).not.toHaveAttribute(
    'data-inspector-view',
    /^(cover|endpaper|book)$/,
  )
  // Paint: the book spread's slot, not a cover canvas, is on top.
  const spread = page
    .getByTestId('pasteboard-scroll')
    .locator('[data-testid="spread-view"]')
    .first()
  const [top = []] = await topAt(spread)
  expect(top).toContain('pasteboard-slot')
  expect(top).not.toContain('cover-sheet')
})
