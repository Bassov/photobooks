import { printShops, SHOPS_AT_REST } from "../../demo/shops"
import type { SettingsScenario } from "../../scenarios"

/* T10 rd-settings-widths. ST10 (`mockup.png` 1): Print shops in a window 1024 × 768, the `fluid` form: the page
   16 px from each side, the card takes what is left (344). */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 10, name: "Window 1024", start: printShops(SHOPS_AT_REST), window: { width: 1024, height: 768 } },
]
