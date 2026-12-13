import type { CoverScenario } from "../../scenarios"

/** C13: the stepper at its most with the endpapers off, their photo kept for the return (Studio `36` figure 3);
 *  fewer pages took the last two spreads as the scenario opened, the toast with `Undo` standing (Designer spec
 *  rd-cover 4.7); page numbers off, the four rows off with their values (`36` figure 4). */
export const scenarios: readonly CoverScenario[] = [
  {
    nn: 5,
    name: "120 pages, endpapers off",
    settings: { open: true, value: { pages: 120, endpapers: false }, endpaperPhoto: true },
  },
  { nn: 6, name: "Pages taken away", settings: { open: true, value: { pages: 106 }, from: 110 } },
  {
    nn: 7,
    name: "Page numbers off",
    settings: {
      open: true,
      value: { numbers: { show: false, position: "outer", start: 1, format: "arabic", skipFirst: true } },
    },
  },
]
