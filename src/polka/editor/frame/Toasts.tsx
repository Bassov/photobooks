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

/** The editor's toasts where the kit's stand: a column fixed to the window, above the tray (the frame's gap to
 *  the window included). The table's box follows the tray's height. */
export function Toasts({
  table,
  view,
}: {
  table: RefObject<HTMLElement | null>
  view: EditorView
}) {
  const [bottom, setBottom] = useState(() =>
    toastBottom(window.innerHeight, window.innerHeight, view),
  )
  useLayoutEffect(() => {
    const el = table.current
    if (!el) return
    const place = () => {
      setBottom(
        toastBottom(
          el.getBoundingClientRect().bottom,
          window.innerHeight,
          view,
        ),
      )
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    window.addEventListener('resize', place)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [table, view])
  return (
    <ToastRegion
      queue={editorToasts}
      style={{ '--pk-toast-bottom': `${String(bottom)}px` } as CSSProperties}
    />
  )
}
