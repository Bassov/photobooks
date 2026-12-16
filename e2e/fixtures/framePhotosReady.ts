import { expect, type Locator } from '@playwright/test'

/**
 * Wait until every frame photo in `box` paints its final tier: the spread
 * first shows the asset preview (no `data-tier`; the painter fixture's 8 px
 * SVG), then swaps in a tier covering the frame's device-px long edge (2560
 * tops the ladder). The swap shifts photo pixels by ±1, so pixel samples
 * taken across it differ. Each image is decoded before this resolves, so the
 * next screenshot paints the tier.
 */
export async function waitForFramePhotosReady(box: Locator): Promise<void> {
  await expect
    .poll(() =>
      box.evaluate(async (el) => {
        const images = [
          ...el.querySelectorAll<HTMLImageElement>('img.spread-frame-image'),
        ]
        const ratio = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1
        const covered = images.every((img) => {
          const raw = img.dataset.tier
          if (raw === undefined || raw === '') return false
          const tier = Number(raw)
          const r = img.getBoundingClientRect()
          return tier === 2560 || tier >= Math.max(r.width, r.height) * ratio
        })
        if (images.length === 0 || !covered) return false
        await Promise.all(images.map((img) => img.decode()))
        return true
      }),
    )
    .toBe(true)
}
