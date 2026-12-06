import { expect, test } from './fixtures/coverage'

// The new kit opens a page or scenario in its state at once; only a state change after mount animates
// (rd-settings-shop-edit-flake: PS03 read the wrong ring mid-transition on CI). The kit frame holds
// `<html data-still>` while the scenario mounts (uikit/next/src/kit/still.ts).

const NEXT = '/uikit/next/'
const PS03 = `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent('Wrong values')}`
const RING = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

interface Frame {
  set: boolean
  shadows: string[]
  running: number
}

test('PS03 opens with the wrong rings final in its first frame', async ({
  page,
}) => {
  // every animation frame from the first: is the card there, the wrong rings' box-shadow, running animations
  await page.addInitScript(() => {
    const frames: Frame[] = []
    ;(window as unknown as { __frames: Frame[] }).__frames = frames
    const tick = () => {
      const wrong = [
        ...document.querySelectorAll('.pk-set .pk-fld[data-invalid]'),
      ]
      frames.push({
        set: document.querySelector('.pk-set') !== null,
        shadows: wrong.map((el) => getComputedStyle(el).boxShadow),
        running: wrong.reduce((n, el) => n + el.getAnimations().length, 0),
      })
      if (frames.length < 120) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.goto(PS03)
  await expect(page.locator('.pk-set')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-still')
  const frames = await page.evaluate(
    () => (window as unknown as { __frames: Frame[] }).__frames,
  )
  const first = frames.find((f) => f.set)
  expect(first).toEqual({ set: true, shadows: [RING, RING], running: 0 })
})

test('mount ends under a paused page clock too', async ({ page }) => {
  // specs that stand the demo's timers still (frame-menu-narrow A01) must get their transitions back after mount
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  await page.goto(PS03)
  await expect(page.locator('.pk-set')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-still')
})

test('a state change after mount still transitions', async ({ page }) => {
  await page.goto(PS03)
  await expect(page.locator('.pk-set')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-still')
  const fld = page
    .locator('.pk-set .pk-fld:not([data-invalid])')
    .filter({ has: page.locator('input') })
    .first()
  await expect(fld).not.toHaveAttribute('data-focus-within')
  // focus and read in one task: the 120 ms ring transition is still running right after the change
  const running = await fld.evaluate(async (el) => {
    el.querySelector('input')?.focus()
    await new Promise(requestAnimationFrame)
    return {
      focused: el.hasAttribute('data-focus-within'),
      animations: el.getAnimations().length,
    }
  })
  expect(running.focused).toBe(true)
  expect(running.animations).toBeGreaterThan(0)
})
