import { CHANGE_FOLDER } from "../../demo/state"
import type { SettingsScenario } from "../../scenarios"

/* T3 rd-settings-change-folder. ST05: rd-start's question before the library folder is changed (`01e`). */
export const scenarios: readonly SettingsScenario[] = [{ nn: 5, name: "Change folder", start: CHANGE_FOLDER }]
