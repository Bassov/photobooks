import { ListBoxItem as AriaListBoxItem } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { ListBoxRule } from "../../ui/ListBox/ListBox"
import { measure, type Orientation, PAGE_SIZES, type PageSize } from "../demo/settings"
import "./SizeList.css"

/** One size: its name, its measure at the right (the way the book is turned), the tick when current. */
function SizeRow({ size, orientation }: { size: PageSize; orientation: Orientation }) {
  return (
    <AriaListBoxItem id={size.id} textValue={size.name} className="pk-list-row pk-sizelist-row">
      {({ isSelected }) => (
        <>
          <span className="pk-list-text">{size.name}</span>
          {size.mm ? <span className="pk-sizelist-measure">{measure(size.mm, orientation)}</span> : null}
          {isSelected ? <Icon name="tick" className="pk-list-tick" /> : null}
        </>
      )}
    </AriaListBoxItem>
  )
}

/** The rows of `Page size`'s list (Studio kit.css `.k-menu.is-measures`, `36` figure 1; Designer spec rd-cover 3,
 *  4.7): A6 to Square 30, each with its measure at the right in 12 px `--ink-2`, written the way the book is
 *  turned (`29.7 × 21 cm` when landscape), a rule, `Custom`; the tick on the current one. Children of the kit's
 *  `Select`; its list is 232 wide (`SizeList.css`). */
export function SizeList({ orientation }: { orientation: Orientation }) {
  const named = PAGE_SIZES.filter((s) => s.mm)
  const rest = PAGE_SIZES.filter((s) => !s.mm)
  return (
    <>
      {named.map((s) => (
        <SizeRow key={s.id} size={s} orientation={orientation} />
      ))}
      <ListBoxRule />
      {rest.map((s) => (
        <SizeRow key={s.id} size={s} orientation={orientation} />
      ))}
    </>
  )
}
