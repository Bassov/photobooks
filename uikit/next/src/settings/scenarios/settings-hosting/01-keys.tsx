import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK01: not connected, the keys typed by hand: five placeholders, `Connect` off, the card. */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 1, name: "Not connected, the keys", start: { section: "Hosting", back: "book", hosting: { phase: "none", way: "keys" } } },
]
