import { GENERIC_COPY, GENERIC_SHOP, printShops, SHOPS, type Shop } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

const NEW: Shop = { id: "new-print-shop", name: SHOPS.newShop, numbers: GENERIC_SHOP.numbers }

/** PS06: `New print shop` pressed: the row added last and picked, the name in its field all selected, Generic's
 *  numbers (52 fig 7). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 6,
    name: "New print shop",
    start: printShops({ own: [GENERIC_COPY, NEW], picked: NEW.id, forNew: GENERIC_SHOP.id, opening: { name: "all" } }),
  },
]
