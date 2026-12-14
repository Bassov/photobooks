import { useState } from "react"
import { Button } from "../../ui/Button/Button"
import { CutText } from "../CutText/CutText"
import { ReadPending, ReadRow, ReadRows, ReadValue } from "../ReadRows/ReadRows"
import { LIB } from "../words"
import "./LibraryRows.css"

/** The library folder's access (spec 4.3): `ask` Chrome withholds it, `lost` it is not found, `reading` its
 *  values are not yet known. */
export type LibraryAccess = "ok" | "ask" | "lost" | "reading"

export interface LibraryRowsProps {
  /** The folder's own name: `Polka`. */
  name: string
  /** Where it is: `Pictures / Polka`. None: the name's line alone. */
  place?: string
  /** The books counted in it; `null` while being read (a skeleton line). */
  books: number | null
  access: LibraryAccess
  /** The preview cache's size; `null` while being read (a skeleton line). */
  cache: string | null
  /** `Change folder…` pressed. */
  onChange: () => void
  /** `Allow access` pressed. */
  onAllow: () => void
}

/** The folder's access row (hand-off 4.2, `52` fig 1; spec 4.3): the tick and `Allowed…`; Chrome withholding the
 *  folder, the triangle and `Allow access` under it; the folder not found, the triangle and the line. */
function AccessRow({ access, onAllow }: { access: LibraryAccess; onAllow: () => void }) {
  const { label, fine, value, look, ask, allow, lost, lostHint } = LIB.access
  if (access === "ask")
    return (
      <ReadRow
        label={label}
        command={
          <Button size={28} onPress={onAllow}>
            {allow}
          </Button>
        }
      >
        <ReadValue icon="tri" said={look}>
          {ask}
        </ReadValue>
      </ReadRow>
    )
  if (access === "lost")
    return (
      <ReadRow label={label} under={lostHint}>
        <ReadValue icon="tri" said={look}>
          {lost}
        </ReadValue>
      </ReadRow>
    )
  return (
    <ReadRow label={label}>
      <ReadValue icon="tick" said={fine}>
        {value}
      </ReadValue>
    </ReadRow>
  )
}

/** Library's column (hand-off 4.2, `14b`, `52` fig 1; spec 4.3): the folder as one row of 14's list (54 tall
 *  between hairlines) with `Change folder…` at the right, then three read rows. A value not yet known (`null`) is a
 *  skeleton line; once it comes it fades in. With Chrome withholding the folder or the folder not found, the books
 *  are not counted. */
export function LibraryRows({ name, place, books, access, cache, onChange, onAllow }: LibraryRowsProps) {
  // a value that was being read fades in as it comes
  const [waited, setWaited] = useState(false)
  if (!waited && (books === null || cache === null)) setWaited(true)

  const counted = access === "ok" || access === "reading"
  return (
    <>
      <div className="pk-set-folder">
        <div className="pk-set-folder-row">
          <div className="pk-set-folder-name">
            <CutText className="pk-set-folder-word" text={name} />
            {place === undefined ? null : <CutText className="pk-set-folder-place" text={place} />}
          </div>
          <Button size={28} onPress={onChange}>
            {LIB.change}
          </Button>
        </div>
      </div>
      <ReadRows>
        <ReadRow label={LIB.books.label}>
          {books === null ? (
            <ReadPending width={28} said={LIB.reading} />
          ) : (
            <ReadValue quiet={!counted} arrived={waited}>
              {counted ? String(books) : LIB.books.none}
            </ReadValue>
          )}
        </ReadRow>
        <AccessRow access={access} onAllow={onAllow} />
        <ReadRow label={LIB.cache.label} under={LIB.cache.hint}>
          {cache === null ? (
            <ReadPending width={52} said={LIB.reading} />
          ) : (
            <ReadValue arrived={waited}>{cache}</ReadValue>
          )}
        </ReadRow>
      </ReadRows>
    </>
  )
}
