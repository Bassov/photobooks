import type { OverlayTriggerState } from 'react-aria-components'

/** The open state React Aria's dialog reads from its trigger, held by the host (`Change photo folder…` asks
 *  first): open, close, toggle and set all land on `setOpen`. */
export function askState(
  isOpen: boolean,
  setOpen: (open: boolean) => void,
): OverlayTriggerState {
  return {
    isOpen,
    setOpen,
    open: () => {
      setOpen(true)
    },
    close: () => {
      setOpen(false)
    },
    toggle: () => {
      setOpen(!isOpen)
    },
    // a modal dialog stands in the middle, at no point of the trigger
    point: null,
    setPoint: () => undefined,
  }
}
