import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* Round 60, M196 (Designer parity p3): FS01 with a print shop the user named at length (rd-settings names shops;
   57 characters, about 314 px): the facts line keeps 16 clear to each edge of the book's side, the shop's name is
   cut with an ellipsis and carries the whole name as its tooltip; the book stays where FS01 has it. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 11,
    name: "Long shop name",
    start: { ...AT_REST, shop: "Lindqvist & Søderberg Fine Art Book Printers of Gothenburg" },
  },
]
