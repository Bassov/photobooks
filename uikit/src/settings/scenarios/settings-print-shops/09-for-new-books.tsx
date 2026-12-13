import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS09: `For new books` open, its two headings (hand-off 4.7). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 9, name: "For new books", start: printShops({ ...SHOPS_AT_REST, forNewOpen: true }) },
]
