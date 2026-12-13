import type { CoverScenario } from "../../scenarios"

/* C2 rd-cover-screen (Designer spec rd-cover 5, 4.1): the Cover screen at rest, 110 pages (CV01); the spine at 32 mm
   (CV04, Studio `11c`); a narrow and a short window (CV20, CV21), where the faces shrink. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 1, name: "Cover", start: { view: "cover" } },
  { nn: 4, name: "120 pages", start: { view: "cover", pages: 120 } },
  { nn: 20, name: "Window 1024", start: { view: "cover", window: { width: 1024, height: 768 } } },
  { nn: 21, name: "Short window", start: { view: "cover", window: { width: 1280, height: 720 } } },
]
