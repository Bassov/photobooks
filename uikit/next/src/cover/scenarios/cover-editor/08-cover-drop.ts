import type { CoverScenario } from "../../scenarios"

/** C8 `rd-cover-drop`: a tray photo (salt-water 38) carried, held still over the front, which takes the yellow
 *  outline; the status line says where it goes (Designer spec rd-cover 3 "Front as a target", 4.2, 5 CV08). */
export const scenarios: readonly CoverScenario[] = [
  { nn: 8, name: "Photo carried to the front", start: { view: "cover", carry: true } },
]
