import { createContext, type ReactElement } from "react"

/** What the size button opens (rd-cover C11: Book settings). A demo provides it around the frame; the top bar
 *  stays as it is. `popover` is a React Aria popover (it finds the button as its trigger); `defaultOpen` starts
 *  it open (a scenario). */
export interface SizePopover {
  popover: ReactElement
  defaultOpen?: boolean
}

export const SizePopoverContext = createContext<SizePopover | null>(null)
