import { createContext, type ReactElement } from "react"

/** What the size button opens (rd-cover C11: Book settings). A demo provides it around the frame; the top bar
 *  stays as it is. `popover` is a React Aria popover (it finds the button as its trigger); `defaultOpen` starts
 *  it open (a scenario). */
export interface SizePopover {
  popover: ReactElement
  defaultOpen?: boolean
  /** The size the button reads instead of the top bar's: a demo whose frame was started before the size changed. */
  size?: string
}

export const SizePopoverContext = createContext<SizePopover | null>(null)
