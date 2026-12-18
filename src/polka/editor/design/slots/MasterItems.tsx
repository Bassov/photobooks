import { GuideItems } from '../../masters/items/GuideItems'
import { ItemsLayer } from '../../masters/items/ItemsLayer'

/** `Layers`' `masters` slot (Spec rd-prod-w4 §5, §8 P33a, P33c): a master's items and guides on the spread. The
 *  guides' press is taken before the items' (both capture on the table): `GuideItems` comes first. */
export function MasterItems() {
  return (
    <>
      <GuideItems />
      <ItemsLayer />
    </>
  )
}
