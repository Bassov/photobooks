import { useState } from 'react'
import { type ShopOpening, ShopList } from '../../kitSettings'
import { ShopCardHost } from '../ShopCardHost'
import {
  createShop,
  duplicateShop,
  pickForNew,
  useShopLists,
} from '../shopModel'

/** Print shops' column (Designer Spec rd-prod-w7 §6 P44a, P44b; kit `settings-print-shops`): `For new books`, the
 *  built-in shops with `Duplicate`, the shops of one's own or the none line, `New print shop`; the picked shop's
 *  card beside it. Picking another shop or section drops a number typed and not kept (the card goes). */
export function Shops() {
  const { builtIn, own, forNew } = useShopLists()
  // the picked shop and how its card opens (a new shop: its name in hand), as the kit's demo holds them
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [opening, setOpening] = useState<ShopOpening>({})
  const pick = (id: string | null, how: ShopOpening = {}) => {
    setPickedId(id)
    setOpening(how)
  }
  // the picked one, else the first of one's own (the kit's list at rest)
  const picked = own.find((s) => s.id === pickedId) ?? own[0] ?? null
  return (
    <>
      <ShopList
        builtIn={builtIn}
        own={own}
        picked={picked}
        forNew={forNew}
        onPick={(id) => {
          pick(id)
        }}
        onPickForNew={pickForNew}
        onDuplicate={(shop) => {
          pick(duplicateShop(shop.id))
        }}
        onCreate={() => {
          pick(createShop(), { name: 'all' })
        }}
      />
      {picked ? (
        <ShopCardHost
          key={picked.id}
          shop={picked}
          own={own}
          forNew={forNew}
          opening={opening}
          onPick={(id) => {
            pick(id)
          }}
        />
      ) : null}
    </>
  )
}
