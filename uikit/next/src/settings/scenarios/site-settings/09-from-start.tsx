import { FROM_START } from "../../demo/state"
import type { SettingsScenario } from "../../scenarios"

/* T1 rd-settings-page. ST09: Library opened from Start, the back button reads `Books` (hand-off 4.1). */
export const scenarios: readonly SettingsScenario[] = [{ nn: 9, name: "From Start", start: FROM_START }]
