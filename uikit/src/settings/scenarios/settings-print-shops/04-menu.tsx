import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS04: the card's "…" open: Rename, Duplicate, a rule, Delete… (52 fig 5). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 4, name: "The card's menu", start: printShops({ ...SHOPS_AT_REST, opening: { menu: true } }) },
]
