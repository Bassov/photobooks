import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N1 rd-finish-sheet. IP02 (Designer spec rd-finish 5, screen 13; the old kit's Options): `“Thailand, summer 2026”
   goes to photos.example.com`, `Publish`. */
export const scenarios: readonly FinishScenario[] = [{ nn: 2, name: "At rest", start: AT_REST }]
