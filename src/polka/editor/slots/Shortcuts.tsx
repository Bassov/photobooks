import { ShortcutsHost } from '../../shortcuts/ShortcutsHost'

/** The editor's Shortcuts sheet (Spec rd-prod-w2 §12 P20): over the frame, opened by the "…" row or by `?`. */
export function Shortcuts() {
  return <ShortcutsHost holder=".pk-frame" keys />
}
