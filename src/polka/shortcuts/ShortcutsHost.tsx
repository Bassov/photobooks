import { useEffect, useRef, useState } from 'react'
import { ShortcutsSheet } from '../kitFrame'
import { SHORTCUT_ROWS } from './rows'
import { closeShortcuts, MORE_BUTTON, useShortcuts } from './sheet'

/**
 * The kit's Shortcuts sheet with the rows the product has (rd-frame 4.6, Designer Spec rd-prod-w2 §12 P20), drawn
 * into the screen it stands in (`holder`: the editor's `.pk-frame`, Start's `.pk-start`). Esc, × or the scrim
 * close it; the focus goes back to the opener if it is still on the page, else to the bar's "…" (the kit's
 * `TopBarView`).
 */
export function ShortcutsHost({ holder }: { holder: string }) {
  const marker = useRef<HTMLSpanElement>(null)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const open = useShortcuts()

  useEffect(() => {
    setRoot(marker.current?.closest<HTMLElement>(holder) ?? null)
  }, [holder])
  // the screen goes: the sheet does not stay open for the next one
  useEffect(() => closeShortcuts, [])

  // the focus goes back once the sheet is gone: its focus scope would keep it inside while it stands
  const back = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (open !== null) return
    back.current?.focus()
    back.current = null
  }, [open])

  const close = () => {
    const opener = open?.opener
    back.current =
      opener?.isConnected === true && opener !== document.body
        ? opener
        : document.querySelector<HTMLElement>(MORE_BUTTON)
    closeShortcuts()
  }

  return (
    <>
      <span ref={marker} hidden />
      {open !== null && root !== null ? (
        <ShortcutsSheet holder={root} onClose={close} rows={SHORTCUT_ROWS} />
      ) : null}
    </>
  )
}
