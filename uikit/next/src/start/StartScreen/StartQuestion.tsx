import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react"
import { UNSAFE_PortalProvider } from "react-aria"
import { type OverlayTriggerState, OverlayTriggerStateContext } from "react-aria-components"

export interface StartQuestionProps {
  /** Whether the question is asked. */
  open: boolean
  /** Cancel, Esc, or the main button after its own callback: the question goes. */
  onClose: () => void
  /** The `ui/Dialog`. */
  children: ReactNode
}

/** Where a question of Start stands (spec rd-start 2, 3): `ui/Dialog` as it is, its scrim portalled into
 *  Start's root (absolute there, over the whole screen, StartScreen.css) instead of the page's body, and
 *  open while `open` is (a scenario starts with it asked, or the demo asks). Render it inside the root. */
export function StartQuestion({ open, onClose, children }: StartQuestionProps) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  // the root is known once mounted; before the first paint, so a question asked at the start is not drawn twice
  useLayoutEffect(() => {
    setRoot(anchor.current?.closest<HTMLElement>(".pk-start") ?? null)
  }, [])
  const state = useMemo<OverlayTriggerState>(
    () => ({
      isOpen: open,
      setOpen: (next) => {
        if (!next) onClose()
      },
      open: () => undefined,
      close: onClose,
      toggle: onClose,
      // where a pointer opened it: not used by a modal
      point: null,
      setPoint: () => undefined,
    }),
    [open, onClose],
  )
  return (
    <>
      <span ref={anchor} hidden />
      {root ? (
        <UNSAFE_PortalProvider getContainer={() => root}>
          <OverlayTriggerStateContext.Provider value={state}>{children}</OverlayTriggerStateContext.Provider>
        </UNSAFE_PortalProvider>
      ) : null}
    </>
  )
}
