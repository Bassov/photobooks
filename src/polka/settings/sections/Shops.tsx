import { useState } from 'react'
import { ShopList } from '../../kitSettings'
import {
  createShop,
  duplicateShop,
  pickForNew,
  useShopLists,
} from '../shopModel'

/** Print shops' column (Designer Spec rd-prod-w7 §6 P44a, kit `settings-print-shops`): `For new books`, the
 *  built-in shops with `Duplicate`, the shops of one's own or the none line, `New print shop`. The picked shop's
 *  card is P44b's: until then the list stands alone. */
export function Shops() {
  const { builtIn, own, forNew } = useShopLists()
  const [pickedId, setPickedId] = useState<string | null>(null)
  // the picked one, else the first of one's own (the kit's list at rest)
  const picked = own.find((s) => s.id === pickedId) ?? own[0] ?? null
  return (
    <ShopList
      builtIn={builtIn}
      own={own}
      picked={picked}
      forNew={forNew}
      onPick={setPickedId}
      onPickForNew={pickForNew}
      onDuplicate={(shop) => {
        setPickedId(duplicateShop(shop.id))
      }}
      onCreate={() => {
        setPickedId(createShop())
      }}
    />
  )
}
