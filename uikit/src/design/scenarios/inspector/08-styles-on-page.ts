import { BUILT_IN_STYLES } from "../../demo/limits"
import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { FrameStyle, StylesStart } from "../../demo/styles"
import type { DesignScenario } from "../../scenarios"

/* D11 rd-design-styles. IN08 The built-in styles on the page (Designer spec rd-design 4.10, 5; mockup.html): pages
   7–8 at Fit as Arrange shows them (`arranged`) with nothing selected, the hero in `White mat` (Mat 3 mm), the two small photos in `Hairline` (Line
   0.3 mm) and `Soft corners` (Corners 4 mm): at Fit 1 mm is 1.886 px, so the mat is 5.66 px, the radius 7.54 px. */

const built = (id: string): FrameStyle => ({
  key: id,
  look: BUILT_IN_STYLES.find((s) => s.id === id)?.look ?? { mat: 0, line: 0, corners: 0 },
})

const start: DesignStart & { styles: StylesStart } = {
  spread: 3,
  arranged: true,
  views: DEFAULT_VIEWS,
  styles: { frames: { hero: built("white-mat"), s1: built("hairline"), s2: built("soft-corners") } },
}

export const scenarios: readonly DesignScenario[] = [{ nn: 8, name: "The built-in styles on the page", start }]
