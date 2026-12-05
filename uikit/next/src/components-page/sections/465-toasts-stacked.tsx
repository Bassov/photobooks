import { useRef, useState } from "react"
import { Button } from "../../ui/Button/Button"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

/** No side row: it follows Photo tiles, at the end of Feedback (rd-foundation-1 section 4). */
export const card: CardMeta = {
  id: "toasts-stacked",
  title: "Toasts, several at once",
  group: "Feedback",
  span: 6,
  note: "Three at most, the newest lowest. A fourth waits its turn",
}

/** The three sample toasts of the Studio's 19b, standing in a column on paper. */
function sample(): ToastQueue {
  const q = new ToastQueue({ timeout: Infinity })
  q.add({
    text: "Polka lost the library folder",
    mark: "triangle",
    more: "Your changes are kept in this window until you allow access again.",
    action: { label: "Allow access" },
    key: "library-folder",
  })
  q.add({ text: "Pages 9–10 deleted", action: { label: "Undo" } })
  q.add({ text: "Spread duplicated" })
  return q
}

/* Studio screens/19b-kit-links.js, "Toasts, several at once"; under it the window's own region, to try the
   queue (rd-foundation-1 section 3): plain toasts leave after 4 s, the same toast again adds no row, a second
   Undo takes the first one's place. */
export default function ToastsStacked() {
  const [still] = useState(sample)
  const [live] = useState(() => new ToastQueue())
  const n = useRef(0)
  const pages = useRef(9)
  return (
    <>
      <div
        style={{
          background: "var(--paper)",
          borderRadius: 8,
          display: "flex",
          justifyContent: "center",
          padding: "22px 18px",
        }}
      >
        <ToastRegion queue={still} isStatic />
      </div>
      <div style={{ marginTop: 16 }}>
        <Line>
          <Cell label="A new toast each time">
            <Button size={28} onPress={() => live.add({ text: `Spread ${++n.current} duplicated` })}>
              Duplicate a spread
            </Button>
          </Cell>
          <Cell label="The same toast again">
            <Button size={28} onPress={() => live.add({ text: "Link copied", mark: "tick" })}>
              Copy the link
            </Button>
          </Cell>
          <Cell label="A toast with Undo">
            <Button
              size={28}
              onPress={() => {
                const p = pages.current
                pages.current += 2
                live.add({ text: `Pages ${p}–${p + 1} deleted`, action: { label: "Undo" } })
              }}
            >
              Delete pages
            </Button>
          </Cell>
        </Line>
      </div>
      <ToastRegion queue={live} />
    </>
  )
}
