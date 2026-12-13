import { type Ref, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { siteBookOf, type OpenBook } from "../../demo/book"
import { creditOf, OWNER, photosById, sets } from "../../shelf/demo/books"
import type { PreviewBookHandle } from "../../shelf/PreviewBook/PreviewBook"
import type { PreviewBookApi } from "../../shelf/PreviewBook/preview"

/** The Preview's layer (rd-frame `Preview`): the book covers all of it, as rd-shelf's `PreviewBook` draws it. */
const LAYER = ".pk-preview"

/** Preview's book in the demo's walk (Designer spec rd-demo 4.3, rd-demo-1 `57b`; M228): rd-shelf's Preview book
 *  (`mountPreview`, the book in the hand and the site's reader with `form="preview"`) of the session's book as the
 *  site draws it (`siteBookOf`), else the shelf's hero. rd-shelf's `PreviewBook` mounts the hero only; this is its
 *  host with the session's book in its place: the same layer, the same Esc order, `open` for `Open the book`. */
export function SessionPreview({ open, ref }: { open: OpenBook | null; ref?: Ref<PreviewBookHandle> }) {
  const mark = useRef<HTMLSpanElement>(null)
  const api = useRef<PreviewBookApi | null>(null)
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const book = useMemo(() => (open ? siteBookOf(open) : sets.hero()[0]), [open])
  useImperativeHandle(ref, () => ({ open: () => api.current?.open() }), [])

  useLayoutEffect(() => {
    setLayer(mark.current?.closest<HTMLElement>(LAYER) ?? null)
  }, [])

  // On the window, in the capture phase, before the host's own Esc (a child's effect is added first): the reader
  // steps back before the Preview closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (api.current?.key(e)) e.stopImmediatePropagation()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])

  // the site's modules load with the first Preview, as rd-shelf's PreviewBook loads them
  useEffect(() => {
    if (!host || !book) return
    let gone = false
    let mounted: PreviewBookApi | null = null
    void import("../../shelf/PreviewBook/preview").then(({ mountPreview }) => {
      if (gone) return
      mounted = mountPreview(host, { book, photosById, author: OWNER.name, credit: creditOf(book), creditOf })
      api.current = mounted
    })
    return () => {
      gone = true
      api.current = null
      mounted?.destroy()
    }
  }, [host, book])

  return <span ref={mark} hidden>{layer ? createPortal(<div ref={setHost} className="pk-site ps-pv" />, layer) : null}</span>
}
