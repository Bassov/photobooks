import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS03: two wrong fields, `Largest page side` 90 under the smallest 100 and `Most` 201 (14g); the row at the
 *  left keeps the last right numbers. */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 3, name: "Wrong values", start: printShops({ ...SHOPS_AT_REST, opening: { wrong: { largest: 90, most: 201 } } }) },
]
