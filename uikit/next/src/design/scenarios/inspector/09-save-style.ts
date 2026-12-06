import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { StylesStart } from "../../demo/styles"
import type { DesignScenario } from "../../scenarios"

/* D11 rd-design-styles. IN09 Save as a style (Designer spec rd-design 4.10, 5; mockup.html): the hero in `White mat`
   and `Save as a style…` chosen: the dialog holds `White mat 2`, selected. */

const start: DesignStart & { styles: StylesStart } = {
  spread: 3,
  views: DEFAULT_VIEWS,
  selected: ["hero"],
  styles: { frames: { hero: { key: "white-mat", look: { mat: 3, line: 0, corners: 0 } } }, open: "dialog" },
}

export const scenarios: readonly DesignScenario[] = [{ nn: 9, name: "Save as a style", start }]
