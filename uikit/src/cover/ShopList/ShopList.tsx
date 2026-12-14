import { ListBoxItem as AriaListBoxItem } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { ListBoxSection } from "../../ui/ListBox/ListBox"
import type { Shop } from "../shop"
import "./ShopList.css"

/** One shop: its name, the tick when it is the book's. */
function ShopRow({ shop }: { shop: Shop }) {
  return (
    <AriaListBoxItem id={shop.id} textValue={shop.name} className="pk-list-row pk-shoplist-row">
      {({ isSelected }) => (
        <>
          <span className="pk-list-text">{shop.name}</span>
          {isSelected ? <Icon name="tick" className="pk-list-tick" /> : null}
        </>
      )}
    </AriaListBoxItem>
  )
}

/** The rows of `Print shop`'s list (Studio kit.css `.k-menu.is-measures`, `.k-mh`; `36` figure 6; hand-off 4.7;
 *  Designer spec rd-cover 3): the heading `Built in` and the built-in shops, then `Your own` and the shops made in
 *  Settings; a heading with no shops under it is not drawn. The tick on the book's. No link to Settings (hand-off
 *  7). Children of the kit's `Select`; its list is 232 wide (`ShopList.css`). The shops are the library's, by props
 *  (rd-prod-w5 KC4). */
export function ShopList({ shops }: { shops: readonly Shop[] }) {
  const built = shops.filter((s) => !s.own)
  const own = shops.filter((s) => s.own)
  return (
    <>
      {built.length > 0 ? (
        <ListBoxSection title="Built in">
          {built.map((s) => (
            <ShopRow key={s.id} shop={s} />
          ))}
        </ListBoxSection>
      ) : null}
      {own.length > 0 ? (
        <ListBoxSection title="Your own">
          {own.map((s) => (
            <ShopRow key={s.id} shop={s} />
          ))}
        </ListBoxSection>
      ) : null}
    </>
  )
}
