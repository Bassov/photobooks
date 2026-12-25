import { memo, useLayoutEffect, useRef, useState } from "react"
import { Dialog as AriaDialog } from "react-aria-components"
import { FloatingPopover } from "../../ui/Popover/Popover"
import type { BookSettingsValue } from "../settings"
import type { Shop } from "../shop"
import { NumbersGroup } from "./NumbersGroup"
import { PagesGroup, type PagesRange } from "./PagesGroup"
import { PrintGroup } from "./PrintGroup"
import { sameButNumbers } from "./sameButNumbers"
import { SizeGroup, type WrongSides } from "./SizeGroup"
import "./BookSettings.css"

/** The popover stands this far under the size button (Studio `12`: the button's bottom + 8). */
const GAP = 8

// a page-number change draws Page numbers alone
const Size = memo(SizeGroup, sameButNumbers)
const Pages = memo(PagesGroup, sameButNumbers)
const Print = memo(PrintGroup, sameButNumbers)

export interface BookSettingsViewProps {
  value: BookSettingsValue
  /** Every change applies at once (spec 4.7: no Save). */
  onChange: (next: BookSettingsValue) => void
  /** The library's print shops, in the list's order (`Built in`, then `Your own`); an empty library: none listed. */
  shops: readonly Shop[]
  /** The Pages stepper's range; by default the kit's (20 to 120 in twos). */
  pages?: PagesRange
  /** Fewer pages: the count before and after (the stage says the kit's "Pages taken away" sentence). */
  pagesTaken?: (from: number, to: number) => void
  /** A scenario: `Page size`'s list starts open (BS03). */
  sizeListOpen?: boolean
  /** A scenario: `Print shop`'s list starts open (BS09). */
  shopListOpen?: boolean
  /** A scenario: W or H starts holding a wrong number (BS04). */
  wrong?: WrongSides
  /** The popover was open before the stage drew the book again (more or fewer pages): it stands at once, with no
   *  fade, and the focus goes back to the Pages field. */
  again?: boolean
}

/** Book settings (Studio kit.css `.k-pop`, `.k-grp`, `.k-sec-h`, `.k-r`; `12-book-settings.js`; Designer spec
 *  rd-cover 3, 4.7): a popover 348 wide from the top bar's size button, 8 px under it, left edges in line. Four
 *  groups, a hairline above each but the first: Size (Page size, Orientation, W × H), Pages (the stepper with the
 *  shop's range, Endpapers), Page numbers (Show, Position, Start at, Format, Skip first page), Print (Print shop,
 *  its line, its warnings, Cover material, Lamination). On opening the focus is on `Page size`; Tab runs top to
 *  bottom; Esc or a click outside closes it. In a short window it is the window's height less its top and 8 px,
 *  and scrolls inside. Render it as the size button's popover (`SizePopoverContext`). The shops, the Pages range
 *  and what fewer pages tells are props (rd-prod-w5 KC4). */
export function BookSettingsView({
  value: v,
  onChange,
  shops,
  pages,
  pagesTaken,
  sizeListOpen,
  shopListOpen,
  wrong,
  again,
}: BookSettingsViewProps) {
  const latest = useRef({ v, onChange })
  useLayoutEffect(() => {
    latest.current = { v, onChange }
  })
  // Size, Pages and Print never write the page numbers: a change of theirs keeps the book's latest ones (theirs may
  // be from a render they were left out of, the numbers being all that changed since)
  const [change] = useState(() => (next: BookSettingsValue) => {
    latest.current.onChange({ ...next, numbers: latest.current.v.numbers })
  })
  return (
    <FloatingPopover
      className={again ? "pk-pop pk-bs pk-bs-again" : "pk-pop pk-bs"}
      placement="bottom start"
      offset={GAP}
    >
      <AriaDialog className="pk-pop-dialog pk-bs-dialog" aria-label="Book settings">
        <Size value={v} onChange={change} listOpen={sizeListOpen} wrong={wrong} focusFirst={!again} />
        {/* the Pages field is the only control that draws the book again (the stepper's buttons give React Aria's
            focus to it): it takes the focus back */}
        <Pages value={v} onChange={change} shops={shops} pages={pages} pagesTaken={pagesTaken} autoFocus={again} />
        <NumbersGroup value={v} onChange={onChange} />
        <Print value={v} onChange={change} shops={shops} listOpen={shopListOpen} />
      </AriaDialog>
    </FloatingPopover>
  )
}

/** Whether the focus is in Book settings (the popover is open and in use), for `again`. */
export const focusInside = () => document.activeElement?.closest(".pk-bs") != null
