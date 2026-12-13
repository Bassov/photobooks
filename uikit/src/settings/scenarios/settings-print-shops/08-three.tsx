import { GENERIC_COPY, GENERIC_SHOP, LULU_SHOP, printShops, type Shop } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

const LULU_COPY: Shop = {
  id: "lulu-copy",
  name: "Lulu Photo book copy",
  numbers: { ...LULU_SHOP.numbers, bleed: 5, safe: 15 },
}
const GENERIC_COPY_2: Shop = {
  id: "generic-copy-2",
  name: "Generic copy 2",
  numbers: { ...GENERIC_COPY.numbers, most: 160 },
}

/** PS08: three of one's own, the second picked (hand-off 8; rows as 14). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 8,
    name: "Three of your own",
    start: printShops({
      own: [GENERIC_COPY, LULU_COPY, GENERIC_COPY_2],
      picked: LULU_COPY.id,
      forNew: GENERIC_SHOP.id,
    }),
  },
]
