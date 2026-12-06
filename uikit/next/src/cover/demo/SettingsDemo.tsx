import { useMemo, useState } from "react"
import { BookDemo } from "../../book/demo/BookDemo"
import { bookOf, FOCUS } from "../../book/demo/book"
import { SizePopoverContext } from "../../frame/SizeButton/sizePopover"
import { BookSettings } from "../BookSettings/BookSettings"
import { type BookSettingsValue, REST, type ShopWarning } from "./settings"

/** A Book settings scenario (feature `book-settings`): the values the popover starts with (the sample book's at
 *  rest when not given), the shop's warnings, the top bar's size words, and whether it starts open. */
export interface SettingsStart {
  value?: Partial<BookSettingsValue>
  warnings?: readonly ShopWarning[]
  /** The top bar's size ("15 × 23 cm"); the sample book's when not given. */
  size?: string
  open?: boolean
}

/** rd-book's whole book in Arrange (Studio `12`) with Book settings as the size button's popover; the values are
 *  the demo's and stay while the popover closes and opens again. */
export function SettingsDemo({ start }: { start: SettingsStart }) {
  const [value, setValue] = useState<BookSettingsValue>(() => ({ ...REST, ...start.value }))
  const book = useMemo(() => {
    const b = bookOf(start.value?.pages ?? REST.pages)
    return start.size ? { ...b, size: start.size } : b
  }, [start.value?.pages, start.size])
  const pop = useMemo(
    () => ({
      popover: <BookSettings value={value} onChange={setValue} warnings={start.warnings} />,
      defaultOpen: start.open,
    }),
    [value, start.warnings, start.open],
  )
  return (
    <SizePopoverContext.Provider value={pop}>
      <BookDemo start={{ mode: "arrange", view: "book", spread: FOCUS, book }} />
    </SizePopoverContext.Provider>
  )
}
