import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV04 (spec rd-shelf 4.4, 4.7, 5, `58` fig 4): PV03 in full screen, shown without asking the browser: the last
   command reads `Exit full screen`, the bar up until the pointer first moves. */
export const name = "Full screen"
export function Demo() {
  return <PreviewFrame start={{ view: 2, full: "on" }} />
}
