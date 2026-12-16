import { useEffect } from 'react'
import { ShortcutsHost } from '../../shortcuts/ShortcutsHost'
import { installShortcutsKey } from '../../shortcuts/sheet'

/** The editor's Shortcuts sheet (Spec rd-prod-w2 §12 P20): over the frame, opened by the "…" row or by `?`. */
export function Shortcuts() {
  useEffect(installShortcutsKey, [])
  return <ShortcutsHost holder=".pk-frame" />
}
