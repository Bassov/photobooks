import type { PhotoStart } from "../../demo/inspector"
import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D21 rd-design-cover-narrow (Designer spec rd-design 4.10, 5 `inspector`):
   IN12 Hidden with I: pages 7–8 with the hero selected and the inspector's slot closed by `I`: the table takes the
     window's width; `I` opens it again;
   IN13 A short window: IN06's panel (the book's low photo 87 on pages 107–108, Adjust opened) in a 1024 × 768
     window: its header stays while its sections scroll inside the slot. */
const short: DesignStart & { photo: PhotoStart } = {
  spread: 53,
  views: DEFAULT_VIEWS,
  selected: ["frame-1"],
  window: { width: 1024, height: 768 },
  photo: { adjust: { Brightness: 12, Contrast: 0, Saturation: -8 } },
}

export const scenarios: readonly DesignScenario[] = [
  { nn: 12, name: "Hidden with I", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], inspectorHidden: true } },
  { nn: 13, name: "A short window", start: short },
]
