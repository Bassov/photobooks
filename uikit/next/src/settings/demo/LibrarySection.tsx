import { Button } from "../../ui/Button/Button"
import { ReadRow, ReadRows, ReadValue } from "../ReadRows/ReadRows"
import { LIB } from "./words"
import "./LibrarySection.css"

/** Library at rest (hand-off 4.2, `14b`): the folder as one row of 14's list (54 tall between hairlines) with
 *  `Change folder…` at the right, then three read rows. Chrome asking again, the folder not found, the values
 *  being read (T2) and Change folder's question (T3) come with their items. */
export function LibrarySection() {
  return (
    <>
      <div className="pk-set-folder">
        <div className="pk-set-folder-row">
          <div className="pk-set-folder-name">
            <b>{LIB.name}</b>
            <span>{LIB.place}</span>
          </div>
          <Button size={28}>{LIB.change}</Button>
        </div>
      </div>
      <ReadRows>
        <ReadRow label={LIB.books.label}>
          <ReadValue>{LIB.books.value}</ReadValue>
        </ReadRow>
        <ReadRow label={LIB.access.label}>
          <ReadValue icon="tick" said={LIB.access.fine}>
            {LIB.access.value}
          </ReadValue>
        </ReadRow>
        <ReadRow label={LIB.cache.label} under={LIB.cache.hint}>
          <ReadValue>{LIB.cache.value}</ReadValue>
        </ReadRow>
      </ReadRows>
    </>
  )
}
