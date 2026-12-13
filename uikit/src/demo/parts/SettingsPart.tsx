import { SettingsDemo } from "../../settings/demo/SettingsDemo"
import type { Session } from "../session"

/** Settings (Designer spec rd-demo 4.1, 4.5 X10): rd-settings' page from the session's section, back, site values,
 *  hosting, print shops and library folder; what it keeps and its back are the walk's (`keepSettings`,
 *  `backFromSettings`). */
export function SettingsPart({ s }: { s: Session }) {
  const { section, back, site, hosting, shops } = s.settings
  return <SettingsDemo start={{ section, back, site, hosting, shops, folder: s.library ?? undefined }} />
}
