import { expect, test } from './fixtures/coverage'

test('burn-in canary is deterministic', async ({ page }) => {
  await page.setContent('<main><h1>Polka burn-in</h1></main>')
  await expect(
    page.getByRole('heading', { name: 'Polka burn-in' }),
  ).toBeVisible()
})
