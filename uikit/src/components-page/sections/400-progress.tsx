import { Busy, ProgressRow } from "../../ui/ProgressRow/ProgressRow"
import type { CardMeta } from "../sections"

export const card: CardMeta = {
  id: "progress",
  title: "Progress",
  group: "Feedback",
  row: "Progress",
  span: 5,
  note: "A count and the file in hand",
}

/* Studio screens/21-kit-feedback.js, "Progress": the four states of a row, then a wait without a line. */
export default function Progress() {
  return (
    <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
      <ProgressRow label="Reading photos" value={61} count="23 of 38" file="IMG_4844.jpg" />
      <ProgressRow state="wait" label="Looking through Thailand 2026…" />
      <ProgressRow state="done" label="PDF saved" count="26 pages, 48 MB" />
      <ProgressRow
        state="fail"
        label="The folder stopped answering at page 14"
        value={54}
        action={{ label: "Try again", onAction: () => {} }}
      />
      <Busy>Checking photos.example.com…</Busy>
    </div>
  )
}
