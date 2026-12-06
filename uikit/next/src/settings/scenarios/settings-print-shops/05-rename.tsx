import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS05: the name in its field, the caret at the end (hand-off 4.7). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 5, name: "Rename", start: printShops({ ...SHOPS_AT_REST, opening: { name: "end" } }) },
]
