import { useEffect, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { ShortcutsSheet } from '../kitFrame'
import { SHORTCUT_ROWS } from './rows'
import {
  closeShortcuts,
  getShortcuts,
  installShortcutsKey,
  MORE_BUTTON,
  subscribeShortcuts,
} from './sheet'

/** Closes the sheet, then gives the focus back to `opener` if it is still on the page, else to the bar's "…" (the
 *  kit's `TopBarView`). The sheet goes first: its focus scope keeps the focus inside while it stands. */
function closeTo(opener: HTMLElement | null): void {
  const to =
    opener !== null && opener.isConnected && opener !== document.body
      ? opener
      : document.querySelector<HTMLElement>(MORE_BUTTON)
  flushSync(closeShortcuts)
  to?.focus()
}

/**
 * The kit's Shortcuts sheet with the rows the product has (rd-frame 4.6, Designer Spec rd-prod-w2 §12 P20), drawn
 * into the screen it stands in (`holder`: the editor's `.pk-frame`, Start's `.pk-start`). Esc, × or the scrim
 * close it. `keys`: `?` opens it too (the editor's; Start opens it from "…" alone). Another screen closes it.
 */
export function ShortcutsHost({
  holder,
  keys = false,
}: {
  holder: string
  keys?: boolean
}) {
  const open = useSyncExternalStore(
    subscribeShortcuts,
    getShortcuts,
    getShortcuts,
  )
  useEffect(() => (keys ? installShortcutsKey() : undefined), [keys])
  useEffect(() => closeShortcuts, [holder])

  const root =
    open === null ? null : document.querySelector<HTMLElement>(holder)
  if (open === null || root === null) return null
  return (
    <ShortcutsSheet
      holder={root}
      onClose={() => {
        closeTo(open.opener)
      }}
      rows={SHORTCUT_ROWS}
    />
  )
}
