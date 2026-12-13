import type { Ref } from "react"
import { Button } from "react-aria-components"
import type { Master } from "../demo/masters"
import "./MasterTagButton.css"

export interface MasterTagButtonProps {
  /** The spread's master; undefined for none (`None`). */
  master?: Master
  /** The spread's pages, for the name: `7–8`. */
  pages: string
  /** A scenario's forced state (TG02): drawn as under the pointer or with the keyboard's focus. */
  look?: "hover" | "focus"
  /** The demo's count of the spread's changed items, and of the items it keeps as its own (TG06). */
  changed?: number
  own?: number
  ref?: Ref<HTMLButtonElement>
}

/** A spread's master in its label row in Design (Studio kit.css `.k-mtag`; rd-masters Spec 3, hand-off 4.2): the
 *  master's letter, or `None`. Out of the Tab order (the book is one Tab stop; `TagMenu` takes Tab from the spread
 *  to its tag). Named `Master of pages 7–8: A Default` (`…: none`). A React Aria button, so `MenuTrigger` opens its
 *  menu on a click, Enter, Space or ↓. */
export function MasterTagButton({ master, pages, look, changed, own, ref }: MasterTagButtonProps) {
  return (
    <Button
      ref={ref}
      className="pk-mtag"
      excludeFromTabOrder
      data-none={master ? undefined : ""}
      data-force={look}
      data-changed={changed === undefined ? undefined : changed}
      data-own={own === undefined ? undefined : own}
      aria-label={`Master of pages ${pages}: ${master ? `${master.letter} ${master.name}` : "none"}`}
    >
      {master ? master.letter : "None"}
    </Button>
  )
}
