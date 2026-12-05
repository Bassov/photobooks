import { DialogTrigger } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Dialog, DialogField, DialogSpecimen } from "../../ui/Dialog/Dialog"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "dialogs",
  title: "Dialogs",
  group: "Overlays",
  row: "Dialogs",
  span: 9,
  note: "For a question that cannot wait. 400 wide, on the Finish sheet's scrim",
}

/* Studio kit.css .ks-well.is-scrim: the well is the scrim. It wraps where the card is narrower than
   two dialogs (1280), so the card never scrolls sideways. */
const scrim = {
  background: "linear-gradient(rgba(232, 234, 230, 0.86), rgba(232, 234, 230, 0.86)), var(--table)",
  borderRadius: 8,
  padding: "24px 14px 30px",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  gap: 16,
  flexWrap: "wrap",
  /* the line of real dialogs under it: as .pk-line + .pk-line */
  marginBottom: 16,
} as const

const REMOVE = "The book leaves your library folder. The photographs stay where they are."

/* Studio screens/22-kit-overlays.js "Dialogs": the plain dialog with a field and the dialog that
   confirms a loss, standing on the scrim; under them the same dialogs for real, and one whose words
   are longer than a short window (rd-foundation-1 section 3: the middle part scrolls). */
export default function Dialogs() {
  return (
    <>
      <div style={scrim}>
        <DialogSpecimen title="Rename master B" confirm="Rename">
          <DialogField label="Name" defaultValue="Chapter opener" data-force="typing" />
        </DialogSpecimen>
        <DialogSpecimen title="Remove “Tyrol in March”?" tone="loss" confirm="Remove book">
          <p>{REMOVE}</p>
        </DialogSpecimen>
      </div>
      <Line>
        <Cell label="Open: a field">
          <DialogTrigger>
            <Button>Rename master B…</Button>
            <Dialog title="Rename master B" confirm="Rename">
              <DialogField label="Name" defaultValue="Chapter opener" />
            </Dialog>
          </DialogTrigger>
        </Cell>
        <Cell label="Open: a loss">
          <DialogTrigger>
            <Button>Remove book…</Button>
            <Dialog title="Remove “Tyrol in March”?" tone="loss" confirm="Remove book">
              <p>{REMOVE}</p>
            </Dialog>
          </DialogTrigger>
        </Cell>
        <Cell label="Open: taller than a short window">
          <DialogTrigger>
            <Button>Remove 12 pages…</Button>
            <Dialog title="Remove pages 9–20?" tone="loss" confirm="Remove pages">
              <p>
                Twelve pages leave the book: the photographs, frames and words on them. The photographs stay
                in your library folder and in the tray.
              </p>
              <p>
                Pages after them move up: page 21 becomes page 9. Masters stay as they are; a chapter opener on
                page 21 opens its chapter on page 9.
              </p>
              <p>The book is 36 pages after this; the printer asks for at least 24.</p>
            </Dialog>
          </DialogTrigger>
        </Cell>
      </Line>
    </>
  )
}
