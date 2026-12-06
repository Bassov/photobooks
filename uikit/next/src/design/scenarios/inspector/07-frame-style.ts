import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { StylesStart } from "../../demo/styles"
import type { DesignScenario } from "../../scenarios"

/* D11 rd-design-styles. IN07 A frame style, the list open (Designer spec rd-design 5; hand-off `38`): the hero
   selected with `White mat` whose Mat and Line were changed by hand (6, 0.5, 0; the name stays), the Style list
   open with the tick on White mat and the sample book's own style under `Your own`. */

const start: DesignStart & { styles: StylesStart } = {
  spread: 3,
  views: DEFAULT_VIEWS,
  selected: ["hero"],
  styles: { frames: { hero: { key: "white-mat", look: { mat: 6, line: 0.5, corners: 0 } } }, open: "list" },
}

export const scenarios: readonly DesignScenario[] = [{ nn: 7, name: "A frame style, the list open", start }]
