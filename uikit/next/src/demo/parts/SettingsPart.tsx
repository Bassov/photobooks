import { SettingsDemo } from "../../settings/demo/SettingsDemo"
import type { Session } from "../session"

/** Settings (Designer spec rd-demo 4.1): rd-settings' page from the session's section, back, site values, hosting and
 *  print shops. Its back button stays its own until X10. */
export function SettingsPart({ s }: { s: Session }) {
  const { section, back, site, hosting, shops } = s.settings
  return <SettingsDemo start={{ section, back, site, hosting, shops }} />
}
