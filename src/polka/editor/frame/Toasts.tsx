import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import { ToastRegion } from '../../kit'
import type { EditorView } from '../state/view'
import { editorToasts } from '../state/toasts'
import { toastBottom } from './place'

/** Where the toasts stand for `view`: every view but the book has a bar under its table, so the toasts stand above
 *  that bar as on a spread, the Cover's and the endpaper's too (the kit's `CoverDemo` sets `ABOVE_TRAY.spread` on
 *  both; rd-prod-w5 M291). */
function toastView(view: EditorView): EditorView {
  return view === 'book' ? 'book' : 'spread'
}

/** The editor's toasts where the kit's stand: a column fixed to the window, above the tray (the frame's gap to
 *  the window included), on a view with a bar under the table above that bar. The table's box follows the tray's
 *  height. */
export function Toasts({
  table,
  view,
}: {
  table: RefObject<HTMLElement | null>
  view: EditorView
}) {
  // placed before the first paint (the layout effect below)
  const [bottom, setBottom] = useState(0)
  useLayoutEffect(() => {
    const el = table.current
    if (!el) return
    const place = () => {
      setBottom(
        toastBottom(
          el.getBoundingClientRect().bottom,
          window.innerHeight,
          toastView(view),
        ),
      )
    }
    place()
    // the frame fills the window: a new window size or tray height resizes the table
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [table, view])
  return (
    <ToastRegion
      queue={editorToasts}
      style={{ '--pk-toast-bottom': `${String(bottom)}px` } as CSSProperties}
    />
  )
}
