import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { PageFace } from '../../site/SiteSlide'
import { arrive } from '../kit'
import type { FaceData } from './faceOf'

/**
 * Draw page `side` of spread `spread` into `face` as `SiteSlide`'s `PageFace` at a page `res` px wide (its photos'
 * `sizes` are their share of that), scaled to `face`'s width; every `<img>` arrives as the kit's do (RD15, RD17).
 * Returns the unmount.
 */
export function mountPageFace(
  face: HTMLElement,
  { book, images, entry }: FaceData,
  spread: number,
  side: 'left' | 'right',
  res: number,
): () => void {
  const { widthMm, heightMm } = book.settings.trim
  const box = document.createElement('div')
  box.className = 'ps-face-page'
  box.style.cssText = `position:absolute;left:0;top:0;width:${String(res)}px;height:${String((res * heightMm) / widthMm)}px;transform-origin:0 0`
  face.append(box)
  const root = createRoot(box)
  flushSync(() => {
    root.render(
      <PageFace
        book={book}
        images={images}
        spread={spread}
        side={side}
        pw={res}
      />,
    )
  })
  for (const img of box.querySelectorAll('img')) {
    // the place holds the paper until its picture comes (P46a `Photo.dominant`)
    arrive(img, {
      ground: img.parentElement ?? box,
      colour: entry.paper,
      src: img.getAttribute('src') ?? '',
    })
  }
  const fit = () => {
    box.style.transform = `scale(${String(face.clientWidth / res)})`
  }
  const ro =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fit)
  ro?.observe(face)
  return () => {
    ro?.disconnect()
    root.unmount()
    box.remove()
  }
}
