import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV06 (Designer spec rd-demo-1 4.6, 5; accepted `57b`): Preview reading the edited book at view 4, pages 7–8 as
   Design left them: Hairline, the book's own style turned 4°, Soft corners, the Title and Body, two running heads and
   the number 7; the empty frame is not printed, and the engine's own page numbers stay on the other pages. */
export const name = "A spread made in Design"

export function Demo() {
  return <PreviewFrame start={{ view: 4 }} />
}
