import { LIBRARY_ASK } from "../../demo/state"
import type { SettingsScenario } from "../../scenarios"

/* T2 rd-settings-library-site. ST02: Chrome withholds the folder, `Allow access` under the row (`52` fig 1). */
export const scenarios: readonly SettingsScenario[] = [{ nn: 2, name: "Library, Chrome asks again", start: LIBRARY_ASK }]
