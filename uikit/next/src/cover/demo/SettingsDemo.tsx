import { useMemo, useState } from "react"
import { BookDemo } from "../../book/demo/BookDemo"
import { bookOf, FOCUS } from "../../book/demo/book"
import { SizePopoverContext } from "../../frame/SizeButton/sizePopover"
import { BookSettings } from "../BookSettings/BookSettings"
import type { WrongSides } from "../BookSettings/SizeGroup"
import { type BookSettingsValue, REST, sizeWords } from "./settings"

/** A Book settings scenario (feature `book-settings`): the values the popover starts with (the sample book's at
 *  rest when not given; the shop's warnings follow from them), whether it starts open, with `Page size`'s or
 *  `Print shop`'s list open, or with a wrong number in W or H. */
export interface SettingsStart {
  value?: Partial<BookSettingsValue>
  open?: boolean
  sizeListOpen?: boolean
  shopListOpen?: boolean
  wrong?: WrongSides
}

/** rd-book's whole book in Arrange (Studio `12`) with Book settings as the size button's popover; the values are
 *  the demo's and stay while the popover closes and opens again. The top bar's size follows W × H (in cm). */
export function SettingsDemo({ start }: { start: SettingsStart }) {
  const [value, setValue] = useState<BookSettingsValue>(() => ({ ...REST, ...start.value }))
  const size = sizeWords(value.w, value.h)
  const book = useMemo(() => ({ ...bookOf(start.value?.pages ?? REST.pages), size }), [start.value?.pages, size])
  const pop = useMemo(
    () => ({
      popover: (
        <BookSettings
          value={value}
          onChange={setValue}
          sizeListOpen={start.sizeListOpen}
          shopListOpen={start.shopListOpen}
          wrong={start.wrong}
        />
      ),
      defaultOpen: start.open,
    }),
    [value, start.open, start.sizeListOpen, start.shopListOpen, start.wrong],
  )
  return (
    <SizePopoverContext.Provider value={pop}>
      <BookDemo start={{ mode: "arrange", view: "book", spread: FOCUS, book }} />
    </SizePopoverContext.Provider>
  )
}
