import type { SettingsScenario } from "../../scenarios"

/* T10 rd-settings-widths. ST12 (`mockup.png` 5): Hosting in steps (HS01's start) in a window 480 × 800, the `one`
   form: the `Section` select in the list's place, one column at 16, 84, 420 wide. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 12,
    name: "Window 480",
    start: { section: "Hosting", back: "book", hosting: { phase: "none", way: "steps" } },
    window: { width: 480, height: 800 },
  },
]
