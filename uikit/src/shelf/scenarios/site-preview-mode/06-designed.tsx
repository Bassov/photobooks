import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV06 (Designer spec rd-demo-1 4.6, 5; accepted `57b`; R2 of Designer Spec rd-demo-book 4): Preview reading the
   edited book at view 4, pages 7–8 after a visit to Design (one edit: `MADE_SAMPLE`): Hairline, the book's own style
   turned 4°, the Title and Body, master A's number 7; the other spreads as the book has them. */
export const name = "A spread made in Design"

export function Demo() {
  return <PreviewFrame start={{ view: 4 }} designed />
}
