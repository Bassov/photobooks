import { GENERIC_SHOP, printShops } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS02: none of one's own: the line, no card (52 fig 4). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 2, name: "None of your own", start: printShops({ own: [], picked: null, forNew: GENERIC_SHOP.id }) },
]
