import { lazy, type Ref, Suspense, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { PreviewBookApi, PreviewStart } from "./preview"

export type { PreviewStart } from "./preview"

// the site's modules (the book object, the engine, the reader, the sample books) load with the first Preview
const PreviewMount = lazy(() => import("./PreviewMount"))

/** What the Preview's own `Open the book` calls (rd-frame R10: `onOpenBook={() => ref.current?.open()}`). */
export interface PreviewBookHandle {
  open: () => void
}

export interface PreviewBookProps {
  /** A scenario's still: the book ajar in the hand (`hand`), or the reader open at a view. */
  start?: PreviewStart
  /** `designed`: the sample book with its pages 7–8 as Design left them (a scenario's R2 state); none: at rest. */
  designed?: boolean
  ref?: Ref<PreviewBookHandle>
}

/** The Preview's layer (rd-frame `Preview`): the book covers all of it, under its strip while in the hand. */
const LAYER = ".pk-preview"
/** Interim, until R10 passes `onOpenBook`: the strip's `Open the book`. */
const OPEN_BUTTON = '.pk-preview-top .pk-btn[data-form="main"]'

/** Preview's book (spec rd-shelf 3, 4.7): the part rd-frame's `PreviewHost` takes in its `book` slot. The book closed
 *  and turned 24° in the hand under the pointer, then open in the site's reader with `form="preview"`. It draws over
 *  the Preview's whole layer (the reader's bar takes the strip's place), and hears Esc before the layer does while
 *  the reader is open: zoom, full screen, the reader go first, one a press; in the hand Esc is the Preview's. */
export function PreviewBook({ start, designed, ref }: PreviewBookProps) {
  const mark = useRef<HTMLSpanElement>(null)
  const api = useRef<PreviewBookApi | null>(null)
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const [standalone, setStandalone] = useState(false)
  const onApi = useCallback((a: PreviewBookApi | null) => {
    api.current = a
  }, [])
  useImperativeHandle(ref, () => ({ open: () => api.current?.open() }), [])

  useLayoutEffect(() => {
    const el = mark.current?.closest<HTMLElement>(LAYER) ?? null
    setLayer(el)
    setStandalone(el === null)
  }, [])

  // On the window, in the capture phase, so that it is heard before the host's own Esc (PreviewHost listens there
  // too, and this effect, a child's, is added first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (api.current?.key(e)) e.stopImmediatePropagation()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])

  useEffect(() => {
    if (!layer) return
    const pressed = (e: Event) => (e.target as Element | null)?.closest?.(OPEN_BUTTON)
    const onClick = (e: MouseEvent) => {
      if (pressed(e)) api.current?.open()
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.type === "keydown" ? e.key === "Enter" : e.key === " ") && pressed(e)) api.current?.open()
    }
    layer.addEventListener("click", onClick, true)
    layer.addEventListener("keydown", onKey, true)
    layer.addEventListener("keyup", onKey, true)
    return () => {
      layer.removeEventListener("click", onClick, true)
      layer.removeEventListener("keydown", onKey, true)
      layer.removeEventListener("keyup", onKey, true)
    }
  }, [layer])

  const book = (
    <Suspense fallback={null}>
      <PreviewMount start={start} book={designed ? "designed" : "hero"} onApi={onApi} />
    </Suspense>
  )
  return (
    <span ref={mark} hidden={!standalone} style={standalone ? { position: "relative", display: "block", width: "100%", height: "100%" } : undefined}>
      {layer ? createPortal(book, layer) : standalone ? book : null}
    </span>
  )
}
