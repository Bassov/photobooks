import { GENERIC_COPY, printShops } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/** PS07: Delete…'s question; new books start with the shop, so the second sentence is there (52 fig 6). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 7,
    name: "Delete",
    start: printShops({ own: [GENERIC_COPY], picked: GENERIC_COPY.id, forNew: GENERIC_COPY.id, opening: { asking: true } }),
  },
]
