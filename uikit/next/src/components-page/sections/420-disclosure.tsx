import { Disclosure } from "../../ui/Disclosure/Disclosure"
import { Section } from "../../ui/Section/Section"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "disclosure",
  title: "Disclosure",
  group: "Feedback",
  row: "Disclosure",
  span: 4,
  note: "Closed, it says what it holds",
}

/** An Adjust row: its label and its value. The Studio draws a slider between them; sliders come with the
 *  fields items, so the row holds the value alone here. */
function Adjust({ label }: { label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 28 }}>
      <span style={{ flex: "0 0 76px", color: "var(--ink-2)", fontWeight: 400 }}>{label}</span>
      <span style={{ marginLeft: "auto", font: "400 12px/1 var(--font-mono)" }}>0</span>
    </div>
  )
}

/* Studio screens/21-kit-feedback.js, "Disclosure" (closed with its summary, open, disabled), one head under the
   pointer, and the panel Section (Studio .k-sec): standing open, and one that closes. */
export default function DisclosureCard() {
  return (
    <>
      <div>
        <Disclosure title="Options" summary="Pages and cover, crop marks, no booklet">
          Pages and cover
        </Disclosure>
        <Disclosure title="Adjust" defaultExpanded tight>
          <Adjust label="Brightness" />
          <Adjust label="Contrast" />
          <Adjust label="Saturation" />
        </Disclosure>
        <Disclosure title="Booklet order" summary="For 8 to 80 pages" isDisabled />
        <Disclosure title="Crop marks" summary="Hover" data-force="hover">
          Crop marks
        </Disclosure>
      </div>
      <div style={{ marginTop: 16 }}>
        <Line>
          <Cell label="Section in a panel; one that closes">
            <div style={{ width: 300, margin: "0 -16px" }}>
              <Section title="Spacing" aside="The grid's margins and gutter">
                <span style={{ fontSize: 12.5, color: "var(--ink-2)", fontWeight: 400 }}>Margins 12 mm, gutter 4 mm</span>
              </Section>
              <Section title="Background" collapsible defaultExpanded={false}>
                <span style={{ fontSize: 12.5, color: "var(--ink-2)", fontWeight: 400 }}>White</span>
              </Section>
            </div>
          </Cell>
        </Line>
      </div>
    </>
  )
}
