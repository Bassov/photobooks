import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS01: `Generic copy` picked, its card (14). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 1, name: "A shop of your own", start: printShops(SHOPS_AT_REST) },
]
