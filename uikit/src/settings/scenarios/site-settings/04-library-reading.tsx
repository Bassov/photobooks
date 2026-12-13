import { LIBRARY_READING } from "../../demo/state"
import type { SettingsScenario } from "../../scenarios"

/* T2 rd-settings-library-site. ST04: two skeleton lines, then the values (spec 4.3). */
export const scenarios: readonly SettingsScenario[] = [{ nn: 4, name: "Library, being read", start: LIBRARY_READING }]
