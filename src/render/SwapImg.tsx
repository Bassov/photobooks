import { useState, type CSSProperties, type ImgHTMLAttributes } from 'react'

/** What one frame `<img>` draws: its address and the attributes that belong to it. */
export interface SwapSource {
  src: string
  srcSet?: string | undefined
  sizes?: string | undefined
  loading?: 'eager' | 'lazy' | undefined
  tier?: number | undefined
}

type Shared = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'srcSet' | 'sizes' | 'loading' | 'style'
> & { 'data-testid'?: string | undefined }

/** The next address is asked unseen, over the drawn one, until it is decoded. It carries no class (locators by the
 *  photo's class find the drawn one only), so it lies as `.spread-frame-image` / `.po-paper-photo-image` do. */
const NEXT_STYLE: CSSProperties = {
  position: 'absolute',
  maxWidth: 'none',
  objectFit: 'cover',
  userSelect: 'none',
  opacity: 0,
  pointerEvents: 'none',
}

const sameSource = (a: SwapSource, b: SwapSource) =>
  a.src === b.src &&
  a.srcSet === b.srcSet &&
  a.sizes === b.sizes &&
  a.loading === b.loading &&
  a.tier === b.tier

/**
 * A frame's photo across a swap of its address (thumb → 1280 → 2560, a new photo): the `<img>` that drew the
 * picture stays shown until the next address has loaded and decoded in its own element, then that element takes
 * its place in one commit. An `<img>` whose `src` changes in place may show no pixels for a frame even when the
 * file is decoded already (Chromium 161, DPR 2: `naturalWidth` 0, a blank frame). The waiting element carries no
 * class or test id and is not seen or hit; a failed address is shown as it failed.
 */
export function SwapImg({
  source,
  style,
  ...shared
}: Shared & { source: SwapSource; style: CSSProperties }) {
  const [shown, setShown] = useState<SwapSource>(source)
  const waiting = shown.src !== source.src
  // the same address with new attributes (srcset, tier) is drawn by the same element
  if (!waiting && !sameSource(shown, source)) setShown(source)
  const take = (el: HTMLImageElement) => {
    const done = () => {
      // a later address replaced this element meanwhile: it is gone
      if (el.isConnected) setShown(source)
    }
    el.decode().then(done, done)
  }
  const img = (s: SwapSource, next: boolean) => (
    <img
      key={s.src}
      {...shared}
      className={next ? undefined : shared.className}
      data-testid={next ? undefined : shared['data-testid']}
      aria-hidden={next ? true : shared['aria-hidden']}
      src={s.src}
      srcSet={s.srcSet}
      sizes={s.sizes}
      loading={s.loading}
      data-tier={s.tier}
      style={next ? { ...style, ...NEXT_STYLE } : style}
      ref={
        next
          ? (el) => {
              if (el?.complete === true && el.naturalWidth > 0) take(el)
            }
          : undefined
      }
      onLoad={
        next
          ? (e) => {
              take(e.currentTarget)
            }
          : undefined
      }
      onError={
        next
          ? () => {
              setShown(source)
            }
          : undefined
      }
    />
  )
  return waiting ? (
    <>
      {img(shown, false)}
      {img(source, true)}
    </>
  ) : (
    img(shown, false)
  )
}
