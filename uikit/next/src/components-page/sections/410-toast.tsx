import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { Toast } from "../../ui/Toast/Toast"
import type { CardMeta } from "../sections"
import { Cell, Matrix } from "../specimens"

export const card: CardMeta = {
  id: "toast",
  title: "Toast and status line",
  group: "Feedback",
  row: "Toast and status",
  span: 7,
  note: "A toast leaves by itself after 4 s; one with an action stays until it is answered",
}

/** The paper well toasts stand in on a card (Studio kit.css .ks-well). */
const WELL = {
  background: "var(--paper)",
  borderRadius: 8,
  padding: 18,
  display: "flex",
  alignItems: "flex-start",
  gap: 18,
  flexWrap: "wrap",
} as const

const nothing = () => {}

/* Studio screens/21-kit-feedback.js, "Toast and status line"; the action under the pointer as rd-foundation-1
   section 2 (underline 1 px to 2 px; focus ring yellow on ink). The status line has no action (rd-frame 4.1). */
export default function ToastCard() {
  return (
    <>
      <div style={WELL}>
        <Toast text="Spread duplicated" />
        <Toast text="Link copied" mark="tick" />
        <Toast text="Photo removed from the frame" action={{ label: "Undo", onAction: nothing }} />
        <Toast
          text="Polka lost the library folder"
          mark="triangle"
          more="Your changes are kept in this window until you allow access again."
          action={{ label: "Allow access", onAction: nothing }}
        />
        <Cell label="Status line, on the table">
          <StatusLine>
            Vertical guide at <b>62.6 mm</b> on the left page
          </StatusLine>
        </Cell>
      </div>
      <div style={{ marginTop: 16 }}>
        <Matrix
          first={130}
          heads={["Default", "Hover", "Focus from the keyboard"]}
          rows={[
            [
              "Action in a toast",
              ...[undefined, "hover", "focus"].map((force) => (
                <Toast key={force ?? "rest"} text="Removed" action={{ label: "Undo", onAction: nothing, force }} />
              )),
            ],
          ]}
        />
      </div>
    </>
  )
}
