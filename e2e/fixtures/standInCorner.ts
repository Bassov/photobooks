import type { Locator } from '@playwright/test'
import { STAND_IN_CORNER } from './samplePhotos'

/* The dark eighth of a sample stand-in as a frame paints it (`samplePhotos.ts`: each stand-in is its photo's
   `dominant` with `#111111` in its top-left eighth). A flat picture shows no move in its middle; the edges of that
   block do: a pan shifts them, a flip moves the block to the other side, a straighten turns it. */

/** The block's box in the locator's CSS px, and its share of the box. */
export interface DarkBlock {
  x0: number
  y0: number
  x1: number
  y1: number
  /** Pixels in the block. */
  n: number
  /** The box's own width and height, CSS px. */
  w: number
  h: number
}

/** Paint that sits over a frame and is not the photo (Design's handles and crop box, Arrange's photo ring). */
const OVER = '.pk-design-over, [data-crop], .pk-pif, .pk-handles'

/**
 * The stand-in's dark block inside `box`, from one clipped screenshot with the overlays hidden: the pixels within
 * `tol` levels of `#111111` on R, G and B, as their bounding box. Null when fewer than 4 pixels match. 1 level:
 * Arrange's paper shades a dark photo's edges a few levels toward it (06, `#181818`, is 7 levels off).
 */
export async function darkBlock(
  box: Locator,
  tol = 1,
): Promise<DarkBlock | null> {
  await box.scrollIntoViewIfNeeded()
  const b = await box.boundingBox()
  if (b === null) throw new Error('not visible')
  const page = box.page()
  const hide = await page.addStyleTag({
    content: `${OVER} { visibility: hidden !important }`,
  })
  const png = (
    await page.screenshot({
      clip: { x: b.x, y: b.y, width: b.width, height: b.height },
      scale: 'css',
    })
  ).toString('base64')
  await hide.evaluate((el) => {
    ;(el as HTMLStyleElement).remove()
  })
  const corner = [1, 3, 5].map((i) =>
    parseInt(STAND_IN_CORNER.slice(i, i + 2), 16),
  )
  const found = await page.evaluate(
    async ({ png, corner, tol }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const { data, width, height } = ctx.getImageData(
        0,
        0,
        img.width,
        img.height,
      )
      let [x0, y0, x1, y1, n] = [width, height, -1, -1, 0]
      for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
          const at = (y * width + x) * 4
          const dark = [0, 1, 2].every(
            (c) => Math.abs((data[at + c] ?? 0) - (corner[c] ?? 0)) <= tol,
          )
          if (!dark) continue
          n += 1
          x0 = Math.min(x0, x)
          y0 = Math.min(y0, y)
          x1 = Math.max(x1, x + 1)
          y1 = Math.max(y1, y + 1)
        }
      return { x0, y0, x1, y1, n }
    },
    { png, corner, tol },
  )
  return found.n < 4 ? null : { ...found, w: b.width, h: b.height }
}
