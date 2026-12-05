import { FrameDemo } from "../../demo/FrameDemo"

/* A14 (spec 5, hand-off `05b`): A03 with the zoom item's menu open; the view at fit (86 %), Fit spread ticked. */
export const name = "Zoom menu"

export function Demo() {
  return <FrameDemo start={{ mode: "design", view: "spread" }} zoomMenuOpen />
}
