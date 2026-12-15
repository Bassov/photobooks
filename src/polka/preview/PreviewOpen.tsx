import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getBookStoreSnapshot } from '../../editor/bookStore'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { getSiteSettings } from '../../editor/siteSettingsStore'
import { useTierPreviewUrl } from '../../editor/useTierPreviewUrl'
import { mountPreview, Preview, type PreviewBookApi } from '../kitShelf'
import { previewFaceOf } from './previewFace'
import { previewOf } from './previewBook'
import { closePreview } from './previewStore'
import './preview.css'

function shown(el: Element | null | undefined): el is HTMLElement {
  return (
    el instanceof HTMLElement &&
    el.isConnected &&
    el.checkVisibility() &&
    !el.matches(':disabled')
  )
}

/** The tiers the Preview's cover holds, apart from the editor's. */
const COVER_HOLD = 'polka-preview:cover'

/**
 * The open Preview (loaded with the first one): the kit's `Preview` in a fixed box on `body`, the book in the hand
 * (`mountPreview`) drawn over its layer. While open (not `leaving`) every other child of `body` is `inert`, the
 * editor's keys stand aside and Esc is the book's first (zoom, full screen, the reader), then the Preview's.
 */
export default function PreviewOpen({
  leaving,
  opener,
  onLeft,
}: {
  leaving: boolean
  opener: HTMLElement | null
  onLeft: () => void
}) {
  // the live book as it stands when the Preview opens: read once, nothing written
  const [{ core, site, now }] = useState(() => ({
    core: getBookStoreSnapshot().book,
    site: getSiteSettings(),
    now: Date.now(),
  }))
  // the cover's picture as the editor shows it (its tier, else the thumb), taken once it is there
  const shownCover = useTierPreviewUrl(core.cover.front.assetId, COVER_HOLD).url
  const [coverUrl, setCoverUrl] = useState(shownCover)
  if (coverUrl === undefined && shownCover !== undefined) {
    setCoverUrl(shownCover)
  }
  const data = useMemo(
    () => previewOf(core, site, coverUrl, now),
    [core, site, coverUrl, now],
  )
  const box = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<PreviewBookApi | null>(null)
  const [layer, setLayer] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    setLayer(mark.current?.closest<HTMLElement>('.pk-preview') ?? null)
  }, [])

  useEffect(() => {
    if (leaving) return
    const self = box.current
    const others = [...document.body.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== self && !el.inert,
    )
    for (const el of others) el.inert = true
    const resume = suspendEditorKeys()
    self
      ?.querySelector<HTMLElement>('.pk-preview-close')
      ?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (api.current?.key(e)) {
        e.stopImmediatePropagation()
        return
      }
      if (e.key !== 'Escape' || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      e.stopPropagation()
      closePreview()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      resume()
      for (const el of others) el.inert = false
      // the opener, else the bar's `Preview`, else `More` (the kit's `PreviewHost`)
      const to = [
        opener,
        document.querySelector('.pk-topbar-preview'),
        document.querySelector('[aria-label="More"]'),
      ].find(shown)
      to?.focus({ preventScroll: true })
    }
  }, [leaving, opener])

  useEffect(() => {
    if (leaving && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onLeft()
    }
  }, [leaving, onLeft])

  useEffect(() => {
    const el = host.current
    if (el === null) return
    const a = mountPreview(el, {
      book: data.book,
      photosById: data.photosById,
      author: data.author,
      credit: '',
      creditOf: () => '',
      face: previewFaceOf({ entry: data.entry, book: core, images: {} }),
    })
    api.current = a
    return () => {
      api.current = null
      a.destroy()
    }
  }, [layer, core, data])

  return createPortal(
    <div ref={box} className="po-preview">
      <Preview
        title={data.title}
        book={<span ref={mark} hidden />}
        onOpenBook={() => api.current?.open()}
        onClose={closePreview}
        leaving={leaving}
        onLeft={onLeft}
      />
      {layer === null
        ? null
        : createPortal(<div ref={host} className="pk-site" />, layer)}
    </div>,
    document.body,
  )
}
