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

/** The views whose table has a bar at its foot, so the toasts stand above the bar as on a spread: the Cover's bar
 *  and the endpaper's (the kit's `CoverDemo` sets `ABOVE_TRAY.spread` on both; rd-prod-w5 M291). */
const BAR_UNDER: ReadonlySet<EditorView> = new Set([
  'spread',
  'cover',
  'endpaper',
])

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
          BAR_UNDER.has(view) ? 'spread' : view,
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
