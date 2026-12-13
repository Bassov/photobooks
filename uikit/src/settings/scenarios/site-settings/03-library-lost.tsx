import { LIBRARY_LOST } from "../../demo/state"
import type { SettingsScenario } from "../../scenarios"

/* T2 rd-settings-library-site. ST03: the folder is not found (hand-off 4.2, words). */
export const scenarios: readonly SettingsScenario[] = [{ nn: 3, name: "Library, folder not found", start: LIBRARY_LOST }]
