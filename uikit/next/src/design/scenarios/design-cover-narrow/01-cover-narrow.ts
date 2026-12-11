import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D21 rd-design-cover-narrow (Designer spec rd-design 4.9, 4.10 "Narrow and short", 5 `design-cover-narrow`):
   DV01 The Cover in Design: rd-cover's Cover screen, its bar and full tray, no inspector, no Design tools, the
     switch reading Design; its arrow pages on to the front endpaper;
   DV02 The Endpaper in Design: rd-cover's Front endpaper screen, the same; its arrows page to the Cover and pages 1–2;
   DV03 On to a spread: pages 1–2 after the front endpaper, Design with its inspector, the first frame selected (the
     sample book's pages 1–2 have no photo frame: the title's text frame, `text-1`);
   DV04 1024 wide, DV05 880 wide: pages 7–8 with the hero selected in a window of that width (768 tall): the
     inspector 300, the spread fitted to the table, the Design bar inside it. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "The Cover in Design", start: { spread: 3, views: DEFAULT_VIEWS, on: "cover" } },
  { nn: 2, name: "The Endpaper in Design", start: { spread: 3, views: DEFAULT_VIEWS, on: "front" } },
  { nn: 3, name: "On to a spread", start: { spread: 0, views: DEFAULT_VIEWS, selected: ["text-1"] } },
  {
    nn: 4,
    name: "1024 wide",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], window: { width: 1024, height: 768 } },
  },
  {
    nn: 5,
    name: "880 wide",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], window: { width: 880, height: 768 } },
  },
]
