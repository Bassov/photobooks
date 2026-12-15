import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { pageOf, type Face, type FaceData } from '../../shelf/faces/faceOf'
import { PreviewPage } from './PreviewPage'

/**
 * Draw page `side` of spread `spread` into `face` as the site's `PageFace` at a page `res` px wide, scaled to the
 * face's width (`PreviewPage`). Returns the unmount.
 */
function mountPreviewPage(
  face: HTMLElement,
  { book }: FaceData,
  spread: number,
  side: 'left' | 'right',
  res: number,
): () => void {
  const { widthMm, heightMm } = book.settings.trim
  const box = document.createElement('div')
  box.className = 'po-preview-page'
  box.style.cssText = `position:absolute;left:0;top:0;width:${String(res)}px;height:${String((res * heightMm) / widthMm)}px;transform-origin:0 0`
  face.append(box)
  const root = createRoot(box)
  flushSync(() => {
    root.render(createElement(PreviewPage, { book, spread, side, res }))
  })
  const fit = () => {
    box.style.transform = `scale(${String(face.clientWidth / res)})`
  }
  fit()
  const ro =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fit)
  ro?.observe(face)
  return () => {
    ro?.disconnect()
    root.unmount()
    box.remove()
  }
}

// About one row of All pages around the ones in sight: the rest mount on scroll (as the site's `faceOf`).
const NEAR = '50% 0px'

function whenNear(el: HTMLElement, mount: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    mount()
    return () => undefined
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      mount()
    },
    { rootMargin: NEAR, scrollMargin: NEAR },
  )
  io.observe(el)
  return () => {
    io.disconnect()
  }
}

/**
 * The kit's `face(book, view, side, res)` for the live book: `pageOf` as the site's `faceOf` reads it, each page
 * the editor's spread with its own pictures, mounted near the screen and unmounted by `dispose`.
 */
export function previewFaceOf(data: FaceData) {
  return (
    _book: unknown,
    view: number,
    side: 'L' | 'R',
    res: number,
  ): Face | null => {
    const page = pageOf(data, view, side)
    if (page === null) return null
    const face: Face = document.createElement('div')
    face.className = 'po-preview-face'
    face.style.cssText = 'position:absolute;inset:0;overflow:hidden'
    if (page.kind === 'endpaper') {
      face.style.background = page.colour
      return face
    }
    let unmount: (() => void) | undefined
    const stop = whenNear(face, () => {
      unmount = mountPreviewPage(face, data, page.spread, page.side, res)
    })
    face.dispose = () => {
      stop()
      unmount?.()
      unmount = undefined
    }
    return face
  }
}
